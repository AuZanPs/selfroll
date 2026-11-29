/**
 * Typed client for the Selfroll API (docs/API.md). Components never call
 * fetch() directly; every request goes through `request`, which sends the
 * session cookie and turns an error body into an `ApiError`.
 */
import type {
  BookingConfirmation,
  CheckoutInput,
  CheckoutResult,
  CreateBookingInput,
  CreateSessionInput,
  CreateStudioInput,
  DeliverResult,
  GalleryResponse,
  Me,
  Package,
  PackageInput,
  Payment,
  PaymentList,
  PublicStudio,
  SessionDetail,
  SessionList,
  SessionStatus,
  SlotList,
  Studio,
  StudioStats,
  UpdateSessionInput,
  UpdateStudioInput,
} from '@selfroll/shared';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** The whole error body, for the few answers that carry more than a code. */
  readonly body: Record<string, unknown>;

  constructor(status: number, code: string, message?: string, body: Record<string, unknown> = {}) {
    super(message ?? code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

/** Parse a non-2xx answer into an ApiError; shared with the XHR uploader. */
export function errorFrom(status: number, text: string): ApiError {
  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    /* not JSON: an HTML error page from a proxy, or nothing */
  }
  const code = typeof body.error === 'string' ? body.error : `http_${status}`;
  const message = typeof body.message === 'string' ? body.message : undefined;
  return new ApiError(status, code, message, body);
}

type Query = Record<string, string | number | null | undefined>;

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers:
        body === undefined
          ? { accept: 'application/json' }
          : {
              accept: 'application/json',
              'content-type': 'application/json',
            },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'network', 'Connection lost');
  }
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  return (text ? JSON.parse(text) : {}) as T;
}

const enc = encodeURIComponent;

export type SessionFilter = {
  status?: SessionStatus;
  date?: string;
  q?: string;
  limit?: number;
};

export const api = {
  me: () => request<Me>('GET', '/api/me'),

  account: {
    /** Deletes every photo, the studio and the account. `confirm` is the studio slug, or the email without a studio. */
    remove: (confirm: string) => request<{ ok: true }>('DELETE', '/api/account', { confirm }),
  },

  studio: {
    create: (input: CreateStudioInput) => request<Studio>('POST', '/api/studio', input),
    update: (input: UpdateStudioInput) => request<Studio>('PATCH', '/api/studio', input),
    stats: () => request<StudioStats>('GET', '/api/studio/stats'),
    slugAvailable: (slug: string, signal?: AbortSignal) =>
      request<{ available: boolean; reason?: string }>(
        'GET',
        withQuery('/api/slug-available', { slug }),
        undefined,
        signal,
      ),
  },

  packages: {
    list: () => request<{ packages: Package[] }>('GET', '/api/packages'),
    create: (input: PackageInput) => request<Package>('POST', '/api/packages', input),
    update: (id: string, input: Partial<PackageInput>) =>
      request<Package>('PATCH', `/api/packages/${enc(id)}`, input),
    remove: (id: string) => request<{ ok: true }>('DELETE', `/api/packages/${enc(id)}`),
  },

  sessions: {
    list: (filter: SessionFilter = {}) =>
      request<SessionList>('GET', withQuery('/api/sessions', filter)),
    create: (input: CreateSessionInput) => request<SessionDetail>('POST', '/api/sessions', input),
    get: (id: string) => request<SessionDetail>('GET', `/api/sessions/${enc(id)}`),
    update: (id: string, input: UpdateSessionInput) =>
      request<SessionDetail>('PATCH', `/api/sessions/${enc(id)}`, input),
    remove: (id: string) => request<{ ok: true }>('DELETE', `/api/sessions/${enc(id)}`),
    removePhoto: (id: string, photoId: string) =>
      request<{ ok: true }>('DELETE', `/api/sessions/${enc(id)}/photos/${enc(photoId)}`),
    deliver: (id: string) => request<DeliverResult>('POST', `/api/sessions/${enc(id)}/deliver`, {}),
  },

  public: {
    studio: (slug: string) => request<PublicStudio>('GET', `/api/public/studios/${enc(slug)}`),
    slots: (slug: string, date: string, packageId: string) =>
      request<SlotList>(
        'GET',
        withQuery(`/api/public/studios/${enc(slug)}/slots`, { date, packageId }),
      ),
    book: (slug: string, input: CreateBookingInput) =>
      request<BookingConfirmation>('POST', `/api/public/studios/${enc(slug)}/bookings`, input),
  },

  gallery: {
    get: (code: string, pin?: string | null) =>
      request<GalleryResponse>('GET', withQuery(`/api/g/${enc(code)}`, { pin })),
    downloaded: (code: string, count: number) =>
      request<{ ok: true }>('POST', `/api/g/${enc(code)}/downloaded`, { count }),
  },

  billing: {
    checkout: (input: CheckoutInput) =>
      request<CheckoutResult>('POST', '/api/billing/checkout', input),
    payments: () => request<PaymentList>('GET', '/api/billing/payments'),
    order: (orderId: string) => request<Payment>('GET', `/api/billing/orders/${enc(orderId)}`),
  },
};

/** Query keys in one place, so invalidation never misses a spelling. */
export const qk = {
  me: ['me'] as const,
  stats: ['stats'] as const,
  packages: ['packages'] as const,
  sessions: (filter: SessionFilter = {}) => ['sessions', filter] as const,
  sessionsAll: ['sessions'] as const,
  session: (id: string) => ['session', id] as const,
  payments: ['payments'] as const,
  order: (id: string) => ['order', id] as const,
  publicStudio: (slug: string) => ['public-studio', slug] as const,
  slots: (slug: string, date: string, packageId: string) =>
    ['slots', slug, date, packageId] as const,
  gallery: (code: string, pin: string | null) => ['gallery', code, pin] as const,
};
