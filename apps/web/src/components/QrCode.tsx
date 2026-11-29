import { useMemo } from 'react';
import { renderSVG } from 'uqr';
import { cn } from '@/lib/cn';

/**
 * A QR code as inline SVG. Always dark modules on white, in both modes:
 * phone cameras read that most reliably, and it prints the same.
 */
export function QrCode({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const svg = useMemo(
    () =>
      renderSVG(value, {
        ecc: 'M',
        border: 2,
        pixelSize: 8,
        blackColor: '#0f1216',
        whiteColor: '#ffffff',
      }),
    [value],
  );
  return (
    <div
      className={cn('qr', className)}
      role="img"
      aria-label={label}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
