import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  bytesLabel,
  wibDate,
  wibTime,
  type SessionStatus,
  type SessionSummary,
} from '@klise/shared';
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
import { EmptyState, Notice, Skeleton } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';

type Tab = 'all' | Exclude<SessionStatus, 'cancelled'>;

const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'booked', label: 'Booking' },
  { value: 'shooting', label: 'Proses' },
  { value: 'delivered', label: 'Terkirim' },
  { value: 'expired', label: 'Kedaluwarsa' },
];

const isTab = (v: string | null): v is Tab => TABS.some((t) => t.value === v);

export function sessionWhen(s: SessionSummary): string {
  const at = s.status === 'booked' && s.startsAt ? s.startsAt : s.createdAt;
  const day = wibDate(at) === wibDate(Date.now()) ? 'Hari ini' : dayMonth(at);
  return `${day} · ${wibTime(at)}`;
}

export function Sessions() {
  useTitle('Sesi');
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
        title="Sesi"
        description="Semua sesi foto, dari booking sampai galeri yang sudah terkirim."
        actions={
          <Button variant="primary" size="lg" onClick={openNewSession}>
            <PlusIcon size={18} />
            Sesi baru
          </Button>
        }
      />

      <div className="filters">
        <div className="filters__tabs">
          <Segmented
            label="Status sesi"
            value={tab}
            onChange={(v) => update('status', v === 'all' ? null : v)}
            options={TABS}
          />
        </div>
        <div className="filters__row">
          <label className="search-field">
            <SearchIcon size={18} />
            <span className="sr-only">Cari nama atau kode</span>
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama atau kode"
              className="search-field__input"
            />
          </label>
          <div className="date-filter">
            <label htmlFor="session-date" className="sr-only">
              Tanggal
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
                aria-label="Hapus filter tanggal"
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
          title="Daftar sesi belum bisa dimuat."
          action={
            <button type="button" className="link-strong" onClick={() => void list.refetch()}>
              Coba lagi
            </button>
          }
        />
      ) : list.data.sessions.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<SearchIcon size={28} />}
            title="Tidak ada sesi yang cocok."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setQ('');
                  setParams({}, { replace: true });
                }}
              >
                Hapus filter
              </Button>
            }
          >
            Coba status atau tanggal lain.
          </EmptyState>
        ) : (
          <EmptyState
            icon={<CameraIcon size={28} />}
            title="Belum ada sesi."
            action={
              <Button variant="primary" onClick={openNewSession}>
                <PlusIcon size={18} />
                Buat sesi pertama
              </Button>
            }
          >
            Setiap sesi punya galeri dan QR sendiri. Mulai dari pelanggan yang datang hari ini.
          </EmptyState>
        )
      ) : (
        <>
          <div className="session-table__head" aria-hidden="true">
            <span>Pelanggan</span>
            <span>Waktu</span>
            <span>Foto</span>
            <span>Status</span>
            <span>Dilihat · Unduh</span>
          </div>
          <ul className="session-table" aria-busy={list.isFetching || undefined}>
            {list.data.sessions.map((s) => (
              <li key={s.id}>
                <Link to={`/studio/sesi/${s.id}`} className="session-row">
                  <span className="session-row__who">
                    <span className="session-row__name">
                      {s.customerName}
                      {s.hasPin ? <LockIcon size={14} aria-label="Pakai PIN" /> : null}
                    </span>
                    <span className="session-row__meta">
                      {[s.packageName ?? 'Tanpa paket', `${s.people} orang`, s.code].join(' · ')}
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
                    <span aria-label={`${s.viewCount} kali dilihat`}>
                      <EyeIcon size={16} /> {s.viewCount}
                    </span>
                    <span aria-label={`${s.downloadCount} foto diunduh`}>
                      <DownloadIcon size={16} /> {s.downloadCount}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {list.data.sessions.length >= 100 ? (
            <p className="list-note">
              Menampilkan 100 sesi terbaru. Pakai pencarian atau tanggal untuk yang lebih lama.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
