import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import {
  calculateLiveProjectBudget,
  calculateQuotationLandedTotal,
  canUserManageBusiness,
  computeAdminAnalytics,
  filterVisibleQuotationsForUser,
  getVerificationExplainer,
  matchRelevantSuppliersForRfq,
} from '../../shared/domain';
import { hashPassword, verifyPassword } from '../middleware/common';
import type {
  AdminOverviewPayload,
  AuditLogEntry,
  BusinessMembership,
  BusinessStorefront,
  Category,
  ConstructionJob,
  ConversationMessage,
  ConversationThread,
  EducationArticle,
  EquipmentListing,
  FeaturedProjectShowcase,
  JobApplication,
  LiveProjectBudgetBreakdown,
  ModerationQueueItem,
  NotificationItem,
  ProductListing,
  ProfessionalProfile,
  ProjectRecord,
  QuoteRequest,
  ServiceEnquiry,
  SimulatedPaymentRecord,
  SupplierQuotation,
  UserAccount,
  UserRole,
  VerificationStatus,
} from '../../shared/types';
import { createSeedState, IMG_CEMENT_STEEL, type DemoDatabaseState } from './seedData';

export interface CreateRepositoryOptions {
  databaseUrl: string | null;
  storeFilePath?: string;
}

export class JijengeRepository {
  readonly adapterMode: 'postgresql' | 'demonstration_adapter';
  private pool: Pool | null = null;
  private state: DemoDatabaseState;
  private readonly storePath: string | null;

  constructor(options: CreateRepositoryOptions) {
    this.storePath = options.storeFilePath ?? path.resolve('/tmp', 'jijenge-demo-store.json');

    if (options.databaseUrl) {
      this.pool = new Pool({ connectionString: options.databaseUrl });
      this.adapterMode = 'postgresql';
    } else {
      this.adapterMode = 'demonstration_adapter';
    }

    this.state = this.loadInitialState();
  }

  private loadInitialState(): DemoDatabaseState {
    if (this.storePath && fs.existsSync(this.storePath)) {
      try {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as DemoDatabaseState;
        if (
          parsed &&
          Array.isArray(parsed.products) &&
          Array.isArray(parsed.users) &&
          parsed.users.every((u) => typeof u.passwordHash === 'string' && u.passwordHash.includes(':'))
        ) {
          return parsed;
        }
      } catch {
        // Ignore corrupt temp file and re-seed cleanly
      }
    }
    const fresh = createSeedState();
    this.persistState(fresh);
    return fresh;
  }

  private persistState(nextState: DemoDatabaseState = this.state) {
    if (!this.storePath) return;
    try {
      fs.writeFileSync(this.storePath, JSON.stringify(nextState, null, 2), 'utf8');
    } catch {
      // Non-fatal in ephemeral containers
    }
  }

  resetToSeed() {
    this.state = createSeedState();
    this.persistState();
  }

  async checkDatabaseConnectivity(): Promise<{ ok: boolean; mode: string; detail: string }> {
    if (this.pool) {
      try {
        await this.pool.query('SELECT 1');
        return { ok: true, mode: 'postgresql', detail: 'PostgreSQL connection active' };
      } catch (err) {
        return {
          ok: false,
          mode: 'postgresql',
          detail: err instanceof Error ? err.message : 'PostgreSQL connection failed',
        };
      }
    }
    return {
      ok: true,
      mode: 'demonstration_adapter',
      detail: 'Explicitly labelled Demonstration Adapter active (no DATABASE_URL configured)',
    };
  }

  // --- Auth & Users ---
  private stripPasswordHash(user: UserAccount & { passwordHash: string }): UserAccount {
    const { passwordHash: _ignored, ...safeUser } = user;
    return safeUser;
  }

