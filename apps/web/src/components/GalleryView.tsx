import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { bytesLabel, shortDate, slugify, type Gallery, type Photo } from '@klise/shared';
import { canStreamToDisk, downloadUrl, saveOne, saveZip, type ZipProgress } from '@/lib/zip';
import { ClockIcon, DownloadIcon, InstagramIcon, KliseMark, WhatsappIcon, XIcon } from './icons';
import { Lightbox } from './Lightbox';
import { photoRatio } from './photo-utils';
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
    () => `${slugify(`${studio.name} ${gallery.customerName}`) || 'foto'}-${gallery.code}.zip`,
    [studio.name, gallery.customerName, gallery.code],
  );
  const total = `${photos.length.toLocaleString('id-ID')} foto · ${bytesLabel(gallery.bytes)}`;

  async function downloadAll() {
    if (demo) {
      toast('Ini galeri contoh, jadi tidak ada file yang diunduh.');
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
        toast('Semua foto sudah diunduh.');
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
      toast('Ini galeri contoh, jadi tidak ada file yang diunduh.');
      return;
    }
    saveOne(photo);
    onDownloaded?.(1);
  }

  async function share(photo: Photo) {
    if (demo) {
      toast('Di galeri asli, tombol ini membagikan foto ke aplikasi lain.');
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
            await navigator.share({ files: [file], title: `Foto dari ${studio.name}` });
            onDownloaded?.(1);
            return;
          }
        }
      }
      await navigator.share({ title: `Foto dari ${studio.name}`, url: window.location.href });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        toast('Belum bisa membagikan foto ini.');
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
            aria-label={`Instagram ${studio.name}`}
          >
            <InstagramIcon size={20} />
          </a>
        ) : null}
      </header>

      <section className="cg__intro" aria-labelledby="cg-title">
        <h1 id="cg-title" className="cg__title">
          Halo {gallery.customerName}
        </h1>
        {studio.note ? <p className="cg__note">{studio.note}</p> : null}
        <p className="cg__meta">
          <ClockIcon size={16} />
          Tersedia sampai {shortDate(gallery.expiresAt)}
        </p>
      </section>

      <div className="cg__actions">
        {zip.kind === 'working' ? (
          <div className="cg__zip" role="status" aria-live="polite">
            <div className="cg__zip-text">
              <span className="cg__zip-label">
                <Spinner size={16} />
                Menyiapkan ZIP · {pct}%
              </span>
              <span className="cg__zip-count">
                {zip.progress.files}/{zip.progress.fileCount} foto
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
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="cg__download"
            onClick={() => void downloadAll()}
            disabled={photos.length === 0}
          >
            <DownloadIcon size={20} />
            <span>
              Unduh semua <span className="cg__download-sub">({total})</span>
            </span>
          </button>
        )}
        {zip.kind === 'error' ? (
          <p className="cg__hint cg__hint--error" role="alert">
            Unduhan terputus. Coba lagi, atau unduh foto satu per satu.
          </p>
        ) : !canStreamToDisk() && gallery.bytes > ONE_GB ? (
          <p className="cg__hint">
            Galeri ini besar. Kalau unduhan gagal di HP, simpan fotonya satu per satu.
          </p>
        ) : null}
      </div>

      {photos.length === 0 ? (
        <p className="cg__empty">Belum ada foto di galeri ini. Tanya studionya ya.</p>
      ) : (
        <ul className="cg__grid" aria-label={`${photos.length} foto`}>
          {photos.map((photo, i) => (
            <li key={photo.id} className="cg__cell">
              <button
                type="button"
                className="cg__tile"
                style={{ aspectRatio: photoRatio(photo.width, photo.height) }}
                onClick={() => setViewing(i)}
                aria-label={`Buka foto ${i + 1} dari ${photos.length}`}
              >
                <img
                  src={photo.thumbUrl}
                  alt=""
                  width={photo.width ?? undefined}
                  height={photo.height ?? undefined}
                  loading={i < 6 ? 'eager' : 'lazy'}
                  fetchPriority={i < 4 ? 'high' : undefined}
                  decoding="async"
                  onLoad={(e) => e.currentTarget.setAttribute('data-loaded', '')}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <footer className="cg__foot">
        <p className="cg__tip">
          Tips: buka foto lalu ketuk Unduh untuk menyimpan satu per satu ke galeri HP.
        </p>
        {waNumber ? (
          <a
            className="cg__contact"
            href={`https://wa.me/${waNumber}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsappIcon size={18} />
            Ada pertanyaan? Chat {studio.name}
          </a>
        ) : null}
        {gallery.poweredBy ? (
          <Link to="/" className="cg__powered">
            <KliseMark size={16} />
            Dibuat dengan Klise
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
