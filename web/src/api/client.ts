// Talks to the Django API. The access token lives in memory only. The refresh token is an
// HttpOnly cookie, so JavaScript never sees it.

const API_BASE = '/api/v1';

export type FieldErrors = Record<string, string[] | string>;

/** One page of a paginated list response from Django REST Framework. */
export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldErrors | null;

  constructor(status: number, code: string, message: string, details: FieldErrors | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** The first message the server reported for a form field, if any. */
  fieldError(field: string): string | undefined {
    const value = this.details?.[field];
    if (value === undefined) return undefined;
    return Array.isArray(value) ? value[0] : value;
  }
}

let accessToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshAccessToken(): Promise<boolean> {
  refreshInFlight ??= fetch(`${API_BASE}/auth/refresh/`, { method: 'POST' })
    .then(async (resp) => {
      if (!resp.ok) {
        accessToken = null;
        return false;
      }
      const data = (await resp.json()) as { access: string };
      accessToken = data.access;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: FieldErrors | null };
}

async function toApiError(resp: Response): Promise<ApiError> {
  const body = (await resp.json().catch(() => null)) as ErrorBody | null;
  const error = body?.error;
  return new ApiError(
    resp.status,
    error?.code ?? 'error',
    error?.message ?? `Request failed with status ${String(resp.status)}`,
    error?.details ?? null,
  );
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Set to false for login and similar calls, where a 401 means bad credentials. */
  retryOnUnauthorized?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, retryOnUnauthorized = true } = options;

  const send = (): Promise<Response> =>
    fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let resp = await send();
  if (resp.status === 401 && retryOnUnauthorized && (await refreshAccessToken())) {
    resp = await send();
  }

  if (!resp.ok) {
    throw await toApiError(resp);
  }
  if (resp.status === 204) {
    return undefined as T;
  }
  return (await resp.json()) as T;
}