  findUserByEmail(email: string): (UserAccount & { passwordHash: string }) | undefined {
    return this.state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  verifyUserCredentials(email: string, password: string): UserAccount | null {
    const found = this.findUserByEmail(email);
    if (!found) return null;
    if (!verifyPassword(password, found.passwordHash)) return null;
    return this.stripPasswordHash(found);
  }

  findUserById(id: string): UserAccount | undefined {
    const found = this.state.users.find((u) => u.id === id);
    if (!found) return undefined;
    return this.stripPasswordHash(found);
  }

  listDemoUsers(): Array<{ id: string; name: string; email: string; activeRole: UserRole; roles: UserRole[] }> {
    return this.state.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      activeRole: u.activeRole,
      roles: u.roles,
    }));
  }

  registerUser(input: {
    name: string;
    email: string;
    phone: string;
    county: string;
    roles: UserRole[];
    password?: string;
    businessName?: string;
    businessCategory?: string;
    trade?: string;
    yearsExperience?: number;
    skillsSummary?: string;
  }): { user: UserAccount; createdBusiness?: BusinessStorefront } {
    const existing = this.findUserByEmail(input.email);
    if (existing) {
      throw new Error('EMAIL_EXISTS');
    }
    const now = new Date().toISOString();
    const userId = `u-${crypto.randomUUID().slice(0, 8)}`;
    const safeRoles = input.roles.filter((r) => r !== 'admin');
    const assignedRoles: UserRole[] = safeRoles.length > 0 ? safeRoles : ['buyer'];
    const newUser = {
      id: userId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      county: input.county,
      roles: assignedRoles,
      activeRole: assignedRoles[0],
      passwordHash: hashPassword(input.password || 'demo1234'),
      consentGivenAt: now,
      createdAt: now,
    };
    this.state.users.push(newUser);

    let createdBusiness: BusinessStorefront | undefined;
    if (input.roles.includes('supplier') || input.roles.includes('service_partner')) {
      const bizName = input.businessName?.trim() || `${input.name} Supplies (Demo)`;
      const bizId = `biz-${crypto.randomUUID().slice(0, 8)}`;
      const slug = `${bizName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${bizId.slice(-4)}`;
      createdBusiness = {
        id: bizId,
        slug,
        name: bizName,
        category: input.businessCategory?.trim() || 'Building Materials',
        description: 'New demonstration business storefront created via onboarding.',
        county: input.county,
        town: input.county,
        workingHours: 'Mon–Sat · 8:00 AM – 5:00 PM',
        deliveryCoverage: [input.county],
        deliveryNotes: 'Delivery options configured in Supplier Dashboard.',
        phoneDisplay: input.phone,
        whatsappOptIn: true,
        verificationChecks: [
          {
            id: `vc-${crypto.randomUUID().slice(0, 6)}`,
            level: 'business_reviewed',
            label: 'Business information submitted (Demo)',
            evidenceChecked: 'Business details submitted during onboarding.',
            whatItDoesNotMean: 'Pending review; not independently vetted.',
            checkedAt: now.slice(0, 10),
            isDemo: true,
          },
        ],
        subscriptionTier: 'Basic',
        responseTimeLabel: 'New storefront (Demo)',
        imageUrl: IMG_CEMENT_STEEL,
        galleryUrls: [IMG_CEMENT_STEEL],
        isDemo: true,
        createdAt: now,
      };
      this.state.businesses.push(createdBusiness);
      this.state.memberships.push({
        id: `mem-${crypto.randomUUID().slice(0, 8)}`,
        businessId: bizId,
        userId,
        permissionRole: 'owner',
        createdAt: now,
      });
      this.state.moderationQueue.unshift({
        id: `mod-${crypto.randomUUID().slice(0, 6)}`,
        targetType: 'business',
        targetId: bizId,
        targetName: bizName,
        reason: 'New business onboarding submitted for review (Demo)',
        status: 'Pending Review',
        submittedAt: now,
      });
    }

    if (input.roles.includes('professional')) {
      const proId = `pro-${crypto.randomUUID().slice(0, 8)}`;
      this.state.professionals.push({
        id: proId,
        slug: `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${proId.slice(-4)}`,
        userId,
        fullName: input.name,
        trade: (input.trade as ProfessionalProfile['trade']) || 'General Contractor',
        headline: input.skillsSummary?.trim() || 'Construction professional profile (Demo)',
        bio: 'Created via Jijenge multi-role onboarding.',
        county: input.county,
        serviceAreas: [input.county],
        yearsExperience: input.yearsExperience ?? 3,
        skills: input.skillsSummary
          ? input.skillsSummary.split(',').map((s) => s.trim()).filter(Boolean)
          : ['Site supervision', 'Material estimation'],
        servicesOffered: ['Site assessment', 'Project execution'],
        availability: 'Available Now',
        hasPortfolio: false,
        portfolioItems: [],
        verificationChecks: [
          {
            id: `pvc-${crypto.randomUUID().slice(0, 6)}`,
            level: 'phone_verified',
            label: 'Contact information confirmed (Demo)',
            evidenceChecked: 'Phone number submitted during onboarding.',
            whatItDoesNotMean: 'Credentials have not yet been independently reviewed.',
            checkedAt: now.slice(0, 10),
            isDemo: true,
          },
        ],
        demoReviews: [],
        imageUrl: '/src/assets/images/pro_site_engineer_1794919201045.jpg',
        isDemo: true,
      });
    }

    this.state.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      actor: input.email,
      action: 'USER_ONBOARDED',
      target: `${input.name} (${input.roles.join(', ')})`,
      category: 'auth',
      detail: `Account registered in ${input.county} with DPA consent recorded`,
      sensitive: false,
      createdAt: now,
    });
    this.persistState();

    const safeUser = this.stripPasswordHash(newUser);
    return { user: safeUser, createdBusiness };
  }

  switchUserActiveRole(userId: string, nextRole: UserRole): UserAccount | null {
    if (nextRole === 'admin') {
      throw new Error('ROLE_ESCALATION_FORBIDDEN');
    }
    const user = this.state.users.find((u) => u.id === userId);
    if (!user) return null;
    if (!user.roles.includes(nextRole)) {
      throw new Error('ROLE_NOT_GRANTED');
    }
    user.activeRole = nextRole;
    this.persistState();
    return this.stripPasswordHash(user);
  }

  // --- Categories & Businesses ---
  listCategories(): Category[] {
    return this.state.categories;
  }

  listBusinesses(): BusinessStorefront[] {
    return this.state.businesses;
  }

  getBusinessBySlug(slug: string): BusinessStorefront | undefined {
    return this.state.businesses.find((b) => b.slug === slug || b.id === slug);
  }

  getMembershipsForUser(userId: string): BusinessMembership[] {
    return this.state.memberships.filter((m) => m.userId === userId);
  }

  getBusinessesOwnedByUser(userId: string): BusinessStorefront[] {
    const bizIds = new Set(this.getMembershipsForUser(userId).map((m) => m.businessId));
    return this.state.businesses.filter((b) => bizIds.has(b.id));
  }

  // --- Products ---
  listProducts(): ProductListing[] {
    return this.state.products;
  }

  listProductsForBusinessOwner(
    userId: string,
    userRoles: UserRole[],
    businessId?: string,
  ): ProductListing[] {
    if (businessId) {
      if (!canUserManageBusiness(userId, userRoles, businessId, this.state.memberships)) {
        throw new Error('FORBIDDEN_BUSINESS');
      }
      return this.state.products.filter((p) => p.businessId === businessId);
    }
    if (userRoles.includes('admin')) {
      return this.state.products;
    }
    const ownedIds = new Set(this.getBusinessesOwnedByUser(userId).map((b) => b.id));
    return this.state.products.filter((p) => ownedIds.has(p.businessId));
  }

  getProductBySlug(slug: string): ProductListing | undefined {
    return this.state.products.find((p) => p.slug === slug || p.id === slug);
  }

  createProduct(
    userId: string,
    userRoles: UserRole[],
    businessId: string,
    payload: {
      name: string;
      categoryId: string;
      description: string;
      indicativePriceKes: number | null;
      unit: ProductListing['unit'];
      availableQuantity: number;
      minOrderQuantity: number;
      county: string;
      town: string;
      deliveryAvailable: boolean;
      deliveryLeadDays: string;
    },
  ): ProductListing {
    if (!canUserManageBusiness(userId, userRoles, businessId, this.state.memberships)) {
      throw new Error('FORBIDDEN_BUSINESS');
    }
    const business = this.state.businesses.find((b) => b.id === businessId);
    const category = this.state.categories.find((c) => c.id === payload.categoryId) ?? this.state.categories[0];
    if (!business) throw new Error('BUSINESS_NOT_FOUND');

    const now = new Date().toISOString();
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const slug = `${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(-4)}`;
    const product: ProductListing = {
      id,
      slug,
      businessId: business.id,
      businessName: business.name,
      businessSlug: business.slug,
      categoryId: category.id,
      categoryName: category.name,
      name: payload.name,
      description: payload.description,
      indicativePriceKes: payload.indicativePriceKes,
      unit: payload.unit,
      availableQuantity: payload.availableQuantity,
      minOrderQuantity: payload.minOrderQuantity,
      county: payload.county,
      town: payload.town,
      deliveryAvailable: payload.deliveryAvailable,
      deliveryLeadDays: payload.deliveryLeadDays,
      availability: payload.availableQuantity > 0 ? 'In Stock' : 'Made to Order',
      verificationStatus: business.verificationChecks[0]?.level ?? 'business_reviewed',
      verificationSummary: business.verificationChecks[0]?.label ?? 'Business information submitted (Demo)',
      specifications: [
        { label: 'Minimum Order', value: `${payload.minOrderQuantity} ${payload.unit}` },
        { label: 'Delivery Lead Time', value: payload.deliveryLeadDays },
      ],
      imageUrl: business.imageUrl || IMG_CEMENT_STEEL,
      galleryUrls: [business.imageUrl || IMG_CEMENT_STEEL],
      updatedAt: now,
      isDemo: true,
    };

    this.state.products.unshift(product);
    this.persistState();
    return product;
  }

  updateProductStatusOrPrice(
    userId: string,
    userRoles: UserRole[],
    productId: string,
    updates: { availability?: ProductListing['availability']; indicativePriceKes?: number | null },
  ): ProductListing {
    const product = this.state.products.find((p) => p.id === productId);
    if (!product) throw new Error('PRODUCT_NOT_FOUND');
    if (!canUserManageBusiness(userId, userRoles, product.businessId, this.state.memberships)) {
      throw new Error('FORBIDDEN_BUSINESS');
    }
    if (updates.availability) product.availability = updates.availability;
    if (updates.indicativePriceKes !== undefined) product.indicativePriceKes = updates.indicativePriceKes;
    product.updatedAt = new Date().toISOString();
    this.persistState();
    return product;
  }

  // --- Professionals & Equipment & Jobs ---
  listProfessionals(): ProfessionalProfile[] {
    return this.state.professionals;
  }

  getProfessionalBySlug(slug: string): ProfessionalProfile | undefined {
    return this.state.professionals.find((p) => p.slug === slug || p.id === slug);
  }

  listEquipment(): EquipmentListing[] {
    return this.state.equipment;
  }

  listJobs(): ConstructionJob[] {
    return this.state.jobs;
  }

  createJob(input: Omit<ConstructionJob, 'id' | 'isDemo' | 'createdAt'>): ConstructionJob {
    const job: ConstructionJob = {
      ...input,
      id: `job-${crypto.randomUUID().slice(0, 8)}`,
      isDemo: true,
      createdAt: new Date().toISOString(),
    };
    this.state.jobs.unshift(job);
    this.persistState();
    return job;
  }

  applyForJob(jobId: string, userId: string, userName: string, phone: string, experienceSummary: string): JobApplication {
    const job = this.state.jobs.find((j) => j.id === jobId);
    if (!job) throw new Error('JOB_NOT_FOUND');
    const app: JobApplication = {
      id: `app-${crypto.randomUUID().slice(0, 8)}`,
      jobId,
      jobTitle: job.title,
      applicantUserId: userId,
      applicantName: userName,
      phone,
      experienceSummary,
      status: 'Submitted (Demo)',
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      userId,
      type: 'job_update',
      title: `Demo Application Recorded: ${job.title}`,
      body: 'Job discovery preview application saved locally (no recruitment fees charged).',
      linkTo: '/jobs',
      read: false,
      createdAt: new Date().toISOString(),
    });
    this.persistState();
    return app;
  }

  // --- Quote Requests (RFQs) & Supplier Quotations (First Vertical Slice) ---
  createQuoteRequest(
    buyerUser: UserAccount,
    input: {
      productId?: string;
      itemNeeded: string;
      categoryName: string;
      quantity: number;
      unit: string;
      county: string;
      town: string;
      requiredDeliveryDate: string;
      deliveryRequired: boolean;
      specifications: string;
      attachmentName?: string;
      contactPreference: QuoteRequest['contactPreference'];
      consentToShareWithMatched: boolean;
      selectedBusinessIds?: string[];
    },
  ): QuoteRequest {
    const matched = matchRelevantSuppliersForRfq(
      this.state.businesses,
      this.state.products,
      input.categoryName,
      input.county,
      input.selectedBusinessIds,
      4,
    );
    const finalMatched = matched.length > 0 ? matched : this.state.businesses.slice(0, 2);

    const now = new Date().toISOString();
    const rfqNumber = 105 + this.state.quoteRequests.length;
    const rfq: QuoteRequest = {
      id: `rfq-${crypto.randomUUID().slice(0, 8)}`,
      referenceCode: `RFQ-2026-${rfqNumber}`,
      buyerUserId: buyerUser.id,
      buyerName: buyerUser.name,
      productId: input.productId,
      itemNeeded: input.itemNeeded,
      categoryName: input.categoryName,
      quantity: input.quantity,
      unit: input.unit,
      county: input.county,
      town: input.town,
      requiredDeliveryDate: input.requiredDeliveryDate,
      deliveryRequired: input.deliveryRequired,
      specifications: input.specifications,
      attachmentName: input.attachmentName,
      contactPreference: input.contactPreference,
      consentToShareWithMatched: input.consentToShareWithMatched,
      matchedBusinessIds: finalMatched.map((b) => b.id),
      matchedBusinessNames: finalMatched.map((b) => b.name),
      status: 'Open',
      createdAt: now,
    };

    this.state.quoteRequests.unshift(rfq);

    // Notify matched business owners
    for (const biz of finalMatched) {
      const owners = this.state.memberships.filter((m) => m.businessId === biz.id);
      for (const member of owners) {
        this.state.notifications.unshift({
          id: `notif-${crypto.randomUUID().slice(0, 6)}`,
          userId: member.userId,
          type: 'enquiry_received',
          title: `New Matched RFQ: ${rfq.referenceCode}`,
          body: `${rfq.quantity} ${rfq.unit} of ${rfq.itemNeeded} needed in ${rfq.town}, ${rfq.county}.`,
          linkTo: '/jijenge/supplier',
          read: false,
          createdAt: now,
        });
      }
    }

    this.state.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      actor: buyerUser.email,
      action: 'QUOTE_REQUEST_CREATED',
      target: rfq.referenceCode,
      category: 'rfq',
      detail: `Matched ${finalMatched.length} supplier(s) in ${rfq.county} for ${rfq.itemNeeded}`,
      sensitive: false,
      createdAt: now,
    });
    this.persistState();
    return rfq;
  }

  listQuoteRequestsForUser(user: UserAccount): QuoteRequest[] {
    if (user.roles.includes('admin')) return this.state.quoteRequests;
    const ownedBizIds = new Set(this.getBusinessesOwnedByUser(user.id).map((b) => b.id));
    return this.state.quoteRequests.filter(
      (rfq) =>
        rfq.buyerUserId === user.id ||
        rfq.matchedBusinessIds.some((bizId) => ownedBizIds.has(bizId)),
    );
  }

  listQuoteRequestsForProvider(userId: string): QuoteRequest[] {
    const ownedBizIds = new Set(this.getBusinessesOwnedByUser(userId).map((b) => b.id));
    return this.state.quoteRequests.filter((rfq) =>
      rfq.matchedBusinessIds.some((bizId) => ownedBizIds.has(bizId)),
    );
  }

  getQuoteRequestById(id: string): QuoteRequest | undefined {
    return this.state.quoteRequests.find((r) => r.id === id || r.referenceCode === id);
  }

  listQuotationsForRequest(quoteRequestId: string): SupplierQuotation[] {
    return this.state.quotations.filter((q) => q.quoteRequestId === quoteRequestId);
  }

  listQuotationsForRequestForUser(user: UserAccount, rfq: QuoteRequest): SupplierQuotation[] {
    const ownedBizIds = this.getBusinessesOwnedByUser(user.id).map((b) => b.id);
    return filterVisibleQuotationsForUser(
      user.id,
      user.roles,
      ownedBizIds,
      rfq,
      this.listQuotationsForRequest(rfq.id),
    );
  }

  listAllQuotations(): SupplierQuotation[] {
    return this.state.quotations;
  }

  submitSupplierQuotation(
    supplierUser: UserAccount,
    quoteRequestId: string,
    input: {
      businessId?: string;
      productOrService: string;
      unitPriceKes: number;
      quantity: number;
      deliveryCostKes: number;
      estimatedDeliveryDate: string;
      validUntil: string;
      termsAndConditions: string;
      notes: string;
    },
  ): SupplierQuotation {
    const rfq = this.getQuoteRequestById(quoteRequestId);
    if (!rfq) throw new Error('RFQ_NOT_FOUND');

    const owned = this.getBusinessesOwnedByUser(supplierUser.id);
    const chosenBusiness = input.businessId
      ? owned.find((b) => b.id === input.businessId)
      : owned[0];
    if (!chosenBusiness && !supplierUser.roles.includes('admin')) {
      throw new Error('FORBIDDEN_BUSINESS');
    }

    const biz = chosenBusiness ?? this.state.businesses[0];
    if (!rfq.matchedBusinessIds.includes(biz.id) && !supplierUser.roles.includes('admin')) {
      throw new Error('FORBIDDEN_RFQ_NOT_MATCHED');
    }

    const totalLandedKes = calculateQuotationLandedTotal(
      input.unitPriceKes,
      input.quantity,
      input.deliveryCostKes,
    );
    const now = new Date().toISOString();

    const quote: SupplierQuotation = {
      id: `quote-${crypto.randomUUID().slice(0, 8)}`,
      quoteRequestId: rfq.id,
      businessId: biz.id,
      businessName: biz.name,
      businessCounty: biz.county,
      verificationSummary: biz.verificationChecks[0]?.label ?? 'Business information submitted (Demo)',
      productOrService: input.productOrService,
      unitPriceKes: input.unitPriceKes,
      quantity: input.quantity,
      deliveryCostKes: input.deliveryCostKes,
      totalLandedKes,
      estimatedDeliveryDate: input.estimatedDeliveryDate,
      validUntil: input.validUntil,
      termsAndConditions: input.termsAndConditions,
      notes: input.notes,
      status: 'Submitted',
      isDemo: true,
      createdAt: now,
    };

    this.state.quotations.unshift(quote);
    if (rfq.status === 'Open') {
      rfq.status = 'Quotes Received';
    }

    this.state.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      userId: rfq.buyerUserId,
      type: 'quote_received',
      title: `New Quotation for ${rfq.referenceCode}`,
      body: `${biz.name} quoted KES ${totalLandedKes.toLocaleString('en-KE')} landed total.`,
      linkTo: '/quotes',
      read: false,
      createdAt: now,
    });

    this.persistState();
    return quote;
  }

  updateQuotationStatus(
    buyerUser: UserAccount,
    quotationId: string,
    status: 'Accepted (Simulated)' | 'Declined',
  ): SupplierQuotation {
    const quote = this.state.quotations.find((q) => q.id === quotationId);
    if (!quote) throw new Error('QUOTATION_NOT_FOUND');
    const rfq = this.getQuoteRequestById(quote.quoteRequestId);
    if (!rfq) throw new Error('RFQ_NOT_FOUND');
    if (rfq.buyerUserId !== buyerUser.id && !buyerUser.roles.includes('admin')) {
      throw new Error('FORBIDDEN_RFQ_OWNER');
    }
    quote.status = status;
    if (status === 'Accepted (Simulated)') {
      rfq.status = 'Accepted (Simulated)';
      const buyerProject = this.state.projects.find((p) => p.ownerUserId === buyerUser.id || p.isDemo);
      if (buyerProject) {
        buyerProject.activityLog.unshift({
          timestamp: new Date().toISOString().slice(0, 10),
          summary: `Accepted quotation from ${quote.businessName} (KES ${quote.totalLandedKes.toLocaleString('en-KE')} landed) — committed in budget tracker.`,
        });
      }
    }
    this.persistState();
    return quote;
  }

  // --- Projects ---
  listProjectsForUser(user: UserAccount): ProjectRecord[] {
    if (user.roles.includes('admin')) return this.state.projects;
    return this.state.projects.filter((p) => p.ownerUserId === user.id || p.isDemo);
  }

  getProjectById(id: string): ProjectRecord | undefined {
    return this.state.projects.find((p) => p.id === id);
  }

  createProject(
    user: UserAccount,
    input: {
      name: string;
      projectType: ProjectRecord['projectType'];
      county: string;
      town: string;
      description: string;
      estimatedBudgetKes: number;
      expectedStartDate: string;
      currentStage: ProjectRecord['currentStage'];
    },
  ): ProjectRecord {
    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      ownerUserId: user.id,
      name: input.name,
      projectType: input.projectType,
      county: input.county,
      town: input.town,
      description: input.description,
      estimatedBudgetKes: input.estimatedBudgetKes,
      plannedExpenditureKes: Math.round(input.estimatedBudgetKes * 0.4),
      actualRecordedKes: 0,
      expectedStartDate: input.expectedStartDate,
      currentStage: input.currentStage,
      adaptableStages: [
        'Planning',
        'Design',
        'Foundation',
        'Structural work',
        'Roofing',
        'Electrical and plumbing',
        'Finishing',
        'Completion',
      ],
      materialRequirements: [
        { item: 'Foundation Cement & Aggregates', quantity: 'To be estimated', status: 'Pending' },
      ],
      connectedProfessionalIds: [],
      quoteRequestIds: [],
      documents: [],
      importantDates: [{ label: 'Target Site Mobilisation', date: input.expectedStartDate }],
      activityLog: [{ timestamp: now.slice(0, 10), summary: `Project "${input.name}" initiated on Jijenge.` }],
      isDemo: false,
      createdAt: now,
    };
    this.state.projects.unshift(project);
    this.persistState();
    return project;
  }

  updateProjectStage(projectId: string, currentStage: ProjectRecord['currentStage']): ProjectRecord {
    const project = this.getProjectById(projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');
    project.currentStage = currentStage;
    project.activityLog.unshift({
      timestamp: new Date().toISOString().slice(0, 10),
      summary: `Stage updated to ${currentStage}.`,
    });
    this.persistState();
    return project;
  }

  getProjectLiveBudget(projectId: string, user: UserAccount): LiveProjectBudgetBreakdown {
    const project = this.getProjectById(projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');

    const buyerRfqs = new Set(
      this.state.quoteRequests
        .filter((r) => r.buyerUserId === project.ownerUserId || r.buyerUserId === user.id)
        .map((r) => r.id),
    );
    const acceptedQuotes = this.state.quotations.filter(
      (q) => q.status === 'Accepted (Simulated)' && buyerRfqs.has(q.quoteRequestId),
    );
    const milestonePayments = this.state.payments.filter(
      (p) =>
        (p.userId === project.ownerUserId || p.userId === user.id) &&
        p.status === 'Confirmed (Simulated)',
    );

    return calculateLiveProjectBudget(project, acceptedQuotes, milestonePayments);
  }

  recordProjectMilestonePayment(
    projectId: string,
    user: UserAccount,
    input: {
      stageName: string;
      milestoneLabel: string;
      amountKes: number;
      method: SimulatedPaymentRecord['method'];
      phoneOrAccount: string;
    },
  ): { project: ProjectRecord; payment: SimulatedPaymentRecord; budget: LiveProjectBudgetBreakdown } {
    const project = this.getProjectById(projectId);
    if (!project) throw new Error('PROJECT_NOT_FOUND');

    const now = new Date().toISOString();
    const serviceChargeKes = Math.round(input.amountKes * 0.015);
    const payment: SimulatedPaymentRecord = {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      idempotencyKey: `milestone-${projectId}-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      referenceCode: `MS-${Date.now().toString().slice(-6)}`,
      purpose: `${project.name} · ${input.stageName}: ${input.milestoneLabel}`,
      amountKes: input.amountKes,
      serviceChargeKes,
      totalKes: input.amountKes + serviceChargeKes,
      method: input.method,
      phoneOrAccount: input.phoneOrAccount,
      status: 'Confirmed (Simulated)',
      providerRef: `DARAJA-MS-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      createdAt: now,
    };

    this.state.payments.unshift(payment);
    project.activityLog.unshift({
      timestamp: now.slice(0, 10),
      summary: `Milestone payment confirmed (Simulated): ${input.milestoneLabel} — KES ${payment.totalKes.toLocaleString('en-KE')}.`,
    });
    this.state.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      userId: user.id,
      type: 'payment_simulation',
      title: `Milestone Recorded: ${input.milestoneLabel}`,
      body: `KES ${payment.totalKes.toLocaleString('en-KE')} added to ${project.name} budget tracker.`,
      linkTo: '/projects',
      read: false,
      createdAt: now,
    });

    this.persistState();
    return {
      project,
      payment,
      budget: this.getProjectLiveBudget(projectId, user),
    };
  }

  // --- Enquiries, Conversations, Notifications, Payments, Editorial, Moderation ---
  createServiceEnquiry(
    sender: UserAccount,
    input: {
      targetType: 'professional' | 'equipment' | 'business';
      targetId: string;
      county: string;
      preferredDate: string;
      scopeDescription: string;
      contactPreference: ServiceEnquiry['contactPreference'];
      consentGiven: boolean;
    },
  ): ServiceEnquiry {
    let targetName = 'Provider (Demo)';
    let targetBusinessId: string | undefined;
    let targetOwnerUserId: string | undefined;
    const recipientUserIds: string[] = [];

    if (input.targetType === 'professional') {
      const pro = this.state.professionals.find((p) => p.id === input.targetId);
      if (pro) {
        targetName = pro.fullName;
        targetOwnerUserId = pro.userId;
        recipientUserIds.push(pro.userId);
      }
    } else if (input.targetType === 'equipment') {
      const eq = this.state.equipment.find((e) => e.id === input.targetId);
      if (eq) {
        targetName = eq.name;
        targetBusinessId = eq.businessId;
        for (const m of this.state.memberships) {
          if (m.businessId === eq.businessId) recipientUserIds.push(m.userId);
        }
      }
    } else {
      const biz = this.state.businesses.find((b) => b.id === input.targetId);
      if (biz) {
        targetName = biz.name;
        targetBusinessId = biz.id;
        for (const m of this.state.memberships) {
          if (m.businessId === biz.id) recipientUserIds.push(m.userId);
        }
      }
    }

    const now = new Date().toISOString();
    const enquiry: ServiceEnquiry = {
      id: `enq-${crypto.randomUUID().slice(0, 8)}`,
      targetType: input.targetType,
      targetId: input.targetId,
      targetName,
      targetBusinessId,
      targetOwnerUserId,
      senderUserId: sender.id,
      senderName: sender.name,
      county: input.county,
      preferredDate: input.preferredDate,
      scopeDescription: input.scopeDescription,
      contactPreference: input.contactPreference,
      consentGiven: input.consentGiven,
      status: 'Sent',
      createdAt: now,
    };
    this.state.enquiries.unshift(enquiry);

    const convId = `conv-${crypto.randomUUID().slice(0, 6)}`;
    this.state.conversations.unshift({
      id: convId,
      subject: `Enquiry · ${targetName}`,
      participantNames: [sender.name, targetName],
      participantUserIds: Array.from(new Set([sender.id, ...recipientUserIds])),
      businessId: targetBusinessId,
      updatedAt: now,
      messages: [
        {
          id: `msg-${crypto.randomUUID().slice(0, 6)}`,
          conversationId: convId,
          senderUserId: sender.id,
          senderName: sender.name,
          senderRoleLabel: sender.activeRole,
          body: `${input.scopeDescription} (County: ${input.county}, Target Date: ${input.preferredDate})`,
          relatedRefLabel: targetName,
          createdAt: now,
        },
      ],
    });
    this.persistState();
    return enquiry;
  }

  listEnquiriesForUser(user: UserAccount): ServiceEnquiry[] {
    if (user.roles.includes('admin')) return this.state.enquiries;
    const ownedBizIds = new Set(this.getBusinessesOwnedByUser(user.id).map((b) => b.id));
    const ownedProIds = new Set(
      this.state.professionals.filter((p) => p.userId === user.id).map((p) => p.id),
    );
    return this.state.enquiries.filter(
      (e) =>
        e.senderUserId === user.id ||
        e.targetOwnerUserId === user.id ||
        (e.targetType === 'professional' && ownedProIds.has(e.targetId)) ||
        (e.targetBusinessId ? ownedBizIds.has(e.targetBusinessId) : false) ||
        (e.targetType === 'business' && ownedBizIds.has(e.targetId)),
    );
  }

  listFeaturedProjects(): FeaturedProjectShowcase[] {
    return this.state.featuredProjects;
  }

  listEducationArticles(): EducationArticle[] {
    return this.state.articles;
  }

  listNotificationsForUser(userId: string): NotificationItem[] {
    return this.state.notifications.filter((n) => n.userId === userId);
  }

  markNotificationRead(userId: string, notificationId: string): NotificationItem | null {
    const item = this.state.notifications.find((n) => n.id === notificationId && n.userId === userId);
    if (!item) return null;
    item.read = true;
    this.persistState();
    return item;
  }

  canUserAccessConversation(user: UserAccount, thread: ConversationThread): boolean {
    if (user.roles.includes('admin')) return true;
    if (thread.participantUserIds?.includes(user.id)) return true;
    if (thread.messages.some((m) => m.senderUserId === user.id)) return true;
    if (thread.businessId && canUserManageBusiness(user.id, user.roles, thread.businessId, this.state.memberships)) {
      return true;
    }
    return false;
  }

  listConversationsForUser(user: UserAccount): ConversationThread[] {
    return this.state.conversations.filter((thread) => this.canUserAccessConversation(user, thread));
  }

  addMessageToConversation(
    conversationId: string,
    sender: UserAccount,
    input: { body: string; relatedRefLabel?: string; attachmentName?: string },
  ): ConversationMessage {
    const thread = this.state.conversations.find((c) => c.id === conversationId);
    if (!thread) throw new Error('CONVERSATION_NOT_FOUND');
    if (!this.canUserAccessConversation(sender, thread)) {
      throw new Error('FORBIDDEN_CONVERSATION');
    }
    const now = new Date().toISOString();
    const message: ConversationMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 6)}`,
      conversationId,
      senderUserId: sender.id,
      senderName: sender.name,
      senderRoleLabel: sender.activeRole,
      body: input.body,
      relatedRefLabel: input.relatedRefLabel,
      attachmentName: input.attachmentName,
      createdAt: now,
    };
    thread.messages.push(message);
    thread.updatedAt = now;
    this.persistState();
    return message;
  }

  findPaymentByIdempotencyKey(key: string): SimulatedPaymentRecord | undefined {
    return this.state.payments.find((p) => p.idempotencyKey === key);
  }

  saveSimulatedPayment(record: SimulatedPaymentRecord) {
    this.state.payments.unshift(record);
    this.state.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      userId: record.userId,
      type: 'payment_simulation',
      title: `Payment Simulation: ${record.referenceCode}`,
      body: `${record.method} · KES ${record.totalKes.toLocaleString('en-KE')} (${record.status}).`,
      linkTo: '/payments',
      read: false,
      createdAt: record.createdAt,
    });
    this.persistState();
  }

  updatePaymentStatusByRef(referenceCode: string, status: SimulatedPaymentRecord['status']): SimulatedPaymentRecord | null {
    const rec = this.state.payments.find((p) => p.referenceCode === referenceCode || p.id === referenceCode);
    if (!rec) return null;
    rec.status = status;
    this.persistState();
    return rec;
  }

  listPaymentsForUser(userId: string): SimulatedPaymentRecord[] {
    return this.state.payments.filter((p) => p.userId === userId);
  }

  selectBusinessSubscription(userId: string, tier: 'Basic' | 'Growth' | 'Professional'): BusinessStorefront | null {
    const owned = this.getBusinessesOwnedByUser(userId);
    const biz = owned[0];
    if (!biz) return null;
    biz.subscriptionTier = tier;
    this.persistState();
    return biz;
  }

  listModerationQueue(): ModerationQueueItem[] {
    return this.state.moderationQueue;
  }

  addModerationReport(item: Omit<ModerationQueueItem, 'id' | 'status' | 'submittedAt'>): ModerationQueueItem {
    const created: ModerationQueueItem = {
      ...item,
      id: `mod-${crypto.randomUUID().slice(0, 6)}`,
      status: 'Pending Review',
      submittedAt: new Date().toISOString(),
    };
    this.state.moderationQueue.unshift(created);
    this.persistState();
    return created;
  }

  decideModerationItem(
    adminEmail: string,
    id: string,
    decision: 'Approved' | 'Flagged / Paused',
  ): ModerationQueueItem | null {
    const item = this.state.moderationQueue.find((m) => m.id === id);
    if (!item) return null;
    const previousStatus = item.status;
    item.status = decision;
    this.state.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      actor: adminEmail,
      action: `MODERATION_${decision.toUpperCase().replace(/[^A-Z]+/g, '_')}`,
      target: item.targetName,
      category: 'moderation',
      detail: `Moderation queue item (${item.targetType}) transitioned from ${previousStatus} to ${decision}`,
      sensitive: true,
      createdAt: new Date().toISOString(),
    });
    this.persistState();
    return item;
  }

  listAuditLogs(): AuditLogEntry[] {
    return this.state.auditLogs.slice(0, 100);
  }

  // --- Access Control & Admin Portal Governance ---
  canUserAccessProject(userId: string, roles: UserRole[], project: ProjectRecord): boolean {
    return project.ownerUserId === userId || project.isDemo || roles.includes('admin');
  }

  canUserViewQuoteRequest(userId: string, roles: UserRole[], rfq: QuoteRequest): boolean {
    if (roles.includes('admin') || rfq.buyerUserId === userId) return true;
    const ownedBizIds = new Set(this.getBusinessesOwnedByUser(userId).map((b) => b.id));
    return rfq.matchedBusinessIds.some((bizId) => ownedBizIds.has(bizId));
  }

  getAdminOverview(): AdminOverviewPayload {
    const safeUsers: UserAccount[] = this.state.users.map((u) => this.stripPasswordHash(u));
    const quoteCounts = new Map<string, number>();
    for (const q of this.state.quotations) {
      quoteCounts.set(q.quoteRequestId, (quoteCounts.get(q.quoteRequestId) ?? 0) + 1);
    }
    const confirmedPaymentsVolumeKes = this.state.payments
      .filter((p) => p.status === 'Confirmed (Simulated)')
      .reduce((sum, p) => sum + p.totalKes, 0);

    return {
      metrics: {
        totalUsers: safeUsers.length,
        totalBusinesses: this.state.businesses.length,
        totalProducts: this.state.products.length,
        pausedProducts: this.state.products.filter((p) => p.availability === 'Paused').length,
        totalProfessionals: this.state.professionals.length,
        totalEquipment: this.state.equipment.length,
        totalJobs: this.state.jobs.length,
        totalProjects: this.state.projects.length,
        totalQuoteRequests: this.state.quoteRequests.length,
        totalQuotations: this.state.quotations.length,
        pendingModerationCount: this.state.moderationQueue.filter((m) => m.status === 'Pending Review').length,
        confirmedPaymentsVolumeKes,
      },
      securityStatus: {
        rbacEnforced: true,
        hmacTokenExpiryHours: 24,
        rateLimitingActive: true,
        privacyConsentEnforced: true,
        paymentWebhookSigned: true,
      },
      analytics: computeAdminAnalytics(
        safeUsers,
        this.state.products,
        this.state.businesses,
        this.state.categories,
      ),
      users: safeUsers,
      businesses: this.state.businesses,
      products: this.state.products,
      quoteRequests: this.state.quoteRequests.map((rfq) => ({
        ...rfq,
        quotationsCount: quoteCounts.get(rfq.id) ?? 0,
      })),
      moderationQueue: this.state.moderationQueue,
      auditLogs: this.listAuditLogs(),
    };
  }

  adminUpdateProductStatus(
    adminEmail: string,
    productId: string,
    availability: ProductListing['availability'],
  ): ProductListing | null {
    const product = this.state.products.find((p) => p.id === productId);
    if (!product) return null;
    const previousStatus = product.availability;
    product.availability = availability;
    product.updatedAt = new Date().toISOString();
    this.state.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      actor: adminEmail,
      action: `ADMIN_PRODUCT_${availability.toUpperCase().replace(/\s+/g, '_')}`,
      target: product.name,
      category: 'listing',
      detail: `Product availability changed from ${previousStatus} to ${availability} (${product.businessName})`,
      sensitive: true,
      createdAt: new Date().toISOString(),
    });
    this.persistState();
    return product;
  }

  adminUpdateBusinessVerification(
    adminEmail: string,
    businessId: string,
    level: VerificationStatus,
    note?: string,
  ): BusinessStorefront | null {
    const biz = this.state.businesses.find((b) => b.id === businessId);
    if (!biz) return null;
    const previousLevel = biz.verificationChecks[0]?.level ?? 'demo_profile';
    const explainer = getVerificationExplainer(level);
    const now = new Date().toISOString();
    const check = {
      id: `vc-${crypto.randomUUID().slice(0, 6)}`,
      level,
      label: explainer.label,
      evidenceChecked: note?.trim() ? `${explainer.evidenceChecked} (${note.trim()})` : explainer.evidenceChecked,
      whatItDoesNotMean: explainer.whatItDoesNotMean,
      checkedAt: now.slice(0, 10),
      isDemo: true,
    };
    biz.verificationChecks = [check, ...biz.verificationChecks.filter((v) => v.level !== level)];
    for (const prod of this.state.products) {
      if (prod.businessId === biz.id) {
        prod.verificationStatus = level;
        prod.verificationSummary = explainer.label;
      }
    }
    this.state.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      actor: adminEmail,
      action: `ADMIN_VERIFY_${level.toUpperCase()}`,
      target: biz.name,
      category: 'verification',
      detail: `Verification tier updated from ${previousLevel} to ${level}${note?.trim() ? ` — ${note.trim()}` : ''}`,
      sensitive: true,
      createdAt: now,
    });
    this.persistState();
    return biz;
  }
}
