import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPredictiveSearchSuggestions,
  calculateLiveProjectBudget,
  calculateProjectBudgetSummary,
  calculateQuotationLandedTotal,
  canUserManageBusiness,
  canUserMutateProject,
  computeAdminAnalytics,
  filterAndSortProducts,
  filterProfessionals,
  filterVisibleQuotationsForUser,
  formatKES,
  getPortalPathForRole,
  getVerificationExplainer,
  matchRelevantSuppliersForRfq,
  rankQuotationsForComparison,
  recommendProfessionalsForStage,
} from './domain';
import { hashPassword, verifyPassword } from '../server/middleware/common';
import {
  AdminBusinessVerificationSchema,
  AdminProductStatusSchema,
  CreateQuoteRequestSchema,
  PaymentSimulationSchema,
  SubmitQuotationSchema,
  UpdateProjectStageSchema,
} from './schemas';
import { ApiClientError, AxiosLikeClient } from '../lib/api-client';
import type {
  BusinessMembership,
  BusinessStorefront,
  Category,
  ProductListing,
  ProfessionalProfile,
  ProjectRecord,
  SimulatedPaymentRecord,
  SupplierQuotation,
} from './types';

test('formatKES formats integer KES currency and handles null as price on request', () => {
  assert.equal(formatKES(780), 'KES 780');
  assert.equal(formatKES(125000), 'KES 125,000');
  assert.equal(formatKES(null), 'Price on request');
});

test('calculateQuotationLandedTotal computes unit * quantity + delivery accurately', () => {
  assert.equal(calculateQuotationLandedTotal(750, 100, 3500), 78500);
  assert.equal(calculateQuotationLandedTotal(1200, 10, 0), 12000);
});

test('rankQuotationsForComparison highlights lowest landed cost and fastest delivery', () => {
  const quotes: SupplierQuotation[] = [
    {
      id: 'q1',
      quoteRequestId: 'rfq1',
      businessId: 'b1',
      businessName: 'Athi Timber & Hardware (Demo)',
      businessCounty: 'Nairobi',
      verificationSummary: 'Business information submitted (Demo)',
      productOrService: 'Portland Cement 50kg',
      unitPriceKes: 780,
      quantity: 100,
      deliveryCostKes: 4000,
      totalLandedKes: 82000,
      estimatedDeliveryDate: '2026-11-22',
      validUntil: '2026-11-30',
      termsAndConditions: 'Pay on delivery inspection',
      notes: '',
      status: 'Submitted',
      isDemo: true,
      createdAt: '2026-11-17T08:00:00Z',
    },
    {
      id: 'q2',
      quoteRequestId: 'rfq1',
      businessId: 'b2',
      businessName: 'Thika Road Yard (Demo)',
      businessCounty: 'Kiambu',
      verificationSummary: 'Business information submitted (Demo)',
      productOrService: 'Portland Cement 50kg',
      unitPriceKes: 760,
      quantity: 100,
      deliveryCostKes: 2500,
      totalLandedKes: 78500,
      estimatedDeliveryDate: '2026-11-20',
      validUntil: '2026-11-29',
      termsAndConditions: '50% deposit',
      notes: '',
      status: 'Submitted',
      isDemo: true,
      createdAt: '2026-11-17T09:00:00Z',
    },
  ];

  const ranked = rankQuotationsForComparison(quotes);
  assert.equal(ranked[0].isLowestLandedPrice, false);
  assert.equal(ranked[0].priceDeltaFromLowestKes, 3500);
  assert.equal(ranked[1].isLowestLandedPrice, true);
  assert.equal(ranked[1].isFastestDelivery, true);
});

