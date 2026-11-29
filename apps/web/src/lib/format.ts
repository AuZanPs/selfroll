/** Small Indonesian formatting helpers the shared package does not carry. */
import { DAY_MS, PLANS, WIB_OFFSET_MS, wibDayStart, type PlanId } from '@klise/shared';
import { isApiError } from './api';

const TZ = 'Asia/Jakarta';

/** `Sabtu, 29 November 2026`. */
export function longDate(ms: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TZ,
  }).format(ms);
}

/** `29 Nov`, for lists where the year is obvious. */
export function dayMonth(ms: number): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: TZ }).format(
    ms,
  );
}

/** `Sab`, `Min`. */
export function weekdayShort(ms: number): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: TZ }).format(ms);
}

/** Noon WIB of a `YYYY-MM-DD` day, safe to format in any field. */
export function wibNoon(date: string): number {
  return wibDayStart(date) + 12 * 60 * 60 * 1000;
}

/** The hour on the WIB clock. */
export function wibHour(ms: number): number {
  return new Date(ms + WIB_OFFSET_MS).getUTCHours();
}

export function greeting(now = Date.now()): string {
  const h = wibHour(now);
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** `1.250.000`: the thousands dots Indonesian price lists use. */
export function thousands(n: number): string {
  return Math.round(n).toLocaleString('id-ID');
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function plural(n: number, word: string): string {
  return `${n.toLocaleString('id-ID')} ${word}`;
}

export type PlanState = {
  plan: PlanId;
  name: string;
  kind: 'trial' | 'active' | 'expired';
  expiresAt: number;
  daysLeft: number;
};

export function planState(plan: PlanId, expiresAt: number, now = Date.now()): PlanState {
  const daysLeft = Math.max(0, Math.ceil((expiresAt - now) / DAY_MS));
  const kind = expiresAt <= now ? 'expired' : plan === 'trial' ? 'trial' : 'active';
  return { plan, name: PLANS[plan].name, kind, expiresAt, daysLeft };
}

/** One line for whatever went wrong talking to the API. */
export function errorText(
  error: unknown,
  fallback = 'Ada yang tidak beres. Coba lagi ya.',
): string {
  if (!isApiError(error)) return fallback;
  switch (error.code) {
    case 'network':
      return 'Koneksi terputus. Cek internet kamu lalu coba lagi.';
    case 'unauthorized':
      return 'Sesi masuk kamu sudah habis. Silakan masuk lagi.';
    case 'plan_expired':
      return 'Langganan kamu sudah berakhir. Perpanjang dulu untuk lanjut.';
    case 'session_limit':
      return 'Kuota sesi bulan ini sudah habis untuk paket kamu.';
    case 'storage_full':
      return 'Penyimpanan penuh. Hapus galeri lama atau naikkan paket.';
    case 'slug_taken':
      return 'Alamat ini sudah dipakai studio lain.';
    case 'not_found':
      return 'Datanya tidak ditemukan. Mungkin sudah dihapus.';
    case 'payments_unavailable':
      return 'Pembayaran sedang tidak tersedia. Coba lagi nanti ya.';
    case 'no_photos':
      return 'Unggah foto dulu sebelum mengirim.';
    case 'has_photos':
      return 'Sesi yang sudah berisi foto tidak bisa dibatalkan. Hapus sesinya saja.';
    case 'status_invalid':
      return 'Status sesi sudah berubah. Muat ulang halaman ini.';
    case 'hours_invalid':
      return 'Jam tutup harus setelah jam buka.';
    case 'too_many_packages':
      return 'Maksimal 30 paket per studio.';
    case 'package_not_found':
      return 'Paketnya sudah tidak ada. Pilih paket lain.';
    case 'rate_limited':
      return 'Terlalu banyak percobaan. Coba lagi sebentar.';
    case 'whatsapp_invalid':
      return 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.';
    case 'pin_invalid':
      return 'PIN harus 4 sampai 6 angka.';
    case 'slug_invalid':
      return 'Alamat hanya boleh huruf kecil, angka dan tanda minus.';
    case 'slug_reserved':
      return 'Alamat ini tidak bisa dipakai. Coba yang lain.';
    case 'slot_full':
      return 'Jam ini baru saja penuh. Pilih jam lain ya.';
    case 'slot_invalid':
      return 'Jam ini sudah tidak tersedia. Pilih jam lain ya.';
    case 'too_many_people':
      return 'Jumlah orang melebihi batas paket.';
    case 'booking_disabled':
      return 'Studio ini sedang tidak menerima booking online.';
    case 'invalid_input':
      return 'Ada isian yang belum sesuai. Cek lagi ya.';
    default:
      if (error.status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar ya.';
      if (error.status >= 500) return 'Server sedang bermasalah. Coba lagi sebentar lagi.';
      return fallback;
  }
}

/** Copy to the clipboard, falling back to a hidden field on old browsers. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}
