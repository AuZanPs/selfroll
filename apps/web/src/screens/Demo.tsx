import { DAY_MS, type Gallery, type Photo } from '@selfroll/shared';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTitle } from '@/lib/use-title';
import { GalleryView } from '@/components/GalleryView';
import { button } from '@/components/ui/variants';

// Studio backdrops in muted, paper-like tones, each with a darker floor and
// figures in the same family (data URIs cannot use CSS variables).
const SETS = [
  { wall: '#e6dccf', floor: '#cdbfae', ink: '#6d5a48' },
  { wall: '#d7ddd3', floor: '#bcc5b6', ink: '#4f5d4c' },
  { wall: '#e8d8d3', floor: '#d2bcb5', ink: '#74514a' },
  { wall: '#d6dbe2', floor: '#bac2cd', ink: '#4c5867' },
  { wall: '#ece7de', floor: '#d6cfc2', ink: '#5d584f' },
  { wall: '#dcd3df', floor: '#c4b8c9', ink: '#5e4e66' },
];

/** A placeholder frame: a backdrop, a floor and one to four figures. */
function frameSvg(n: number, width: number, height: number): string {
  const { wall, floor, ink } = SETS[(n * 5) % SETS.length]!;
  const people = (n % 4) + 1;
  const floorY = Math.round(height * 0.78);
  const gap = width / (people + 1);
  const headR = Math.round(Math.min(width, height) * 0.07);
  let figures = '';
  for (let i = 1; i <= people; i++) {
    const cx = Math.round(gap * i + ((n * 7 + i * 13) % 9) - 4);
    const lift = ((n + i) % 3) * headR * 0.4;
    const headY = Math.round(height * 0.42 - lift);
    figures += `<circle cx="${cx}" cy="${headY}" r="${headR}" fill="${ink}"/>`;
    figures += `<rect x="${cx - headR * 1.5}" y="${headY + headR * 1.25}" width="${headR * 3}" height="${floorY - headY - headR * 1.25}" rx="${headR * 1.2}" fill="${ink}"/>`;
  }
  const label = `No. ${String(n + 1).padStart(2, '0')}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${wall}"/><rect y="${floorY}" width="${width}" height="${height - floorY}" fill="${floor}"/>${figures}<text x="${width - 16}" y="${height - 16}" text-anchor="end" font-family="monospace" font-size="${Math.round(width / 18)}" fill="${ink}">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function demoGallery(): Gallery {
  const now = Date.now();
  const photos: Photo[] = Array.from({ length: 24 }, (_, n) => {
    const landscape = n % 5 === 2;
    const width = landscape ? 600 : 400;
    const height = landscape ? 400 : n % 4 === 1 ? 500 : 600;
    const src = frameSvg(n, width, height);
    return {
      id: `demo-${n}`,
      filename: `KLISE_${String(n + 1).padStart(4, '0')}.jpg`,
      bytes: 5_800_000 + ((n * 211_000) % 2_400_000),
      width,
      height,
      createdAt: now - (24 - n) * 30_000,
      thumbUrl: src,
      url: src,
    };
  });
  return {
    locked: false,
    code: 'example2',
    customerName: 'Dinda & friends',
    deliveredAt: now,
    expiresAt: now + 14 * DAY_MS,
    studio: {
      name: 'Ruang Senyum',
      slug: 'ruang-senyum',
      whatsapp: null,
      instagram: null,
      note: 'Thanks for shooting with us! Tag us when you post, we love seeing them.',
    },
    poweredBy: true,
    photos,
    bytes: photos.reduce((sum, p) => sum + p.bytes, 0),
  };
}

/** /example: the customer gallery with placeholder frames and no API. */
export function Demo() {
  useTitle('Example gallery');
  const gallery = useMemo(demoGallery, []);
  return (
    <>
      <div className="demo-banner">
        <p>
          <strong>This is an example customer gallery.</strong>{' '}
          <span className="demo-banner__sub">
            It is what your customers see after scanning the QR code.
          </span>
        </p>
        <Link
          to="/signup"
          className={button({
            variant: 'primary',
            size: 'sm',
            shape: 'pill',
            class: 'demo-banner__cta',
          })}
        >
          Start free trial
        </Link>
      </div>
      <GalleryView gallery={gallery} demo />
    </>
  );
}