test('matchRelevantSuppliersForRfq caps recipients and avoids blasting unrelated sellers', () => {
  const businesses: BusinessStorefront[] = Array.from({ length: 6 }, (_, i) => ({
    id: `b-${i + 1}`,
    slug: `biz-${i + 1}`,
    name: `Supplier ${i + 1} (Demo)`,
    category: i < 4 ? 'Cement & Aggregates' : 'Electrical Supplies',
    description: 'Demo supplier',
    county: i % 2 === 0 ? 'Nairobi' : 'Mombasa',
    town: 'Industrial Area',
    workingHours: '8am-5pm',
    deliveryCoverage: i < 4 ? ['Nairobi', 'Kiambu'] : ['Mombasa'],
    deliveryNotes: 'Truck delivery',
    phoneDisplay: '+254 700 000 000',
    whatsappOptIn: true,
    verificationChecks: [],
    subscriptionTier: 'Basic',
    responseTimeLabel: 'Within 4 hrs (Demo)',
    imageUrl: '',
    galleryUrls: [],
    isDemo: true,
    createdAt: '2026-11-01T00:00:00Z',
  }));

  const products: ProductListing[] = [
    {
      id: 'p1',
      slug: 'cement-1',
      businessId: 'b-1',
      businessName: 'Supplier 1 (Demo)',
      businessSlug: 'biz-1',
      categoryId: 'cat-1',
      categoryName: 'Cement & Aggregates',
      name: 'Bamburi PowerPlus Cement 50kg',
      description: 'Structural cement',
      indicativePriceKes: 780,
      unit: 'Bags',
      availableQuantity: 500,
      minOrderQuantity: 20,
      county: 'Nairobi',
      town: 'Industrial Area',
      deliveryAvailable: true,
      deliveryLeadDays: '1-2 days',
      availability: 'In Stock',
      verificationStatus: 'business_reviewed',
      verificationSummary: 'Business information submitted (Demo)',
      specifications: [],
      imageUrl: '',
      galleryUrls: [],
      updatedAt: '2026-11-15T00:00:00Z',
      isDemo: true,
    },
  ];

  const matched = matchRelevantSuppliersForRfq(businesses, products, 'Cement & Aggregates', 'Nairobi', undefined, 3);
  assert.ok(matched.length <= 3);
  assert.equal(matched[0].id, 'b-1');
  assert.ok(!matched.some((b) => b.id === 'b-6'));
});

test('filterAndSortProducts excludes paused listings and sorts by KES price', () => {
  const sampleProducts: ProductListing[] = [
    {
      id: 'p1',
      slug: 'p1',
      businessId: 'b1',
      businessName: 'B1',
      businessSlug: 'b1',
      categoryId: 'c1',
      categoryName: 'Steel & Rebar',
      name: 'D12 Rebar',
      description: 'Steel bar',
      indicativePriceKes: 1250,
      unit: 'Pieces',
      availableQuantity: 200,
      minOrderQuantity: 10,
      county: 'Nairobi',
      town: 'Embakasi',
      deliveryAvailable: true,
      deliveryLeadDays: '1 day',
      availability: 'In Stock',
      verificationStatus: 'demo_profile',
      verificationSummary: 'Demo',
      specifications: [],
      imageUrl: '',
      galleryUrls: [],
      updatedAt: '2026-11-15T00:00:00Z',
      isDemo: true,
    },
    {
      id: 'p2',
      slug: 'p2',
      businessId: 'b1',
      businessName: 'B1',
      businessSlug: 'b1',
      categoryId: 'c1',
      categoryName: 'Steel & Rebar',
      name: 'D8 Rebar',
      description: 'Steel bar',
      indicativePriceKes: 650,
      unit: 'Pieces',
      availableQuantity: 200,
      minOrderQuantity: 10,
      county: 'Kiambu',
      town: 'Ruiru',
      deliveryAvailable: true,
      deliveryLeadDays: '1 day',
      availability: 'Paused',
      verificationStatus: 'demo_profile',
      verificationSummary: 'Demo',
      specifications: [],
      imageUrl: '',
      galleryUrls: [],
      updatedAt: '2026-11-15T00:00:00Z',
      isDemo: true,
    },
  ];

  const visible = filterAndSortProducts(sampleProducts, { county: 'All Counties', sortBy: 'price_asc' });
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, 'p1');
});

test('filterProfessionals filters by trade, county coverage, and portfolio presence', () => {
  const pros: ProfessionalProfile[] = [
    {
      id: 'pro1',
      slug: 'pro1',
      userId: 'u1',
      fullName: 'Kamau Njoroge (Demo)',
      trade: 'Civil Engineer',
      headline: 'Structural supervision',
      bio: 'Residential and commercial builds',
      county: 'Nairobi',
      serviceAreas: ['Nairobi', 'Kiambu'],
      yearsExperience: 9,
      skills: ['Reinforced concrete'],
      servicesOffered: ['Site supervision'],
      availability: 'Available Now',
      hasPortfolio: true,
      portfolioItems: [],
      verificationChecks: [],
      demoReviews: [],
      imageUrl: '',
      isDemo: true,
    },
  ];

  assert.equal(filterProfessionals(pros, { county: 'Kiambu', hasPortfolioOnly: true }).length, 1);
  assert.equal(filterProfessionals(pros, { county: 'Mombasa' }).length, 0);
});

