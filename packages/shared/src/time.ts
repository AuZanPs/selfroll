/**
 * Studio time. Every Selfroll studio runs on Western Indonesia Time (WIB,
 * UTC+7, no daylight saving), so slots and "today" are computed with a fixed
 * offset instead of a time-zone database. Timestamps travel as epoch
 * milliseconds.
 */
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

/** `YYYY-MM-DD` for the WIB calendar day that contains `ms`. */
export function wibDate(ms: number): string {
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Epoch ms of 00:00 WIB on a `YYYY-MM-DD` day. */
export function wibDayStart(date: string): number {
  const parsed = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed)) throw new Error('invalid_date');
  return parsed - WIB_OFFSET_MS;
}

/** Epoch ms of the first day of the WIB month containing `ms`. */
export function wibMonthStart(ms: number): number {
  const d = wibDate(ms);
  return wibDayStart(`${d.slice(0, 7)}-01`);
}

/** `HH:MM` on the WIB clock. */
export function wibTime(ms: number): string {
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(11, 16);
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type SlotRules = {
  /** Opening minute of the day, WIB (600 = 10:00). */
  openMinute: number;
  /** Closing minute of the day, WIB; the last slot ends at or before it. */
  closeMinute: number;
  /** Gap between slot starts. */
  slotMinutes: number;
  /** Bookings allowed in the same slot (rooms or cameras). */
  capacity: number;
};

export type Slot = { startsAt: number; label: string; left: number };

/**
 * The slots of one WIB day. `taken` holds the start times already booked
 * (one entry per booking). Slots that start before `now` plus `leadMinutes`
 * are left out, so a customer cannot book a slot that has already begun.
 */
export function daySlots(
  date: string,
  rules: SlotRules,
  durationMinutes: number,
  taken: number[],
  now: number,
  leadMinutes = 15,
): Slot[] {
  const start = wibDayStart(date);
  const counts = new Map<number, number>();
  for (const t of taken) counts.set(t, (counts.get(t) ?? 0) + 1);
  const slots: Slot[] = [];
  const step = Math.max(5, rules.slotMinutes);
  for (let m = rules.openMinute; m + durationMinutes <= rules.closeMinute; m += step) {
    const startsAt = start + m * MINUTE_MS;
    if (startsAt < now + leadMinutes * MINUTE_MS) continue;
    const left = rules.capacity - (counts.get(startsAt) ?? 0);
    slots.push({ startsAt, label: wibTime(startsAt), left: Math.max(0, left) });
  }
  return slots;
}

export function minuteLabel(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
