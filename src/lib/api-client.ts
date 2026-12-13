import type {
  AdminOverviewPayload,
  ApiErrorResponse,
  ApiResponse,
  BusinessStorefront,
  Category,
  ConstructionJob,
  ConversationMessage,
  ConversationThread,
  EducationArticle,
  EquipmentListing,
  FeaturedProjectShowcase,
  LiveProjectBudgetBreakdown,
  ModerationQueueItem,
  NotificationItem,
  PredictiveSearchResponse,
  ProductListing,
  ProfessionalProfile,
  ProjectRecord,
  ProjectStageName,
  QuoteRequest,
  ServiceEnquiry,
  SimulatedPaymentRecord,
  StageProfessionalRecommendation,
  SupplierQuotation,
  UserAccount,
  UserRole,
  VerificationStatus,
} from '../shared/types';
import type { RankedQuotation } from '../shared/domain';

let memorySessionToken: string | null = null;

export function getStoredToken(): string | null {
  return memorySessionToken;
}

export function setStoredToken(token: string | null): void {
  memorySessionToken = token;
}

export interface NormalizedApiError {
  status: number;
  code: string;
  message: string;
  details: Array<{ field: string; message: string }>;
  requestId?: string;
  isNetworkError: boolean;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Array<{ field: string; message: string }>;
  readonly requestId?: string;
  readonly isNetworkError: boolean;

  constructor(normalized: NormalizedApiError) {
    super(normalized.message);
    this.name = 'ApiClientError';
    this.status = normalized.status;
    this.code = normalized.code;
    this.details = normalized.details;
    this.requestId = normalized.requestId;
    this.isNetworkError = normalized.isNetworkError;
  }

  toJSON(): NormalizedApiError {
    return {
      status: this.status,
      code: this.code,
      message: this.message,
      details: this.details,
      requestId: this.requestId,
      isNetworkError: this.isNetworkError,
    };
  }
}

export type QueryParamsInput =
  | URLSearchParams
  | Record<string, string | number | boolean | undefined | null>;

export interface AxiosLikeRequestConfig<TData = unknown> {
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  baseURL?: string;
  headers?: Record<string, string>;
  params?: QueryParamsInput;
  data?: TData;
  signal?: AbortSignal;
  timeoutMs?: number;
  skipAuth?: boolean;
}

export interface AxiosLikeResponse<T = unknown> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
  config: AxiosLikeRequestConfig;
  meta?: ApiResponse<T>['meta'];
  message: string;
}

export type RequestInterceptorFn = (
  config: AxiosLikeRequestConfig,
) => AxiosLikeRequestConfig | Promise<AxiosLikeRequestConfig>;

export type ResponseInterceptorFn = <T>(
  response: AxiosLikeResponse<T>,
) => AxiosLikeResponse<T> | Promise<AxiosLikeResponse<T>>;

export type ResponseErrorInterceptorFn = (error: ApiClientError) => unknown;

interface InterceptorEntry<T> {
  id: number;
  handler: T;
}

interface ResponseInterceptorEntry {
  id: number;
  onFulfilled?: ResponseInterceptorFn;
  onRejected?: ResponseErrorInterceptorFn;
}

