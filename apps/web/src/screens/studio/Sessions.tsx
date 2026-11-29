import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  bytesLabel,
  wibDate,
  wibTime,
  type SessionStatus,
  type SessionSummary,
} from '@selfroll/shared';
import { api, qk, type SessionFilter } from '@/lib/api';
import { dayMonth } from '@/lib/format';
import { useDebounced } from '@/lib/use-debounced';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { PageHead } from '@/components/PageHead';
import { StatusChip } from '@/components/StatusChip';
import {
  CameraIcon,
  DownloadIcon,
  EyeIcon,
  ImageIcon,
  LockIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { button } from '@/components/ui/variants';
import { EmptyState, Notice, Skeleton } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';

type Tab = 'all' | Exclude<SessionStatus, 'cancelled'>;

const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'booked', label: 'Booked' },
  { value: 'shooting', label: 'In session' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'expired', label: 'Expired' },
];

const isTab = (v: string | null): v is Tab => TABS.some((t) => t.value === v);

export function sessionWhen(s: SessionSummary): string {
  const at = s.status === 'booked' && s.startsAt ? s.startsAt : s.createdAt;
  const day = wibDate(at) === wibDate(Date.now()) ? 'Today' : dayMonth(at);
  return `${day} · ${wibTime(at)}`;
}

export function Sessions() {
  useTitle('Sessions');
  const { openNewSession } = useStudio();
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const tab: Tab = isTab(statusParam) ? statusParam : 'all';
  const date = params.get('date') ?? '';
  const [q, setQ] = useState(params.get('q') ?? '');
  const debounced = useDebounced(q.trim(), 300);

  const update = (key: string, value: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if ((params.get('q') ?? '') !== debounced) update('q', debounced || null);
    // Only the debounced term drives the URL.
  }, [debounced]);

  const filter: SessionFilter = {
    status: tab === 'all' ? undefined : tab,
    date: date || undefined,
    q: debounced || undefined,
    limit: 100,
  };
  const list = useQuery({
    queryKey: qk.sessions(filter),
    queryFn: () => api.sessions.list(filter),
    placeholderData: keepPreviousData,
  });
  const filtered = Boolean(date || debounced || tab !== 'all');

  return (
    <div className="studio-page">
      <PageHead
        title="Sessions"
        description="Every photo session, from booking to delivered gallery."
        actions={
          <>
            <a
              href="/api/sessions/export.csv"
              download
              className={button({ variant: 'outline', size: 'lg' })}
            >
              <DownloadIcon size={18} />
              Export CSV
            </a>
            <Button variant="primary" size="lg" onClick={openNewSession}>
              <PlusIcon size={18} />
              New session
            </Button>
          </>
        }
      />

      <div className="filters">
        <div className="filters__tabs">
          <Segmented
            label="Session status"
            value={tab}
            onChange={(v) => update('status', v === 'all' ? null : v)}
            options={TABS}
          />
        </div>
        <div className="filters__row">
          <label className="search-field">
            <SearchIcon size={18} />
            <span className="sr-only">Search by name or code</span>
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or code"
              className="search-field__input"
            />
          </label>
          <div className="date-filter">
            <label htmlFor="session-date" className="sr-only">
              Date
            </label>
            <Input
              id="session-date"
              type="date"
              value={date}
              onChange={(e) => update('date', e.target.value || null)}
              className="date-filter__input"
            />
            {date ? (
              <button
                type="button"
                className="icon-button"
                aria-label="Clear date filter"
                onClick={() => update('date', null)}
              >
                <XIcon size={18} />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {list.isPending ? (
        <div className="row-list">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} style={{ height: 72 }} />
          ))}
        </div>
      ) : list.error ? (
        <Notice
          tone="error"
          title="Sessions could not load."
          action={
            <button type="button" className="link-strong" onClick={() => void list.refetch()}>
              Try again
            </button>
          }
        />
      ) : list.data.sessions.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<SearchIcon size={28} />}
            title="No sessions match"
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setQ('');
                  setParams({}, { replace: true });
                }}
              >
                Clear filters
              </Button>
            }
          >
            Try another status or date.
          </EmptyState>
        ) : (
          <EmptyState
            icon={<CameraIcon size={28} />}
            title="No sessions yet"
            action={
              <Button variant="primary" onClick={openNewSession}>
                <PlusIcon size={18} />
                Start your first session
              </Button>
            }
          >
            Every session gets its own gallery and QR code. Start with the next customer who walks
            in.
          </EmptyState>
        )
      ) : (
        <>
          <div className="session-table__head" aria-hidden="true">
            <span>Customer</span>
            <span>When</span>
            <span>Photos</span>
            <span>Status</span>
            <span>Views · Downloads</span>
          </div>
          <ul className="session-table" aria-busy={list.isFetching || undefined}>
            {list.data.sessions.map((s) => (
              <li key={s.id}>
                <Link to={`/studio/sessions/${s.id}`} className="session-row">
                  <span className="session-row__who">
                    <span className="session-row__name">
                      {s.customerName}
                      {s.hasPin ? <LockIcon size={14} aria-label="PIN protected" /> : null}
                    </span>
                    <span className="session-row__meta">
                      {[
                        s.packageName ?? 'No package',
                        `${s.people} ${s.people === 1 ? 'person' : 'people'}`,
                        s.code,
                      ].join(' · ')}
                    </span>
                  </span>
                  <span className="session-row__when">{sessionWhen(s)}</span>
                  <span className="session-row__photos">
                    <ImageIcon size={16} />
                    {s.photoCount}
                    {s.bytes ? (
                      <span className="session-row__bytes">{bytesLabel(s.bytes)}</span>
                    ) : null}
                  </span>
                  <span className="session-row__status">
                    <StatusChip status={s.status} />
                  </span>
                  <span className="session-row__counts">
                    <span aria-label={`${s.viewCount} views`}>
                      <EyeIcon size={16} /> {s.viewCount}
                    </span>
                    <span aria-label={`${s.downloadCount} photos downloaded`}>
                      <DownloadIcon size={16} /> {s.downloadCount}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {list.data.sessions.length >= 100 ? (
            <p className="list-note">
              Showing the 100 most recent sessions. Search or pick a date to find older ones.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
