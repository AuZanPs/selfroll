import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router';
import { bytesLabel, type SessionDetail } from '@selfroll/shared';
import { cn } from '@/lib/cn';
import { filesFromDrop } from '@/lib/image';
import { PERMANENT, useUploadQueue, type UploadItem } from '@/lib/upload';
import {
  AlertIcon,
  CheckIcon,
  FolderIcon,
  ImageIcon,
  RetryIcon,
  UploadIcon,
  XIcon,
} from '@/components/icons';
import { Spinner } from '@/components/Spinner';
import { Button } from '@/components/ui/Button';
import { Meter, Notice } from '@/components/ui/Feedback';
import { toast } from '@/components/ui/Toast';

const ACCEPT = 'image/*,.heic,.heif';
const VISIBLE_QUEUED = 5;

function haltCopy(code: string): { title: string; text: string } {
  switch (code) {
    case 'storage_full':
      return {
        title: 'Your studio storage is full',
        text: 'Uploads have stopped. Delete old galleries you no longer need, or upgrade your plan for more space.',
      };
    case 'too_many_photos':
      return {
        title: 'This session already has 500 photos',
        text: 'That is the limit for one session. Start a new session for the next photos, or delete some you do not need.',
      };
    case 'session_limit':
      return {
        title: 'No sessions left this month',
        text: 'Your plan has reached its session limit for this month. Upgrade to keep uploading.',
      };
    default:
      return {
        title: 'Your plan has ended',
        text: 'Renew your plan to keep uploading. Photos already uploaded are safe.',
      };
  }
}

/**
 * The dropzone and the upload queue. Takes single files, a multi-select, a
 * whole folder (the tethering folder from the camera app) or a drag of any
 * of those; thumbnails are made here in the browser before each upload.
 */
