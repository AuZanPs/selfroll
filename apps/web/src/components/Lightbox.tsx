import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Photo } from '@klise/shared';
import { isHeicName } from './photo-utils';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, ShareIcon, XIcon } from './icons';
import { Spinner } from './Spinner';

/**
 * Full-screen viewer. The 960px thumbnail shows at once (it is already in
 * the browser's cache from the grid), then the original fades in over it
 * when the browser can decode it. Arrow keys and horizontal swipes move
 * between photos; Escape closes and focus returns to the tapped tile.
 */
export function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
  onDownload,
  onShare,
  shareLabel = 'Bagikan',
  busy,
}: {
  photos: Photo[];
  index: number | null;
  onIndex: (index: number) => void;
  onClose: () => void;
  onDownload: (photo: Photo) => void;
  onShare?: (photo: Photo) => void;
  shareLabel?: string;
  busy?: 'download' | 'share' | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = index !== null;
  const photo = index !== null ? photos[index] : undefined;
  const [fullLoaded, setFullLoaded] = useState<string | null>(null);
  const [dx, setDx] = useState(0);
  const drag = useRef<{ x: number; y: number; t: number; id: number } | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Warm the neighbours so a swipe never lands on a blank frame.
  useEffect(() => {
    if (index === null) return;
    for (const i of [index - 1, index + 1]) {
      const near = photos[i];
      if (near) {
        const img = new Image();
        img.src = near.thumbUrl;
      }
    }
  }, [index, photos]);

  const go = (step: number) => {
    if (index === null) return;
    const next = index + step;
    if (next >= 0 && next < photos.length) onIndex(next);
  };

  function onPointerDown(event: ReactPointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
      id: event.pointerId,
    };
  }
  function onPointerMove(event: ReactPointerEvent) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const moveX = event.clientX - start.x;
    const moveY = event.clientY - start.y;
    if (Math.abs(moveX) > Math.abs(moveY)) setDx(moveX);
  }
  function onPointerUp(event: ReactPointerEvent) {
    const start = drag.current;
    drag.current = null;
    if (!start || start.id !== event.pointerId) return;
    const moveX = event.clientX - start.x;
    const speed = Math.abs(moveX) / Math.max(1, performance.now() - start.t);
    setDx(0);
    if (Math.abs(moveX) > 60 || (Math.abs(moveX) > 20 && speed > 0.5)) go(moveX < 0 ? 1 : -1);
  }

  const showFull = photo && !isHeicName(photo.filename);

  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label="Tampilan foto"
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          go(1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          go(-1);
        }
      }}
    >
      {photo && index !== null ? (
        <div className="lightbox__inner">
          <div className="lightbox__top">
            <p className="lightbox__count" aria-live="polite">
              {index + 1} / {photos.length}
            </p>
            <button
              type="button"
              className="icon-button lightbox__btn"
              aria-label="Tutup"
              onClick={onClose}
              autoFocus
            >
              <XIcon size={22} />
            </button>
          </div>

          <div
            className="lightbox__stage"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              drag.current = null;
              setDx(0);
            }}
          >
            <div
              className="lightbox__frame"
              style={{ translate: dx ? `${dx}px 0` : undefined }}
              data-dragging={dx ? '' : undefined}
            >
              <img
                key={`t-${photo.id}`}
                src={photo.thumbUrl}
                alt={`Foto ${index + 1} dari ${photos.length}`}
                className="lightbox__img"
                draggable={false}
              />
              {showFull ? (
                <img
                  key={`f-${photo.id}`}
                  src={photo.url}
                  alt=""
                  aria-hidden="true"
                  className="lightbox__img lightbox__img--full"
                  data-loaded={fullLoaded === photo.id || undefined}
                  onLoad={() => setFullLoaded(photo.id)}
                  draggable={false}
                />
              ) : null}
            </div>
            <button
              type="button"
              className="icon-button lightbox__nav lightbox__nav--prev"
              aria-label="Foto sebelumnya"
              onClick={() => go(-1)}
              disabled={index === 0}
            >
              <ChevronLeftIcon size={26} />
            </button>
            <button
              type="button"
              className="icon-button lightbox__nav lightbox__nav--next"
              aria-label="Foto berikutnya"
              onClick={() => go(1)}
              disabled={index === photos.length - 1}
            >
              <ChevronRightIcon size={26} />
            </button>
          </div>

          <div className="lightbox__bar">
            <button
              type="button"
              className="lightbox__action"
              onClick={() => onDownload(photo)}
              disabled={busy === 'download'}
            >
              {busy === 'download' ? <Spinner size={18} /> : <DownloadIcon size={20} />}
              Unduh
            </button>
            {onShare ? (
              <button
                type="button"
                className="lightbox__action"
                onClick={() => onShare(photo)}
                disabled={busy === 'share'}
              >
                {busy === 'share' ? <Spinner size={18} /> : <ShareIcon size={20} />}
                {shareLabel}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
