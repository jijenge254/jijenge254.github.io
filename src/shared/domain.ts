import type {
  AdminAnalyticsSummary,
  BusinessMembership,
  BusinessStorefront,
  Category,
  LiveProjectBudgetBreakdown,
  PredictiveSearchSuggestion,
  ProductListing,
  ProfessionalProfile,
  ProjectRecord,
  ProjectStageName,
  QuoteRequest,
  SimulatedPaymentRecord,
  StageProfessionalRecommendation,
  SupplierQuotation,
  UserAccount,
  UserRole,
  VerificationStatus,
} from './types';

export function formatKES(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Price on request';
  }
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

export function calculateQuotationLandedTotal(
  unitPriceKes: number,
  quantity: number,
  deliveryCostKes: number,
): number {
  const safeUnit = Math.max(0, unitPriceKes);
  const safeQty = Math.max(0, quantity);
  const safeDelivery = Math.max(0, deliveryCostKes);
  return Math.round(safeUnit * safeQty + safeDelivery);
}

export interface RankedQuotation extends SupplierQuotation {
  isLowestLandedPrice: boolean;
  isFastestDelivery: boolean;
  priceDeltaFromLowestKes: number;
}

export function rankQuotationsForComparison(quotations: SupplierQuotation[]): RankedQuotation[] {
  if (quotations.length === 0) return [];
  const active = quotations.filter((q) => q.status !== 'Declined');
  const pool = active.length > 0 ? active : quotations;

  const minTotal = Math.min(...pool.map((q) => q.totalLandedKes));
  const earliestTimestamp = Math.min(
    ...pool.map((q) => {
      const parsed = Date.parse(q.estimatedDeliveryDate);
      return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
    }),
  );

  return quotations.map((q) => {
    const parsedDate = Date.parse(q.estimatedDeliveryDate);
    return {
      ...q,
      isLowestLandedPrice: q.totalLandedKes === minTotal && q.status !== 'Declined',
      isFastestDelivery:
        !Number.isNaN(parsedDate) &&
        parsedDate === earliestTimestamp &&
        q.status !== 'Declined',
      priceDeltaFromLowestKes: Math.max(0, q.totalLandedKes - minTotal),
    };
  });
}

export interface ProductFilterCriteria {
  query?: string;
  category?: string;
  county?: string;
  minPrice?: number;
  maxPrice?: number;
  deliveryOnly?: boolean;
  inStockOnly?: boolean;
  verification?: string;
  sortBy?: 'featured' | 'price_asc' | 'price_desc' | 'newest';
}