test('calculateProjectBudgetSummary accurately tracks remaining budget and overruns', () => {
  const normal = calculateProjectBudgetSummary({
    estimatedBudgetKes: 5000000,
    plannedExpenditureKes: 3200000,
    actualRecordedKes: 1500000,
  });
  assert.equal(normal.remainingKes, 3500000);
  assert.equal(normal.utilizationPct, 30);
  assert.equal(normal.isOverBudget, false);
});

test('canUserManageBusiness enforces strict business membership boundaries', () => {
  const memberships: BusinessMembership[] = [
    { id: 'm1', businessId: 'biz-a', userId: 'user-1', permissionRole: 'owner', createdAt: '2026-11-01' },
  ];
  assert.equal(canUserManageBusiness('user-1', ['supplier'], 'biz-a', memberships), true);
  assert.equal(canUserManageBusiness('user-1', ['supplier'], 'biz-b', memberships), false);
  assert.equal(canUserManageBusiness('admin-1', ['admin'], 'biz-b', memberships), true);
});

test('verification explainer explicitly states what a badge does NOT mean', () => {
  const info = getVerificationExplainer('credential_checked');
  assert.ok(info.whatItDoesNotMean.toLowerCase().includes('does not certify'));
});

test('Zod boundary validation rejects missing consent on RFQs and invalid payment idempotency keys', () => {
  const badRfq = CreateQuoteRequestSchema.safeParse({
    itemNeeded: 'Cement',
    categoryName: 'Cement & Aggregates',
    quantity: 50,
    unit: 'Bags',
    county: 'Nairobi',
    town: 'Karen',
    requiredDeliveryDate: '2026-11-25',
    deliveryRequired: true,
    specifications: 'Offloading needed on site',
    contactPreference: 'Platform Inbox',
    consentToShareWithMatched: false,
  });
  assert.equal(badRfq.success, false);

  const badQuote = SubmitQuotationSchema.safeParse({
    quoteRequestId: 'rfq-1',
    productOrService: 'Cement',
    unitPriceKes: -100,
    quantity: 10,
    deliveryCostKes: 0,
    estimatedDeliveryDate: '2026-11-26',
    validUntil: '2026-12-01',
    termsAndConditions: 'COD',
  });
  assert.equal(badQuote.success, false);

  const badPay = PaymentSimulationSchema.safeParse({
    idempotencyKey: 'short',
    purpose: 'Subscription',
    amountKes: 1500,
    method: 'M-Pesa (Simulated Daraja)',
    phoneOrAccount: '0712345678',
  });
  assert.equal(badPay.success, false);
});

