import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DAY_MS,
  normalizeWhatsapp,
  rupiah,
  wibDate,
  wibTime,
  type BookingConfirmation,
  type Package,
  type PublicStudio,
} from '@selfroll/shared';
import { api, isApiError, qk } from '@/lib/api';
import { cn } from '@/lib/cn';
import { dayMonth, errorText, longDate, wibNoon, weekdayShort } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import {
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  InstagramIcon,
  BrandMark,
  PeopleIcon,
  PinIcon,
  WhatsappIcon,
} from '@/components/icons';
import { PageLoading } from '@/components/Spinner';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { Notice, Skeleton } from '@/components/ui/Feedback';

const DAYS = 14;

export function Booking() {
  const { slug = '' } = useParams();
  const studio = useQuery({
    queryKey: qk.publicStudio(slug),
    queryFn: () => api.public.studio(slug),
  });
  useTitle(studio.data ? `Book ${studio.data.name}` : 'Book a session');

  if (studio.isPending) return <PageLoading />;
  if (studio.error) {
    const missing = isApiError(studio.error) && studio.error.status === 404;
    return (
      <div className="cg-state">
        <h1 className="cg-state__title">
          {missing ? 'Studio not found' : 'This booking page could not open'}
        </h1>
        <p className="cg-state__text">
          {missing
            ? 'No studio uses this booking address. Check the link from the studio.'
            : 'The connection may be weak. Try reloading in a moment.'}
        </p>
        {!missing ? (
          <Button variant="primary" shape="pill" onClick={() => void studio.refetch()}>
            Try again
          </Button>
        ) : null}
      </div>
    );
  }
  return <BookingPage studio={studio.data} slug={slug} />;
}

