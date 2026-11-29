/**
 * Klise plans. Prices are whole rupiah per month. A yearly plan is billed as
 * ten months (two free). Limits are enforced by the API; the web app reads
 * the same table for the pricing page and the billing screen.
 */
export type PlanId = 'trial' | 'starter' | 'studio' | 'cabang';
export type PaidPlanId = Exclude<PlanId, 'trial'>;

export type Plan = {
  id: PlanId;
  name: string;
  /** Rupiah per month. 0 for the trial. */
  monthlyPrice: number;
  tagline: string;
  /** Storage for every live gallery together, in gigabytes. */
  storageGb: number;
  /** The longest a studio can keep a gallery online. */
  maxRetentionDays: number;
  /** Sessions a studio can start per calendar month (WIB). null = no cap. */
  monthlySessions: number | null;
  /** Public booking page with slots and packages. */
  bookingPage: boolean;
  /** Studio name, colour and WhatsApp on the customer gallery. */
  branding: boolean;
  /** "Dibuat dengan Klise" footer on customer pages. */
  poweredBy: boolean;
  features: string[];
};

export const TRIAL_DAYS = 14;
export const YEARLY_MONTHS_BILLED = 10;

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: 'trial',
    name: 'Coba gratis',
    monthlyPrice: 0,
    tagline: `${TRIAL_DAYS} hari, semua fitur Studio`,
    storageGb: 5,
    maxRetentionDays: 14,
    monthlySessions: 60,
    bookingPage: true,
    branding: true,
    poweredBy: true,
    features: ['60 sesi', '5 GB penyimpanan', 'Galeri 14 hari', 'Halaman booking'],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    monthlyPrice: 79_000,
    tagline: 'Untuk satu ruang self photo',
    storageGb: 30,
    maxRetentionDays: 30,
    monthlySessions: 600,
    bookingPage: false,
    branding: true,
    poweredBy: true,
    features: [
      '600 sesi per bulan',
      '30 GB penyimpanan',
      'Galeri sampai 30 hari',
      'QR per sesi dan kirim WhatsApp',
      'Unduh semua foto sekali klik',
    ],
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    monthlyPrice: 149_000,
    tagline: 'Paling banyak dipilih',
    storageGb: 120,
    maxRetentionDays: 90,
    monthlySessions: null,
    bookingPage: true,
    branding: true,
    poweredBy: false,
    features: [
      'Sesi tanpa batas',
      '120 GB penyimpanan',
      'Galeri sampai 90 hari',
      'Halaman booking dengan slot',
      'Tanpa logo Klise',
    ],
  },
  cabang: {
    id: 'cabang',
    name: 'Cabang',
    monthlyPrice: 299_000,
    tagline: 'Untuk studio dengan banyak ruang',
    storageGb: 400,
    maxRetentionDays: 180,
    monthlySessions: null,
    bookingPage: true,
    branding: true,
    poweredBy: false,
    features: [
      'Semua fitur Studio',
      '400 GB penyimpanan',
      'Galeri sampai 180 hari',
      'Prioritas bantuan via WhatsApp',
    ],
  },
};

export const PAID_PLANS: PaidPlanId[] = ['starter', 'studio', 'cabang'];

export type BillingCycle = 'monthly' | 'yearly';

export function planPrice(plan: PaidPlanId, cycle: BillingCycle): number {
  const monthly = PLANS[plan].monthlyPrice;
  return cycle === 'yearly' ? monthly * YEARLY_MONTHS_BILLED : monthly;
}

export function cycleMonths(cycle: BillingCycle): number {
  return cycle === 'yearly' ? 12 : 1;
}

export const GB = 1024 * 1024 * 1024;
