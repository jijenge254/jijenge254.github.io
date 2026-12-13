import type { ApiErrorResponse, ApiResponse } from '../../shared/types';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly errors?: Array<{ field: string; message: string }>,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface HttpRequestContext {
  url: string;
  init: RequestInit;
  skipAuth?: boolean;
}

export type RequestInterceptor = (
  ctx: HttpRequestContext,
) => HttpRequestContext | Promise<HttpRequestContext>;

export type ResponseInterceptor = <T>(
  response: ApiResponse<T>,
  ctx: HttpRequestContext,
) => ApiResponse<T> | Promise<ApiResponse<T>>;

export type ErrorInterceptor = (error: ApiClientError, ctx: HttpRequestContext) => void | Promise<void>;

export interface HttpRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  params?: URLSearchParams | Record<string, string | number | boolean | undefined | null>;
  skipAuth?: boolean;
}

/**
 * Modular, interceptor-driven HTTP transport client designed for horizontal
 * resource growth across Jijenge's API surface.
 */
export class HttpClient {
  private readonly requestInterceptors: RequestInterceptor[] = [];
  private readonly responseInterceptors: ResponseInterceptor[] = [];
  private readonly errorInterceptors: ErrorInterceptor[] = [];

  constructor(private readonly baseUrl = '/api/v1') {}

  useRequestInterceptor(interceptor: RequestInterceptor): () => void {
    this.requestInterceptors.push(interceptor);
    return () => {
      const idx = this.requestInterceptors.indexOf(interceptor);
      if (idx >= 0) this.requestInterceptors.splice(idx, 1);
    };
  }

  useResponseInterceptor(interceptor: ResponseInterceptor): () => void {
    this.responseInterceptors.push(interceptor);
    return () => {
      const idx = this.responseInterceptors.indexOf(interceptor);
      if (idx >= 0) this.responseInterceptors.splice(idx, 1);
    };
  }

  useErrorInterceptor(interceptor: ErrorInterceptor): () => void {
    this.errorInterceptors.push(interceptor);
    return () => {
      const idx = this.errorInterceptors.indexOf(interceptor);
      if (idx >= 0) this.errorInterceptors.splice(idx, 1);
    };
  }

  private buildUrl(
    path: string,
    params?: URLSearchParams | Record<string, string | number | boolean | undefined | null>,
  ): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (!params) return `${this.baseUrl}${cleanPath}`;

    const search =
      params instanceof URLSearchParams
        ? params
        : (() => {
            const sp = new URLSearchParams();
            for (const [k, v] of Object.entries(params)) {
              if (v !== undefined && v !== null && v !== '') {
                sp.set(k, String(v));
              }
            }
            return sp;
          })();

    const qs = search.toString();
    return qs ? `${this.baseUrl}${cleanPath}?${qs}` : `${this.baseUrl}${cleanPath}`;
  }

  async request<T>(path: string, options: HttpRequestOptions = {}): Promise<ApiResponse<T>> {
    const { body, params, skipAuth, headers: customHeaders, ...restInit } = options;
    const headers = new Headers(customHeaders);

    let serializedBody: BodyInit | undefined;
    if (body !== undefined) {
      if (typeof body === 'string' || body instanceof FormData) {
        serializedBody = body;
      } else {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        serializedBody = JSON.stringify(body);
      }
    }

    let ctx: HttpRequestContext = {
      url: this.buildUrl(path, params),
      skipAuth,
      init: {
        ...restInit,
        headers,
        body: serializedBody,
      },
    };

    for (const interceptor of this.requestInterceptors) {
      ctx = await interceptor(ctx);
    }

    let response: Response;
    try {
      response = await fetch(ctx.url, ctx.init);
    } catch (networkErr) {
      const err = new ApiClientError(
        networkErr instanceof Error ? networkErr.message : 'Network connection error.',
        0,
        'NETWORK_ERROR',
      );
      for (const interceptor of this.errorInterceptors) {
        await interceptor(err, ctx);
      }
      throw err;
    }

    let payload: ApiResponse<T> | ApiErrorResponse;
    try {
      payload = (await response.json()) as ApiResponse<T> | ApiErrorResponse;
    } catch {
      const parseErr = new ApiClientError(
        `Unexpected response from server (${response.status}).`,
        response.status,
        'INVALID_JSON_RESPONSE',
      );
      for (const interceptor of this.errorInterceptors) {
        await interceptor(parseErr, ctx);
      }
      throw parseErr;
    }

    if (!response.ok || !payload.success) {
      const errPayload = payload as ApiErrorResponse;
      const apiError = new ApiClientError(
        errPayload.message || 'Request failed.',
        response.status,
        errPayload.code || 'API_ERROR',
        errPayload.errors,
        errPayload.requestId,
      );
      for (const interceptor of this.errorInterceptors) {
        await interceptor(apiError, ctx);
      }
      throw apiError;
    }

    let successPayload = payload as ApiResponse<T>;
    for (const interceptor of this.responseInterceptors) {
      successPayload = await interceptor(successPayload, ctx);
    }
    return successPayload;
  }

  get<T>(path: string, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  patch<T>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  delete<T>(path: string, options?: Omit<HttpRequestOptions, 'method'>) {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}