export function filterAndSortProducts(
  products: ProductListing[],
  filters: ProductFilterCriteria,
): ProductListing[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  const filtered = products.filter((item) => {
    if (item.availability === 'Paused') return false;
    if (q) {
      const hay = `${item.name} ${item.categoryName} ${item.businessName} ${item.county} ${item.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filters.category && filters.category !== 'All' && item.categoryName !== filters.category) {
      return false;
    }
    if (filters.county && filters.county !== 'All Counties' && item.county !== filters.county) {
      return false;
    }
    if (filters.deliveryOnly && !item.deliveryAvailable) {
      return false;
    }
    if (filters.inStockOnly && item.availability !== 'In Stock') {
      return false;
    }
    if (filters.verification && filters.verification !== 'All') {
      if (item.verificationStatus !== filters.verification) return false;
    }
    if (typeof filters.minPrice === 'number' && item.indicativePriceKes !== null) {
      if (item.indicativePriceKes < filters.minPrice) return false;
    }
    if (typeof filters.maxPrice === 'number' && item.indicativePriceKes !== null) {
      if (item.indicativePriceKes > filters.maxPrice) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (filters.sortBy === 'price_asc') {
    sorted.sort((a, b) => (a.indicativePriceKes ?? Number.MAX_SAFE_INTEGER) - (b.indicativePriceKes ?? Number.MAX_SAFE_INTEGER));
  } else if (filters.sortBy === 'price_desc') {
    sorted.sort((a, b) => (b.indicativePriceKes ?? 0) - (a.indicativePriceKes ?? 0));
  } else if (filters.sortBy === 'newest') {
    sorted.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }
  return sorted;
}

export interface ProfessionalFilterCriteria {
  query?: string;
  trade?: string;
  county?: string;
  availability?: string;
  minYears?: number;
  hasPortfolioOnly?: boolean;
  verification?: string;
}

export function filterProfessionals(
  professionals: ProfessionalProfile[],
  filters: ProfessionalFilterCriteria,
): ProfessionalProfile[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return professionals.filter((pro) => {
    if (q) {
      const hay = `${pro.fullName} ${pro.trade} ${pro.headline} ${pro.county} ${pro.skills.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filters.trade && filters.trade !== 'All Trades' && pro.trade !== filters.trade) {
      return false;
    }
    if (filters.county && filters.county !== 'All Counties') {
      const covers = pro.county === filters.county || pro.serviceAreas.includes(filters.county);
      if (!covers) return false;
    }
    if (filters.availability && filters.availability !== 'All') {
      if (pro.availability !== filters.availability) return false;
    }
    if (typeof filters.minYears === 'number' && pro.yearsExperience < filters.minYears) {
      return false;
    }
    if (filters.hasPortfolioOnly && !pro.hasPortfolio) {
      return false;
    }
    if (filters.verification && filters.verification !== 'All') {
      const hasLevel = pro.verificationChecks.some((v) => v.level === filters.verification);
      if (!hasLevel) return false;
    }
    return true;
  });
}

export function calculateProjectBudgetSummary(project: Pick<ProjectRecord, 'estimatedBudgetKes' | 'plannedExpenditureKes' | 'actualRecordedKes'>) {
  const remainingKes = project.estimatedBudgetKes - project.actualRecordedKes;
  const utilizationPct =
    project.estimatedBudgetKes > 0
      ? Math.min(100, Math.round((project.actualRecordedKes / project.estimatedBudgetKes) * 100))
      : 0;
  return {
    estimatedBudgetKes: project.estimatedBudgetKes,
    plannedExpenditureKes: project.plannedExpenditureKes,
    actualRecordedKes: project.actualRecordedKes,
    remainingKes,
    utilizationPct,
    isOverBudget: remainingKes < 0,
  };
}

/**
 * Dynamically aggregates baseline project spend, accepted supplier quotations,
 * and confirmed milestone payments into a transparent live KES budget breakdown.
 */
export function calculateLiveProjectBudget(
  project: Pick<ProjectRecord, 'id' | 'estimatedBudgetKes' | 'plannedExpenditureKes' | 'actualRecordedKes'>,
  acceptedQuotations: SupplierQuotation[],
  milestonePayments: SimulatedPaymentRecord[],
): LiveProjectBudgetBreakdown {
  const activeAccepted = acceptedQuotations.filter((q) => q.status === 'Accepted (Simulated)');
  const confirmedPayments = milestonePayments.filter((p) => p.status === 'Confirmed (Simulated)');

  const acceptedQuotesCommittedKes = activeAccepted.reduce((sum, q) => sum + q.totalLandedKes, 0);
  const milestonePaymentsDisbursedKes = confirmedPayments.reduce((sum, p) => sum + p.totalKes, 0);
  const baselineRecordedKes = Math.max(0, project.actualRecordedKes);

  const totalCommittedAndSpentKes =
    baselineRecordedKes + acceptedQuotesCommittedKes + milestonePaymentsDisbursedKes;
  const remainingKes = project.estimatedBudgetKes - totalCommittedAndSpentKes;

  const denom = project.estimatedBudgetKes > 0 ? project.estimatedBudgetKes : 1;
  const utilizationPct = Math.min(100, Math.round((totalCommittedAndSpentKes / denom) * 100));
  const disbursedPct = Math.min(
    100,
    Math.round(((baselineRecordedKes + milestonePaymentsDisbursedKes) / denom) * 100),
  );
  const committedPct = Math.min(
    Math.max(0, 100 - disbursedPct),
    Math.round((acceptedQuotesCommittedKes / denom) * 100),
  );

  return {
    projectId: project.id,
    estimatedBudgetKes: project.estimatedBudgetKes,
    plannedExpenditureKes: project.plannedExpenditureKes,
    baselineRecordedKes,
    acceptedQuotesCommittedKes,
    milestonePaymentsDisbursedKes,
    totalCommittedAndSpentKes,
    remainingKes,
    utilizationPct,
    disbursedPct,
    committedPct,
    isOverBudget: remainingKes < 0,
    contributingQuotes: activeAccepted.map((q) => ({
      id: q.id,
      businessName: q.businessName,
      productOrService: q.productOrService,
      totalLandedKes: q.totalLandedKes,
      createdAt: q.createdAt,
    })),
    contributingPayments: confirmedPayments.map((p) => ({
      id: p.id,
      referenceCode: p.referenceCode,
      purpose: p.purpose,
      totalKes: p.totalKes,
      status: p.status,
      createdAt: p.createdAt,
    })),
  };
}

const POPULAR_SEARCH_TERMS: Array<{ label: string; categoryName: string; subtitle: string }> = [
  { label: 'OPC Cement 42.5N', categoryName: 'Cement & Structural', subtitle: 'Popular material · Structural grade' },
  { label: 'D12 Steel Rebar', categoryName: 'Cement & Structural', subtitle: 'Popular material · Reinforcement bars' },
  { label: 'Box Profile Roofing', categoryName: 'Roofing & Doors', subtitle: 'Popular material · Gauge 28 & 30 sheets' },
  { label: 'PPR Plumbing Pipes', categoryName: 'Plumbing & Water Tanks', subtitle: 'Popular material · Hot & cold water lines' },
  { label: 'Water Storage Tank', categoryName: 'Plumbing & Water Tanks', subtitle: 'Popular material · UV-stabilised tanks' },
  { label: 'Mahogany Exterior Door', categoryName: 'Roofing & Doors', subtitle: 'Popular material · Kiln-dried timber' },
  { label: 'Porcelain Floor Tiles', categoryName: 'Tiles & Electrical', subtitle: 'Popular material · Interior & porch' },
];

/**
 * Generates real-time predictive search suggestions across categories, popular
 * Kenyan construction terms, and active marketplace product listings.
 */
export function buildPredictiveSearchSuggestions(
  query: string,
  products: ProductListing[],
  categories: Category[],
  limit = 7,
): PredictiveSearchSuggestion[] {
  const q = query.trim().toLowerCase();
  const suggestions: PredictiveSearchSuggestion[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: PredictiveSearchSuggestion) => {
    const key = `${item.kind}:${item.label.toLowerCase()}`;
    if (!seenKeys.has(key) && suggestions.length < limit) {
      seenKeys.add(key);
      suggestions.push(item);
    }
  };

  // 1. Matching material categories
  const materialCategories = categories.filter((c) => c.kind === 'material');
  for (const cat of materialCategories) {
    if (!q || cat.name.toLowerCase().includes(q) || cat.description.toLowerCase().includes(q)) {
      pushUnique({
        id: `cat-${cat.id}`,
        kind: 'category',
        label: cat.name,
        subtitle: `Category · ${cat.itemCountLabel}`,
        queryValue: '',
        categoryName: cat.name,
      });
    }
  }

  // 2. Popular Kenyan construction search terms
  for (const term of POPULAR_SEARCH_TERMS) {
    if (!q || term.label.toLowerCase().includes(q) || term.categoryName.toLowerCase().includes(q)) {
      pushUnique({
        id: `pop-${term.label}`,
        kind: 'popular',
        label: term.label,
        subtitle: term.subtitle,
        queryValue: term.label,
        categoryName: term.categoryName,
      });
    }
  }

  // 3. Active product matches when user starts typing
  if (q.length >= 1) {
    for (const prod of products) {
      if (prod.availability === 'Paused') continue;
      const hay = `${prod.name} ${prod.categoryName} ${prod.businessName} ${prod.county}`.toLowerCase();
      if (hay.includes(q)) {
        pushUnique({
          id: `prod-${prod.id}`,
          kind: 'product',
          label: prod.name,
          subtitle: `${prod.businessName} · ${formatKES(prod.indicativePriceKes)} / ${prod.unit}`,
          queryValue: prod.name,
          categoryName: prod.categoryName,
          productSlug: prod.slug,
        });
      }
    }
  }

  return suggestions.slice(0, limit);
}

const STAGE_TRADE_MAP: Record<
  ProjectStageName,
  { primary: ProfessionalProfile['trade'][]; supporting: ProfessionalProfile['trade'][] }
> = {
  Planning: {
    primary: ['Architect', 'Quantity Surveyor'],
    supporting: ['Civil Engineer', 'General Contractor'],
  },
  Design: {
    primary: ['Architect', 'Civil Engineer'],
    supporting: ['Quantity Surveyor'],
  },
  Foundation: {
    primary: ['Mason', 'Civil Engineer'],
    supporting: ['General Contractor', 'Plumber'],
  },
  'Structural work': {
    primary: ['Civil Engineer', 'Mason'],
    supporting: ['Welder', 'General Contractor'],
  },
  Roofing: {
    primary: ['Carpenter', 'Welder'],
    supporting: ['General Contractor', 'Civil Engineer'],
  },
  'Electrical and plumbing': {
    primary: ['Electrician', 'Plumber'],
    supporting: ['General Contractor'],
  },
  Finishing: {
    primary: ['Painter', 'Carpenter'],
    supporting: ['Electrician', 'Plumber'],
  },
  Completion: {
    primary: ['General Contractor', 'Quantity Surveyor'],
    supporting: ['Architect', 'Civil Engineer'],
  },
};

export function getPreferredTradesForStage(stage: ProjectStageName): {
  primary: ProfessionalProfile['trade'][];
  supporting: ProfessionalProfile['trade'][];
} {
  return STAGE_TRADE_MAP[stage] ?? STAGE_TRADE_MAP.Foundation;
}

/**
 * Automatically suggests and ranks qualified professionals for a project stage
 * and county, surfacing why each professional matches that phase.
 */
export function recommendProfessionalsForStage(
  stage: ProjectStageName,
  county: string,
  professionals: ProfessionalProfile[],
  limit = 6,
): StageProfessionalRecommendation[] {
  const { primary, supporting } = getPreferredTradesForStage(stage);

  const scored = professionals
    .map((pro) => {
      const isPrimary = primary.includes(pro.trade);
      const isSupporting = supporting.includes(pro.trade);
      if (!isPrimary && !isSupporting) return null;

      const coversProjectCounty = pro.county === county || pro.serviceAreas.includes(county);
      let score = isPrimary ? 10 : 5;
      if (coversProjectCounty) score += 4;
      if (pro.availability === 'Available Now') score += 3;
      else if (pro.availability === 'Limited Availability') score += 1;
      if (pro.hasPortfolio) score += 1;

      const matchPriority: StageProfessionalRecommendation['matchPriority'] = isPrimary
        ? 'Primary Specialist'
        : 'Supporting Trade';

      const matchReason = `${
        isPrimary ? `Primary trade for ${stage}` : `Supports ${stage} works`
      } · ${coversProjectCounty ? `Covers ${county}` : `Based in ${pro.county}`}`;

      return {
        recommendation: {
          professional: pro,
          matchPriority,
          matchReason,
          coversProjectCounty,
        } satisfies StageProfessionalRecommendation,
        score,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return scored
    .sort((a, b) => b.score - a.score || b.recommendation.professional.yearsExperience - a.recommendation.professional.yearsExperience)
    .slice(0, limit)
    .map((entry) => entry.recommendation);
}

/**
 * Blueprint Rule: Never blast a buyer's phone number to every seller.
 * Match only a small, relevant set of suppliers (default max 4) based on location/category.
 */
export function matchRelevantSuppliersForRfq(
  businesses: BusinessStorefront[],
  products: ProductListing[],
  categoryName: string,
  county: string,
  explicitBusinessIds?: string[],
  maxRecipients = 4,
): BusinessStorefront[] {
  if (explicitBusinessIds && explicitBusinessIds.length > 0) {
    const selected = businesses.filter((b) => explicitBusinessIds.includes(b.id));
    return selected.slice(0, maxRecipients);
  }

  const businessIdsWithCategory = new Set(
    products
      .filter((p) => p.categoryName.toLowerCase() === categoryName.toLowerCase())
      .map((p) => p.businessId),
  );

  const scored = businesses.map((biz) => {
    let score = 0;
    if (biz.county === county) score += 3;
    if (biz.deliveryCoverage.includes(county)) score += 2;
    if (businessIdsWithCategory.has(biz.id)) score += 4;
    if (biz.category.toLowerCase().includes(categoryName.toLowerCase())) score += 2;
    return { biz, score };
  });

  return scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxRecipients)
    .map((entry) => entry.biz);
}

export function getVerificationExplainer(level: VerificationStatus): {
  label: string;
  evidenceChecked: string;
  whatItDoesNotMean: string;
} {
  switch (level) {
    case 'phone_verified':
      return {
        label: 'Contact information confirmed (Demo)',
        evidenceChecked: 'One-time active phone contact check in demonstration dataset.',
        whatItDoesNotMean: 'Not proof of identity, workmanship, or business registration.',
      };
    case 'identity_reviewed':
      return {
        label: 'Identity reviewed (Demo)',
        evidenceChecked: 'National ID document format reviewed in demonstration workflow.',
        whatItDoesNotMean: 'Not a guarantee of honesty, pricing, or future workmanship.',
      };
    case 'business_reviewed':
      return {
        label: 'Business information submitted (Demo)',
        evidenceChecked: 'Business trading name and operating county submitted for review.',
        whatItDoesNotMean: 'Not a government endorsement or credit guarantee.',
      };
    case 'credential_checked':
      return {
        label: 'Professional credentials reviewed (Demo)',
        evidenceChecked: 'Sample NCA contractor / NITA trade test reference logged in demo.',
        whatItDoesNotMean: 'Does not certify project compliance or guarantee every build.',
      };
    case 'reference_checked':
      return {
        label: 'Work evidence reviewed (Demo)',
        evidenceChecked: 'Sample portfolio photographs and project descriptions reviewed.',
        whatItDoesNotMean: 'Not a warranty of future project outcomes.',
      };
    default:
      return {
        label: 'Illustrative demo listing',
        evidenceChecked: 'Sample demonstration profile created for product walkthrough.',
        whatItDoesNotMean: 'Demo profiles have not undergone live independent vetting.',
      };
  }
}

export function canUserManageBusiness(
  userId: string,
  userRoles: string[],
  businessId: string,
  memberships: BusinessMembership[],
): boolean {
  if (userRoles.includes('admin')) return true;
  return memberships.some((m) => m.userId === userId && m.businessId === businessId);
}

const VERIFICATION_SHORT_LABELS: Record<VerificationStatus, string> = {
  business_reviewed: 'Business Reviewed',
  phone_verified: 'Phone Verified',
  identity_reviewed: 'Identity Reviewed',
  credential_checked: 'Credential Checked',
  reference_checked: 'Reference Checked',
  demo_profile: 'Demo Profile',
};

const MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortUtcDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2];
  const monthLabel = MONTH_NAMES_SHORT[monthIdx] ?? parts[1];
  return `${monthLabel} ${day}`;
}

export function computeAdminAnalytics(
  users: Pick<UserAccount, 'createdAt'>[],
  products: Pick<ProductListing, 'categoryName' | 'availability'>[],
  businesses: Pick<BusinessStorefront, 'verificationChecks'>[],
  categories: Pick<Category, 'name' | 'kind'>[],
): AdminAnalyticsSummary {
  // 1. Daily Sign-up Trends
  const signUpCounts = new Map<string, number>();
  for (const user of users) {
    const dayKey = (user.createdAt || '').slice(0, 10);
    if (!dayKey) continue;
    signUpCounts.set(dayKey, (signUpCounts.get(dayKey) ?? 0) + 1);
  }
  const sortedDays = Array.from(signUpCounts.keys()).sort();
  let runningCumulative = 0;
  const dailySignUps = sortedDays.map((date) => {
    const count = signUpCounts.get(date) ?? 0;
    runningCumulative += count;
    return {
      date,
      label: formatShortUtcDate(date),
      count,
      cumulative: runningCumulative,
    };
  });

  // 2. Listing Volume per Category (active vs paused)
  const categoryStats = new Map<string, { activeCount: number; pausedCount: number }>();
  for (const cat of categories) {
    if (cat.kind === 'material') {
      categoryStats.set(cat.name, { activeCount: 0, pausedCount: 0 });
    }
  }
  for (const product of products) {
    const entry = categoryStats.get(product.categoryName) ?? { activeCount: 0, pausedCount: 0 };
    if (product.availability === 'Paused') {
      entry.pausedCount += 1;
    } else {
      entry.activeCount += 1;
    }
    categoryStats.set(product.categoryName, entry);
  }
  const listingsByCategory = Array.from(categoryStats.entries())
    .map(([categoryName, counts]) => ({
      categoryName,
      activeCount: counts.activeCount,
      pausedCount: counts.pausedCount,
      totalCount: counts.activeCount + counts.pausedCount,
    }))
    .filter((row) => row.totalCount > 0)
    .sort((a, b) => b.totalCount - a.totalCount || a.categoryName.localeCompare(b.categoryName));

  // 3. Business Verification Status Distribution
  const verificationCounts = new Map<VerificationStatus, number>();
  for (const biz of businesses) {
    const level: VerificationStatus = biz.verificationChecks[0]?.level ?? 'demo_profile';
    verificationCounts.set(level, (verificationCounts.get(level) ?? 0) + 1);
  }
  const totalBusinesses = businesses.length || 1;
  const verificationDistribution = Array.from(verificationCounts.entries())
    .map(([level, count]) => ({
      level,
      label: VERIFICATION_SHORT_LABELS[level] ?? level,
      count,
      percentage: Math.round((count / totalBusinesses) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  return {
    dailySignUps,
    listingsByCategory,
    verificationDistribution,
  };
}

/**
 * Multi-tenant quotation isolation ("Uber driver" rule):
 * Buyers (RFQ owner) and admins see all submitted quotations for comparison.
 * Suppliers and service partners only ever see their own business's quotation,
 * preventing competitor price leakage.
 */
export function filterVisibleQuotationsForUser(
  userId: string,
  userRoles: UserRole[],
  ownedBusinessIds: string[],
  rfq: Pick<QuoteRequest, 'buyerUserId'>,
  quotations: SupplierQuotation[],
): SupplierQuotation[] {
  if (userRoles.includes('admin') || rfq.buyerUserId === userId) {
    return quotations;
  }
  const ownedSet = new Set(ownedBusinessIds);
  return quotations.filter((q) => ownedSet.has(q.businessId));
}

export function canUserMutateProject(
  userId: string,
  userRoles: UserRole[],
  project: Pick<ProjectRecord, 'ownerUserId'>,
): boolean {
  return project.ownerUserId === userId || userRoles.includes('admin');
}

export function getPortalPathForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/jijenge/admin';
    case 'supplier':
      return '/jijenge/supplier';
    case 'professional':
      return '/jijenge/pro';
    case 'service_partner':
      return '/jijenge/partner';
    case 'buyer':
    default:
      return '/jijenge/buyer';
  }
}