test('calculateLiveProjectBudget aggregates baseline expenditure, accepted quotes, and milestone payments', () => {
  const project: ProjectRecord = {
    id: 'proj-1',
    ownerUserId: 'u-buyer',
    name: 'Ruaka Residence',
    projectType: 'Residential house',
    county: 'Kiambu',
    town: 'Ruaka',
    description: '4-bedroom home',
    estimatedBudgetKes: 5000000,
    plannedExpenditureKes: 2000000,
    actualRecordedKes: 500000,
    expectedStartDate: '2026-10-01',
    currentStage: 'Foundation',
    adaptableStages: ['Planning', 'Design', 'Foundation'],
    materialRequirements: [],
    connectedProfessionalIds: [],
    quoteRequestIds: [],
    documents: [],
    importantDates: [],
    activityLog: [],
    createdAt: '2026-10-01T00:00:00Z',
    isDemo: true,
  };

  const acceptedQuotes: SupplierQuotation[] = [
    {
      id: 'sq-1',
      quoteRequestId: 'rfq-1',
      businessId: 'b-1',
      businessName: 'Athi Hardware',
      businessCounty: 'Nairobi',
      verificationSummary: 'Demo',
      productOrService: 'Cement 50kg',
      unitPriceKes: 780,
      quantity: 200,
      deliveryCostKes: 4000,
      totalLandedKes: 160000,
      estimatedDeliveryDate: '2026-11-20',
      validUntil: '2026-12-01',
      termsAndConditions: 'COD',
      notes: '',
      status: 'Accepted (Simulated)',
      isDemo: true,
      createdAt: '2026-11-10T00:00:00Z',
    },
    {
      id: 'sq-2',
      quoteRequestId: 'rfq-2',
      businessId: 'b-2',
      businessName: 'Other Yard',
      businessCounty: 'Nairobi',
      verificationSummary: 'Demo',
      productOrService: 'Sand',
      unitPriceKes: 2000,
      quantity: 10,
      deliveryCostKes: 0,
      totalLandedKes: 20000,
      estimatedDeliveryDate: '2026-11-21',
      validUntil: '2026-12-01',
      termsAndConditions: 'COD',
      notes: '',
      status: 'Submitted',
      isDemo: true,
      createdAt: '2026-11-11T00:00:00Z',
    },
  ];

  const payments: SimulatedPaymentRecord[] = [
    {
      id: 'pay-1',
      idempotencyKey: 'key-1',
      userId: 'u-buyer',
      purpose: 'Project Milestone Payout (Demo)',
      amountKes: 340000,
      serviceChargeKes: 0,
      totalKes: 340000,
      method: 'M-Pesa (Simulated Daraja)',
      phoneOrAccount: '0712345678',
      referenceCode: 'JJG-PAY-1001',
      providerRef: 'DARAJA-MS-1001',
      status: 'Confirmed (Simulated)',
      createdAt: '2026-11-12T00:00:00Z',
    },
  ];

  const breakdown = calculateLiveProjectBudget(project, acceptedQuotes, payments);
  assert.equal(breakdown.acceptedQuotesCommittedKes, 160000);
  assert.equal(breakdown.milestonePaymentsDisbursedKes, 340000);
  assert.equal(breakdown.totalCommittedAndSpentKes, 1000000);
  assert.equal(breakdown.remainingKes, 4000000);
  assert.equal(breakdown.utilizationPct, 20);
  assert.equal(breakdown.contributingQuotes.length, 1);
  assert.equal(breakdown.contributingPayments.length, 1);
});

test('buildPredictiveSearchSuggestions returns matching categories, popular terms, and live products', () => {
  const categories: Category[] = [
    { id: 'cat-1', name: 'Cement & Structural', slug: 'cement-structural', kind: 'material', description: 'Structural cement and steel', itemCountLabel: '12+ items' },
    { id: 'cat-2', name: 'Roofing & Doors', slug: 'roofing-doors', kind: 'material', description: 'Roofing sheets and doors', itemCountLabel: '8+ items' },
  ];
  const products: ProductListing[] = [
    {
      id: 'p1',
      slug: 'bamburi-cement-50kg',
      businessId: 'b1',
      businessName: 'Athi Yard',
      businessSlug: 'athi',
      categoryId: 'cat-1',
      categoryName: 'Cement & Structural',
      name: 'Bamburi PowerPlus Cement 50kg',
      description: 'Structural cement',
      indicativePriceKes: 780,
      unit: 'Bags',
      availableQuantity: 300,
      minOrderQuantity: 20,
      county: 'Nairobi',
      town: 'Industrial Area',
      deliveryAvailable: true,
      deliveryLeadDays: '1 day',
      availability: 'In Stock',
      verificationStatus: 'business_reviewed',
      verificationSummary: 'Demo',
      specifications: [],
      imageUrl: '',
      galleryUrls: [],
      updatedAt: '2026-11-15T00:00:00Z',
      isDemo: true,
    },
  ];

  const suggestions = buildPredictiveSearchSuggestions('cem', products, categories, 7);
  assert.ok(suggestions.some((s) => s.kind === 'category' && s.label === 'Cement & Structural'));
  assert.ok(suggestions.some((s) => s.kind === 'product' && s.productSlug === 'bamburi-cement-50kg'));
  assert.ok(suggestions.some((s) => s.kind === 'popular' && s.label.toLowerCase().includes('cement')));
});

