import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { normalizeWhatsapp, whatsappLink } from '@klise/shared';
import { api, isApiError, qk, type ApiError } from '@/lib/api';
import { useTitle } from '@/lib/use-title';
import { GalleryView } from '@/components/GalleryView';
import { ClockIcon, ImageIcon, KliseMark, LockIcon, WhatsappIcon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Feedback';

function pinKey(code: string) {
  return `klise-pin-${code}`;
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
      ? `Foto ${data.customerName} · ${data.studio.name}`
      : data?.locked
        ? data.studioName
        : 'Galeri foto',
    data && !data.locked ? '' : 'Klise',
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
        <p className="cg-state__title">Galeri belum bisa dibuka.</p>
        <p className="cg-state__text">Sinyalnya mungkin lagi lemah. Coba lagi sebentar.</p>
        <Button
          variant="primary"
          shape="pill"
          onClick={() => void query.refetch()}
          pending={query.isFetching}
        >
          Coba lagi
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
    <div className="cg" role="status" aria-label="Memuat galeri">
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
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="cg__cell">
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
      <h1 className="cg-state__title">Galeri ini pakai PIN</h1>
      <p className="cg-state__text">Masukkan PIN yang dikasih studio waktu sesi foto kamu.</p>
      <form className="cg-pin" onSubmit={submit} noValidate>
        <Field
          label="PIN"
          error={
            touched && !valid
              ? 'PIN berisi 4 sampai 6 angka.'
              : wrong && !touched
                ? 'PIN-nya belum cocok. Coba lagi ya.'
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
          Buka galeri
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
        {kind === 'expired' ? 'Galeri ini sudah tidak tersedia' : 'Galeri tidak ditemukan'}
      </h1>
      <p className="cg-state__text">
        {kind === 'expired'
          ? 'Masa simpan soft file-nya sudah lewat, jadi foto-fotonya sudah dihapus dari server. Kalau masih butuh, coba tanya studionya ya.'
          : 'Kodenya mungkin salah ketik. Coba scan ulang QR dari studio atau buka lagi link dari WhatsApp.'}
      </p>
      {wa ? (
        <a
          className="cg__download cg__download--inline"
          href={whatsappLink(wa, 'Halo kak, aku mau tanya soal soft file sesi foto aku.')}
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsappIcon size={20} />
          Chat {studioName ?? 'studio'} via WhatsApp
        </a>
      ) : null}
      <p className="cg-state__brand">
        <KliseMark size={16} /> Klise
      </p>
    </div>
  );
}
