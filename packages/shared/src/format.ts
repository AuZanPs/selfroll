/** `Rp149,000`. */
export function rupiah(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('en-US')}`;
}

/** `1.2 GB`, `850 MB`. */
export function bytesLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toLocaleString('en-US', { maximumFractionDigits: 1 })} GB`;
}

/**
 * A WhatsApp number in the international form wa.me expects (`628…`).
 * Accepts `0812…`, `+62 812…`, `62812…`. Returns null when it cannot be one.
 */
export function normalizeWhatsapp(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  if (!digits.startsWith('62') || digits.length < 10 || digits.length > 15) return null;
  return digits;
}

/** A wa.me link with a prefilled message. */
export function whatsappLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** The message a studio sends with a gallery link. */
export function galleryMessage(input: {
  customerName: string;
  studioName: string;
  url: string;
  expiresOn: string;
}): string {
  return [
    `Hi ${input.customerName}, thanks for shooting at ${input.studioName}!`,
    '',
    `All your photos are ready: ${input.url}`,
    `You can download them until ${input.expiresOn}.`,
  ].join('\n');
}

const SLUG_RE = /[^a-z0-9]+/g;

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(SLUG_RE, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/** Gallery codes: 8 characters with no look-alikes (no 0/O, 1/I/L). */
export const CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const CODE_LENGTH = 8;
export const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

/** `29 Nov 2026`, on the Jakarta calendar. */
export function shortDate(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(ms);
}
