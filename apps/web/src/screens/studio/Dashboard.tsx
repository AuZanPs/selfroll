import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  bytesLabel,
  shortDate,
  wibDate,
  wibTime,
  type SessionStatus,
  type SessionSummary,
  type StudioStats,
} from '@selfroll/shared';
import { api, qk } from '@/lib/api';
import {
  copyText,
  dayMonth,
  greeting,
  longDate,
  planState,
  wibNoon,
  weekdayShort,
} from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { PageHead } from '@/components/PageHead';
import { StatusChip } from '@/components/StatusChip';
import {
  CameraIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CopyIcon,
  ExternalIcon,
  ImageIcon,
  PlusIcon,
  StorageIcon,
} from '@/components/icons';
import { toast } from '@/components/ui/Toast';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState, Meter, Notice, Skeleton } from '@/components/ui/Feedback';

const ORDER: Record<SessionStatus, number> = {
  booked: 0,
  shooting: 1,
  delivered: 2,
  expired: 3,
  cancelled: 4,
};

/** Booked first by their time, then the ones in progress, then delivered. */
export function sortToday(list: SessionSummary[]): SessionSummary[] {
  return [...list].sort((a, b) => {
    const byStatus = ORDER[a.status] - ORDER[b.status];
    if (byStatus) return byStatus;
    if (a.status === 'booked') return (a.startsAt ?? 0) - (b.startsAt ?? 0);
    return b.createdAt - a.createdAt;
  });
}

