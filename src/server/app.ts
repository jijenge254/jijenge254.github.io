import express from 'express';
import {
  AdminBusinessVerificationSchema,
  AdminProductStatusSchema,
  CreateJobSchema,
  CreateProductSchema,
  CreateProjectSchema,
  CreateQuoteRequestSchema,
  CreateServiceEnquirySchema,
  JobApplicationSchema,
  LoginSchema,
  PaymentSimulationSchema,
  RecordProjectMilestonePaymentSchema,
  RegisterOnboardingSchema,
  ReportListingSchema,
  SendMessageSchema,
  SubmitQuotationSchema,
  UpdateProjectStageSchema,
} from '../shared/schemas';
import {
  buildPredictiveSearchSuggestions,
  canUserManageBusiness,
  canUserMutateProject,
  filterAndSortProducts,
  filterProfessionals,
  rankQuotationsForComparison,
} from '../shared/domain';
import type { ProjectStageName, UserRole } from '../shared/types';
import { loadConfig, type ServerConfig } from './config/env';
import { JijengeRepository } from './db/repository';
import {
  createAuthResolver,
  createRateLimiter,
  errorHandlerMiddleware,
  requestIdMiddleware,
  requestLoggerMiddleware,
  requireAuth,
  requireRole,
  securityHeadersMiddleware,
  signSessionToken,
  validateBody,
  type RequestWithAuth,
} from './middleware/common';
import {
  DarajaDemoPaymentAdapter,
  DemoWhatsAppHandoffLogger,
} from './services/integrations';
import { ProfessionalRecommendationService } from './services/recommendationService';

export interface AppContext {
  app: express.Express;
  repo: JijengeRepository;
  config: ServerConfig;
}