export function UploadPanel({
  session,
  compact = false,
}: {
  session: SessionDetail;
  compact?: boolean;
}) {
  const [queue, snap] = useUploadQueue(session.id);
  const [over, setOver] = useState(false);
  const [open, setOpen] = useState(!compact);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  // React has no prop for the folder picker attribute.
  useEffect(() => {
    folderRef.current?.setAttribute('webkitdirectory', '');
    folderRef.current?.setAttribute('directory', '');
  }, [open]);

  function addFiles(files: File[]) {
    if (files.length === 0) return;
    const existing = new Set(session.photos.map((p) => `${p.filename}:${p.bytes}`));
    const { added, skipped, ignored } = queue.add(files, existing);
    const notes: string[] = [];
    if (added) notes.push(`${added} ${added === 1 ? 'photo' : 'photos'} queued`);
    if (skipped) notes.push(`${skipped} already uploaded, skipped`);
    if (ignored)
      notes.push(
        `${ignored} ${ignored === 1 ? 'file' : 'files'} skipped (not JPEG, PNG, WebP or HEIC)`,
      );
    if (notes.length) toast(notes.join(' · '));
  }

  async function onDrop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    addFiles(await filesFromDrop(event.dataTransfer));
  }

  const total = snap.items.length;
  const finished = snap.done + snap.failed;
  const bytesTotal = snap.items.reduce((sum, i) => sum + i.size, 0);
  const bytesSent = snap.items.reduce(
    (sum, i) =>
      sum +
      (i.status === 'done'
        ? i.size
        : i.status === 'uploading' && i.total
          ? (i.loaded / i.total) * i.size
          : 0),
    0,
  );
  const busy = snap.active > 0 || (snap.queued > 0 && !snap.halted);
  const failed = snap.items.filter((i) => i.status === 'error');
  const active = snap.items.filter((i) => i.status === 'preparing' || i.status === 'uploading');
  const waiting = snap.items.filter((i) => i.status === 'queued');

  if (compact && !open && total === 0) {
    return (
      <div className="upload-more">
        <Button variant="outline" onClick={() => setOpen(true)}>
          <UploadIcon size={18} />
          Add photos
        </Button>
        <p className="upload-more__hint">
          Extra photos go into the same gallery. The link does not change.
        </p>
      </div>
    );
  }

  return (
    <section className="upload" aria-labelledby="upload-title">
      <h2 id="upload-title" className="sr-only">
        Upload photos
      </h2>
      <div
        className={cn('dropzone', over && 'is-over')}
        onDragEnter={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => void onDrop(e)}
      >
        <span className="dropzone__icon" aria-hidden="true">
          <UploadIcon size={30} />
        </span>
        <p className="dropzone__title">Drop photos or the session folder here</p>
        <p className="dropzone__hint">
          JPEG, PNG, WebP or HEIC, up to 40 MB each. Photos already uploaded are skipped
          automatically.
        </p>
        <div className="dropzone__buttons">
          <Button variant="primary" onClick={() => fileRef.current?.click()}>
            <ImageIcon size={18} />
            Choose photos
          </Button>
          <Button variant="outline" onClick={() => folderRef.current?.click()}>
            <FolderIcon size={18} />
            Choose folder
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <input
          ref={folderRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </div>

      {snap.halted ? (
        <Notice
          tone="error"
          title={haltCopy(snap.halted.code).title}
          action={
            <div className="notice__buttons">
              <Link to="/studio/billing" className="link-strong">
                View billing
              </Link>
              <button type="button" className="link-strong" onClick={() => queue.resume()}>
                Try to continue
              </button>
            </div>
          }
        >
          {haltCopy(snap.halted.code).text}
        </Notice>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {total > 0
          ? `${snap.done} of ${total} photos uploaded${snap.failed ? `, ${snap.failed} failed` : ''}.`
          : ''}
      </p>

      {total > 0 ? (
        <div className="queue">
          <div className="queue__head">
            <p className="queue__summary">
              {busy ? (
                <Spinner size={16} />
              ) : snap.failed ? (
                <AlertIcon size={18} />
              ) : (
                <CheckIcon size={18} />
              )}
              <span>
                {busy
                  ? `Uploading ${finished + 1 > total ? total : finished + 1} of ${total} photos`
                  : snap.failed
                    ? `${snap.done} uploaded, ${snap.failed} failed`
                    : `${snap.done} ${snap.done === 1 ? 'photo' : 'photos'} uploaded`}
              </span>
              <span className="queue__bytes">
                {bytesLabel(bytesSent)} / {bytesLabel(bytesTotal)}
              </span>
            </p>
            <div className="queue__actions">
              {snap.failed && !busy ? (
                <Button variant="outline" size="sm" onClick={() => queue.retryFailed()}>
                  <RetryIcon size={16} />
                  Retry failed
                </Button>
              ) : null}
              {busy ? (
                <Button variant="ghost" size="sm" onClick={() => queue.cancelAll()}>
                  Cancel
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => queue.clearFinished()}>
                  Clear list
                </Button>
              )}
            </div>
          </div>
          <Meter value={bytesSent} max={bytesTotal || 1} label="Upload progress" />
          <ul className="queue__list">
            {[...failed, ...active, ...waiting.slice(0, VISIBLE_QUEUED)].map((item) => (
              <QueueRow key={item.id} item={item} onRetry={() => queue.retry(item.id)} />
            ))}
          </ul>
          {waiting.length > VISIBLE_QUEUED ? (
            <p className="queue__more">
              +{waiting.length - VISIBLE_QUEUED} more photos in the queue
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function QueueRow({ item, onRetry }: { item: UploadItem; onRetry: () => void }) {
  const pct =
    item.status === 'uploading' && item.total ? Math.round((item.loaded / item.total) * 100) : 0;
  const retryable = item.status === 'error' && !PERMANENT.has(item.code ?? '');
  return (
    <li className={cn('queue-row', `queue-row--${item.status}`)}>
      <span className="queue-row__thumb" aria-hidden="true">
        {item.previewUrl ? <img src={item.previewUrl} alt="" /> : <ImageIcon size={18} />}
      </span>
      <span className="queue-row__main">
        <span className="queue-row__name">{item.name}</span>
        <span className="queue-row__status">
          {item.status === 'queued'
            ? `Waiting · ${bytesLabel(item.size)}`
            : item.status === 'preparing'
              ? 'Making preview…'
              : item.status === 'uploading'
                ? `Uploading ${pct}% · ${bytesLabel(item.size)}`
                : item.status === 'error'
                  ? item.error
                  : 'Done'}
        </span>
        {item.status === 'uploading' ? (
          <span className="queue-row__bar" aria-hidden="true">
            <span style={{ width: `${pct}%` }} />
          </span>
        ) : null}
      </span>
      {item.status === 'error' ? (
        retryable ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Retry uploading ${item.name}`}
            onClick={onRetry}
          >
            <RetryIcon size={18} />
          </Button>
        ) : (
          <XIcon size={18} className="queue-row__x" />
        )
      ) : item.status === 'preparing' || item.status === 'uploading' ? (
        <Spinner size={16} />
      ) : null}
    </li>
  );
}