test('recommendProfessionalsForStage matches Masons to Foundation and Carpenters to Roofing', () => {
  const professionals: ProfessionalProfile[] = [
    {
      id: 'pro-mason',
      slug: 'pro-mason',
      userId: 'u1',
      fullName: 'Peter Ochieng (Demo)',
      trade: 'Mason',
      headline: 'Stone & foundation specialist',
      bio: 'Residential masonry',
      county: 'Kiambu',
      serviceAreas: ['Kiambu', 'Nairobi'],
      yearsExperience: 10,
      skills: ['Strip foundation'],
      servicesOffered: ['Substructure walling'],
      availability: 'Available Now',
      hasPortfolio: true,
      portfolioItems: [],
      verificationChecks: [],
      demoReviews: [],
      imageUrl: '',
      isDemo: true,
    },
    {
      id: 'pro-carpenter',
      slug: 'pro-carpenter',
      userId: 'u2',
      fullName: 'Grace Wanjiku (Demo)',
      trade: 'Carpenter',
      headline: 'Roof truss & timber framing',
      bio: 'Roof carpentry',
      county: 'Kiambu',
      serviceAreas: ['Kiambu'],
      yearsExperience: 8,
      skills: ['Timber trusses'],
      servicesOffered: ['Roofing trusses'],
      availability: 'Available Now',
      hasPortfolio: true,
      portfolioItems: [],
      verificationChecks: [],
      demoReviews: [],
      imageUrl: '',
      isDemo: true,
    },
  ];

  const foundationMatches = recommendProfessionalsForStage('Foundation', 'Kiambu', professionals);
  assert.equal(foundationMatches.length, 1);
  assert.equal(foundationMatches[0].professional.trade, 'Mason');
  assert.equal(foundationMatches[0].matchPriority, 'Primary Specialist');

  const roofingMatches = recommendProfessionalsForStage('Roofing', 'Kiambu', professionals);
  assert.equal(roofingMatches.length, 1);
  assert.equal(roofingMatches[0].professional.trade, 'Carpenter');
});

test('AxiosLikeClient supports request/response interceptors, eject, and standardized error mapping', async () => {
  const client = new AxiosLikeClient({ baseURL: 'http://127.0.0.1:9/api/v1', timeoutMs: 200 });
  const trace: string[] = [];

  const reqId1 = client.interceptors.request.use((config) => {
    trace.push('req-1');
    return {
      ...config,
      headers: { ...(config.headers ?? {}), Authorization: 'Bearer test-token' },
    };
  });
  const reqId2 = client.interceptors.request.use((config) => {
    trace.push('req-2');
    return config;
  });

  client.interceptors.request.eject(reqId2);

  let caughtError: unknown = null;
  client.interceptors.response.use(
    (res) => res,
    (err) => {
      caughtError = err;
    },
  );

  await assert.rejects(() => client.get('/health'), (err) => err instanceof ApiClientError && err.isNetworkError);
  assert.deepEqual(trace, ['req-1']);
  assert.ok(caughtError instanceof ApiClientError);
  assert.equal((caughtError as ApiClientError).code, 'NETWORK_ERROR');

  client.interceptors.request.eject(reqId1);
});

test('Admin and ProjectStage Zod schemas reject invalid states cleanly', () => {
  assert.equal(UpdateProjectStageSchema.safeParse({ currentStage: 'Foundation' }).success, true);
  assert.equal(UpdateProjectStageSchema.safeParse({ currentStage: 'InvalidPhase' }).success, false);
  assert.equal(AdminProductStatusSchema.safeParse({ availability: 'Paused' }).success, true);
  assert.equal(AdminProductStatusSchema.safeParse({ availability: 'Deleted' }).success, false);
  assert.equal(
    AdminBusinessVerificationSchema.safeParse({ level: 'business_reviewed', note: 'Verified certificate' }).success,
    true,
  );
  assert.equal(AdminBusinessVerificationSchema.safeParse({ level: 'gold_tier' }).success, false);
});