export function createApp(customOptions?: { storeFilePath?: string }): AppContext {
  const config = loadConfig();
  const repo = new JijengeRepository({
    databaseUrl: config.databaseUrl,
    storeFilePath: customOptions?.storeFilePath,
  });
  const paymentGateway = new DarajaDemoPaymentAdapter(config.mpesaCallbackSecret);
  const whatsappLogger = new DemoWhatsAppHandoffLogger();
  const recommendationService = new ProfessionalRecommendationService(repo);

  const app = express();
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);
  app.use(createAuthResolver(config.sessionSecret));
  const authRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });

  const api = express.Router();

  const ok = <T>(req: RequestWithAuth, res: express.Response, data: T, message = 'Request completed successfully', status = 200) => {
    res.status(status).json({
      success: true,
      data,
      message,
      meta: {
        requestId: req.requestId,
        adapterMode: repo.adapterMode,
      },
    });
  };

  // 1. Health Check
  api.get('/health', async (req: RequestWithAuth, res) => {
    const db = await repo.checkDatabaseConnectivity();
    ok(req, res, {
      status: db.ok ? 'healthy' : 'degraded',
      environment: config.env,
      database: db,
      paymentAdapter: paymentGateway.providerLabel,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Authentication & Onboarding
  api.get('/auth/demo-accounts', (req: RequestWithAuth, res) => {
    ok(req, res, { accounts: repo.listDemoUsers() });
  });

  api.post('/auth/login', authRateLimiter, validateBody(LoginSchema), (req: RequestWithAuth, res) => {
    const { email, password } = req.body as { email: string; password: string };
    const safeUser = repo.verifyUserCredentials(email, password);
    if (!safeUser) {
      res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
        requestId: req.requestId,
      });
      return;
    }
    const token = signSessionToken(
      {
        userId: safeUser.id,
        email: safeUser.email,
        name: safeUser.name,
        roles: safeUser.roles,
        activeRole: safeUser.activeRole,
      },
      config.sessionSecret,
    );
    ok(req, res, { user: safeUser, token, ownedBusinesses: repo.getBusinessesOwnedByUser(safeUser.id) }, 'Signed in successfully');
  });

  api.post('/auth/register', authRateLimiter, validateBody(RegisterOnboardingSchema), (req: RequestWithAuth, res) => {
    try {
      const { user, createdBusiness } = repo.registerUser(req.body);
      const token = signSessionToken(
        {
          userId: user.id,
          email: user.email,
          name: user.name,
          roles: user.roles,
          activeRole: user.activeRole,
        },
        config.sessionSecret,
      );
      ok(
        req,
        res,
        { user, token, createdBusiness, ownedBusinesses: repo.getBusinessesOwnedByUser(user.id) },
        'Account onboarding completed',
        201,
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        res.status(409).json({
          success: false,
          code: 'EMAIL_EXISTS',
          message: 'An account with this email already exists. Please sign in instead.',
          requestId: req.requestId,
        });
        return;
      }
      throw err;
    }
  });

  api.get('/auth/me', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'SESSION_EXPIRED', message: 'User session no longer valid.' });
      return;
    }
    ok(req, res, { user, ownedBusinesses: repo.getBusinessesOwnedByUser(user.id) });
  });

  api.post('/auth/switch-role', requireAuth, (req: RequestWithAuth, res) => {
    const role = req.body?.role as UserRole;
    if (!['buyer', 'supplier', 'professional', 'service_partner'].includes(role)) {
      res.status(400).json({ success: false, code: 'INVALID_ROLE', message: 'Invalid role selected.' });
      return;
    }
    try {
      const updated = repo.switchUserActiveRole(req.authUser!.userId, role);
      if (!updated) {
        res.status(404).json({ success: false, code: 'USER_NOT_FOUND', message: 'Account not found.' });
        return;
      }
      const token = signSessionToken(
        {
          userId: updated.id,
          email: updated.email,
          name: updated.name,
          roles: updated.roles,
          activeRole: updated.activeRole,
        },
        config.sessionSecret,
      );
      ok(req, res, { user: updated, token, ownedBusinesses: repo.getBusinessesOwnedByUser(updated.id) });
    } catch (err) {
      if (err instanceof Error && (err.message === 'ROLE_NOT_GRANTED' || err.message === 'ROLE_ESCALATION_FORBIDDEN')) {
        res.status(403).json({
          success: false,
          code: err.message,
          message: 'Your account does not hold permission for that workspace role.',
        });
        return;
      }
      throw err;
    }
  });

  // 3. Categories, Products & Businesses
  api.get('/categories', (req: RequestWithAuth, res) => {
    ok(req, res, repo.listCategories());
  });

  api.get('/search/suggestions', (req: RequestWithAuth, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const rawLimit = Number(req.query.limit ?? 7);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, Math.round(rawLimit)), 15) : 7;
    const suggestions = buildPredictiveSearchSuggestions(q, repo.listProducts(), repo.listCategories(), limit);
    const popularTerms = suggestions.filter((s) => s.kind === 'popular').map((s) => s.label);
    ok(req, res, {
      query: q,
      suggestions,
      popularTerms,
    });
  });

  api.get('/products', (req: RequestWithAuth, res) => {
    const items = filterAndSortProducts(repo.listProducts(), {
      query: req.query.q as string | undefined,
      category: req.query.category as string | undefined,
      county: req.query.county as string | undefined,
      deliveryOnly: req.query.deliveryOnly === 'true',
      inStockOnly: req.query.inStockOnly === 'true',
      verification: req.query.verification as string | undefined,
      sortBy: (req.query.sortBy as 'featured' | 'price_asc' | 'price_desc' | 'newest') ?? 'featured',
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    });
    ok(req, res, items);
  });

  api.get('/products/:slug', (req: RequestWithAuth, res) => {
    const product = repo.getProductBySlug(req.params.slug);
    if (!product) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Product listing not found.' });
      return;
    }
    const business = repo.listBusinesses().find((b) => b.id === product.businessId);
    const related = repo
      .listProducts()
      .filter((p) => p.id !== product.id && (p.categoryId === product.categoryId || p.county === product.county))
      .slice(0, 3);
    ok(req, res, { product, business, related });
  });

  api.post(
    '/products',
    requireRole(['supplier', 'admin']),
    validateBody(CreateProductSchema),
    (req: RequestWithAuth, res) => {
      const owned = repo.getBusinessesOwnedByUser(req.authUser!.userId);
      const targetBizId = (req.body.businessId as string | undefined) ?? owned[0]?.id;
      if (!targetBizId) {
        res.status(403).json({
          success: false,
          code: 'NO_BUSINESS_ACCOUNT',
          message: 'No supplier business membership found for this account.',
        });
        return;
      }
      try {
        const created = repo.createProduct(req.authUser!.userId, req.authUser!.roles, targetBizId, req.body);
        ok(req, res, created, 'Product listing published', 201);
      } catch (err) {
        if (err instanceof Error && err.message === 'FORBIDDEN_BUSINESS') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_BUSINESS',
            message: 'You do not have permission to manage listings for that business.',
          });
          return;
        }
        throw err;
      }
    },
  );

  api.patch('/products/:id', requireRole(['supplier', 'admin']), (req: RequestWithAuth, res) => {
    try {
      const updated = repo.updateProductStatusOrPrice(
        req.authUser!.userId,
        req.authUser!.roles,
        req.params.id,
        req.body,
      );
      ok(req, res, updated, 'Listing updated');
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_BUSINESS') {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_BUSINESS',
          message: 'You cannot modify another supplier’s product listing.',
        });
        return;
      }
      if (err instanceof Error && err.message === 'PRODUCT_NOT_FOUND') {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Product not found.' });
        return;
      }
      throw err;
    }
  });

  api.get('/businesses', (req: RequestWithAuth, res) => {
    ok(req, res, repo.listBusinesses());
  });

  api.get('/businesses/:slug', (req: RequestWithAuth, res) => {
    const business = repo.getBusinessBySlug(req.params.slug);
    if (!business) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Business storefront not found.' });
      return;
    }
    const products = repo.listProducts().filter((p) => p.businessId === business.id && p.availability !== 'Paused');
    const equipment = repo.listEquipment().filter((e) => e.businessId === business.id);
    ok(req, res, { business, products, equipment });
  });

  // 4. Professionals, Equipment, Jobs
  api.get('/professionals', (req: RequestWithAuth, res) => {
    const items = filterProfessionals(repo.listProfessionals(), {
      query: req.query.q as string | undefined,
      trade: req.query.trade as string | undefined,
      county: req.query.county as string | undefined,
      availability: req.query.availability as string | undefined,
      minYears: req.query.minYears ? Number(req.query.minYears) : undefined,
      hasPortfolioOnly: req.query.hasPortfolioOnly === 'true',
      verification: req.query.verification as string | undefined,
    });
    ok(req, res, items);
  });

  api.get('/professionals/recommendations', (req: RequestWithAuth, res) => {
    const stage = (req.query.stage as ProjectStageName) || 'Foundation';
    const county = (req.query.county as string) || 'Nairobi';
    const result = recommendationService.suggestForStage(stage, county);
    ok(req, res, result);
  });

  api.get('/professionals/:slug', (req: RequestWithAuth, res) => {
    const pro = repo.getProfessionalBySlug(req.params.slug);
    if (!pro) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Professional profile not found.' });
      return;
    }
    ok(req, res, pro);
  });

  api.get('/equipment', (req: RequestWithAuth, res) => {
    const category = req.query.category as string | undefined;
    const county = req.query.county as string | undefined;
    const list = repo.listEquipment().filter((item) => {
      if (category && category !== 'All' && item.category !== category) return false;
      if (county && county !== 'All Counties' && item.county !== county) return false;
      return true;
    });
    ok(req, res, list);
  });

  api.get('/jobs', (req: RequestWithAuth, res) => {
    const category = req.query.category as string | undefined;
    const county = req.query.county as string | undefined;
    const list = repo.listJobs().filter((j) => {
      if (category && category !== 'All' && j.category !== category) return false;
      if (county && county !== 'All Counties' && j.county !== county) return false;
      return true;
    });
    ok(req, res, list);
  });

  api.post('/jobs', requireAuth, validateBody(CreateJobSchema), (req: RequestWithAuth, res) => {
    const created = repo.createJob({
      ...req.body,
      employerName: `${req.authUser!.name} (Demo Notice)`,
    });
    ok(req, res, created, 'Job opportunity preview posted', 201);
  });

  api.post('/jobs/:id/apply', requireAuth, validateBody(JobApplicationSchema), (req: RequestWithAuth, res) => {
    try {
      const appRecord = repo.applyForJob(
        req.params.id,
        req.authUser!.userId,
        req.authUser!.name,
        req.body.phone,
        req.body.experienceSummary,
      );
      ok(req, res, appRecord, 'Demo application submitted', 201);
    } catch {
      res.status(404).json({ success: false, code: 'JOB_NOT_FOUND', message: 'Job listing not found.' });
    }
  });

  // 5. Quote Requests (RFQs) & Supplier Quotations (End-to-End Vertical Slice)
  api.post('/quote-requests', requireAuth, validateBody(CreateQuoteRequestSchema), (req: RequestWithAuth, res) => {
    const buyer = repo.findUserById(req.authUser!.userId);
    if (!buyer) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const created = repo.createQuoteRequest(buyer, req.body);
    ok(req, res, created, `Quote request ${created.referenceCode} sent to matched providers`, 201);
  });

  // Provider-Isolated Storefront & Inventory Endpoints ("Uber driver" tenant boundary)
  api.get('/provider/businesses', requireRole(['supplier', 'service_partner', 'admin']), (req: RequestWithAuth, res) => {
    const businesses = req.authUser!.roles.includes('admin')
      ? repo.listBusinesses()
      : repo.getBusinessesOwnedByUser(req.authUser!.userId);
    ok(req, res, businesses);
  });

  api.get('/provider/businesses/:id', requireRole(['supplier', 'service_partner', 'admin']), (req: RequestWithAuth, res) => {
    const business = repo.getBusinessBySlug(req.params.id);
    if (!business) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Business storefront not found.' });
      return;
    }
    const memberships = repo.getMembershipsForUser(req.authUser!.userId);
    if (!canUserManageBusiness(req.authUser!.userId, req.authUser!.roles, business.id, memberships)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_BUSINESS',
        message: 'Access restricted. Suppliers cannot view or manage another supplier’s private workspace.',
      });
      return;
    }
    const products = repo.listProductsForBusinessOwner(req.authUser!.userId, req.authUser!.roles, business.id);
    ok(req, res, { business, products });
  });

  api.get('/provider/products', requireRole(['supplier', 'service_partner', 'admin']), (req: RequestWithAuth, res) => {
    const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : undefined;
    try {
      const items = repo.listProductsForBusinessOwner(req.authUser!.userId, req.authUser!.roles, businessId);
      ok(req, res, items);
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_BUSINESS') {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_BUSINESS',
          message: 'You cannot inspect another supplier’s private catalogue.',
        });
        return;
      }
      throw err;
    }
  });

  api.get('/quote-requests', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const requests = repo.listQuoteRequestsForUser(user);
    const enriched = requests.map((rfq) => ({
      ...rfq,
      quotations: rankQuotationsForComparison(repo.listQuotationsForRequestForUser(user, rfq)),
    }));
    ok(req, res, enriched);
  });

  api.get('/provider/quote-requests', requireRole(['supplier', 'service_partner', 'admin']), (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const requests = user.roles.includes('admin')
      ? repo.listQuoteRequestsForUser(user)
      : repo.listQuoteRequestsForProvider(user.id);
    const enriched = requests.map((rfq) => ({
      ...rfq,
      quotations: repo.listQuotationsForRequestForUser(user, rfq),
    }));
    ok(req, res, enriched);
  });

  api.get('/quote-requests/:id/quotes', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const rfq = repo.getQuoteRequestById(req.params.id);
    if (!rfq) {
      res.status(404).json({ success: false, code: 'RFQ_NOT_FOUND', message: 'Quote request not found.' });
      return;
    }
    if (!repo.canUserViewQuoteRequest(user.id, user.roles, rfq)) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'You are not authorised to view quotations for this request.',
      });
      return;
    }
    const quotes = rankQuotationsForComparison(repo.listQuotationsForRequestForUser(user, rfq));
    ok(req, res, { quoteRequest: rfq, quotations: quotes });
  });

  api.post(
    '/quote-requests/:id/quotes',
    requireRole(['supplier', 'service_partner', 'admin']),
    validateBody(SubmitQuotationSchema),
    (req: RequestWithAuth, res) => {
      const supplier = repo.findUserById(req.authUser!.userId);
      if (!supplier) {
        res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
        return;
      }
      try {
        const quote = repo.submitSupplierQuotation(supplier, req.params.id, req.body);
        ok(req, res, quote, 'Supplier quotation submitted', 201);
      } catch (err) {
        if (err instanceof Error && err.message === 'RFQ_NOT_FOUND') {
          res.status(404).json({ success: false, code: 'RFQ_NOT_FOUND', message: 'Quote request not found.' });
          return;
        }
        if (err instanceof Error && err.message === 'FORBIDDEN_BUSINESS') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_BUSINESS',
            message: 'You are not authorised to quote on behalf of this business.',
          });
          return;
        }
        if (err instanceof Error && err.message === 'FORBIDDEN_RFQ_NOT_MATCHED') {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN_RFQ_NOT_MATCHED',
            message: 'Your business was not matched to this RFQ and cannot submit a quotation.',
          });
          return;
        }
        throw err;
      }
    },
  );

  api.patch('/quotations/:id/status', requireAuth, (req: RequestWithAuth, res) => {
    const buyer = repo.findUserById(req.authUser!.userId);
    if (!buyer) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const status = req.body?.status as 'Accepted (Simulated)' | 'Declined';
    if (status !== 'Accepted (Simulated)' && status !== 'Declined') {
      res.status(400).json({ success: false, code: 'INVALID_STATUS', message: 'Invalid quotation status.' });
      return;
    }
    try {
      const updated = repo.updateQuotationStatus(buyer, req.params.id, status);
      ok(req, res, updated, `Quotation marked as ${status}`);
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_RFQ_OWNER') {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_RFQ_OWNER',
          message: 'Only the requesting buyer can accept or decline this quotation.',
        });
        return;
      }
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Quotation not found.' });
    }
  });

  // 6. Projects
  api.get('/projects', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    ok(req, res, repo.listProjectsForUser(user));
  });

  api.get('/projects/:id', requireAuth, (req: RequestWithAuth, res) => {
    const project = repo.getProjectById(req.params.id);
    if (!project) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Project not found.' });
      return;
    }
    if (!repo.canUserAccessProject(req.authUser!.userId, req.authUser!.roles, project)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You do not have access to this project.' });
      return;
    }
    ok(req, res, project);
  });

  api.post('/projects', requireAuth, validateBody(CreateProjectSchema), (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const created = repo.createProject(user, req.body);
    ok(req, res, created, 'Project workspace created', 201);
  });

  api.patch('/projects/:id/stage', requireAuth, validateBody(UpdateProjectStageSchema), (req: RequestWithAuth, res) => {
    const project = repo.getProjectById(req.params.id);
    if (!project) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Project not found.' });
      return;
    }
    if (!canUserMutateProject(req.authUser!.userId, req.authUser!.roles, project)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Only the project owner can update stages.' });
      return;
    }
    const updated = repo.updateProjectStage(req.params.id, req.body.currentStage);
    ok(req, res, updated, 'Project stage updated');
  });

  api.get('/projects/:id/budget', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const project = repo.getProjectById(req.params.id);
    if (!project) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Project not found.' });
      return;
    }
    if (!repo.canUserAccessProject(user.id, user.roles, project)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You do not have access to this project budget.' });
      return;
    }
    const budget = repo.getProjectLiveBudget(req.params.id, user);
    ok(req, res, budget);
  });

  api.post(
    '/projects/:id/milestones/pay',
    requireAuth,
    validateBody(RecordProjectMilestonePaymentSchema),
    (req: RequestWithAuth, res) => {
      const user = repo.findUserById(req.authUser!.userId);
      if (!user) {
        res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
        return;
      }
      const project = repo.getProjectById(req.params.id);
      if (!project) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Project not found.' });
        return;
      }
      if (!canUserMutateProject(user.id, user.roles, project)) {
        res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Only the project owner can record payouts.' });
        return;
      }
      const result = repo.recordProjectMilestonePayment(req.params.id, user, req.body);
      ok(req, res, result, 'Milestone payment recorded (Simulated)', 201);
    },
  );

  api.get('/projects/:id/recommended-professionals', requireAuth, (req: RequestWithAuth, res) => {
    const project = repo.getProjectById(req.params.id);
    if (!project) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Project not found.' });
      return;
    }
    if (!repo.canUserAccessProject(req.authUser!.userId, req.authUser!.roles, project)) {
      res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You do not have access to this project.' });
      return;
    }
    const stageOverride = req.query.stage as ProjectStageName | undefined;
    const result = recommendationService.suggestForProject(project, stageOverride);
    ok(req, res, result);
  });

  // 7. Service / Equipment Enquiries & WhatsApp Handoff Logging
  api.post('/enquiries', requireAuth, validateBody(CreateServiceEnquirySchema), (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    const created = repo.createServiceEnquiry(user, req.body);
    const handoff =
      req.body.contactPreference === 'WhatsApp Handoff'
        ? whatsappLogger.logHandoffEvent({
            userId: user.id,
            businessId: req.body.targetId,
            reference: created.id,
          })
        : null;
    ok(req, res, { enquiry: created, handoff }, 'Enquiry submitted', 201);
  });

  api.get('/enquiries', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    ok(req, res, repo.listEnquiriesForUser(user));
  });

  // 8. Public Editorial & Showcase
  api.get('/featured-projects', (req: RequestWithAuth, res) => {
    ok(req, res, repo.listFeaturedProjects());
  });

  api.get('/education', (req: RequestWithAuth, res) => {
    ok(req, res, repo.listEducationArticles());
  });

  // 9. Notifications & Conversations
  api.get('/notifications', requireAuth, (req: RequestWithAuth, res) => {
    ok(req, res, repo.listNotificationsForUser(req.authUser!.userId));
  });

  api.patch('/notifications/:id/read', requireAuth, (req: RequestWithAuth, res) => {
    const updated = repo.markNotificationRead(req.authUser!.userId, req.params.id);
    if (!updated) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Notification not found.' });
      return;
    }
    ok(req, res, updated);
  });

  api.get('/conversations', requireAuth, (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    ok(req, res, repo.listConversationsForUser(user));
  });

  api.post('/conversations/:id/messages', requireAuth, validateBody(SendMessageSchema), (req: RequestWithAuth, res) => {
    const user = repo.findUserById(req.authUser!.userId);
    if (!user) {
      res.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Account not found.' });
      return;
    }
    try {
      const msg = repo.addMessageToConversation(req.params.id, user, req.body);
      ok(req, res, msg, 'Message sent', 201);
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_CONVERSATION') {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_CONVERSATION',
          message: 'You are not a participant in this conversation.',
        });
        return;
      }
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Conversation not found.' });
    }
  });

  // 10. Simulated Payments & Subscriptions (Strictly Demo, Idempotent, Callback Verified)
  api.get('/payments', requireAuth, (req: RequestWithAuth, res) => {
    ok(req, res, {
      adapterLabel: paymentGateway.providerLabel,
      records: repo.listPaymentsForUser(req.authUser!.userId),
    });
  });

  api.post('/payments/simulate', requireAuth, validateBody(PaymentSimulationSchema), async (req: RequestWithAuth, res) => {
    const existing = repo.findPaymentByIdempotencyKey(req.body.idempotencyKey);
    if (existing) {
      ok(req, res, { record: existing, deduplicated: true }, 'Idempotent payment record returned');
      return;
    }
    const initiated = await paymentGateway.initiatePayment({
      ...req.body,
      userId: req.authUser!.userId,
    });
    repo.saveSimulatedPayment(initiated.record);
    ok(
      req,
      res,
      { record: initiated.record, deduplicated: false, adapterLabel: paymentGateway.providerLabel },
      'Simulated payment initiated (No real funds collected)',
      201,
    );
  });

  api.post('/payments/callback', (req: RequestWithAuth, res) => {
    const signature = (req.headers['x-jijenge-callback-signature'] as string) ?? '';
    const valid = paymentGateway.verifyCallbackSignature(JSON.stringify(req.body), signature);
    if (!valid) {
      res.status(401).json({
        success: false,
        code: 'INVALID_CALLBACK_SIGNATURE',
        message: 'Payment webhook signature verification failed.',
      });
      return;
    }
    const { referenceCode, outcome } = req.body as { referenceCode: string; outcome: 'Confirmed (Simulated)' | 'Failed (Simulated)' };
    const updated = repo.updatePaymentStatusByRef(referenceCode, outcome || 'Confirmed (Simulated)');
    if (!updated) {
      res.status(404).json({ success: false, code: 'PAYMENT_NOT_FOUND', message: 'Transaction reference not found.' });
      return;
    }
    ok(req, res, updated, 'Simulated payment callback reconciled');
  });

  api.post('/subscriptions/select', requireRole(['supplier', 'service_partner', 'admin']), (req: RequestWithAuth, res) => {
    const tier = req.body?.tier as 'Basic' | 'Growth' | 'Professional';
    if (!['Basic', 'Growth', 'Professional'].includes(tier)) {
      res.status(400).json({ success: false, code: 'INVALID_TIER', message: 'Choose Basic, Growth, or Professional.' });
      return;
    }
    const biz = repo.selectBusinessSubscription(req.authUser!.userId, tier);
    if (!biz) {
      res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', message: 'No business storefront linked.' });
      return;
    }
    ok(req, res, biz, `Storefront updated to ${tier} plan (Indicative Demo)`);
  });

  // 11. Trust, Reports & Admin Moderation
  api.post('/reports', requireAuth, validateBody(ReportListingSchema), (req: RequestWithAuth, res) => {
    const created = repo.addModerationReport(req.body);
    ok(req, res, created, 'Report submitted to moderation desk', 201);
  });

  api.get('/admin/overview', requireRole(['admin']), (req: RequestWithAuth, res) => {
    ok(req, res, repo.getAdminOverview());
  });

  api.get('/admin/review-queue', requireRole(['admin']), (req: RequestWithAuth, res) => {
    ok(req, res, {
      queue: repo.listModerationQueue(),
      auditLogs: repo.listAuditLogs(),
    });
  });

  api.post('/admin/review-queue/:id/decision', requireRole(['admin']), (req: RequestWithAuth, res) => {
    const decision = req.body?.decision as 'Approved' | 'Flagged / Paused';
    if (decision !== 'Approved' && decision !== 'Flagged / Paused') {
      res.status(400).json({ success: false, code: 'INVALID_DECISION', message: 'Decision must be Approved or Flagged / Paused.' });
      return;
    }
    const updated = repo.decideModerationItem(req.authUser!.email, req.params.id, decision);
    if (!updated) {
      res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Queue item not found.' });
      return;
    }
    ok(req, res, updated, `Review decision recorded: ${decision}`);
  });

  api.patch(
    '/admin/products/:id/status',
    requireRole(['admin']),
    validateBody(AdminProductStatusSchema),
    (req: RequestWithAuth, res) => {
      const updated = repo.adminUpdateProductStatus(req.authUser!.email, req.params.id, req.body.availability);
      if (!updated) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Product listing not found.' });
        return;
      }
      ok(req, res, updated, `Product listing status updated to ${updated.availability}`);
    },
  );

  api.patch(
    '/admin/businesses/:id/verification',
    requireRole(['admin']),
    validateBody(AdminBusinessVerificationSchema),
    (req: RequestWithAuth, res) => {
      const updated = repo.adminUpdateBusinessVerification(
        req.authUser!.email,
        req.params.id,
        req.body.level,
        req.body.note,
      );
      if (!updated) {
        res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Business storefront not found.' });
        return;
      }
      ok(req, res, updated, 'Business verification badge updated');
    },
  );

  // Unknown API route handler
  api.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: 'ENDPOINT_NOT_FOUND',
      message: 'API endpoint not found.',
    });
  });

  app.use('/api/v1', api);
  app.use(errorHandlerMiddleware);

  return { app, repo, config };
}
