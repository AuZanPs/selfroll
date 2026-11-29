import { describe, expect, it } from 'vitest';
import { normalizeWhatsapp, rupiah, slugify } from './format';

describe('format', () => {
  it('writes rupiah with comma thousands', () => {
    expect(rupiah(149000)).toBe('Rp149,000');
  });

  it('normalizes Indonesian WhatsApp numbers', () => {
    expect(normalizeWhatsapp('0812-3456-7890')).toBe('6281234567890');
    expect(normalizeWhatsapp('+62 812 3456 7890')).toBe('6281234567890');
    expect(normalizeWhatsapp('81234567890')).toBe('6281234567890');
    expect(normalizeWhatsapp('123')).toBeNull();
  });

  it('slugifies studio names', () => {
    expect(slugify('Kala Studio — Jakarta Selatan')).toBe('kala-studio-jakarta-selatan');
  });
});
