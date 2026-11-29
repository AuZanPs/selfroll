import { useState, type CSSProperties, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { normalizeWhatsapp, whatsappLink } from '@selfroll/shared';
import { api, isApiError, qk, type ApiError } from '@/lib/api';
import { useTitle } from '@/lib/use-title';
import { GalleryView } from '@/components/GalleryView';
import { ClockIcon, ImageIcon, BrandMark, LockIcon, WhatsappIcon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Feedback';

function pinKey(code: string) {
  return `selfroll-pin-${code}`;
}

function readPin(code: string): string | null {
  try {
    return sessionStorage.getItem(pinKey(code));
  } catch {
    return null;
  }
}

export function GalleryScreen() {
  const { code = '' } = useParams();
  const [pin, setPin] = useState<string | null>(() => readPin(code));
  const query = useQuery({
    queryKey: qk.gallery(code, pin),
    queryFn: () => api.gallery.get(code, pin),
    // Photo links carry a short-lived token; keep them fresh enough.
    staleTime: 10 * 60_000,
  });
  const data = query.data;
  useTitle(
    data && !data.locked
      ? `${data.customerName}'s photos · ${data.studio.name}`
      : data?.locked
        ? data.studioName
        : 'Photo gallery',
    data && !data.locked ? '' : 'Selfroll',
  );

  if (query.isPending) return <GallerySkeleton />;

  if (query.error) {
    const error = query.error;
    if (isApiError(error) && (error.status === 401 || error.status === 403) && pin) {
      return <PinScreen studioName={null} wrong onSubmit={(next) => remember(next)} />;
    }
    if (isApiError(error) && error.status === 410)
      return <GoneScreen kind="expired" error={error} />;
    if (isApiError(error) && error.status === 404)
      return <GoneScreen kind="missing" error={error} />;
    return (
      <div className="cg-state">
        <p className="cg-state__title">This gallery could not open.</p>
        <p className="cg-state__text">The signal may be weak. Give it a moment and try again.</p>
        <Button
          variant="primary"
          shape="pill"
          onClick={() => void query.refetch()}
          pending={query.isFetching}
        >
          Try again
        </Button>
      </div>
    );
  }

  function remember(next: string) {
    try {
      sessionStorage.setItem(pinKey(code), next);
    } catch {
      /* private mode: the PIN is asked again on reload */
    }
    setPin(next);
  }

  const result = query.data;
  if (result.locked) {
    return <PinScreen studioName={result.studioName} wrong={Boolean(pin)} onSubmit={remember} />;
  }

  return (
    <GalleryView
      gallery={result}
      onDownloaded={(count) => {
        void api.gallery.downloaded(code, Math.min(count, 1000)).catch(() => {});
      }}
    />
  );
}

function GallerySkeleton() {
  return (
    <div className="cg" role="status" aria-label="Loading gallery">
      <header className="cg__bar">
        <Skeleton style={{ width: 140, height: 20 }} />
      </header>
      <section className="cg__intro">
        <Skeleton style={{ width: '60%', height: 34 }} />
        <Skeleton style={{ width: '40%', height: 18, marginTop: 12 }} />
      </section>
      <div className="cg__actions">
        <Skeleton style={{ height: 52, borderRadius: 999 }} />
      </div>
      <ul className="cg__grid" aria-hidden="true">
        {[0.67, 1.5, 0.67, 0.8, 0.67, 1.33, 0.67, 0.8, 1.5, 0.67].map((r, i) => (
          <li key={i} className="cg__cell" style={{ '--r': r } as CSSProperties}>
            <Skeleton className="cg__tile-skeleton" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function PinScreen({
  studioName,
  wrong,
  onSubmit,
}: {
  studioName: string | null;
  wrong: boolean;
  onSubmit: (pin: string) => void;
}) {
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = /^\d{4,6}$/.test(value);
  function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (valid) onSubmit(value);
  }
  return (
    <div className="cg-state">
      <span className="cg-state__icon" aria-hidden="true">
        <LockIcon size={26} />
      </span>
      {studioName ? <p className="cg-state__eyebrow">{studioName}</p> : null}
      <h1 className="cg-state__title">This gallery has a PIN</h1>
      <p className="cg-state__text">Enter the PIN the studio gave you at your session.</p>
      <form className="cg-pin" onSubmit={submit} noValidate>
        <Field
          label="PIN"
          error={
            touched && !valid
              ? 'The PIN is 4 to 6 digits.'
              : wrong && !touched
                ? 'That PIN does not match. Try again.'
                : null
          }
        >
          {(p) => (
            <Input
              {...p}
              className="input--pin input--pin-lg"
              value={value}
              onChange={(e) => {
                setTouched(false);
                setValue(e.target.value.replace(/\D/g, '').slice(0, 6));
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
            />
          )}
        </Field>
        <Button type="submit" variant="primary" size="lg" shape="pill" block>
          Open gallery
        </Button>
      </form>
    </div>
  );
}

function GoneScreen({ kind, error }: { kind: 'expired' | 'missing'; error: ApiError }) {
  // An expired answer may carry the studio's contact; use it when it does.
  const body = error.body;
  const studio = (body.studio && typeof body.studio === 'object' ? body.studio : body) as Record<
    string,
    unknown
  >;
  const studioName =
    typeof studio.name === 'string'
      ? studio.name
      : typeof body.studioName === 'string'
        ? body.studioName
        : null;
  // The expired answer carries the studio's WhatsApp number as its message.
  const rawWa =
    typeof studio.whatsapp === 'string'
      ? studio.whatsapp
      : typeof body.message === 'string'
        ? body.message
        : null;
  const wa = kind === 'expired' ? normalizeWhatsapp(rawWa) : null;
  return (
    <div className="cg-state">
      <span className="cg-state__icon" aria-hidden="true">
        {kind === 'expired' ? <ClockIcon size={26} /> : <ImageIcon size={26} />}
      </span>
      {studioName ? <p className="cg-state__eyebrow">{studioName}</p> : null}
      <h1 className="cg-state__title">
        {kind === 'expired' ? 'This gallery has expired' : 'Gallery not found'}
      </h1>
      <p className="cg-state__text">
        {kind === 'expired'
          ? 'Its storage period has ended, so the photos have been removed from our servers. If you still need them, ask the studio.'
          : 'The code may have a typo. Scan the studio’s QR code again, or reopen the link from WhatsApp.'}
      </p>
      {wa ? (
        <a
          className="cg__download cg__download--inline"
          href={whatsappLink(
            wa,
            'Hi, I have a question about the soft files from my photo session.',
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsappIcon size={20} />
          Chat with {studioName ?? 'the studio'} on WhatsApp
        </a>
      ) : null}
      <p className="cg-state__brand">
        <BrandMark size={16} /> Selfroll
      </p>
    </div>
  );
}
