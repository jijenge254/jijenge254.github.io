export type UserRole = 'buyer' | 'supplier' | 'professional' | 'service_partner' | 'admin';

export type VerificationStatus =
  | 'demo_profile'
  | 'phone_verified'
  | 'identity_reviewed'
  | 'business_reviewed'
  | 'credential_checked'
  | 'reference_checked';

export interface VerificationCheck {
  id: string;
  level: VerificationStatus;
  label: string;
  evidenceChecked: string;
  whatItDoesNotMean: string;
  checkedAt: string;
  isDemo: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    requestId?: string;
    adapterMode?: 'postgresql' | 'demonstration_adapter';
  };
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: string;
  errors?: Array<{ field: string; message: string }>;
  requestId?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  county: string;
  roles: UserRole[];
  activeRole: UserRole;
  consentGivenAt: string;
  createdAt: string;
}

export interface BusinessMembership {
  id: string;
  businessId: string;
  userId: string;
  permissionRole: 'owner' | 'manager' | 'sales_rep';
  createdAt: string;
}

export interface BusinessStorefront {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  county: string;
  town: string;
  workingHours: string;
  deliveryCoverage: string[];
  deliveryNotes: string;
  phoneDisplay: string;
  whatsappOptIn: boolean;
  verificationChecks: VerificationCheck[];
  subscriptionTier: 'Basic' | 'Growth' | 'Professional';
  responseTimeLabel: string;
  imageUrl: string;
  galleryUrls: string[];
  isDemo: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  kind: 'material' | 'professional' | 'equipment' | 'transport' | 'jobs' | 'education';
  description: string;
  itemCountLabel: string;
}

export interface ProductListing {
  id: string;
  slug: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  indicativePriceKes: number | null; // null = Price on Request
  unit: 'Bags' | 'Tonnes' | 'Pieces' | 'Metres' | 'Square metres' | 'Litres' | 'Rolls';
  availableQuantity: number;
  minOrderQuantity: number;
  county: string;
  town: string;
  deliveryAvailable: boolean;
  deliveryLeadDays: string;
  availability: 'In Stock' | 'Low Stock' | 'Made to Order' | 'Paused';
  verificationStatus: VerificationStatus;
  verificationSummary: string;
  specifications: Array<{ label: string; value: string }>;
  imageUrl: string;
  galleryUrls: string[];
  updatedAt: string;
  isDemo: boolean;
}

export interface ProfessionalProfile {
  id: string;
  slug: string;
  userId: string;
  fullName: string;
  trade:
    | 'Mason'
    | 'Electrician'
    | 'Plumber'
    | 'Carpenter'
    | 'Welder'
    | 'Painter'
    | 'Architect'
    | 'Quantity Surveyor'
    | 'Civil Engineer'
    | 'General Contractor';
  headline: string;
  bio: string;
  county: string;
  serviceAreas: string[];
  yearsExperience: number;
  skills: string[];
  servicesOffered: string[];
  availability: 'Available Now' | 'Booked Until Next Month' | 'Limited Availability';
  hasPortfolio: boolean;
  portfolioItems: Array<{
    id: string;
    title: string;
    location: string;
    summary: string;
    imageUrl: string;
  }>;
  verificationChecks: VerificationCheck[];
  demoReviews: Array<{
    id: string;
    reviewerName: string;
    projectType: string;
    comment: string;
    date: string;
    isDemo: true;
  }>;
  imageUrl: string;
  isDemo: boolean;
}

export interface EquipmentListing {
  id: string;
  slug: string;
  businessId: string;
  providerName: string;
  category:
    | 'Excavators'
    | 'Concrete Mixers'
    | 'Scaffolding'
    | 'Generators'
    | 'Trucks'
    | 'Loaders'
    | 'Compactors'
    | 'Construction Tools';
  name: string;
  description: string;
  rateKes: number;
  rateUnit: 'Per Day' | 'Per Hour';
  county: string;
  availability: 'Available' | 'On Hire' | 'Maintenance';
  deliveryOptions: string;
  operatorIncluded: boolean;
  specifications: Array<{ label: string; value: string }>;
  imageUrl: string;
  isDemo: boolean;
}

