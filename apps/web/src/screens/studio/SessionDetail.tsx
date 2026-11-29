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
} from '@selfroll/shared';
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
  useTitle(session.data ? `${session.data.customerName} · Sessions` : 'Session');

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
          title={missing ? 'Session not found' : 'This session could not load'}
          action={
            missing ? (
              <ButtonLink to="/studio/sessions" variant="primary">
                Back to sessions
              </ButtonLink>
            ) : (
              <Button variant="primary" onClick={() => void session.refetch()}>
                Try again
              </Button>
            )
          }
        >
          {missing ? 'It may have been deleted.' : 'Check your connection and try again.'}
        </EmptyState>
      </div>
    );
  }
  return <SessionView session={session.data} studio={studio} />;
}

function BackLink() {
  return (
    <Link to="/studio/sessions" className="back-link">
      <ArrowLeftIcon size={18} />
      All sessions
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
      toast('Gallery sent. Show the QR code to your customer.');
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
      toast('Session deleted.');
      navigate('/studio/sessions', { replace: true });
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
      ? `Booked for ${wibDate(session.startsAt) === wibDate(Date.now()) ? 'today' : dayMonth(session.startsAt)}, ${wibTime(session.startsAt)}`
      : `Walk-in, started ${dayMonth(session.createdAt)} ${wibTime(session.createdAt)}`;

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
            <span>{session.packageName ?? 'No package'}</span>
            <span>
              <PeopleIcon size={15} /> {session.people} {session.people === 1 ? 'person' : 'people'}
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
            Edit
          </Button>
          <Menu
            label="Session actions"
            trigger={(props) => (
              <button
                type="button"
                className="icon-button icon-button--boxed"
                aria-label="More actions"
                {...props}
              >
                <MoreIcon size={20} />
              </button>
            )}
            items={[
              ...(session.status === 'delivered'
                ? [
                    {
                      label: 'Hide gallery',
                      icon: <LockIcon size={20} />,
                      onSelect: () => setUnpublishing(true),
                    },
                  ]
                : []),
              {
                label: 'Delete session',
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
              Start the session when the customer arrives. You can upload photos straight after.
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
              Start session
            </Button>
            <Button variant="danger-ghost" size="lg" onClick={() => setCancelling(true)}>
              Cancel booking
            </Button>
          </div>
          {setStatus.error ? <Notice tone="error" title={errorText(setStatus.error)} /> : null}
        </section>
      ) : null}

      {session.status === 'cancelled' ? (
        <Notice tone="info" title="This booking was cancelled.">
          Its time slot is open again on your booking page.
        </Notice>
      ) : null}

      {session.status === 'expired' ? (
        <Notice
          tone="info"
          title={`Gallery expired${session.expiresAt ? ` on ${shortDate(session.expiresAt)}` : ''}.`}
        >
          Its photos were removed from storage at the end of the storage period. While it was live,
          the gallery was opened {session.viewCount} times and {session.downloadCount} photos were
          downloaded.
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
              Photos
            </h2>
            <p className="section-meta">
              {session.photos.length.toLocaleString('en-US')}{' '}
              {session.photos.length === 1 ? 'photo' : 'photos'} · {bytesLabel(session.bytes)}
            </p>
          </div>
          {session.photos.length === 0 ? (
            <p className="photos__empty">
              <ImageIcon size={18} />
              No photos yet. Upload from the studio laptop, then send them to the customer.
            </p>
          ) : (
            <ul className="photo-grid">
              {session.photos.map((photo, i) => (
                <li key={photo.id} className="photo-grid__cell">
                  <div className="photo-grid__tile">
                    <img
                      src={photo.thumbUrl}
                      alt={`Photo ${i + 1}, ${photo.filename}`}
                      loading="lazy"
                      decoding="async"
                      onLoad={(e) => e.currentTarget.setAttribute('data-loaded', '')}
                    />
                    <span className="photo-grid__name" aria-hidden="true">
                      {photo.filename}
                    </span>
                  </div>
                  {canUpload ? (
                    <button
                      type="button"
                      className="photo-grid__delete"
                      aria-label={`Delete ${photo.filename}`}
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
                    <strong>
                      {session.photos.length.toLocaleString('en-US')}{' '}
                      {session.photos.length === 1 ? 'photo' : 'photos'}
                    </strong>{' '}
                    ready to send · {bytesLabel(session.bytes)}
                  </>
                ) : (
                  'Upload some photos before you send.'
                )
              ) : (
                <>
                  <strong>
                    {newSinceDelivery} new {newSinceDelivery === 1 ? 'photo' : 'photos'}
                  </strong>{' '}
                  · send again, the link stays the same
                </>
              )}
              {uploading ? (
                <span className="deliver-bar__wait">Wait for the upload to finish.</span>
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
              {session.status === 'shooting' ? 'Send to customer' : 'Send again'}
            </Button>
          </div>
          {deliver.error ? (
            <Notice
              tone="error"
              className="deliver-bar__error"
              title={errorText(deliver.error, 'The gallery was not sent. Please try again.')}
              action={
                isApiError(deliver.error) && deliver.error.status === 402 ? (
                  <Link to="/studio/billing" className="link-strong">
                    View billing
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
        title={`Delete ${session.customerName}’s session?`}
        description={
          session.photos.length
            ? `${session.photos.length} ${session.photos.length === 1 ? 'photo is' : 'photos are'} deleted from storage and the gallery link stops working. This cannot be undone.`
            : 'The session disappears from your list. This cannot be undone.'
        }
        confirmLabel="Delete session"
        danger
        pending={remove.isPending}
        error={remove.error ? errorText(remove.error) : null}
        onConfirm={() => remove.mutate()}
      />

      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title="Cancel this booking?"
        description={`The ${session.startsAt ? wibTime(session.startsAt) : ''} slot opens up again on your booking page. Let the customer know on WhatsApp.`}
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
        danger
        pending={setStatus.isPending && setStatus.variables === 'cancelled'}
        error={setStatus.error ? errorText(setStatus.error) : null}
        onConfirm={() => setStatus.mutate('cancelled')}
      />

      <ConfirmDialog
        open={unpublishing}
        onOpenChange={setUnpublishing}
        title="Hide this gallery?"
        description="The customer cannot open the link until you send it again. The photos stay stored."
        confirmLabel="Hide gallery"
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
        title="Delete this photo?"
        description={removing ? `${removing.filename} · ${bytesLabel(removing.bytes)}` : undefined}
        confirmLabel="Delete photo"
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
