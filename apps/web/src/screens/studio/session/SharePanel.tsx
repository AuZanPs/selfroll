import { useEffect, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import {
  galleryMessage,
  normalizeWhatsapp,
  shortDate,
  whatsappLink,
  type SessionDetail,
  type Studio,
} from '@selfroll/shared';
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
 * After "Send": the QR to scan right there in the studio, the link, the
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
        <QrCode value={url} label={`Gallery QR code for ${session.customerName}`} />
        <p className="share__code">
          Code <span className="mono">{session.code}</span>
        </p>
      </div>
      <div className="share__body">
        <p className="live-badge">
          <CheckCircleIcon size={16} strokeWidth={2} />
          Gallery live
        </p>
        <h2 id="share-title" ref={headingRef} tabIndex={-1} className="share__title">
          Soft files ready for {session.customerName}
        </h2>
        <p className="share__text">
          Ask the customer to scan this QR code with their phone camera, or send the link on
          WhatsApp.
        </p>

        <div className="share__link">
          <label htmlFor="gallery-link" className="sr-only">
            Gallery link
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
                  ? 'Gallery link copied.'
                  : 'Could not copy. Select the link and copy it.',
              )
            }
          >
            <CopyIcon size={18} />
            Copy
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
            {number ? `Send to ${localNumber(number)}` : 'Send on WhatsApp'}
          </a>
          <Button variant="outline" size="lg" onClick={() => setPrinting(true)}>
            <PrinterIcon size={20} />
            Print QR card
          </Button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={button({ variant: 'ghost', size: 'lg' })}
          >
            <ExternalIcon size={18} />
            Open gallery
          </a>
        </div>

        <dl className="share__stats">
          <div>
            <dt>
              <EyeIcon size={16} /> Views
            </dt>
            <dd>{session.viewCount.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>
              <DownloadIcon size={16} /> Downloads
            </dt>
            <dd>{session.downloadCount.toLocaleString('en-US')} photos</dd>
          </div>
          <div>
            <dt>Available until</dt>
            <dd>{expires ?? '-'}</dd>
          </div>
          <div>
            <dt>
              <LockIcon size={16} /> PIN
            </dt>
            <dd>{session.hasPin ? 'On' : 'Off'}</dd>
          </div>
        </dl>
      </div>

      {printing
        ? createPortal(
            <div className="print-card">
              <p className="print-card__studio">{studio.name}</p>
              <p className="print-card__title">Photos for {session.customerName}</p>
              <QrCode value={url} label="Gallery QR code" className="print-card__qr" />
              <p className="print-card__step">
                Scan with your phone camera to open and download all your photos.
              </p>
              <p className="print-card__code">
                Gallery code: <strong>{session.code}</strong>
              </p>
              <p className="print-card__url">{url.replace(/^https?:\/\//, '')}</p>
              {expires ? <p className="print-card__expires">Available until {expires}</p> : null}
              {session.hasPin ? (
                <p className="print-card__expires">This gallery uses a PIN from the studio.</p>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
