import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { bytesLabel, shortDate, slugify, type Gallery, type Photo } from '@selfroll/shared';
import { canStreamToDisk, downloadUrl, saveOne, saveZip, type ZipProgress } from '@/lib/zip';
import {
  ClockIcon,
  DownloadIcon,
  ImageIcon,
  InstagramIcon,
  BrandMark,
  WhatsappIcon,
  XIcon,
} from './icons';
import { Lightbox } from './Lightbox';
import { photoAspect } from './photo-utils';
import { Spinner } from './Spinner';
import { toast } from './ui/Toast';

const ONE_GB = 1024 * 1024 * 1024;

type ZipState = { kind: 'idle' } | { kind: 'working'; progress: ZipProgress } | { kind: 'error' };

/**
 * The customer's gallery, mobile first. Thumbnails only in the grid (about
 * 960px each, lazy below the fold); originals load on demand in the viewer,
 * for a single download, or inside the ZIP.
 */
export function GalleryView({
  gallery,
  demo = false,
  onDownloaded,
}: {
  gallery: Gallery;
  demo?: boolean;
  onDownloaded?: (count: number) => void;
}) {
  const { photos, studio } = gallery;
  const [viewing, setViewing] = useState<number | null>(null);
  const [zip, setZip] = useState<ZipState>({ kind: 'idle' });
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const canShare = typeof navigator.share === 'function';

  const zipName = useMemo(
    () => `${slugify(`${studio.name} ${gallery.customerName}`) || 'photos'}-${gallery.code}.zip`,
    [studio.name, gallery.customerName, gallery.code],
  );
  const count = `${photos.length.toLocaleString('en-US')} ${photos.length === 1 ? 'photo' : 'photos'}`;
  const total = `${count} · ${bytesLabel(gallery.bytes)}`;

  async function downloadAll() {
    if (demo) {
      toast('This is an example gallery, so nothing is downloaded.');
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setZip({
      kind: 'working',
      progress: { loaded: 0, total: gallery.bytes, files: 0, fileCount: photos.length },
    });
    try {
      const result = await saveZip({
        photos,
        fileName: zipName,
        totalBytes: gallery.bytes,
        signal: controller.signal,
        onProgress: (progress) => setZip({ kind: 'working', progress }),
      });
      setZip({ kind: 'idle' });
      if (result === 'saved') {
        toast('All photos downloaded.');
        onDownloaded?.(photos.length);
      }
    } catch {
      setZip({ kind: 'error' });
    } finally {
      abortRef.current = null;
    }
  }

  function downloadSingle(photo: Photo) {
    if (demo) {
      toast('This is an example gallery, so nothing is downloaded.');
      return;
    }
    saveOne(photo);
    onDownloaded?.(1);
  }

  async function share(photo: Photo) {
    if (demo) {
      toast('In a real gallery, this shares the photo to another app.');
      return;
    }
    setBusy('share');
    try {
      // A file share lets the customer post straight to a story; the link is
      // the fallback when the browser cannot share files or the file is big.
      if (typeof navigator.canShare === 'function' && photo.bytes < 25 * 1024 * 1024) {
        const res = await fetch(downloadUrl(photo));
        if (res.ok) {
          const blob = await res.blob();
          const file = new File([blob], photo.filename, { type: blob.type || 'image/jpeg' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: `Photo from ${studio.name}` });
            onDownloaded?.(1);
            return;
          }
        }
      }
      await navigator.share({ title: `Photo from ${studio.name}`, url: window.location.href });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        toast('This photo could not be shared.');
    } finally {
      setBusy(null);
    }
  }

  const pct =
    zip.kind === 'working' && zip.progress.total > 0
      ? Math.min(100, Math.round((zip.progress.loaded / zip.progress.total) * 100))
      : 0;
  const waNumber = studio.whatsapp;
  const instagram = studio.instagram?.replace(/^@/, '');

  return (
    <div className="cg">
      <header className="cg__bar">
        <p className="cg__studio">{studio.name}</p>
        {instagram ? (
          <a
            className="icon-button cg__ig"
            href={`https://instagram.com/${encodeURIComponent(instagram)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${studio.name} on Instagram`}
          >
            <InstagramIcon size={20} />
          </a>
        ) : null}
      </header>

      <section className="cg__intro" aria-labelledby="cg-title">
        <p className="cg__eyebrow">Your photos from {studio.name}</p>
        <h1 id="cg-title" className="cg__title">
          Hi {gallery.customerName}
        </h1>
        {studio.note ? <p className="cg__note">{studio.note}</p> : null}
        <ul className="cg__facts">
          <li>
            <ImageIcon size={16} />
            {total}
          </li>
          <li>
            <ClockIcon size={16} />
            Available until {shortDate(gallery.expiresAt)}
          </li>
        </ul>
      </section>

      <div className="cg__actions">
        {zip.kind === 'working' ? (
          <div className="cg__zip" role="status" aria-live="polite">
            <div className="cg__zip-text">
              <span className="cg__zip-label">
                <Spinner size={16} />
                Preparing ZIP · {pct}%
              </span>
              <span className="cg__zip-count">
                {zip.progress.files}/{zip.progress.fileCount} photos
              </span>
            </div>
            <div className="meter" aria-hidden="true">
              <span className="meter__fill" style={{ width: `${pct}%` }} />
            </div>
            <button
              type="button"
              className="cg__zip-cancel"
              onClick={() => abortRef.current?.abort()}
            >
              <XIcon size={16} />
              Cancel
            </button>
          </div>
        ) : (
          <div className="cg__actions-row">
            <button
              type="button"
              className="cg__download"
              onClick={() => void downloadAll()}
              disabled={photos.length === 0}
            >
              <DownloadIcon size={20} />
              <span>
                Download all <span className="cg__download-sub">({total})</span>
              </span>
            </button>
            <p className="cg__actions-hint">Originals, full resolution, in one ZIP.</p>
          </div>
        )}
        {zip.kind === 'error' ? (
          <p className="cg__hint cg__hint--error" role="alert">
            The download stopped. Try again, or save the photos one by one.
          </p>
        ) : !canStreamToDisk() && gallery.bytes > ONE_GB ? (
          <p className="cg__hint">
            This gallery is large. If the download fails on your phone, save the photos one by one.
          </p>
        ) : null}
      </div>

      {photos.length === 0 ? (
        <div className="cg__empty">
          <ImageIcon size={28} />
          <p>No photos in this gallery yet. Ask the studio to add them.</p>
        </div>
      ) : (
        <ul className="cg__grid" aria-label={count}>
          {photos.map((photo, i) => {
            const r = photoAspect(photo.width, photo.height);
            return (
              <li key={photo.id} className="cg__cell" style={{ '--r': r } as CSSProperties}>
                <button
                  type="button"
                  className="cg__tile"
                  onClick={() => setViewing(i)}
                  aria-label={`Open photo ${i + 1} of ${photos.length}`}
                >
                  <img
                    src={photo.thumbUrl}
                    alt=""
                    width={photo.width ?? undefined}
                    height={photo.height ?? undefined}
                    loading={i < 8 ? 'eager' : 'lazy'}
                    fetchPriority={i < 4 ? 'high' : undefined}
                    decoding="async"
                    onLoad={(e) => e.currentTarget.setAttribute('data-loaded', '')}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <footer className="cg__foot">
        <p className="cg__tip">
          Tip: open a photo and tap Download to save it straight to your phone&rsquo;s gallery.
        </p>
        {waNumber ? (
          <a
            className="cg__contact"
            href={`https://wa.me/${waNumber}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsappIcon size={18} />
            Questions? Chat with {studio.name}
          </a>
        ) : null}
        {gallery.poweredBy ? (
          <Link to="/" className="cg__powered">
            <BrandMark size={16} />
            Delivered with Selfroll
          </Link>
        ) : null}
      </footer>

      <Lightbox
        photos={photos}
        index={viewing}
        onIndex={setViewing}
        onClose={() => setViewing(null)}
        onDownload={downloadSingle}
        onShare={canShare || demo ? (p) => void share(p) : undefined}
        busy={busy}
      />
    </div>
  );
}
