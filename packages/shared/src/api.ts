/**
 * The JSON contract between the Worker (`apps/api`) and the web app
 * (`apps/web`). Every timestamp is epoch milliseconds; every price is whole
 * rupiah. Errors come back as `{ error: string }` with a 4xx/5xx status.
 */
import type { BillingCycle, PaidPlanId, PlanId } from './plans';

export type ApiError = { error: string; message?: string };

// ─── Account ──────────────────────────────────────────────────────────────

export type Me = {
  user: { id: string; name: string; email: string };
  studio: Studio | null;
};

export type Studio = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  address: string | null;
  /** International form, `628…`. */
  whatsapp: string | null;
  instagram: string | null;
  /** Days a delivered gallery stays online. Capped by the plan. */
  retentionDays: number;
  /** Optional thank-you line on the customer gallery. */
  galleryNote: string | null;
  bookingEnabled: boolean;
  openMinute: number;
  closeMinute: number;
  slotMinutes: number;
  capacity: number;
  plan: PlanId;
  planExpiresAt: number;
  createdAt: number;
};

export type CreateStudioInput = {
  name: string;
  slug: string;
  city?: string;
  whatsapp?: string;
};

export type UpdateStudioInput = Partial<{
  name: string;
  slug: string;
  city: string | null;
  address: string | null;
  whatsapp: string | null;
  instagram: string | null;
  retentionDays: number;
  galleryNote: string | null;
  bookingEnabled: boolean;
  openMinute: number;
  closeMinute: number;
  slotMinutes: number;
  capacity: number;
}>;

export type StudioStats = {
  today: { sessions: number; delivered: number; booked: number };
  month: { sessions: number; photos: number; views: number; downloads: number };
  storageBytes: number;
  storageLimitBytes: number;
  monthlySessionLimit: number | null;
  liveGalleries: number;
  plan: PlanId;
  planExpiresAt: number;
  /** The last 14 WIB days, oldest first. */
  daily: { date: string; sessions: number; downloads: number }[];
};

// ─── Packages ─────────────────────────────────────────────────────────────

export type Package = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  durationMinutes: number;
  maxPeople: number;
  active: boolean;
  sort: number;
};

export type PackageInput = {
  name: string;
  description?: string | null;
  price: number;
  durationMinutes: number;
  maxPeople: number;
  active?: boolean;
};

// ─── Sessions ─────────────────────────────────────────────────────────────

/**
 * booked     made on the public booking page, not started yet
 * shooting   in the room or uploading
 * delivered  gallery live for the customer
 * expired    gallery past its date; photos removed from storage
 * cancelled  booking cancelled; never had photos
 */
export type SessionStatus = 'booked' | 'shooting' | 'delivered' | 'expired' | 'cancelled';
export type SessionSource = 'walkin' | 'booking';

export type SessionSummary = {
  id: string;
  code: string;
  customerName: string;
  customerWhatsapp: string | null;
  people: number;
  packageId: string | null;
  packageName: string | null;
  status: SessionStatus;
  source: SessionSource;
  startsAt: number | null;
  deliveredAt: number | null;
  expiresAt: number | null;
  photoCount: number;
  bytes: number;
  viewCount: number;
  downloadCount: number;
  hasPin: boolean;
  createdAt: number;
};

export type Photo = {
  id: string;
  filename: string;
  bytes: number;
  width: number | null;
  height: number | null;
  createdAt: number;
  /** Same-origin URLs. Studio side: cookie auth. Gallery side: `t` token. */
  thumbUrl: string;
  url: string;
};

export type SessionDetail = SessionSummary & {
  notes: string | null;
  photos: Photo[];
  /** Absolute customer link, e.g. https://selfroll.app/g/7hk2m9qa */
  galleryUrl: string;
};

export type SessionList = { sessions: SessionSummary[] };

export type CreateSessionInput = {
  customerName: string;
  customerWhatsapp?: string | null;
  packageId?: string | null;
  people?: number;
  /** Optional 4–6 digit PIN the customer types to open the gallery. */
  pin?: string | null;
  notes?: string | null;
};

export type UpdateSessionInput = Partial<{
  customerName: string;
  customerWhatsapp: string | null;
  packageId: string | null;
  people: number;
  pin: string | null;
  notes: string | null;
  /** Only booked → shooting, booked → cancelled, delivered → shooting (unpublish). */
  status: 'shooting' | 'cancelled';
}>;

export type DeliverResult = { galleryUrl: string; code: string; expiresAt: number };

// ─── Public: booking ──────────────────────────────────────────────────────

export type PublicStudio = {
  name: string;
  slug: string;
  city: string | null;
  address: string | null;
  whatsapp: string | null;
  instagram: string | null;
  bookingEnabled: boolean;
  packages: Package[];
  poweredBy: boolean;
};

export type SlotList = {
  date: string;
  slots: { startsAt: number; label: string; left: number }[];
};

export type CreateBookingInput = {
  packageId: string;
  startsAt: number;
  customerName: string;
  customerWhatsapp: string;
  people: number;
};

export type BookingConfirmation = {
  code: string;
  studioName: string;
  packageName: string;
  startsAt: number;
  price: number;
  /** wa.me link to the studio with the booking prefilled, when it has a number. */
  whatsappUrl: string | null;
};

// ─── Public: gallery ──────────────────────────────────────────────────────

export type GalleryLocked = { locked: true; studioName: string };

export type Gallery = {
  locked: false;
  code: string;
  customerName: string;
  deliveredAt: number;
  expiresAt: number;
  studio: {
    name: string;
    slug: string;
    whatsapp: string | null;
    instagram: string | null;
    note: string | null;
  };
  poweredBy: boolean;
  photos: Photo[];
  /** Total original bytes, for the "Unduh semua" button. */
  bytes: number;
};

export type GalleryResponse = Gallery | GalleryLocked;

// ─── Billing ──────────────────────────────────────────────────────────────

export type CheckoutInput = { plan: PaidPlanId; cycle: BillingCycle };
export type CheckoutResult = { orderId: string; redirectUrl: string; token: string };

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired';

export type Payment = {
  orderId: string;
  plan: PaidPlanId;
  cycle: BillingCycle;
  amount: number;
  status: PaymentStatus;
  createdAt: number;
  paidAt: number | null;
};

export type PaymentList = { payments: Payment[] };
