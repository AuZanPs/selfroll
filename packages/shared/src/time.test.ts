import { describe, expect, it } from 'vitest';
import { daySlots, wibDate, wibDayStart, wibTime } from './time';

describe('WIB time', () => {
  it('maps a UTC instant to the Jakarta calendar day', () => {
    // 2026-11-29 18:30 UTC is 01:30 on the 30th in Jakarta.
    expect(wibDate(Date.UTC(2026, 10, 29, 18, 30))).toBe('2026-11-30');
    expect(wibTime(Date.UTC(2026, 10, 29, 18, 30))).toBe('01:30');
  });

  it('starts the day at 00:00 WIB', () => {
    expect(wibDayStart('2026-11-30')).toBe(Date.UTC(2026, 10, 29, 17, 0));
  });
});

describe('daySlots', () => {
  const rules = { openMinute: 600, closeMinute: 720, slotMinutes: 30, capacity: 2 };
  const day = '2026-12-01';
  const longAgo = 0;

  it('fills the opening hours with slots that fit the package', () => {
    const slots = daySlots(day, rules, 30, [], longAgo);
    expect(slots.map((s) => s.label)).toEqual(['10:00', '10:30', '11:00', '11:30']);
    expect(slots.every((s) => s.left === 2)).toBe(true);
  });

  it('leaves out slots that would run past closing', () => {
    expect(daySlots(day, rules, 60, [], longAgo).map((s) => s.label)).toEqual([
      '10:00',
      '10:30',
      '11:00',
    ]);
  });

  it('counts bookings against capacity', () => {
    const ten = wibDayStart(day) + 600 * 60_000;
    const slots = daySlots(day, rules, 30, [ten, ten], longAgo);
    expect(slots[0]?.left).toBe(0);
    expect(slots[1]?.left).toBe(2);
  });

  it('hides slots that start too soon', () => {
    const now = wibDayStart(day) + 620 * 60_000; // 10:20
    expect(daySlots(day, rules, 30, [], now)[0]?.label).toBe('11:00');
  });
});
