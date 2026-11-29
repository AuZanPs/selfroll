/**
 * Selfroll plans. Prices are whole rupiah per month. A yearly plan is billed as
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
  /** "Made with Selfroll" footer on customer pages. */
  poweredBy: boolean;
  features: string[];
};

export const TRIAL_DAYS = 14;
export const YEARLY_MONTHS_BILLED = 10;

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: 'trial',
    name: 'Free trial',
    monthlyPrice: 0,
    tagline: `${TRIAL_DAYS} days with every Studio feature`,
    storageGb: 5,
    maxRetentionDays: 14,
    monthlySessions: 60,
    bookingPage: true,
    branding: true,
    poweredBy: true,
    features: ['60 sessions', '5 GB storage', 'Galleries for 14 days', 'Booking page'],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    monthlyPrice: 79_000,
    tagline: 'For a single self photo room',
    storageGb: 30,
    maxRetentionDays: 30,
    monthlySessions: 600,
    bookingPage: false,
    branding: true,
    poweredBy: true,
    features: [
      '600 sessions a month',
      '30 GB storage',
      'Galleries for up to 30 days',
      'A QR code per session and WhatsApp delivery',
      'One-tap download of every photo',
    ],
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    monthlyPrice: 149_000,
    tagline: 'Most popular',
    storageGb: 120,
    maxRetentionDays: 90,
    monthlySessions: null,
    bookingPage: true,
    branding: true,
    poweredBy: false,
    features: [
      'Unlimited sessions',
      '120 GB storage',
      'Galleries for up to 90 days',
      'Booking page with time slots',
      'No Selfroll branding',
    ],
  },
  cabang: {
    id: 'cabang',
    name: 'Multi-room',
    monthlyPrice: 299_000,
    tagline: 'For studios with several rooms',
    storageGb: 400,
    maxRetentionDays: 180,
    monthlySessions: null,
    bookingPage: true,
    branding: true,
    poweredBy: false,
    features: [
      'Everything in Studio',
      '400 GB storage',
      'Galleries for up to 180 days',
      'Priority support on WhatsApp',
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