export interface ConstructionJob {
  id: string;
  title: string;
  employerName: string;
  category: string;
  county: string;
  employmentType: 'Contract' | 'Casual / Daily' | 'Full-time' | 'Subcontract';
  workersNeeded: number;
  contractDuration: string;
  compensationLabel: string;
  requiredSkills: string[];
  deadline: string;
  description: string;
  isDemo: boolean;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  applicantUserId: string;
  applicantName: string;
  phone: string;
  experienceSummary: string;
  status: 'Submitted (Demo)' | 'Reviewed (Demo)';
  createdAt: string;
}

export interface QuoteRequest {
  id: string;
  referenceCode: string;
  buyerUserId: string;
  buyerName: string;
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
  contactPreference: 'Platform Inbox' | 'Phone Call' | 'WhatsApp Handoff';
  consentToShareWithMatched: boolean;
  matchedBusinessIds: string[];
  matchedBusinessNames: string[];
  status: 'Open' | 'Quotes Received' | 'Accepted (Simulated)' | 'Closed';
  createdAt: string;
}

export interface SupplierQuotation {
  id: string;
  quoteRequestId: string;
  businessId: string;
  businessName: string;
  businessCounty: string;
  verificationSummary: string;
  productOrService: string;
  unitPriceKes: number;
  quantity: number;
  deliveryCostKes: number;
  totalLandedKes: number;
  estimatedDeliveryDate: string;
  validUntil: string;
  termsAndConditions: string;
  notes: string;
  status: 'Submitted' | 'Accepted (Simulated)' | 'Declined';
  isDemo: boolean;
  createdAt: string;
}

export type ProjectStageName =
  | 'Planning'
  | 'Design'
  | 'Foundation'
  | 'Structural work'
  | 'Roofing'
  | 'Electrical and plumbing'
  | 'Finishing'
  | 'Completion';

export interface ProjectRecord {
  id: string;
  ownerUserId: string;
  name: string;
  projectType:
    | 'Residential house'
    | 'Apartment development'
    | 'Commercial building'
    | 'Renovation'
    | 'Roofing project'
    | 'Interior finishing';
  county: string;
  town: string;
  description: string;
  estimatedBudgetKes: number;
  plannedExpenditureKes: number;
  actualRecordedKes: number;
  expectedStartDate: string;
  currentStage: ProjectStageName;
  adaptableStages: ProjectStageName[];
  materialRequirements: Array<{ item: string; quantity: string; status: 'Pending' | 'RFQ Sent' | 'Sourced' }>;
  connectedProfessionalIds: string[];
  quoteRequestIds: string[];
  documents: Array<{ name: string; type: string; addedAt: string }>;
  importantDates: Array<{ label: string; date: string }>;
  activityLog: Array<{ timestamp: string; summary: string }>;
  isDemo: boolean;
  createdAt: string;
}

export interface FeaturedProjectShowcase {
  id: string;
  title: string;
  projectType: string;
  location: string;
  summary: string;
  materialsUsed: string[];
  imageUrl: string;
  isDemo: true;
}

