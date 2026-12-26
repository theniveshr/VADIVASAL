import { formatINR } from '@/utils/format';

export { formatINR };

// Separate in-memory auth tokens for Customer and Admin scopes (never persisted in localStorage)
let customerToken: string | null = null;
let adminToken: string | null = null;

export function setCustomerToken(token: string | null) {
  customerToken = token;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export class ApiError extends Error {
  status: number;
  data?: unknown;
  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit & { scope?: 'customer' | 'admin' } = {}
): Promise<T> {
  const { scope = 'customer', headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  headers.set('x-auth-scope', scope);
  if (rest.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const activeToken = scope === 'admin' ? adminToken : customerToken;
  if (activeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...rest,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data);
  }
  if (url.startsWith('/api/') && !contentType.includes('application/json')) {
    throw new ApiError('Unexpected non-JSON response from API.', res.status, data);
  }
  return data as T;
}
