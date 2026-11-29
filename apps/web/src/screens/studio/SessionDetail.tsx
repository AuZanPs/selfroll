import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  bytesLabel,
  shortDate,
  wibDate,
  wibTime,
  type Photo,
  type SessionDetail,
  type Studio,
} from '@klise/shared';
import { api, isApiError, qk } from '@/lib/api';
import { dayMonth, errorText, longDate } from '@/lib/format';
import { useUploadQueue } from '@/lib/upload';
import { useTitle } from '@/lib/use-title';
import { useStudio } from '@/components/Layouts';
import { photoRatio } from '@/components/photo-utils';
import { StatusChip } from '@/components/StatusChip';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CameraIcon,
  ClockIcon,
  EditIcon,
  ImageIcon,
  LockIcon,
  MoreIcon,
  PaperPlaneIcon,
  PeopleIcon,
  TrashIcon,
} from '@/components/icons';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Confirm';
import { EmptyState, Notice, Skeleton } from '@/components/ui/Feedback';
import { Menu } from '@/components/ui/Menu';
import { toast } from '@/components/ui/Toast';
import { EditSessionDialog } from './session/EditSessionDialog';
import { SharePanel } from './session/SharePanel';
import { UploadPanel } from './session/UploadPanel';

export function SessionDetailScreen() {
  const { id = '' } = useParams();
  const { studio } = useStudio();
  const session = useQuery({ queryKey: qk.session(id), queryFn: () => api.sessions.get(id) });
  useTitle(session.data ? `${session.data.customerName} · Sesi` : 'Sesi');

  if (session.isPending) {
    return (
      <div className="studio-page">
        <Skeleton style={{ width: 120, height: 20 }} />
        <Skeleton style={{ width: '50%', height: 36, marginTop: 16 }} />
        <Skeleton style={{ height: 220, marginTop: 28 }} />
      </div>
    );
  }
  if (session.error) {
    const missing = isApiError(session.error) && session.error.status === 404;
    return (
      <div className="studio-page">
        <BackLink />
        <EmptyState
          icon={<CameraIcon size={28} />}
          title={missing ? 'Sesi ini tidak ditemukan.' : 'Sesi belum bisa dimuat.'}
          action={
            missing ? (
              <ButtonLink to="/studio/sesi" variant="primary">
                Ke daftar sesi
              </ButtonLink>
            ) : (
              <Button variant="primary" onClick={() => void session.refetch()}>
                Coba lagi
              </Button>
            )
          }
        >
          {missing ? 'Mungkin sudah dihapus.' : 'Cek koneksi internet, lalu coba lagi.'}
        </EmptyState>
      </div>
    );
  }
  return <SessionView session={session.data} studio={studio} />;
}

function BackLink() {
  return (
    <Link to="/studio/sesi" className="back-link">
      <ArrowLeftIcon size={18} />
      Semua sesi
    </Link>
  );
}