function StudioHead({ studio }: { studio: PublicStudio }) {
  const ig = studio.instagram?.replace(/^@/, '');
  return (
    <header className="bk__head">
      <h1 className="bk__name">{studio.name}</h1>
      {studio.city || studio.address ? (
        <p className="bk__where">
          <PinIcon size={16} />
          {[studio.address, studio.city].filter(Boolean).join(', ')}
        </p>
      ) : null}
      <div className="bk__links">
        {studio.whatsapp ? (
          <a
            href={`https://wa.me/${studio.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="bk__link"
          >
            <WhatsappIcon size={18} />
            WhatsApp
          </a>
        ) : null}
        {ig ? (
          <a
            href={`https://instagram.com/${encodeURIComponent(ig)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="bk__link"
          >
            <InstagramIcon size={18} />@{ig}
          </a>
        ) : null}
      </div>
    </header>
  );
}

function BookingPage({ studio, slug }: { studio: PublicStudio; slug: string }) {
  const packages = studio.packages.filter((p) => p.active);
  const [packageId, setPackageId] = useState<string | null>(
    packages.length === 1 ? (packages[0]?.id ?? null) : null,
  );
  const [date, setDate] = useState(() => wibDate(Date.now()));
  const [slot, setSlot] = useState<number | null>(null);
  const [done, setDone] = useState<BookingConfirmation | null>(null);
  const pkg = packages.find((p) => p.id === packageId) ?? null;

  const footer = studio.poweredBy ? (
    <footer className="bk__foot">
      <Link to="/" className="cg__powered">
        <BrandMark size={16} />
        Booking by Selfroll
      </Link>
    </footer>
  ) : null;

  if (done) {
    return (
      <div className="bk">
        <StudioHead studio={studio} />
        <Confirmation
          booking={done}
          onAgain={() => {
            setDone(null);
            setSlot(null);
          }}
        />
        {footer}
      </div>
    );
  }

  return (
    <div className="bk">
      <StudioHead studio={studio} />
      {!studio.bookingEnabled ? (
        <Notice
          tone="info"
          title="Online booking is closed for now"
          action={
            studio.whatsapp ? (
              <a
                className="link-strong"
                href={`https://wa.me/${studio.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Chat with the studio
              </a>
            ) : undefined
          }
        >
          For now, book on WhatsApp or walk in to the studio.
        </Notice>
      ) : packages.length === 0 ? (
        <Notice tone="info" title="No packages to book yet">
          This studio has not added any packages. Contact the studio directly.
        </Notice>
      ) : (
        <>
          <section className="bk__step" aria-labelledby="bk-pkg">
            <h2 id="bk-pkg" className="bk__step-title">
              <span className="bk__num">1</span> Choose a package
            </h2>
            <PackageChoice
              packages={packages}
              value={packageId}
              onChange={(id) => {
                setPackageId(id);
                setSlot(null);
              }}
            />
          </section>

          <section className="bk__step" aria-labelledby="bk-date" data-disabled={!pkg || undefined}>
            <h2 id="bk-date" className="bk__step-title">
              <span className="bk__num">2</span> Pick a date
            </h2>
            <DateStrip
              value={date}
              onChange={(d) => {
                setDate(d);
                setSlot(null);
              }}
            />
          </section>

          <section className="bk__step" aria-labelledby="bk-time">
            <h2 id="bk-time" className="bk__step-title">
              <span className="bk__num">3</span> Pick a time
            </h2>
            {pkg ? (
              <Slots slug={slug} date={date} pkg={pkg} value={slot} onChange={setSlot} />
            ) : (
              <p className="bk__muted bk__placeholder">Choose a package first to see open times.</p>
            )}
          </section>

          <section className="bk__step" aria-labelledby="bk-form">
            <h2 id="bk-form" className="bk__step-title">
              <span className="bk__num">4</span> Your details
            </h2>
            <BookingForm
              slug={slug}
              pkg={pkg}
              slot={slot}
              onSlotGone={() => setSlot(null)}
              onBooked={setDone}
            />
          </section>
        </>
      )}
      {footer}
    </div>
  );
}

function PackageChoice({
  packages,
  value,
  onChange,
}: {
  packages: Package[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <div className="bk__packages" role="radiogroup" aria-labelledby="bk-pkg">
      {packages.map((p) => (
        <label key={p.id} className={cn('bk__package', value === p.id && 'is-selected')}>
          <input
            type="radio"
            name="package"
            value={p.id}
            checked={value === p.id}
            onChange={() => onChange(p.id)}
            className="sr-only"
          />
          <span className="bk__package-top">
            <span className="bk__package-name">{p.name}</span>
            <span className="bk__package-price">{rupiah(p.price)}</span>
          </span>
          <span className="bk__package-meta">
            <span>
              <ClockIcon size={15} /> {p.durationMinutes} min
            </span>
            <span>
              <PeopleIcon size={15} /> {p.maxPeople > 1 ? `1–${p.maxPeople} people` : '1 person'}
            </span>
          </span>
          {p.description ? <span className="bk__package-desc">{p.description}</span> : null}
        </label>
      ))}
    </div>
  );
}

function DateStrip({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const days = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: DAYS }, (_, i) => wibDate(now + i * DAY_MS));
  }, []);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(0, days.indexOf(value));

  function onKeyDown(event: KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = Math.min(days.length - 1, Math.max(0, at + step));
    const day = days[next];
    if (!day) return;
    onChange(day);
    refs.current[next]?.focus();
  }

  return (
    <div className="bk__dates" role="radiogroup" aria-labelledby="bk-date" onKeyDown={onKeyDown}>
      {days.map((day, i) => {
        const noon = wibNoon(day);
        const selected = day === value;
        return (
          <button
            key={day}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={longDate(noon)}
            tabIndex={selected ? 0 : -1}
            className="bk__date"
            onClick={() => onChange(day)}
          >
            <span className="bk__date-week">
              {i === 0 ? 'Today' : i === 1 ? 'Tmrw' : weekdayShort(noon)}
            </span>
            <span className="bk__date-day">{Number(day.slice(8, 10))}</span>
            <span className="bk__date-month">{dayMonth(noon).split(' ')[1]}</span>
          </button>
        );
      })}
    </div>
  );
}

function Slots({
  slug,
  date,
  pkg,
  value,
  onChange,
}: {
  slug: string;
  date: string;
  pkg: Package;
  value: number | null;
  onChange: (startsAt: number) => void;
}) {
  const slots = useQuery({
    queryKey: qk.slots(slug, date, pkg.id),
    queryFn: () => api.public.slots(slug, date, pkg.id),
    staleTime: 15_000,
  });
  if (slots.isPending)
    return (
      <div className="bk__slots" aria-busy="true">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} style={{ height: 56 }} />
        ))}
      </div>
    );
  if (slots.error)
    return (
      <Notice
        tone="error"
        title="Times could not load."
        action={
          <button type="button" className="link-strong" onClick={() => void slots.refetch()}>
            Try again
          </button>
        }
      />
    );
  const list = slots.data.slots;
  if (list.length === 0)
    return <p className="bk__muted">No times left on this date. Try another day.</p>;
  return (
    <div className="bk__slots" role="radiogroup" aria-labelledby="bk-time">
      {list.map((s) => {
        const full = s.left <= 0;
        const selected = value === s.startsAt;
        return (
          <button
            key={s.startsAt}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={full}
            className="bk__slot"
            onClick={() => onChange(s.startsAt)}
          >
            <span className="bk__slot-time">{s.label}</span>
            <span className="bk__slot-left">{full ? 'Full' : `${s.left} left`}</span>
          </button>
        );
      })}
    </div>
  );
}

function BookingForm({
  slug,
  pkg,
  slot,
  onSlotGone,
  onBooked,
}: {
  slug: string;
  pkg: Package | null;
  slot: number | null;
  onSlotGone: () => void;
  onBooked: (b: BookingConfirmation) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [people, setPeople] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const max = pkg?.maxPeople ?? 1;

  const book = useMutation({
    mutationFn: (input: Parameters<typeof api.public.book>[1]) => api.public.book(slug, input),
    onSuccess: onBooked,
    onError: (error) => {
      if (isApiError(error, 'slot_full')) {
        onSlotGone();
        void queryClient.invalidateQueries({ queryKey: ['slots', slug] });
      }
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!pkg) next.form = 'Choose a package first.';
    else if (slot === null) next.form = 'Pick a time first.';
    if (!name.trim()) next.name = 'Enter your name.';
    const wa = normalizeWhatsapp(whatsapp);
    if (!wa) next.whatsapp = 'That WhatsApp number does not look right. Example: 0812 3456 7890.';
    setErrors(next);
    if (Object.keys(next).length || !pkg || slot === null || !wa) return;
    book.mutate({
      packageId: pkg.id,
      startsAt: slot,
      customerName: name.trim(),
      customerWhatsapp: wa,
      people: Math.min(Math.max(1, people), pkg.maxPeople),
    });
  }

  const apiError = book.error
    ? isApiError(book.error, 'slot_full')
      ? 'Sorry, that time just filled up. Please pick another.'
      : isApiError(book.error, 'slot_invalid')
        ? 'That time has passed or is not available. Please pick another.'
        : isApiError(book.error, 'too_many_people')
          ? `This package allows up to ${max} people.`
          : isApiError(book.error, 'booking_disabled')
            ? 'The studio has paused online booking. Contact them directly.'
            : errorText(book.error, 'Your booking was not sent. Please try again.')
    : null;

  return (
    <form className="form-stack bk__form" onSubmit={submit} noValidate>
      <div className="form-row">
        <Field label="Name" error={errors.name}>
          {(p) => (
            <Input
              {...p}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={80}
            />
          )}
        </Field>
        <Field
          label="WhatsApp number"
          error={errors.whatsapp}
          hint="The studio sends your confirmation and soft files to this number."
        >
          {(p) => (
            <Input
              {...p}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812 3456 7890"
            />
          )}
        </Field>
      </div>
      <Field label="People">
        {(p) => (
          <Select
            {...p}
            value={String(Math.min(people, max))}
            onChange={(e) => setPeople(Number(e.target.value))}
            disabled={!pkg}
          >
            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'person' : 'people'}
              </option>
            ))}
          </Select>
        )}
      </Field>

      {pkg && slot !== null ? (
        <div className="bk__summary" aria-live="polite">
          <p>
            <strong>{pkg.name}</strong> · {longDate(slot)}, {wibTime(slot)} WIB
          </p>
          <p>
            {rupiah(pkg.price)} <span className="bk__muted">· pay at the studio</span>
          </p>
        </div>
      ) : null}

      {errors.form ? (
        <p className="field__error" role="alert">
          {errors.form}
        </p>
      ) : null}
      {apiError ? <Notice tone="error" title={apiError} /> : null}

      <Button type="submit" variant="primary" size="lg" shape="pill" block pending={book.isPending}>
        Book now
      </Button>
    </form>
  );
}

function Confirmation({ booking, onAgain }: { booking: BookingConfirmation; onAgain: () => void }) {
  return (
    <section className="bk__done" aria-labelledby="bk-done-title">
      <span className="bk__done-icon" aria-hidden="true">
        <CheckCircleIcon size={32} />
      </span>
      <h2 id="bk-done-title" className="bk__done-title">
        You’re booked in
      </h2>
      <p className="bk__muted">Show this code at the counter when you arrive.</p>
      <p
        className="bk__code"
        aria-label={`Booking code ${booking.code.toUpperCase().split('').join(' ')}`}
      >
        {booking.code.toUpperCase()}
      </p>
      <dl className="bk__details">
        <div>
          <dt>Package</dt>
          <dd>{booking.packageName}</dd>
        </div>
        <div>
          <dt>
            <CalendarIcon size={16} /> Date
          </dt>
          <dd>{longDate(booking.startsAt)}</dd>
        </div>
        <div>
          <dt>
            <ClockIcon size={16} /> Time
          </dt>
          <dd>{wibTime(booking.startsAt)} WIB</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>
            {rupiah(booking.price)} <span className="bk__muted">· pay at the studio</span>
          </dd>
        </div>
      </dl>
      <div className="bk__done-actions">
        {booking.whatsappUrl ? (
          <a
            className="cg__download cg__download--inline"
            href={booking.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsappIcon size={20} />
            Confirm on WhatsApp
          </a>
        ) : null}
        <Button variant="ghost" shape="pill" onClick={onAgain}>
          Book another
        </Button>
      </div>
    </section>
  );
}
