/**
 * "Download all": the gallery's originals packed into one ZIP in the browser
 * (client-zip, stored, no recompression). Where the browser offers a save
 * picker, the ZIP streams straight to disk, so a 2 GB gallery never sits in
 * memory; elsewhere it is built as a Blob and handed to a download link.
 */
import { downloadZip } from 'client-zip';
import type { Photo } from '@selfroll/shared';

export type ZipProgress = { loaded: number; total: number; files: number; fileCount: number };

/** The original's URL, asking the API to send it as an attachment. */
export function downloadUrl(photo: Photo): string {
  const url = new URL(photo.url, window.location.origin);
  url.searchParams.set('download', '1');
  return url.pathname + url.search;
}

/** Name every entry once: two `IMG_0001.JPG` from two cameras become `IMG_0001 (2).JPG`. */
function uniqueNames(photos: Photo[]): string[] {
  const seen = new Map<string, number>();
  return photos.map((p) => {
    const base = p.filename.replace(/[\\/]/g, '_') || 'photo.jpg';
    const count = seen.get(base.toLowerCase()) ?? 0;
    seen.set(base.toLowerCase(), count + 1);
    if (count === 0) return base;
    const dot = base.lastIndexOf('.');
    return dot > 0
      ? `${base.slice(0, dot)} (${count + 1})${base.slice(dot)}`
      : `${base} (${count + 1})`;
  });
}

function counted(body: ReadableStream<Uint8Array>, onBytes: (n: number) => void) {
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        onBytes(chunk.byteLength);
        controller.enqueue(chunk);
      },
    }),
  );
}

export function canStreamToDisk(): boolean {
  return typeof window.showSaveFilePicker === 'function';
}

/**
 * Build and save the ZIP. Resolves 'saved', or 'cancelled' when the visitor
 * closed the save dialog or pressed Cancel (the signal).
 */
export async function saveZip(options: {
  photos: Photo[];
  fileName: string;
  totalBytes: number;
  signal: AbortSignal;
  onProgress: (p: ZipProgress) => void;
}): Promise<'saved' | 'cancelled'> {
  const { photos, fileName, totalBytes, signal, onProgress } = options;
  const names = uniqueNames(photos);
  const progress: ZipProgress = {
    loaded: 0,
    total: totalBytes,
    files: 0,
    fileCount: photos.length,
  };

  // The picker must open inside the click that asked for it, before any await.
  let writable: FileSystemWritableFileStream | null = null;
  if (canStreamToDisk() && window.showSaveFilePicker) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: 'Arsip ZIP', accept: { 'application/zip': ['.zip'] } }],
      });
      writable = await handle.createWritable();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      writable = null; // picker refused (iframe, policy): fall back to a Blob
    }
  }

  async function* entries() {
    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const name = names[i];
      if (!photo || !name) continue;
      const res = await fetch(downloadUrl(photo), { credentials: 'same-origin', signal });
      if (!res.ok || !res.body) throw new Error(`photo_${res.status}`);
      progress.files = i + 1;
      yield {
        name,
        lastModified: new Date(photo.createdAt),
        input: counted(res.body, (n) => {
          progress.loaded += n;
          onProgress({ ...progress });
        }),
      };
    }
  }

  try {
    const zip = downloadZip(entries());
    if (writable) {
      if (!zip.body) throw new Error('zip_body');
      await zip.body.pipeTo(writable, { signal });
      return 'saved';
    }
    const blob = await zip.blob();
    if (signal.aborted) return 'cancelled';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Give the download a moment to start before the Blob is released.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return 'saved';
  } catch (error) {
    if (signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      if (writable) await writable.abort().catch(() => {});
      return 'cancelled';
    }
    if (writable) await writable.abort().catch(() => {});
    throw error;
  }
}

/** Save one original through a plain download link. */
export function saveOne(photo: Photo) {
  const a = document.createElement('a');
  a.href = downloadUrl(photo);
  a.download = photo.filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