export function Dashboard() {
  const { me, openNewSession } = useStudio();
  useTitle('Dashboard');
  const today = wibDate(Date.now());
  const stats = useQuery({ queryKey: qk.stats, queryFn: api.studio.stats });
  const sessions = useQuery({
    queryKey: qk.sessions({ date: today }),
    queryFn: () => api.sessions.list({ date: today, limit: 100 }),
  });
  const firstName = me.user.name.split(' ')[0];

  return (
    <div className="studio-page">
      <PageHead eyebrow={longDate(Date.now())} title={`${greeting()}, ${firstName}`} />

      {stats.data ? <PlanBanner stats={stats.data} /> : null}

      <div className="metrics" aria-label="Today">
        <Metric label="Sessions today" value={stats.data?.today.sessions} />
        <Metric label="Delivered" value={stats.data?.today.delivered} live />
        <Metric label="Booked" value={stats.data?.today.booked} />
      </div>

      <div className="dash-grid">
        <section className="dash-today" aria-labelledby="today-title">
          <div className="section-head">
            <h2 id="today-title" className="section-title">
              Today’s sessions
            </h2>
            <Link to="/studio/sessions" className="link-quiet">
              All sessions
              <ChevronRightIcon size={16} />
            </Link>
          </div>
          {sessions.isPending ? (
            <div className="row-list">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} style={{ height: 64 }} />
              ))}
            </div>
          ) : sessions.error ? (
            <Notice
              tone="error"
              title="Today’s sessions could not load."
              action={
                <button
                  type="button"
                  className="link-strong"
                  onClick={() => void sessions.refetch()}
                >
                  Try again
                </button>
              }
            />
          ) : sessions.data.sessions.length === 0 ? (
            <EmptyState
              icon={<CameraIcon size={28} />}
              title="No sessions yet today"
              action={
                <Button variant="primary" onClick={openNewSession}>
                  <PlusIcon size={18} />
                  New session
                </Button>
              }
            >
              Start a session when a customer walks in, or share your booking page to fill the day.
            </EmptyState>
          ) : (
            <ul className="row-list">
              {sortToday(sessions.data.sessions).map((s) => (
                <li key={s.id}>
                  <SessionRowCompact session={s} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="dash-side" aria-label="Studio summary">
          {stats.data ? <SideStats stats={stats.data} /> : <Skeleton style={{ height: 320 }} />}
        </aside>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  live = false,
}: {
  label: string;
  value: number | undefined;
  live?: boolean;
}) {
  return (
    <div className="metric">
      <p className="metric__label">
        {live ? <CheckCircleIcon size={16} className="metric__live" /> : null}
        {label}
      </p>
      <div className="metric__value">
        {value === undefined ? (
          <Skeleton style={{ width: 48, height: 34 }} />
        ) : (
          value.toLocaleString('en-US')
        )}
      </div>
    </div>
  );
}

function SessionRowCompact({ session: s }: { session: SessionSummary }) {
  const time = s.status === 'booked' && s.startsAt ? wibTime(s.startsAt) : wibTime(s.createdAt);
  return (
    <Link to={`/studio/sessions/${s.id}`} className="today-row">
      <span className="today-row__time">{time}</span>
      <span className="today-row__main">
        <span className="today-row__name">{s.customerName}</span>
        <span className="today-row__meta">
          {[s.packageName, `${s.people} ${s.people === 1 ? 'person' : 'people'}`]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
      <span className="today-row__photos">
        <ImageIcon size={16} />
        {s.photoCount}
      </span>
      <StatusChip status={s.status} />
    </Link>
  );
}

function PlanBanner({ stats }: { stats: StudioStats }) {
  const plan = planState(stats.plan, stats.planExpiresAt);
  if (plan.kind === 'expired')
    return (
      <Notice
        tone="error"
        className="dash-banner"
        title={`Your plan ended on ${shortDate(plan.expiresAt)}.`}
        action={
          <ButtonLink to="/studio/billing" variant="primary" size="sm">
            Renew
          </ButtonLink>
        }
      >
        Customers can still open galleries you already sent. New sessions and uploads are paused
        until you renew.
      </Notice>
    );
  if (plan.kind === 'trial' && plan.daysLeft <= 5)
    return (
      <Notice
        tone="warn"
        className="dash-banner"
        title={`${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'} left in your trial.`}
        action={
          <ButtonLink to="/studio/billing" variant="outline" size="sm">
            Choose a plan
          </ButtonLink>
        }
      >
        Choose a plan before {shortDate(plan.expiresAt)} to keep sending soft files.
      </Notice>
    );
  return null;
}

function BookingCard() {
  const { studio } = useStudio();
  const url = `${window.location.origin}/b/${studio.slug}`;
  return (
    <div className="booking-card">
      <p className="booking-card__label">Your booking page</p>
      <p className="booking-card__url">
        {window.location.host}/b/<strong>{studio.slug}</strong>
      </p>
      <p className="booking-card__note">
        {studio.bookingEnabled
          ? 'Put it in your Instagram bio so customers can pick a slot themselves.'
          : 'Online booking is off. Turn it on in Settings.'}
      </p>
      <div className="booking-card__actions">
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            void copyText(url).then((ok) => toast(ok ? 'Link copied.' : 'Could not copy the link.'))
          }
        >
          <CopyIcon size={16} />
          Copy link
        </Button>
        <ButtonLink size="sm" variant="ghost" to={`/b/${studio.slug}`} target="_blank" rel="noopener">
          <ExternalIcon size={16} />
          Open
        </ButtonLink>
      </div>
    </div>
  );
}

function SideStats({ stats }: { stats: StudioStats }) {
  const plan = planState(stats.plan, stats.planExpiresAt);
  const storagePct = stats.storageLimitBytes ? stats.storageBytes / stats.storageLimitBytes : 0;
  return (
    <>
      <BookingCard />
      <div className="side-block">
        <p className="side-block__label">
          <StorageIcon size={18} /> Storage
        </p>
        <p className="side-block__value">
          {bytesLabel(stats.storageBytes)} <span>of {bytesLabel(stats.storageLimitBytes)}</span>
        </p>
        <Meter
          value={stats.storageBytes}
          max={stats.storageLimitBytes}
          label="Storage used"
          tone={storagePct > 0.9 ? 'warn' : 'ink'}
        />
        <p className="side-block__note">
          {stats.liveGalleries.toLocaleString('en-US')} live{' '}
          {stats.liveGalleries === 1 ? 'gallery' : 'galleries'}. Files delete themselves when their
          storage period ends.
        </p>
      </div>

      <div className="side-block">
        <p className="side-block__label">{plan.name} plan</p>
        <p className="side-block__note">
          {plan.kind === 'trial'
            ? `${plan.daysLeft} trial days left, until ${shortDate(plan.expiresAt)}.`
            : plan.kind === 'active'
              ? `Active until ${shortDate(plan.expiresAt)}.`
              : `Ended ${shortDate(plan.expiresAt)}.`}
          {stats.monthlySessionLimit !== null
            ? ` ${stats.month.sessions.toLocaleString('en-US')} of ${stats.monthlySessionLimit.toLocaleString('en-US')} sessions used this month.`
            : ''}
        </p>
        <Link to="/studio/billing" className="link-quiet">
          {plan.kind === 'active' ? 'View billing' : 'Choose a plan'}
          <ChevronRightIcon size={16} />
        </Link>
      </div>

      <div className="side-block">
        <p className="side-block__label">Last 14 days</p>
        <DailyBars daily={stats.daily} />
      </div>

      <dl className="month-stats">
        <div>
          <dt>Sessions this month</dt>
          <dd>{stats.month.sessions.toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Photos</dt>
          <dd>{stats.month.photos.toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Gallery views</dt>
          <dd>{stats.month.views.toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Downloads</dt>
          <dd>{stats.month.downloads.toLocaleString('en-US')}</dd>
        </div>
      </dl>
    </>
  );
}

function DailyBars({ daily }: { daily: StudioStats['daily'] }) {
  const max = Math.max(1, ...daily.map((d) => d.sessions));
  const total = daily.reduce((sum, d) => sum + d.sessions, 0);
  const first = daily[0];
  const last = daily[daily.length - 1];
  return (
    <figure className="bars">
      <div className="bars__plot" aria-hidden="true">
        {daily.map((d) => (
          <span
            key={d.date}
            className="bars__col"
            title={`${dayMonth(wibNoon(d.date))}: ${d.sessions} sessions`}
          >
            <span
              className="bars__bar"
              style={{ height: `${Math.max(d.sessions ? 6 : 2, (d.sessions / max) * 100)}%` }}
            />
          </span>
        ))}
      </div>
      {first && last ? (
        <div className="bars__axis" aria-hidden="true">
          <span>
            {weekdayShort(wibNoon(first.date))} {dayMonth(wibNoon(first.date))}
          </span>
          <span>Today</span>
        </div>
      ) : null}
      <figcaption className="bars__caption">
        {total.toLocaleString('en-US')} sessions in 14 days
        <span className="sr-only">
          : {daily.map((d) => `${dayMonth(wibNoon(d.date))} ${d.sessions} sessions`).join(', ')}
        </span>
      </figcaption>
    </figure>
  );
}