function SessionView({ session, studio }: { session: SessionDetail; studio: Studio }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [, snap] = useUploadQueue(session.id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [removing, setRemoving] = useState<Photo | null>(null);
  const shareHeading = useRef<HTMLHeadingElement>(null);

  const refresh = (updated?: SessionDetail) => {
    if (updated) queryClient.setQueryData(qk.session(session.id), updated);
    void queryClient.invalidateQueries({ queryKey: qk.session(session.id) });
    void queryClient.invalidateQueries({ queryKey: qk.sessionsAll });
    void queryClient.invalidateQueries({ queryKey: qk.stats });
  };

  const setStatus = useMutation({
    mutationFn: (status: 'shooting' | 'cancelled') => api.sessions.update(session.id, { status }),
    onSuccess: (updated) => {
      refresh(updated);
      setCancelling(false);
      setUnpublishing(false);
    },
  });

  const deliver = useMutation({
    mutationFn: () => api.sessions.deliver(session.id),
    onSuccess: () => {
      refresh();
      toast('Galeri terkirim. Tunjukkan QR-nya ke pelanggan.');
      // Move the operator (and screen readers) to the share panel.
      window.setTimeout(() => {
        shareHeading.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        shareHeading.current?.focus({ preventScroll: true });
      }, 400);
    },
  });

  const remove = useMutation({
    mutationFn: () => api.sessions.remove(session.id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: qk.session(session.id) });
      void queryClient.invalidateQueries({ queryKey: qk.sessionsAll });
      void queryClient.invalidateQueries({ queryKey: qk.stats });
      toast('Sesi dihapus.');
      navigate('/studio/sesi', { replace: true });
    },
  });

  const removePhoto = useMutation({
    mutationFn: (photo: Photo) => api.sessions.removePhoto(session.id, photo.id),
    onSuccess: (_ok, photo) => {
      queryClient.setQueryData<SessionDetail>(qk.session(session.id), (old) =>
        old
          ? {
              ...old,
              photos: old.photos.filter((p) => p.id !== photo.id),
              photoCount: Math.max(0, old.photoCount - 1),
              bytes: Math.max(0, old.bytes - photo.bytes),
            }
          : old,
      );
      refresh();
      setRemoving(null);
    },
  });

  const uploading = snap.active > 0 || (snap.queued > 0 && !snap.halted);
  const canUpload = session.status === 'shooting' || session.status === 'delivered';
  const newSinceDelivery =
    session.status === 'delivered' && session.deliveredAt
      ? session.photos.filter((p) => p.createdAt > (session.deliveredAt ?? 0)).length
      : 0;

  const when =
    session.source === 'booking' && session.startsAt
      ? `Booking ${wibDate(session.startsAt) === wibDate(Date.now()) ? 'hari ini' : dayMonth(session.startsAt)}, ${wibTime(session.startsAt)}`
      : `Walk-in, dibuat ${dayMonth(session.createdAt)} ${wibTime(session.createdAt)}`;

  return (
    <div className="studio-page session-page">
      <BackLink />

      <header className="session-head">
        <div className="session-head__text">
          <div className="session-head__chips">
            <StatusChip status={session.status} />
            {session.hasPin ? (
              <span className="plain-chip">
                <LockIcon size={14} /> PIN
              </span>
            ) : null}
          </div>
          <h1 className="page-title">{session.customerName}</h1>
          <p className="session-head__meta">
            <span>{session.packageName ?? 'Tanpa paket'}</span>
            <span>
              <PeopleIcon size={15} /> {session.people} orang
            </span>
            <span>
              <ClockIcon size={15} /> {when}
            </span>
            <span className="mono">{session.code}</span>
          </p>
          {session.notes ? <p className="session-head__notes">{session.notes}</p> : null}
        </div>
        <div className="session-head__actions">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <EditIcon size={18} />
            Ubah
          </Button>
          <Menu
            label="Tindakan sesi"
            trigger={(props) => (
              <button
                type="button"
                className="icon-button icon-button--boxed"
                aria-label="Tindakan lain"
                {...props}
              >
                <MoreIcon size={20} />
              </button>
            )}
            items={[
              ...(session.status === 'delivered'
                ? [
                    {
                      label: 'Sembunyikan galeri',
                      icon: <LockIcon size={20} />,
                      onSelect: () => setUnpublishing(true),
                    },
                  ]
                : []),
              {
                label: 'Hapus sesi',
                icon: <TrashIcon size={20} />,
                danger: true,
                onSelect: () => setDeleting(true),
              },
            ]}
          />
        </div>
      </header>

      {session.status === 'booked' ? (
        <section className="booked-panel" aria-labelledby="booked-title">
          <span className="booked-panel__icon" aria-hidden="true">
            <CalendarIcon size={24} />
          </span>
          <div className="booked-panel__text">
            <h2 id="booked-title" className="section-title">
              {session.startsAt
                ? `${longDate(session.startsAt)}, ${wibTime(session.startsAt)} WIB`
                : 'Booking'}
            </h2>
            <p>
              Mulai sesi saat pelanggan sudah datang. Setelah itu kamu bisa langsung unggah foto.
            </p>
          </div>
          <div className="booked-panel__actions">
            <Button
              variant="primary"
              size="lg"
              onClick={() => setStatus.mutate('shooting')}
              pending={setStatus.isPending && setStatus.variables === 'shooting'}
            >
              <CameraIcon size={20} />
              Mulai sesi
            </Button>
            <Button variant="danger-ghost" size="lg" onClick={() => setCancelling(true)}>
              Batalkan booking
            </Button>
          </div>
          {setStatus.error ? <Notice tone="error" title={errorText(setStatus.error)} /> : null}
        </section>
      ) : null}

      {session.status === 'cancelled' ? (
        <Notice tone="info" title="Booking ini dibatalkan.">
          Slot jamnya sudah kosong lagi di halaman booking.
        </Notice>
      ) : null}

      {session.status === 'expired' ? (
        <Notice
          tone="info"
          title={`Galeri kedaluwarsa${session.expiresAt ? ` pada ${shortDate(session.expiresAt)}` : ''}.`}
        >
          Foto-fotonya sudah dihapus dari penyimpanan sesuai masa simpan. Selama aktif, galeri ini
          dilihat {session.viewCount} kali dan {session.downloadCount} foto diunduh.
        </Notice>
      ) : null}

      {session.status === 'delivered' ? (
        <SharePanel session={session} studio={studio} headingRef={shareHeading} />
      ) : null}

      {canUpload ? (
        <UploadPanel session={session} compact={session.status === 'delivered'} />
      ) : null}

      {canUpload || session.photos.length > 0 ? (
        <section className="photos" aria-labelledby="photos-title">
          <div className="section-head">
            <h2 id="photos-title" className="section-title">
              Foto sesi
            </h2>
            <p className="section-meta">
              {session.photos.length.toLocaleString('id-ID')} foto · {bytesLabel(session.bytes)}
            </p>
          </div>
          {session.photos.length === 0 ? (
            <p className="photos__empty">
              <ImageIcon size={18} />
              Belum ada foto. Unggah dari laptop studio, lalu kirim ke pelanggan.
            </p>
          ) : (
            <ul className="photo-grid">
              {session.photos.map((photo, i) => (
                <li key={photo.id} className="photo-grid__cell">
                  <div
                    className="photo-grid__tile"
                    style={{ aspectRatio: photoRatio(photo.width, photo.height) }}
                  >
                    <img
                      src={photo.thumbUrl}
                      alt={`Foto ${i + 1}, ${photo.filename}`}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  {canUpload ? (
                    <button
                      type="button"
                      className="photo-grid__delete"
                      aria-label={`Hapus ${photo.filename}`}
                      onClick={() => setRemoving(photo)}
                    >
                      <TrashIcon size={16} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {session.status === 'shooting' || newSinceDelivery > 0 ? (
        <div className="deliver-bar">
          <div className="deliver-bar__inner">
            <p className="deliver-bar__text">
              {session.status === 'shooting' ? (
                session.photos.length ? (
                  <>
                    <strong>{session.photos.length.toLocaleString('id-ID')} foto</strong> siap
                    dikirim · {bytesLabel(session.bytes)}
                  </>
                ) : (
                  'Unggah foto dulu sebelum mengirim.'
                )
              ) : (
                <>
                  <strong>{newSinceDelivery} foto baru</strong> · kirim ulang, link tetap sama
                </>
              )}
              {uploading ? (
                <span className="deliver-bar__wait">Tunggu unggahan selesai.</span>
              ) : null}
            </p>
            <Button
              variant="primary"
              size="lg"
              onClick={() => deliver.mutate()}
              disabled={session.photos.length === 0 || uploading}
              pending={deliver.isPending}
            >
              <PaperPlaneIcon size={20} />
              {session.status === 'shooting' ? 'Kirim ke pelanggan' : 'Kirim ulang'}
            </Button>
          </div>
          {deliver.error ? (
            <Notice
              tone="error"
              className="deliver-bar__error"
              title={errorText(deliver.error, 'Galeri belum terkirim. Coba lagi ya.')}
              action={
                isApiError(deliver.error) && deliver.error.status === 402 ? (
                  <Link to="/studio/langganan" className="link-strong">
                    Lihat langganan
                  </Link>
                ) : undefined
              }
            />
          ) : null}
        </div>
      ) : null}

      <EditSessionDialog open={editing} onOpenChange={setEditing} session={session} />

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Hapus sesi ${session.customerName}?`}
        description={
          session.photos.length
            ? `${session.photos.length} foto ikut dihapus dari penyimpanan dan link galerinya berhenti bekerja. Ini tidak bisa dibatalkan.`
            : 'Sesi ini akan hilang dari daftar. Ini tidak bisa dibatalkan.'
        }
        confirmLabel="Hapus sesi"
        danger
        pending={remove.isPending}
        error={remove.error ? errorText(remove.error) : null}
        onConfirm={() => remove.mutate()}
      />

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title="Batalkan booking ini?"
        description={`Slot ${session.startsAt ? wibTime(session.startsAt) : ''} kembali kosong di halaman booking. Kabari pelanggan lewat WhatsApp ya.`}
        confirmLabel="Batalkan booking"
        cancelLabel="Jangan"
        danger
        pending={setStatus.isPending && setStatus.variables === 'cancelled'}
        error={setStatus.error ? errorText(setStatus.error) : null}
        onConfirm={() => setStatus.mutate('cancelled')}
      />

      <ConfirmDialog
        open={unpublishing}
        onOpenChange={setUnpublishing}
        title="Sembunyikan galeri?"
        description="Pelanggan tidak bisa membuka link-nya sampai kamu kirim lagi. Fotonya tetap tersimpan."
        confirmLabel="Sembunyikan"
        pending={setStatus.isPending && setStatus.variables === 'shooting'}
        error={setStatus.error ? errorText(setStatus.error) : null}
        onConfirm={() => setStatus.mutate('shooting')}
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(null);
            removePhoto.reset();
          }
        }}
        title="Hapus foto ini?"
        description={removing ? `${removing.filename} · ${bytesLabel(removing.bytes)}` : undefined}
        confirmLabel="Hapus foto"
        danger
        pending={removePhoto.isPending}
        error={removePhoto.error ? errorText(removePhoto.error) : null}
        onConfirm={() => removing && removePhoto.mutate(removing)}
      >
        {removing ? (
          <div
            className="confirm-thumb"
            style={{ aspectRatio: photoRatio(removing.width, removing.height) }}
          >
            <img src={removing.thumbUrl} alt="" />
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
