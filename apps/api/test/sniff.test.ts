import { describe, expect, it } from 'vitest';
import { sniffImage } from '../src/lib/sniff';

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );

describe('sniffImage', () => {
  it('recognises the photo formats studios upload', () => {
    expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImage(bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffImage(bytes('RIFF', [0, 0, 0, 0], 'WEBP'))).toBe('image/webp');
    expect(sniffImage(bytes([0, 0, 0, 0x18], 'ftypheic'))).toBe('image/heic');
    expect(sniffImage(bytes([0, 0, 0, 0x18], 'ftypmif1'))).toBe('image/heif');
  });

  it('refuses anything else, whatever it claims to be', () => {
    expect(sniffImage(bytes('<!doctype html>'))).toBeNull();
    expect(sniffImage(bytes('<svg xmlns='))).toBeNull();
    expect(sniffImage(bytes([0, 0, 0, 0x18], 'ftypmp42'))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});
