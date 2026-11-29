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
} from '@klise/shared';
import { api, qk } from '@/lib/api';
import { dayMonth, greeting, longDate, planState, wibNoon, weekdayShort } from '@/lib/format';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { PageHead } from '@/components/PageHead';
import { StatusChip } from '@/components/StatusChip';
import { CameraIcon, ChevronRightIcon, ImageIcon, PlusIcon, StorageIcon } from '@/components/icons';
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
      <PageHead
        eyebrow={longDate(Date.now())}
        title={`${greeting()}, ${firstName}`}
        actions={
          <Button variant="primary" size="lg" onClick={openNewSession}>
            <PlusIcon size={18} />
            Sesi baru
          </Button>
        }
      />

      {stats.data ? <PlanBanner stats={stats.data} /> : null}

      <div className="metrics" aria-label="Hari ini">
        <Metric label="Sesi hari ini" value={stats.data?.today.sessions} />
        <Metric label="Terkirim" value={stats.data?.today.delivered} />
        <Metric label="Booking" value={stats.data?.today.booked} />
      </div>

      <div className="dash-grid">
        <section className="dash-today" aria-labelledby="today-title">
          <div className="section-head">
            <h2 id="today-title" className="section-title">
              Sesi hari ini
            </h2>
            <Link to="/studio/sesi" className="link-quiet">
              Semua sesi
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
              title="Sesi hari ini belum bisa dimuat."
              action={
                <button
                  type="button"
                  className="link-strong"
                  onClick={() => void sessions.refetch()}
                >
                  Coba lagi
                </button>
              }
            />
          ) : sessions.data.sessions.length === 0 ? (
            <EmptyState
              icon={<CameraIcon size={28} />}
              title="Belum ada sesi hari ini."
              action={
                <Button variant="primary" onClick={openNewSession}>
                  <PlusIcon size={18} />
                  Sesi baru
                </Button>
              }
            >
              Buat sesi untuk pelanggan yang datang, atau tunggu booking dari halaman booking kamu.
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

        <aside className="dash-side" aria-label="Ringkasan studio">
          {stats.data ? <SideStats stats={stats.data} /> : <Skeleton style={{ height: 320 }} />}
        </aside>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="metric">
      <p className="metric__label">{label}</p>
      <div className="metric__value">
        {value === undefined ? (
          <Skeleton style={{ width: 48, height: 34 }} />
        ) : (
          value.toLocaleString('id-ID')
        )}
      </div>
    </div>
  );
}

function SessionRowCompact({ session: s }: { session: SessionSummary }) {
  const time = s.status === 'booked' && s.startsAt ? wibTime(s.startsAt) : wibTime(s.createdAt);
  return (
    <Link to={`/studio/sesi/${s.id}`} className="today-row">
      <span className="today-row__time">{time}</span>
      <span className="today-row__main">
        <span className="today-row__name">{s.customerName}</span>
        <span className="today-row__meta">
          {[s.packageName, `${s.people} orang`].filter(Boolean).join(' · ')}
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
        title={`Langganan kamu berakhir ${shortDate(plan.expiresAt)}.`}
        action={
          <ButtonLink to="/studio/langganan" variant="primary" size="sm">
            Perpanjang
          </ButtonLink>
        }
      >
        Galeri yang sudah terkirim tetap bisa dibuka pelanggan. Sesi baru dan unggah foto berhenti
        dulu sampai diperpanjang.
      </Notice>
    );
  if (plan.kind === 'trial' && plan.daysLeft <= 5)
    return (
      <Notice
        tone="warn"
        className="dash-banner"
        title={`Masa coba tinggal ${plan.daysLeft} hari.`}
        action={
          <ButtonLink to="/studio/langganan" variant="outline" size="sm">
            Pilih paket
          </ButtonLink>
        }
      >
        Pilih paket sebelum {shortDate(plan.expiresAt)} supaya studio tetap bisa kirim soft file.
      </Notice>
    );
  return null;
}

function SideStats({ stats }: { stats: StudioStats }) {
  const plan = planState(stats.plan, stats.planExpiresAt);
  const storagePct = stats.storageLimitBytes ? stats.storageBytes / stats.storageLimitBytes : 0;
  return (
    <>
      <div className="side-block">
        <p className="side-block__label">
          <StorageIcon size={18} /> Penyimpanan
        </p>
        <p className="side-block__value">
          {bytesLabel(stats.storageBytes)} <span>dari {bytesLabel(stats.storageLimitBytes)}</span>
        </p>
        <Meter
          value={stats.storageBytes}
          max={stats.storageLimitBytes}
          label="Penyimpanan terpakai"
          tone={storagePct > 0.9 ? 'warn' : 'ink'}
        />
        <p className="side-block__note">
          {stats.liveGalleries.toLocaleString('id-ID')} galeri aktif. File terhapus otomatis setelah
          masa simpan.
        </p>
      </div>

      <div className="side-block">
        <p className="side-block__label">Paket {plan.name}</p>
        <p className="side-block__note">
          {plan.kind === 'trial'
            ? `Masa coba sisa ${plan.daysLeft} hari, sampai ${shortDate(plan.expiresAt)}.`
            : plan.kind === 'active'
              ? `Aktif sampai ${shortDate(plan.expiresAt)}.`
              : `Berakhir ${shortDate(plan.expiresAt)}.`}
          {stats.monthlySessionLimit !== null
            ? ` ${stats.month.sessions.toLocaleString('id-ID')} dari ${stats.monthlySessionLimit.toLocaleString('id-ID')} sesi bulan ini.`
            : ''}
        </p>
        <Link to="/studio/langganan" className="link-quiet">
          {plan.kind === 'active' ? 'Lihat langganan' : 'Pilih paket'}
          <ChevronRightIcon size={16} />
        </Link>
      </div>

      <div className="side-block">
        <p className="side-block__label">14 hari terakhir</p>
        <DailyBars daily={stats.daily} />
      </div>

      <dl className="month-stats">
        <div>
          <dt>Sesi bulan ini</dt>
          <dd>{stats.month.sessions.toLocaleString('id-ID')}</dd>
        </div>
        <div>
          <dt>Foto</dt>
          <dd>{stats.month.photos.toLocaleString('id-ID')}</dd>
        </div>
        <div>
          <dt>Galeri dilihat</dt>
          <dd>{stats.month.views.toLocaleString('id-ID')}</dd>
        </div>
        <div>
          <dt>Foto diunduh</dt>
          <dd>{stats.month.downloads.toLocaleString('id-ID')}</dd>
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
            title={`${dayMonth(wibNoon(d.date))}: ${d.sessions} sesi`}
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
          <span>Hari ini</span>
        </div>
      ) : null}
      <figcaption className="bars__caption">
        {total.toLocaleString('id-ID')} sesi dalam 14 hari
        <span className="sr-only">
          : {daily.map((d) => `${dayMonth(wibNoon(d.date))} ${d.sessions} sesi`).join(', ')}
        </span>
      </figcaption>
    </figure>
  );
}