test('computeAdminAnalytics aggregates daily sign-ups, category listing volume, and verification distribution', () => {
  const analytics = computeAdminAnalytics(
    [
      { createdAt: '2026-11-02T08:00:00Z' },
      { createdAt: '2026-11-02T14:00:00Z' },
      { createdAt: '2026-11-06T09:00:00Z' },
    ],
    [
      { categoryName: 'Cement & Structural', availability: 'In Stock' },
      { categoryName: 'Cement & Structural', availability: 'Paused' },
      { categoryName: 'Roofing & Doors', availability: 'In Stock' },
    ],
    [
      {
        verificationChecks: [
          {
            id: '1',
            level: 'business_reviewed',
            label: 'Business Reviewed',
            evidenceChecked: 'Doc',
            whatItDoesNotMean: 'None',
            checkedAt: '2026-11-10',
            isDemo: true,
          },
        ],
      },
      {
        verificationChecks: [
          {
            id: '2',
            level: 'phone_verified',
            label: 'Phone Verified',
            evidenceChecked: 'Phone',
            whatItDoesNotMean: 'None',
            checkedAt: '2026-11-10',
            isDemo: true,
          },
        ],
      },
    ],
    [
      { name: 'Cement & Structural', kind: 'material' },
      { name: 'Roofing & Doors', kind: 'material' },
    ],
  );

  assert.equal(analytics.dailySignUps.length, 2);
  assert.equal(analytics.dailySignUps[0].count, 2);
  assert.equal(analytics.dailySignUps[1].cumulative, 3);

  const cementCat = analytics.listingsByCategory.find((c) => c.categoryName === 'Cement & Structural');
  assert.ok(cementCat);
  assert.equal(cementCat.activeCount, 1);
  assert.equal(cementCat.pausedCount, 1);
  assert.equal(cementCat.totalCount, 2);

  assert.equal(analytics.verificationDistribution.length, 2);
  assert.equal(analytics.verificationDistribution[0].percentage, 50);
});

test('filterVisibleQuotationsForUser hides competitor supplier quotations from other suppliers', () => {
  const rfq = { buyerUserId: 'u-buyer-1' };
  const quotes: SupplierQuotation[] = [
    {
      id: 'q1',
      quoteRequestId: 'rfq-1',
      businessId: 'biz-athi-1',
      businessName: 'Athi Timber',
      businessCounty: 'Nairobi',
      verificationSummary: 'Demo',
      productOrService: 'Cement',
      unitPriceKes: 765,
      quantity: 100,
      deliveryCostKes: 4000,
      totalLandedKes: 80500,
      estimatedDeliveryDate: '2026-11-25',
      validUntil: '2026-12-01',
      termsAndConditions: 'COD',
      notes: '',
      status: 'Submitted',
      isDemo: true,
      createdAt: '2026-11-15T10:00:00Z',
    },
    {
      id: 'q2',
      quoteRequestId: 'rfq-1',
      businessId: 'biz-ruiru-2',
      businessName: 'Thika Road Steel',
      businessCounty: 'Kiambu',
      verificationSummary: 'Demo',
      productOrService: 'Cement',
      unitPriceKes: 780,
      quantity: 100,
      deliveryCostKes: 2500,
      totalLandedKes: 80500,
      estimatedDeliveryDate: '2026-11-25',
      validUntil: '2026-12-01',
      termsAndConditions: 'COD',
      notes: '',
      status: 'Submitted',
      isDemo: true,
      createdAt: '2026-11-15T11:00:00Z',
    },
  ];

  // Buyer sees both quotes for comparison
  assert.equal(
    filterVisibleQuotationsForUser('u-buyer-1', ['buyer'], [], rfq, quotes).length,
    2,
  );
  // Supplier 1 sees ONLY biz-athi-1's quote
  const supplier1Visible = filterVisibleQuotationsForUser(
    'u-supplier-1',
    ['supplier'],
    ['biz-athi-1'],
    rfq,
    quotes,
  );
  assert.equal(supplier1Visible.length, 1);
  assert.equal(supplier1Visible[0].businessId, 'biz-athi-1');
});

test('canUserMutateProject, getPortalPathForRole, and salted scrypt password verification work accurately', () => {
  assert.equal(canUserMutateProject('u-buyer-1', ['buyer'], { ownerUserId: 'u-buyer-1' }), true);
  assert.equal(canUserMutateProject('u-partner-1', ['service_partner'], { ownerUserId: 'u-buyer-1' }), false);
  assert.equal(canUserMutateProject('u-admin-1', ['admin'], { ownerUserId: 'u-buyer-1' }), true);

  assert.equal(getPortalPathForRole('admin'), '/jijenge/admin');
  assert.equal(getPortalPathForRole('supplier'), '/jijenge/supplier');
  assert.equal(getPortalPathForRole('buyer'), '/jijenge/buyer');
  assert.equal(getPortalPathForRole('professional'), '/jijenge/pro');
  assert.equal(getPortalPathForRole('service_partner'), '/jijenge/partner');

  const hashed = hashPassword('JijengePass#2026');
  assert.ok(hashed.includes(':'));
  assert.equal(verifyPassword('JijengePass#2026', hashed), true);
  assert.equal(verifyPassword('wrong-password', hashed), false);
  assert.equal(verifyPassword('JijengePass#2026', 'malformed-hash'), false);
});