function buildUrl(baseURL: string, path: string, params?: QueryParamsInput): string {
  const cleanBase = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const fullPath = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${cleanBase}${cleanPath}`;

  if (!params) return fullPath;

  const qs = params instanceof URLSearchParams ? new URLSearchParams(params.toString()) : new URLSearchParams();
  if (!(params instanceof URLSearchParams)) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        qs.set(key, String(value));
      }
    }
  }
  const queryStr = qs.toString();
  return queryStr ? `${fullPath}?${queryStr}` : fullPath;
}

export function normalizeApiError(err: unknown): ApiClientError {
  if (err instanceof ApiClientError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return new ApiClientError({
      status: 0,
      code: 'REQUEST_ABORTED',
      message: 'The request was cancelled or timed out.',
      details: [],
      isNetworkError: true,
    });
  }
  return new ApiClientError({
    status: 0,
    code: 'NETWORK_ERROR',
    message: err instanceof Error ? err.message : 'Unable to reach Jijenge server. Check your connection.',
    details: [],
    isNetworkError: true,
  });
}

/**
 * Axios-inspired centralized HTTP client supporting request/response interceptor chains,
 * ejectable handlers, query parameter serialization, timeout control, and standardized error mapping.
 */
export class AxiosLikeClient {
  private readonly baseURL: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly defaultTimeoutMs: number;
  private nextInterceptorId = 1;
  private requestInterceptors: Array<InterceptorEntry<RequestInterceptorFn>> = [];
  private responseInterceptors: Array<ResponseInterceptorEntry> = [];

  readonly interceptors = {
    request: {
      use: (onFulfilled: RequestInterceptorFn): number => {
        const id = this.nextInterceptorId++;
        this.requestInterceptors.push({ id, handler: onFulfilled });
        return id;
      },
      eject: (id: number): void => {
        this.requestInterceptors = this.requestInterceptors.filter((item) => item.id !== id);
      },
    },
    response: {
      use: (
        onFulfilled?: ResponseInterceptorFn,
        onRejected?: ResponseErrorInterceptorFn,
      ): number => {
        const id = this.nextInterceptorId++;
        this.responseInterceptors.push({ id, onFulfilled, onRejected });
        return id;
      },
      eject: (id: number): void => {
        this.responseInterceptors = this.responseInterceptors.filter((item) => item.id !== id);
      },
    },
  };

  constructor(options: { baseURL?: string; headers?: Record<string, string>; timeoutMs?: number } = {}) {
    this.baseURL = options.baseURL ?? '/api/v1';
    this.defaultHeaders = options.headers ?? {};
    this.defaultTimeoutMs = options.timeoutMs ?? 20_000;
  }

  async request<T>(rawConfig: AxiosLikeRequestConfig): Promise<AxiosLikeResponse<T>> {
    let config: AxiosLikeRequestConfig = {
      ...rawConfig,
      method: rawConfig.method ?? 'GET',
      baseURL: rawConfig.baseURL ?? this.baseURL,
      headers: {
        ...this.defaultHeaders,
        ...(rawConfig.headers ?? {}),
      },
    };

    for (const entry of this.requestInterceptors) {
      config = await entry.handler(config);
    }

    const url = buildUrl(config.baseURL ?? this.baseURL, config.url ?? '/', config.params);
    const headers = new Headers(config.headers);
    if (config.data !== undefined && !headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }

    const controller = new AbortController();
    const timeoutMs = config.timeoutMs ?? this.defaultTimeoutMs;
    const timeoutHandle = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

    if (config.signal) {
      if (config.signal.aborted) {
        controller.abort();
      } else {
        config.signal.addEventListener('abort', () => controller.abort(), { once: true });
      }
    }

    try {
      const response = await fetch(url, {
        method: config.method,
        headers,
        body: config.data !== undefined ? JSON.stringify(config.data) : undefined,
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? ((await response.json()) as ApiResponse<T> | ApiErrorResponse)
        : null;

      if (!response.ok || (payload && !payload.success)) {
        const errPayload = payload as ApiErrorResponse | null;
        throw new ApiClientError({
          status: response.status,
          code: errPayload?.code ?? `HTTP_${response.status}`,
          message: errPayload?.message ?? (response.statusText || 'Request failed'),
          details: errPayload?.errors ?? [],
          requestId: errPayload?.requestId,
          isNetworkError: false,
        });
      }

      const envelope = payload as ApiResponse<T> | null;
      let wrapped: AxiosLikeResponse<T> = {
        data: (envelope?.data ?? (undefined as unknown as T)),
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        config,
        meta: envelope?.meta,
        message: envelope?.message ?? 'OK',
      };

      for (const entry of this.responseInterceptors) {
        if (entry.onFulfilled) {
          wrapped = await entry.onFulfilled(wrapped);
        }
      }

      return wrapped;
    } catch (err) {
      const normalized = normalizeApiError(err);
      for (const entry of this.responseInterceptors) {
        if (entry.onRejected) {
          await entry.onRejected(normalized);
        }
      }
      throw normalized;
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }

  get<T>(url: string, config?: Omit<AxiosLikeRequestConfig, 'url' | 'method' | 'data'>) {
    return this.request<T>({ ...config, url, method: 'GET' });
  }

  post<T>(url: string, data?: unknown, config?: Omit<AxiosLikeRequestConfig, 'url' | 'method' | 'data'>) {
    return this.request<T>({ ...config, url, method: 'POST', data });
  }

  put<T>(url: string, data?: unknown, config?: Omit<AxiosLikeRequestConfig, 'url' | 'method' | 'data'>) {
    return this.request<T>({ ...config, url, method: 'PUT', data });
  }

  patch<T>(url: string, data?: unknown, config?: Omit<AxiosLikeRequestConfig, 'url' | 'method' | 'data'>) {
    return this.request<T>({ ...config, url, method: 'PATCH', data });
  }

  delete<T>(url: string, config?: Omit<AxiosLikeRequestConfig, 'url' | 'method' | 'data'>) {
    return this.request<T>({ ...config, url, method: 'DELETE' });
  }
}

export interface RfqWithQuotes extends QuoteRequest {
  quotations: RankedQuotation[];
}

export interface StageRecommendationsPayload {
  stage: ProjectStageName;
  county: string;
  primaryTrades: ProfessionalProfile['trade'][];
  supportingTrades: ProfessionalProfile['trade'][];
  recommendations: StageProfessionalRecommendation[];
}

export function createApiClient(baseURL = '/api/v1') {
  const client = new AxiosLikeClient({
    baseURL,
    headers: { 'X-Jijenge-Client': 'jijenge-web-spa' },
  });

  client.interceptors.request.use((config) => {
    const nextHeaders = { ...(config.headers ?? {}) };
    if (!config.skipAuth) {
      const token = getStoredToken();
      if (token && !nextHeaders.Authorization && !nextHeaders.authorization) {
        nextHeaders.Authorization = `Bearer ${token}`;
      }
    }
    return { ...config, headers: nextHeaders };
  });

  client.interceptors.response.use(
    (res) => res,
    (error) => {
      if (error.status === 401 && error.code === 'SESSION_EXPIRED') {
        setStoredToken(null);
      }
    },
  );

  const auth = {
    getDemoAccounts: () =>
      client.get<{
        accounts: Array<{ id: string; name: string; email: string; activeRole: UserRole; roles: UserRole[] }>;
      }>('/auth/demo-accounts', { skipAuth: true }),
    login: (email: string, password: string) =>
      client.post<{ user: UserAccount; token: string; ownedBusinesses: BusinessStorefront[] }>(
        '/auth/login',
        { email, password },
        { skipAuth: true },
      ),
    register: (payload: Record<string, unknown>) =>
      client.post<{
        user: UserAccount;
        token: string;
        createdBusiness?: BusinessStorefront;
        ownedBusinesses: BusinessStorefront[];
      }>('/auth/register', payload, { skipAuth: true }),
    me: () => client.get<{ user: UserAccount; ownedBusinesses: BusinessStorefront[] }>('/auth/me'),
    switchRole: (role: UserRole) =>
      client.post<{ user: UserAccount; token: string; ownedBusinesses: BusinessStorefront[] }>(
        '/auth/switch-role',
        { role },
      ),
  };

  const products = {
    listCategories: () => client.get<Category[]>('/categories', { skipAuth: true }),
    list: (params?: QueryParamsInput) => client.get<ProductListing[]>('/products', { params, skipAuth: true }),
    getBySlug: (slug: string) =>
      client.get<{ product: ProductListing; business?: BusinessStorefront; related: ProductListing[] }>(
        `/products/${slug}`,
        { skipAuth: true },
      ),
    create: (payload: Record<string, unknown>) => client.post<ProductListing>('/products', payload),
    update: (id: string, payload: Record<string, unknown>) =>
      client.patch<ProductListing>(`/products/${id}`, payload),
  };

  const search = {
    getSuggestions: (q: string, options?: { limit?: number; signal?: AbortSignal }) =>
      client.get<PredictiveSearchResponse>('/search/suggestions', {
        params: { q, limit: options?.limit ?? 7 },
        signal: options?.signal,
        skipAuth: true,
      }),
  };

  const businesses = {
    list: () => client.get<BusinessStorefront[]>('/businesses', { skipAuth: true }),
    getBySlug: (slug: string) =>
      client.get<{ business: BusinessStorefront; products: ProductListing[]; equipment: EquipmentListing[] }>(
        `/businesses/${slug}`,
        { skipAuth: true },
      ),
  };

  const professionals = {
    list: (params?: QueryParamsInput) =>
      client.get<ProfessionalProfile[]>('/professionals', { params, skipAuth: true }),
    getBySlug: (slug: string) => client.get<ProfessionalProfile>(`/professionals/${slug}`, { skipAuth: true }),
    getRecommendations: (params: { stage: ProjectStageName; county: string }) =>
      client.get<StageRecommendationsPayload>('/professionals/recommendations', { params, skipAuth: true }),
  };

  const equipment = {
    list: (params?: QueryParamsInput) => client.get<EquipmentListing[]>('/equipment', { params, skipAuth: true }),
  };

  const jobs = {
    list: (params?: QueryParamsInput) => client.get<ConstructionJob[]>('/jobs', { params, skipAuth: true }),
    create: (payload: Record<string, unknown>) => client.post<ConstructionJob>('/jobs', payload),
    apply: (jobId: string, payload: { phone: string; experienceSummary: string }) =>
      client.post(`/jobs/${jobId}/apply`, payload),
  };

  const quotes = {
    create: (payload: Record<string, unknown>) => client.post<QuoteRequest>('/quote-requests', payload),
    list: () => client.get<RfqWithQuotes[]>('/quote-requests'),
    listProviderInbox: () => client.get<RfqWithQuotes[]>('/provider/quote-requests'),
    submitQuotation: (quoteRequestId: string, payload: Record<string, unknown>) =>
      client.post<SupplierQuotation>(`/quote-requests/${quoteRequestId}/quotes`, payload),
    updateStatus: (quotationId: string, status: 'Accepted (Simulated)' | 'Declined') =>
      client.patch<SupplierQuotation>(`/quotations/${quotationId}/status`, { status }),
  };

  const provider = {
    listBusinesses: () => client.get<BusinessStorefront[]>('/provider/businesses'),
    getBusinessById: (businessId: string) =>
      client.get<{ business: BusinessStorefront; products: ProductListing[] }>(
        `/provider/businesses/${businessId}`,
      ),
    getProducts: (businessId?: string) =>
      client.get<ProductListing[]>('/provider/products', {
        params: businessId ? { businessId } : undefined,
      }),
  };

  const projects = {
    list: () => client.get<ProjectRecord[]>('/projects'),
    getById: (id: string) => client.get<ProjectRecord>(`/projects/${id}`),
    create: (payload: Record<string, unknown>) => client.post<ProjectRecord>('/projects', payload),
    updateStage: (id: string, currentStage: ProjectStageName) =>
      client.patch<ProjectRecord>(`/projects/${id}/stage`, { currentStage }),
    getBudget: (id: string) => client.get<LiveProjectBudgetBreakdown>(`/projects/${id}/budget`),
    recordMilestonePayment: (
      id: string,
      payload: {
        stageName: string;
        milestoneLabel: string;
        amountKes: number;
        method: SimulatedPaymentRecord['method'];
        phoneOrAccount: string;
      },
    ) =>
      client.post<{
        project: ProjectRecord;
        payment: SimulatedPaymentRecord;
        budget: LiveProjectBudgetBreakdown;
      }>(`/projects/${id}/milestones/pay`, payload),
    getRecommendedProfessionals: (id: string, stage?: ProjectStageName) =>
      client.get<StageRecommendationsPayload>(`/projects/${id}/recommended-professionals`, {
        params: stage ? { stage } : undefined,
      }),
  };

  const enquiries = {
    create: (payload: Record<string, unknown>) =>
      client.post<{ enquiry: ServiceEnquiry; handoff: { recorded: boolean; handoffNote: string } | null }>(
        '/enquiries',
        payload,
      ),
    list: () => client.get<ServiceEnquiry[]>('/enquiries'),
  };

  const notifications = {
    list: () => client.get<NotificationItem[]>('/notifications'),
    markRead: (id: string) => client.patch<NotificationItem>(`/notifications/${id}/read`),
  };

  const conversations = {
    list: () => client.get<ConversationThread[]>('/conversations'),
    sendMessage: (
      conversationId: string,
      payload: { body: string; relatedRefLabel?: string; attachmentName?: string },
    ) => client.post<ConversationMessage>(`/conversations/${conversationId}/messages`, payload),
  };

  const payments = {
    list: () => client.get<{ adapterLabel: string; records: SimulatedPaymentRecord[] }>('/payments'),
    simulate: (payload: Record<string, unknown>) =>
      client.post<{ record: SimulatedPaymentRecord; deduplicated: boolean; adapterLabel: string }>(
        '/payments/simulate',
        payload,
      ),
    triggerCallback: (referenceCode: string, outcome: 'Confirmed (Simulated)' | 'Failed (Simulated)') =>
      client.post<SimulatedPaymentRecord>(
        '/payments/callback',
        { referenceCode, outcome },
        { headers: { 'x-jijenge-callback-signature': 'DEMO-SIGNED-CALLBACK' } },
      ),
    selectSubscription: (tier: 'Basic' | 'Growth' | 'Professional') =>
      client.post<BusinessStorefront>('/subscriptions/select', { tier }),
  };

  const trust = {
    reportListing: (payload: Record<string, unknown>) => client.post('/reports', payload),
    getReviewQueue: () =>
      client.get<{
        queue: ModerationQueueItem[];
        auditLogs: Array<{ id: string; actor: string; action: string; target: string; createdAt: string }>;
      }>('/admin/review-queue'),
    decideModeration: (id: string, decision: 'Approved' | 'Flagged / Paused') =>
      client.post<ModerationQueueItem>(`/admin/review-queue/${id}/decision`, { decision }),
  };

  const admin = {
    getOverview: () => client.get<AdminOverviewPayload>('/admin/overview'),
    decideModeration: (id: string, decision: 'Approved' | 'Flagged / Paused') =>
      client.post<ModerationQueueItem>(`/admin/review-queue/${id}/decision`, { decision }),
    updateProductStatus: (productId: string, availability: ProductListing['availability']) =>
      client.patch<ProductListing>(`/admin/products/${productId}/status`, { availability }),
    updateBusinessVerification: (businessId: string, level: VerificationStatus, note?: string) =>
      client.patch<BusinessStorefront>(`/admin/businesses/${businessId}/verification`, { level, note }),
  };

  const editorial = {
    listFeaturedProjects: () => client.get<FeaturedProjectShowcase[]>('/featured-projects', { skipAuth: true }),
    listEducationArticles: () => client.get<EducationArticle[]>('/education', { skipAuth: true }),
  };

  return {
    http: client,
    interceptors: client.interceptors,
    auth,
    products,
    search,
    businesses,
    professionals,
    equipment,
    jobs,
    quotes,
    provider,
    projects,
    enquiries,
    notifications,
    conversations,
    payments,
    trust,
    admin,
    editorial,

    // Backward-compatible flat delegates
    getDemoAccounts: auth.getDemoAccounts,
    login: auth.login,
    register: auth.register,
    me: auth.me,
    switchRole: auth.switchRole,
    getCategories: products.listCategories,
    getProducts: products.list,
    getProductBySlug: products.getBySlug,
    createProduct: products.create,
    updateProduct: products.update,
    getBusinesses: businesses.list,
    getBusinessBySlug: businesses.getBySlug,
    getProfessionals: professionals.list,
    getProfessionalBySlug: professionals.getBySlug,
    getEquipment: equipment.list,
    getJobs: jobs.list,
    createJob: jobs.create,
    applyForJob: jobs.apply,
    getFeaturedProjects: editorial.listFeaturedProjects,
    getEducationArticles: editorial.listEducationArticles,
    createQuoteRequest: quotes.create,
    getQuoteRequests: quotes.list,
    getProviderQuoteRequests: quotes.listProviderInbox,
    submitQuotation: quotes.submitQuotation,
    updateQuotationStatus: quotes.updateStatus,
    getProjects: projects.list,
    getProjectById: projects.getById,
    createProject: projects.create,
    updateProjectStage: projects.updateStage,
    createEnquiry: enquiries.create,
    getEnquiries: enquiries.list,
    getNotifications: notifications.list,
    markNotificationRead: notifications.markRead,
    getConversations: conversations.list,
    sendMessage: conversations.sendMessage,
    getPayments: payments.list,
    simulatePayment: payments.simulate,
    triggerSimulatedCallback: payments.triggerCallback,
    selectSubscription: payments.selectSubscription,
    reportListing: trust.reportListing,
    getAdminReviewQueue: trust.getReviewQueue,
    decideModeration: trust.decideModeration,
  };
}

export const apiClient = createApiClient('/api/v1');
