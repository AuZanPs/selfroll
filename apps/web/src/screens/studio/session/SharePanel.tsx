import { useEffect, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import {
  galleryMessage,
  normalizeWhatsapp,
  shortDate,
  whatsappLink,
  type SessionDetail,
  type Studio,
} from '@klise/shared';
import { copyText } from '@/lib/format';
import {
  CheckCircleIcon,
  CopyIcon,
  DownloadIcon,
  ExternalIcon,
  EyeIcon,
  LockIcon,
  PrinterIcon,
  WhatsappIcon,
} from '@/components/icons';
import { QrCode } from '@/components/QrCode';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toast';
import { button } from '@/components/ui/variants';

/** `0812-3456-7890` from `6281234567890`, for showing a number back to the operator. */
function localNumber(intl: string): string {
  const local = intl.startsWith('62') ? `0${intl.slice(2)}` : intl;
  return local.replace(/(\d{4})(\d{4})(\d+)/, '$1-$2-$3');
}

/**
 * After "Kirim": the QR to scan right there in the studio, the link, the
 * WhatsApp hand-off and a printable QR card, plus how the gallery is doing.
 */
export function SharePanel({
  session,
  studio,
  headingRef,
}: {
  session: SessionDetail;
  studio: Studio;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const [printing, setPrinting] = useState(false);
  const url = session.galleryUrl;
  const expires = session.expiresAt ? shortDate(session.expiresAt) : null;
  const message = galleryMessage({
    customerName: session.customerName,
    studioName: studio.name,
    url,
    expiresOn: expires ?? '-',
  });
  const number = normalizeWhatsapp(session.customerWhatsapp);
  const waHref = number
    ? whatsappLink(number, message)
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    // Let the card render into the page before the print dialog snapshots it.
    const frame = requestAnimationFrame(() => {
      window.print();
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);

  return (
    <section className="share" aria-labelledby="share-title">
      <div className="share__qr">
        <QrCode value={url} label={`QR galeri ${session.customerName}`} />
        <p className="share__code">
          Kode <span className="mono">{session.code}</span>
        </p>
      </div>
      <div className="share__body">
        <p className="live-badge">
          <CheckCircleIcon size={16} strokeWidth={2} />
          Galeri live
        </p>
        <h2 id="share-title" ref={headingRef} tabIndex={-1} className="share__title">
          Soft file siap untuk {session.customerName}
        </h2>
        <p className="share__text">
          Minta pelanggan scan QR ini dengan kamera HP, atau kirim link-nya lewat WhatsApp.
        </p>

        <div className="share__link">
          <label htmlFor="gallery-link" className="sr-only">
            Link galeri
          </label>
          <input
            id="gallery-link"
            className="input share__link-input"
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button
            variant="secondary"
            onClick={async () =>
              toast(
                (await copyText(url))
                  ? 'Link galeri disalin.'
                  : 'Belum bisa menyalin. Salin manual ya.',
              )
            }
          >
            <CopyIcon size={18} />
            Salin
          </Button>
        </div>

        <div className="share__actions">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={button({ variant: 'primary', size: 'lg' })}
          >
            <WhatsappIcon size={20} />
            {number ? `Kirim ke ${localNumber(number)}` : 'Kirim via WhatsApp'}
          </a>
          <Button variant="outline" size="lg" onClick={() => setPrinting(true)}>
            <PrinterIcon size={20} />
            Cetak kartu QR
          </Button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={button({ variant: 'ghost', size: 'lg' })}
          >
            <ExternalIcon size={18} />
            Buka galeri
          </a>
        </div>

        <dl className="share__stats">
          <div>
            <dt>
              <EyeIcon size={16} /> Dilihat
            </dt>
            <dd>{session.viewCount.toLocaleString('id-ID')} kali</dd>
          </div>
          <div>
            <dt>
              <DownloadIcon size={16} /> Diunduh
            </dt>
            <dd>{session.downloadCount.toLocaleString('id-ID')} foto</dd>
          </div>
          <div>
            <dt>Tersedia sampai</dt>
            <dd>{expires ?? '-'}</dd>
          </div>
          <div>
            <dt>
              <LockIcon size={16} /> PIN
            </dt>
            <dd>{session.hasPin ? 'Aktif' : 'Tidak'}</dd>
          </div>
        </dl>
      </div>

      {printing
        ? createPortal(
            <div className="print-card">
              <p className="print-card__studio">{studio.name}</p>
              <p className="print-card__title">Soft file {session.customerName}</p>
              <QrCode value={url} label="QR galeri" className="print-card__qr" />
              <p className="print-card__step">
                Scan QR dengan kamera HP untuk membuka dan mengunduh semua foto.
              </p>
              <p className="print-card__code">
                Kode galeri: <strong>{session.code}</strong>
              </p>
              <p className="print-card__url">{url.replace(/^https?:\/\//, '')}</p>
              {expires ? <p className="print-card__expires">Tersedia sampai {expires}</p> : null}
              {session.hasPin ? (
                <p className="print-card__expires">Galeri ini memakai PIN dari studio.</p>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
