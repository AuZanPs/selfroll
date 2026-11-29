import { DAY_MS, type Gallery, type Photo } from '@klise/shared';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTitle } from '@/lib/use-title';
import { GalleryView } from '@/components/GalleryView';
import { button } from '@/components/ui/variants';

// Flat tones that read on light and dark pages alike (data URIs cannot use
// CSS variables).
const WALLS = ['#d9dadd', '#cfd1d4', '#e3e1dc', '#c8ccd0', '#dcd8d2', '#d3d6d9'];
const INK = '#5b5f66';
const FLOOR = '#b9bcc1';

/** A placeholder frame: a backdrop, a floor and one to four figures. */
function frameSvg(n: number, width: number, height: number): string {
  const wall = WALLS[n % WALLS.length];
  const people = (n % 4) + 1;
  const floorY = Math.round(height * 0.78);
  const gap = width / (people + 1);
  const headR = Math.round(Math.min(width, height) * 0.07);
  let figures = '';
  for (let i = 1; i <= people; i++) {
    const cx = Math.round(gap * i + ((n * 7 + i * 13) % 9) - 4);
    const lift = ((n + i) % 3) * headR * 0.4;
    const headY = Math.round(height * 0.42 - lift);
    figures += `<circle cx="${cx}" cy="${headY}" r="${headR}" fill="${INK}"/>`;
    figures += `<rect x="${cx - headR * 1.5}" y="${headY + headR * 1.25}" width="${headR * 3}" height="${floorY - headY - headR * 1.25}" rx="${headR * 1.2}" fill="${INK}"/>`;
  }
  const label = `No. ${String(n + 1).padStart(2, '0')}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${wall}"/><rect y="${floorY}" width="${width}" height="${height - floorY}" fill="${FLOOR}"/>${figures}<text x="${width - 16}" y="${height - 16}" text-anchor="end" font-family="monospace" font-size="${Math.round(width / 18)}" fill="${INK}">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function demoGallery(): Gallery {
  const now = Date.now();
  const photos: Photo[] = Array.from({ length: 24 }, (_, n) => {
    const landscape = n % 7 === 3;
    const width = landscape ? 600 : 400;
    const height = landscape ? 400 : n % 5 === 2 ? 500 : 600;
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
    code: 'contoh24',
    customerName: 'Dinda & teman',
    deliveredAt: now,
    expiresAt: now + 14 * DAY_MS,
    studio: {
      name: 'Studio Contoh',
      slug: 'studio-contoh',
      whatsapp: null,
      instagram: null,
      note: 'Makasih sudah foto bareng kami! Jangan lupa tag kami waktu posting ya.',
    },
    poweredBy: true,
    photos,
    bytes: photos.reduce((sum, p) => sum + p.bytes, 0),
  };
}

/** /contoh: the customer gallery with placeholder frames and no API. */
export function Demo() {
  useTitle('Contoh galeri');
  const gallery = useMemo(demoGallery, []);
  return (
    <>
      <div className="demo-banner">
        <p>
          <strong>Ini contoh galeri pelanggan.</strong> Begini tampilannya di HP mereka setelah scan
          QR.
        </p>
        <Link to="/daftar" className={button({ variant: 'primary', size: 'sm', shape: 'pill' })}>
          Coba gratis
        </Link>
      </div>
      <GalleryView gallery={gallery} demo />
    </>
  );
}