export interface EducationArticle {
  id: string;
  slug: string;
  category: string;
  title: string;
  intro: string;
  body: string[];
  publishedDate: string;
  readTime: string;
  imageUrl: string;
  disclaimer: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: 'quote_received' | 'enquiry_received' | 'job_update' | 'project_activity' | 'payment_simulation' | 'system';
  title: string;
  body: string;
  linkTo: string;
  read: boolean;
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderRoleLabel: string;
  body: string;
  relatedRefLabel?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface ConversationThread {
  id: string;
  subject: string;
  participantNames: string[];
  participantUserIds?: string[];
  businessId?: string;
  quoteRequestId?: string;
  messages: ConversationMessage[];
  updatedAt: string;
}

export interface SimulatedPaymentRecord {
  id: string;
  idempotencyKey: string;
  userId: string;
  referenceCode: string;
  purpose: string;
  amountKes: number;
  serviceChargeKes: number;
  totalKes: number;
  method: 'M-Pesa (Simulated Daraja)' | 'Bank Transfer (Demo)' | 'Card (Demo)';
  phoneOrAccount: string;
  status: 'Initiated (Demo)' | 'Confirmed (Simulated)' | 'Failed (Simulated)';
  providerRef: string;
  createdAt: string;
}

export interface ServiceEnquiry {
  id: string;
  targetType: 'professional' | 'equipment' | 'business';
  targetId: string;
  targetName: string;
  targetBusinessId?: string;
  targetOwnerUserId?: string;
  senderUserId: string;
  senderName: string;
  county: string;
  preferredDate: string;
  scopeDescription: string;
  contactPreference: 'Platform Inbox' | 'Phone Call' | 'WhatsApp Handoff';
  consentGiven: boolean;
  status: 'Sent' | 'Replied';
  createdAt: string;
}

export interface ModerationQueueItem {
  id: string;
  targetType: 'business' | 'listing' | 'professional' | 'report';
  targetId: string;
  targetName: string;
  reason: string;
  status: 'Pending Review' | 'Approved' | 'Flagged / Paused';
  submittedAt: string;
}

export const KENYAN_COUNTIES = [
  'Nairobi',
  'Kiambu',
  'Nakuru',
  'Eldoret (Uasin Gishu)',
  'Mombasa',
  'Kisumu',
  'Machakos',
  'Kajiado',
  'Nyeri',
  'Kilifi',
] as const;

export const PROJECT_STAGES: ProjectStageName[] = [
  'Planning',
  'Design',
  'Foundation',
  'Structural work',
  'Roofing',
  'Electrical and plumbing',
  'Finishing',
  'Completion',
];

export interface PredictiveSearchSuggestion {
  id: string;
  kind: 'category' | 'popular' | 'product';
  label: string;
  subtitle: string;
  queryValue: string;
  categoryName?: string;
  productSlug?: string;
}

export interface StageProfessionalRecommendation {
  professional: ProfessionalProfile;
  matchPriority: 'Primary Specialist' | 'Supporting Trade';
  matchReason: string;
  coversProjectCounty: boolean;
}

export interface LiveProjectBudgetBreakdown {
  projectId: string;
  estimatedBudgetKes: number;
  plannedExpenditureKes: number;
  baselineRecordedKes: number;
  acceptedQuotesCommittedKes: number;
  milestonePaymentsDisbursedKes: number;
  totalCommittedAndSpentKes: number;
  remainingKes: number;
  utilizationPct: number;
  disbursedPct: number;
  committedPct: number;
  isOverBudget: boolean;
  contributingQuotes: Array<{
    id: string;
    businessName: string;
    productOrService: string;
    totalLandedKes: number;
    createdAt: string;
  }>;
  contributingPayments: Array<{
    id: string;
    referenceCode: string;
    purpose: string;
    totalKes: number;
    status: SimulatedPaymentRecord['status'];
    createdAt: string;
  }>;
}

export interface PredictiveSearchResponse {
  query: string;
  suggestions: PredictiveSearchSuggestion[];
  popularTerms: string[];
}

export type AuditLogCategory = 'verification' | 'listing' | 'moderation' | 'auth' | 'rfq' | 'system';

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
  category?: AuditLogCategory;
  detail?: string;
  sensitive?: boolean;
}

export interface AdminAnalyticsSummary {
  dailySignUps: Array<{
    date: string;
    label: string;
    count: number;
    cumulative: number;
  }>;
  listingsByCategory: Array<{
    categoryName: string;
    activeCount: number;
    pausedCount: number;
    totalCount: number;
  }>;
  verificationDistribution: Array<{
    level: VerificationStatus;
    label: string;
    count: number;
    percentage: number;
  }>;
}

export interface AdminOverviewPayload {
  metrics: {
    totalUsers: number;
    totalBusinesses: number;
    totalProducts: number;
    pausedProducts: number;
    totalProfessionals: number;
    totalEquipment: number;
    totalJobs: number;
    totalProjects: number;
    totalQuoteRequests: number;
    totalQuotations: number;
    pendingModerationCount: number;
    confirmedPaymentsVolumeKes: number;
  };
  securityStatus: {
    rbacEnforced: boolean;
    hmacTokenExpiryHours: number;
    rateLimitingActive: boolean;
    privacyConsentEnforced: boolean;
    paymentWebhookSigned: boolean;
  };
  analytics: AdminAnalyticsSummary;
  users: UserAccount[];
  businesses: BusinessStorefront[];
  products: ProductListing[];
  quoteRequests: Array<QuoteRequest & { quotationsCount: number }>;
  moderationQueue: ModerationQueueItem[];
  auditLogs: AuditLogEntry[];
}

