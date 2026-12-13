import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app';
import { ApiClientError, HttpClient } from '../../lib/http/HttpClient';

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const tmpStore = path.join(os.tmpdir(), `jijenge-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const { app } = createApp({ storeFilePath: tmpStore });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  try {
    await fn(baseUrl);
  } finally {
    server.close();
  }
}

async function login(baseUrl: string, email: string): Promise<string> {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'demo1234' }),
  });
  const body = (await res.json()) as { success: boolean; data: { token: string } };
  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  return body.data.token;
}

test('Health check, product retrieval, and error handling work reliably', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { success: boolean; data: { status: string } };
    assert.equal(health.success, true);
    assert.equal(health.data.status, 'healthy');

    const prodRes = await fetch(`${baseUrl}/products?county=Nairobi`);
    assert.equal(prodRes.status, 200);
    const prods = (await prodRes.json()) as { success: boolean; data: Array<{ county: string }> };
    assert.ok(prods.data.length > 0);
    assert.ok(prods.data.every((p) => p.county === 'Nairobi'));

    const missingRes = await fetch(`${baseUrl}/products/does-not-exist`);
    assert.equal(missingRes.status, 404);
  });
});

test('Authentication and RBAC block buyer from supplier private endpoints and cross-supplier edits', async () => {
  await withServer(async (baseUrl) => {
    const buyerToken = await login(baseUrl, 'buyer@demo.jijenge.co.ke');
    const supplierInboxRes = await fetch(`${baseUrl}/provider/quote-requests`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(supplierInboxRes.status, 403);

    const unauthCreateRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Test' }),
    });
    assert.equal(unauthCreateRes.status, 401);

    // Partner owns biz-rift-3, must be forbidden from editing prod-1 owned by biz-athi-1
    const partnerToken = await login(baseUrl, 'partner@demo.jijenge.co.ke');
    const supplierRoleTokenRes = await fetch(`${baseUrl}/auth/switch-role`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${partnerToken}`,
      },
      body: JSON.stringify({ role: 'supplier' }),
    });
    const switched = (await supplierRoleTokenRes.json()) as { data: { token: string } };

    const crossEditRes = await fetch(`${baseUrl}/products/prod-1`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${switched.data.token}`,
      },
      body: JSON.stringify({ indicativePriceKes: 500 }),
    });
    assert.equal(crossEditRes.status, 403);
  });
});

test('Full End-to-End RFQ Vertical Slice: Buyer RFQ -> Supplier Inbox -> Quotation -> Buyer Comparison & Payment Callback', async () => {
  await withServer(async (baseUrl) => {
    const buyerToken = await login(baseUrl, 'buyer@demo.jijenge.co.ke');
    const supplierToken = await login(baseUrl, 'supplier@demo.jijenge.co.ke');

    // 1. Supplier creates a product
    const createProdRes = await fetch(`${baseUrl}/products`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${supplierToken}`,
      },
      body: JSON.stringify({
        name: 'Kabras Pozzolana Cement 32.5N',
        categoryId: 'cat-materials',
        description: 'Fresh pallet stock for masonry and plastering.',
        indicativePriceKes: 740,
        unit: 'Bags',
        availableQuantity: 400,
        minOrderQuantity: 25,
        county: 'Nairobi',
        town: 'Industrial Area',
        deliveryAvailable: true,
        deliveryLeadDays: '1-2 days',
      }),
    });
    assert.equal(createProdRes.status, 201);

    // 2. Buyer submits RFQ
    const rfqRes = await fetch(`${baseUrl}/quote-requests`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({
        itemNeeded: 'Kabras Pozzolana Cement 32.5N',
        categoryName: 'Cement & Structural',
        quantity: 120,
        unit: 'Bags',
        county: 'Nairobi',
        town: 'Karen',
        requiredDeliveryDate: '2026-12-01',
        deliveryRequired: true,
        specifications: 'Need offloading support at Karen Hardy lane.',
        contactPreference: 'Platform Inbox',
        consentToShareWithMatched: true,
      }),
    });
    assert.equal(rfqRes.status, 201);
    const rfqBody = (await rfqRes.json()) as { data: { id: string; referenceCode: string } };

    // 3. Supplier retrieves incoming request
    const inboxRes = await fetch(`${baseUrl}/provider/quote-requests`, {
      headers: { authorization: `Bearer ${supplierToken}` },
    });
    assert.equal(inboxRes.status, 200);
    const inboxBody = (await inboxRes.json()) as { data: Array<{ id: string }> };
    assert.ok(inboxBody.data.some((r) => r.id === rfqBody.data.id));

    // 4. Supplier submits quotation
    const quoteRes = await fetch(`${baseUrl}/quote-requests/${rfqBody.data.id}/quotes`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${supplierToken}`,
      },
      body: JSON.stringify({
        quoteRequestId: rfqBody.data.id,
        productOrService: 'Kabras Pozzolana Cement 32.5N (50kg)',
        unitPriceKes: 735,
        quantity: 120,
        deliveryCostKes: 4500,
        estimatedDeliveryDate: '2026-11-29',
        validUntil: '2026-12-08',
        termsAndConditions: 'M-Pesa or EFT upon delivery count',
        notes: 'Includes 2 offloading helpers.',
      }),
    });
    assert.equal(quoteRes.status, 201);
    const quoteBody = (await quoteRes.json()) as { data: { id: string; totalLandedKes: number } };
    assert.equal(quoteBody.data.totalLandedKes, 92700);

    // 5. Buyer retrieves and compares quotations
    const compareRes = await fetch(`${baseUrl}/quote-requests/${rfqBody.data.id}/quotes`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(compareRes.status, 200);
    const compareBody = (await compareRes.json()) as {
      data: { quotations: Array<{ id: string; isLowestLandedPrice: boolean }> };
    };
    assert.equal(compareBody.data.quotations.length, 1);
    assert.equal(compareBody.data.quotations[0].isLowestLandedPrice, true);

    // 6. Payment simulation with idempotency & callback verification
    const idempKey = 'idemp-test-12345678';
    const payRes1 = await fetch(`${baseUrl}/payments/simulate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({
        idempotencyKey: idempKey,
        purpose: 'Demo Order Simulation',
        amountKes: 1500,
        method: 'M-Pesa (Simulated Daraja)',
        phoneOrAccount: '0712340111',
      }),
    });
    assert.equal(payRes1.status, 201);
    const payBody1 = (await payRes1.json()) as { data: { record: { referenceCode: string }; deduplicated: boolean } };
    assert.equal(payBody1.data.deduplicated, false);

    // Replay same idempotency key
    const payRes2 = await fetch(`${baseUrl}/payments/simulate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({
        idempotencyKey: idempKey,
        purpose: 'Demo Order Simulation',
        amountKes: 1500,
        method: 'M-Pesa (Simulated Daraja)',
        phoneOrAccount: '0712340111',
      }),
    });
    assert.equal(payRes2.status, 200);
    const payBody2 = (await payRes2.json()) as { data: { deduplicated: boolean } };
    assert.equal(payBody2.data.deduplicated, true);

    // Invalid callback signature must fail 401
    const badCb = await fetch(`${baseUrl}/payments/callback`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ referenceCode: payBody1.data.record.referenceCode, outcome: 'Confirmed (Simulated)' }),
    });
    assert.equal(badCb.status, 401);

    // Valid callback signature updates status
    const goodCb = await fetch(`${baseUrl}/payments/callback`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-jijenge-callback-signature': 'DEMO-SIGNED-CALLBACK',
      },
      body: JSON.stringify({ referenceCode: payBody1.data.record.referenceCode, outcome: 'Confirmed (Simulated)' }),
    });
    assert.equal(goodCb.status, 200);
  });
});

test('Stage professional recommendations, live project budget sync, and HttpClient interceptors work end-to-end', async () => {
  await withServer(async (baseUrl) => {
    const buyerToken = await login(baseUrl, 'buyer@demo.jijenge.co.ke');

    // Verify modular HttpClient injects Bearer tokens and triggers error interceptors cleanly
    let interceptedErrorStatus = 0;
    const client = new HttpClient(baseUrl);
    client.useRequestInterceptor((ctx) => {
      if (!ctx.skipAuth) {
        const headers = new Headers(ctx.init.headers);
        headers.set('Authorization', `Bearer ${buyerToken}`);
        return { ...ctx, init: { ...ctx.init, headers } };
      }
      return ctx;
    });
    client.useErrorInterceptor((err) => {
      interceptedErrorStatus = err.status;
    });

    // 1. Stage-matched professional recommendations (Foundation -> Mason / Civil Engineer)
    const recRes = await client.get<{
      stage: string;
      primaryTrades: string[];
      recommendations: Array<{ professional: { trade: string }; matchPriority: string }>;
    }>('/professionals/recommendations', {
      params: { stage: 'Foundation', county: 'Kiambu' },
      skipAuth: true,
    });
    assert.equal(recRes.data.stage, 'Foundation');
    assert.ok(recRes.data.primaryTrades.includes('Mason'));
    assert.ok(recRes.data.recommendations.length > 0);
    assert.ok(
      recRes.data.recommendations.some(
        (r) => r.professional.trade === 'Mason' || r.professional.trade === 'Civil Engineer',
      ),
    );

    // 2. Fetch buyer's demo project & inspect live budget
    const projectsRes = await client.get<Array<{ id: string }>>('/projects');
    const projectId = projectsRes.data[0].id;

    const projectRecRes = await client.get<{
      stage: string;
      recommendations: Array<{ professional: { trade: string } }>;
    }>(`/projects/${projectId}/recommended-professionals`, {
      params: { stage: 'Roofing' },
    });
    assert.equal(projectRecRes.data.stage, 'Roofing');
    assert.ok(projectRecRes.data.recommendations.length > 0);

    const budgetBefore = await client.get<{
      totalCommittedAndSpentKes: number;
      milestonePaymentsDisbursedKes: number;
    }>(`/projects/${projectId}/budget`);

    // 3. Record a simulated milestone payment and verify budget dynamically increases
    const msRes = await client.post<{
      budget: {
        totalCommittedAndSpentKes: number;
        milestonePaymentsDisbursedKes: number;
      };
    }>(`/projects/${projectId}/milestones/pay`, {
      stageName: 'Foundation',
      milestoneLabel: 'Strip footing concrete pour',
      amountKes: 250000,
      method: 'M-Pesa (Simulated Daraja)',
      phoneOrAccount: '0712345678',
    });
    assert.equal(
      msRes.data.budget.milestonePaymentsDisbursedKes,
      budgetBefore.data.milestonePaymentsDisbursedKes + 253750,
    );
    assert.equal(
      msRes.data.budget.totalCommittedAndSpentKes,
      budgetBefore.data.totalCommittedAndSpentKes + 253750,
    );

    // 4. Verify centralized error interceptor captures ApiClientError on 404
    await assert.rejects(
      () => client.get('/projects/non-existent-project/budget'),
      (err) => err instanceof ApiClientError && err.status === 404,
    );
    assert.equal(interceptedErrorStatus, 404);
  });
});

test('Security headers, IDOR isolation on private projects, predictive search suggestions, and Admin Portal governance APIs work end-to-end', async () => {
  await withServer(async (baseUrl) => {
    const buyerToken = await login(baseUrl, 'buyer@demo.jijenge.co.ke');
    const partnerToken = await login(baseUrl, 'partner@demo.jijenge.co.ke');
    const adminToken = await login(baseUrl, 'admin@demo.jijenge.co.ke');

    // 1. Security headers + predictive search suggestions
    const searchRes = await fetch(`${baseUrl}/search/suggestions?q=cem&limit=6`);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(searchRes.headers.get('x-frame-options'), 'SAMEORIGIN');
    const searchBody = (await searchRes.json()) as {
      data: { suggestions: Array<{ kind: string; label: string }> };
    };
    assert.ok(searchBody.data.suggestions.length > 0);
    assert.ok(searchBody.data.suggestions.some((s) => s.label.toLowerCase().includes('cement')));

    // 2. Private project IDOR isolation: buyer creates private project, partner is blocked with 403
    const createProjRes = await fetch(`${baseUrl}/projects`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({
        name: 'Private Kitengela Townhouse',
        projectType: 'Residential house',
        county: 'Kajiado',
        town: 'Kitengela',
        description: 'Private residential townhouse build.',
        estimatedBudgetKes: 4800000,
        expectedStartDate: '2026-12-10',
        currentStage: 'Planning',
      }),
    });
    assert.equal(createProjRes.status, 201);
    const createdProj = (await createProjRes.json()) as { data: { id: string } };

    const partnerIdorRes = await fetch(`${baseUrl}/projects/${createdProj.data.id}/budget`, {
      headers: { authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(partnerIdorRes.status, 403);

    // Invalid project stage update fails Zod validation (400)
    const badStageRes = await fetch(`${baseUrl}/projects/${createdProj.data.id}/stage`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({ currentStage: 'NonExistentStage' }),
    });
    assert.equal(badStageRes.status, 400);

    // 3. Non-admin is blocked from Admin Portal overview (403)
    const nonAdminRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(nonAdminRes.status, 403);

    // 4. Admin fetches overview (passwords never exposed), toggles product listing, and updates business verification
    const adminOverviewRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminOverviewRes.status, 200);
    const adminOverview = (await adminOverviewRes.json()) as {
      data: {
        metrics: { totalUsers: number; totalBusinesses: number; totalProducts: number };
        analytics: {
          dailySignUps: Array<{ date: string; count: number; cumulative: number }>;
          listingsByCategory: Array<{ categoryName: string; activeCount: number; pausedCount: number }>;
          verificationDistribution: Array<{ level: string; count: number }>;
        };
        users: Array<Record<string, unknown>>;
        businesses: Array<{ id: string }>;
        products: Array<{ id: string; name: string }>;
      };
    };
    assert.ok(adminOverview.data.metrics.totalUsers >= 5);
    assert.ok(adminOverview.data.analytics.dailySignUps.length >= 4);
    assert.ok(adminOverview.data.analytics.listingsByCategory.length >= 1);
    assert.ok(adminOverview.data.analytics.verificationDistribution.length >= 1);
    assert.ok(adminOverview.data.users.every((u) => !('passwordPlainDemo' in u) && !('passwordHash' in u)));

    const firstProdId = adminOverview.data.products[0].id;
    const pauseRes = await fetch(`${baseUrl}/admin/products/${firstProdId}/status`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ availability: 'Paused' }),
    });
    assert.equal(pauseRes.status, 200);
    const pauseBody = (await pauseRes.json()) as { data: { availability: string } };
    assert.equal(pauseBody.data.availability, 'Paused');

    const firstBizId = adminOverview.data.businesses[0].id;
    const verifyRes = await fetch(`${baseUrl}/admin/businesses/${firstBizId}/verification`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ level: 'credential_checked', note: 'NCA test verified' }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = (await verifyRes.json()) as {
      data: { verificationChecks: Array<{ level: string }> };
    };
    assert.equal(verifyBody.data.verificationChecks[0].level, 'credential_checked');

    // Re-fetch overview and confirm sensitive audit logs + updated analytics reflect changes
    const updatedOverviewRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(updatedOverviewRes.status, 200);
    const updatedOverview = (await updatedOverviewRes.json()) as {
      data: {
        analytics: {
          listingsByCategory: Array<{ pausedCount: number }>;
          verificationDistribution: Array<{ level: string; count: number }>;
        };
        auditLogs: Array<{ action: string; category?: string; sensitive?: boolean; detail?: string; createdAt: string }>;
      };
    };
    assert.ok(updatedOverview.data.analytics.listingsByCategory.some((c) => c.pausedCount >= 1));
    assert.ok(updatedOverview.data.analytics.verificationDistribution.some((v) => v.level === 'credential_checked'));
    assert.ok(
      updatedOverview.data.auditLogs.some(
        (l) => l.action === 'ADMIN_PRODUCT_PAUSED' && l.sensitive === true && l.category === 'listing',
      ),
    );
    assert.ok(
      updatedOverview.data.auditLogs.some(
        (l) =>
          l.action === 'ADMIN_VERIFY_CREDENTIAL_CHECKED' &&
          l.sensitive === true &&
          l.category === 'verification' &&
          Boolean(l.detail?.includes('NCA test verified')),
      ),
    );
  });
});

test('Uber-driver multi-tenant isolation blocks cross-supplier workspaces, un-matched RFQ bidding, competitor quote snooping, role escalation, and private thread access', async () => {
  await withServer(async (baseUrl) => {
    const buyerToken = await login(baseUrl, 'buyer@demo.jijenge.co.ke');
    const supplierToken = await login(baseUrl, 'supplier@demo.jijenge.co.ke');
    const partnerToken = await login(baseUrl, 'partner@demo.jijenge.co.ke');

    // 1. Cross-supplier private workspace & inventory must return 403
    const crossBizRes = await fetch(`${baseUrl}/provider/businesses/biz-rift-3`, {
      headers: { authorization: `Bearer ${supplierToken}` },
    });
    assert.equal(crossBizRes.status, 403);

    const crossProdRes = await fetch(`${baseUrl}/provider/products?businessId=biz-rift-3`, {
      headers: { authorization: `Bearer ${supplierToken}` },
    });
    assert.equal(crossProdRes.status, 403);

    const ownBizRes = await fetch(`${baseUrl}/provider/businesses/biz-athi-1`, {
      headers: { authorization: `Bearer ${supplierToken}` },
    });
    assert.equal(ownBizRes.status, 200);

    // 2. Competitor quotation hiding: on rfq-1, buyer sees both quote-1 & quote-2; supplier@demo only sees biz-athi-1
    const buyerQuotesRes = await fetch(`${baseUrl}/quote-requests/rfq-1/quotes`, {
      headers: { authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(buyerQuotesRes.status, 200);
    const buyerQuotes = (await buyerQuotesRes.json()) as {
      data: { quotations: Array<{ businessId: string }> };
    };
    assert.equal(buyerQuotes.data.quotations.length, 2);

    const supplierQuotesRes = await fetch(`${baseUrl}/quote-requests/rfq-1/quotes`, {
      headers: { authorization: `Bearer ${supplierToken}` },
    });
    assert.equal(supplierQuotesRes.status, 200);
    const supplierQuotes = (await supplierQuotesRes.json()) as {
      data: { quotations: Array<{ businessId: string }> };
    };
    assert.equal(supplierQuotes.data.quotations.length, 1);
    assert.equal(supplierQuotes.data.quotations[0].businessId, 'biz-athi-1');

    // 3. Un-matched supplier (partner owning biz-rift-3) cannot quote on rfq-1
    const unmatchedQuoteRes = await fetch(`${baseUrl}/quote-requests/rfq-1/quotes`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${partnerToken}`,
      },
      body: JSON.stringify({
        quoteRequestId: 'rfq-1',
        productOrService: 'Portland Cement',
        unitPriceKes: 740,
        quantity: 180,
        deliveryCostKes: 5000,
        estimatedDeliveryDate: '2026-11-25',
        validUntil: '2026-12-05',
        termsAndConditions: '50% upfront',
        notes: '',
      }),
    });
    assert.equal(unmatchedQuoteRes.status, 403);

    // 4. Role escalation prevention: buyer cannot switch to supplier or admin
    const escalateSupplierRes = await fetch(`${baseUrl}/auth/switch-role`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({ role: 'supplier' }),
    });
    assert.equal(escalateSupplierRes.status, 403);

    const escalateAdminRes = await fetch(`${baseUrl}/auth/switch-role`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${buyerToken}`,
      },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.ok(escalateAdminRes.status === 400 || escalateAdminRes.status === 403);

    // 5. Private conversation isolation: partner is excluded from conv-1 and blocked from posting
    const partnerConvRes = await fetch(`${baseUrl}/conversations`, {
      headers: { authorization: `Bearer ${partnerToken}` },
    });
    assert.equal(partnerConvRes.status, 200);
    const partnerConvBody = (await partnerConvRes.json()) as { data: Array<{ id: string }> };
    assert.ok(!partnerConvBody.data.some((c) => c.id === 'conv-1'));

    const postForeignMsgRes = await fetch(`${baseUrl}/conversations/conv-1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${partnerToken}`,
      },
      body: JSON.stringify({ body: 'Trying to snoop into buyer-supplier chat' }),
    });
    assert.equal(postForeignMsgRes.status, 403);
  });
});

