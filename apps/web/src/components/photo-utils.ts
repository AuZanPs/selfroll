/** Browsers outside Safari cannot show a HEIC original, only its thumbnail. */
export function isHeicName(filename: string): boolean {
  return /\.(heic|heif)$/i.test(filename);
}

/** CSS aspect-ratio for a photo, portrait 2:3 when the size is unknown. */
export function photoRatio(width: number | null, height: number | null): string {
  return width && height ? `${width} / ${height}` : '2 / 3';
}

/** Width over height, clamped so a panorama or a sliver cannot wreck a justified row. */
export function photoAspect(width: number | null, height: number | null): number {
  const r = width && height ? width / height : 2 / 3;
  return Math.min(2.2, Math.max(0.5, r));
}
