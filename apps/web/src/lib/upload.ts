/**
 * The photo upload queue for one session. Three files travel at once, each
 * as one multipart request over XMLHttpRequest (fetch still cannot report
 * upload progress everywhere). Queues live at module level, keyed by
 * session, so an operator can open another page while a folder is still
 * going up and come back to the same progress.
 */
import { useSyncExternalStore } from 'react';
import type { Photo, SessionDetail } from '@selfroll/shared';
import { ApiError, errorFrom, qk } from './api';
import { byName, isSupportedPhoto, makeThumb, MAX_FILE_BYTES, ThumbError, withType } from './image';
import { queryClient } from './query-client';

const CONCURRENCY = 3;

export type UploadStatus = 'queued' | 'preparing' | 'uploading' | 'done' | 'error';

export type UploadItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  status: UploadStatus;
  /** Bytes sent of the multipart body; `total` is that body's size. */
  loaded: number;
  total: number;
  error: string | null;
  code: string | null;
  previewUrl: string | null;
};

export type QueueSnapshot = {
  items: UploadItem[];
  /** A 402 stops the queue until the operator resolves it and resumes. */
  halted: ApiError | null;
  active: number;
  queued: number;
  done: number;
  failed: number;
};

/** Failures a retry cannot fix. */
export const PERMANENT = new Set(['file_too_large', 'heic', 'decode', 'unsupported']);

/** Codes that stop every upload, not just one file. */
const HALTING = new Set(['storage_full', 'session_limit', 'plan_expired', 'too_many_photos']);

export function uploadPhoto(
  sessionId: string,
  form: FormData,
  onProgress: (loaded: number, total: number) => void,
  signal: AbortSignal,
): Promise<Photo> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/sessions/${encodeURIComponent(sessionId)}/photos`);
    xhr.setRequestHeader('accept', 'application/json');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded, event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as Photo);
        } catch {
          reject(new ApiError(xhr.status, 'bad_response'));
        }
      } else {
        reject(errorFrom(xhr.status, xhr.responseText));
      }
    };
    xhr.onerror = () => reject(new ApiError(0, 'network', 'Connection lost'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

function messageFor(error: unknown): { code: string; message: string } {
  if (error instanceof ThumbError) return { code: error.reason, message: error.message };
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'file_too_large':
        return { code: error.code, message: 'Larger than 40 MB, so it cannot be uploaded.' };
      case 'storage_full':
        return { code: error.code, message: 'Storage is full.' };
      case 'session_limit':
        return { code: error.code, message: 'No sessions left this month.' };
      case 'plan_expired':
        return { code: error.code, message: 'Your plan has ended.' };
      case 'network':
        return { code: error.code, message: 'Connection lost.' };
      case 'too_many_photos':
        return { code: error.code, message: 'A session holds up to 500 photos.' };
      case 'unsupported_type':
      case 'unsupported_thumb':
        return {
          code: 'unsupported',
          message: 'This format is not supported. Use JPEG, PNG, WebP or HEIC.',
        };
      default:
        if (error.status === 413)
          return { code: 'file_too_large', message: 'This file is too large to upload.' };
        return { code: error.code, message: 'Upload failed.' };
    }
  }
  return { code: 'unknown', message: 'Upload failed.' };
}

let seq = 0;

export class UploadQueue {
  private items: UploadItem[] = [];
  private halted: ApiError | null = null;
  private controllers = new Map<string, AbortController>();
  private listeners = new Set<() => void>();
  private snapshot: QueueSnapshot;
  private frame = 0;
  private wasBusy = false;

  constructor(private readonly sessionId: string) {
    this.snapshot = this.build();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  /**
   * Queue files. Non-images are dropped (a folder from the camera carries
   * sidecar files); files the session already has, by name and size, are
   * skipped so dropping the tethering folder again only sends what is new.
   */
  add(files: File[], existing: Set<string>): { added: number; skipped: number; ignored: number } {
    let skipped = 0;
    let ignored = 0;
    const known = new Set(existing);
    for (const item of this.items)
      if (item.status !== 'error') known.add(`${item.name}:${item.size}`);
    const fresh: UploadItem[] = [];
    for (const file of [...files].sort(byName)) {
      if (!isSupportedPhoto(file) || file.name.startsWith('.')) {
        ignored++;
        continue;
      }
      const key = `${file.name}:${file.size}`;
      if (known.has(key)) {
        skipped++;
        continue;
      }
      known.add(key);
      const tooBig = file.size > MAX_FILE_BYTES;
      fresh.push({
        id: `u${++seq}`,
        file: withType(file),
        name: file.name,
        size: file.size,
        status: tooBig ? 'error' : 'queued',
        loaded: 0,
        total: file.size,
        error: tooBig ? 'Larger than 40 MB, so it cannot be uploaded.' : null,
        code: tooBig ? 'file_too_large' : null,
        previewUrl: null,
      });
    }
    this.items = [...this.items, ...fresh];
    this.emit(true);
    this.pump();
    return { added: fresh.length, skipped, ignored };
  }

  retry(id: string) {
    this.halted = null;
    this.patch(id, { status: 'queued', error: null, code: null, loaded: 0 });
    this.pump();
  }

  retryFailed() {
    this.halted = null;
    this.items = this.items.map((item) =>
      item.status === 'error' && !PERMANENT.has(item.code ?? '')
        ? { ...item, status: 'queued', error: null, code: null, loaded: 0 }
        : item,
    );
    this.emit(true);
    this.pump();
  }

  resume() {
    this.retryFailed();
  }

  /** Drop finished rows (and their previews) from the list. */
  clearFinished() {
    for (const item of this.items) {
      if ((item.status === 'done' || item.status === 'error') && item.previewUrl)
        URL.revokeObjectURL(item.previewUrl);
    }
    this.items = this.items.filter((i) => i.status !== 'done' && i.status !== 'error');
    this.emit(true);
  }

  cancelAll() {
    for (const controller of this.controllers.values()) controller.abort();
    this.items = this.items.filter((i) => i.status === 'done' || i.status === 'error');
    this.emit(true);
  }

  private pump() {
    while (!this.halted && this.controllers.size < CONCURRENCY) {
      const next = this.items.find((i) => i.status === 'queued');
      if (!next) break;
      void this.run(next.id);
    }
    this.settle();
  }

  private async run(id: string) {
    const controller = new AbortController();
    this.controllers.set(id, controller);
    this.patch(id, { status: 'preparing' });
    const item = this.items.find((i) => i.id === id);
    if (!item) return;
    try {
      const thumb = await makeThumb(item.file);
      if (controller.signal.aborted) throw new DOMException('Upload cancelled', 'AbortError');
      const previewUrl = thumb.blob === item.file ? null : URL.createObjectURL(thumb.blob);
      this.patch(id, { status: 'uploading', previewUrl });

      const form = new FormData();
      form.append('file', item.file, item.file.name);
      const thumbName =
        item.file.name.replace(/\.[^.]+$/, '') +
        (thumb.blob.type === 'image/jpeg' ? '.jpg' : '.webp');
      form.append('thumb', thumb.blob, thumb.blob === item.file ? item.file.name : thumbName);
      if (thumb.width && thumb.height) {
        form.append('width', String(thumb.width));
        form.append('height', String(thumb.height));
      }

      const photo = await uploadPhoto(
        this.sessionId,
        form,
        (loaded, total) => this.patch(id, { loaded, total }, false),
        controller.signal,
      );
      this.patch(id, { status: 'done', loaded: item.size, total: item.size });
      this.onUploaded(photo);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        // Cancelled: the row was already removed.
      } else {
        const { code, message } = messageFor(error);
        this.patch(id, { status: 'error', code, error: message });
        if (error instanceof ApiError && HALTING.has(error.code)) this.halted = error;
      }
    } finally {
      this.controllers.delete(id);
      this.emit(true);
      this.pump();
    }
  }

  private onUploaded(photo: Photo) {
    queryClient.setQueryData<SessionDetail>(qk.session(this.sessionId), (old) =>
      old && !old.photos.some((p) => p.id === photo.id)
        ? {
            ...old,
            photos: [...old.photos, photo],
            photoCount: old.photoCount + 1,
            bytes: old.bytes + photo.bytes,
          }
        : old,
    );
  }

  /** When the last upload finishes, refresh what the server now knows. */
  private settle() {
    const busy =
      this.controllers.size > 0 || this.items.some((i) => i.status === 'queued' && !this.halted);
    if (this.wasBusy && !busy) {
      void queryClient.invalidateQueries({ queryKey: qk.session(this.sessionId) });
      void queryClient.invalidateQueries({ queryKey: qk.sessionsAll });
      void queryClient.invalidateQueries({ queryKey: qk.stats });
    }
    this.wasBusy = busy;
  }

  private patch(id: string, change: Partial<UploadItem>, immediate = true) {
    this.items = this.items.map((i) => (i.id === id ? { ...i, ...change } : i));
    this.emit(immediate);
  }

  private build(): QueueSnapshot {
    let active = 0;
    let queued = 0;
    let done = 0;
    let failed = 0;
    for (const i of this.items) {
      if (i.status === 'preparing' || i.status === 'uploading') active++;
      else if (i.status === 'queued') queued++;
      else if (i.status === 'done') done++;
      else failed++;
    }
    return { items: this.items, halted: this.halted, active, queued, done, failed };
  }

  /** Progress ticks are folded into one update per animation frame. */
  private emit(immediate: boolean) {
    if (immediate) {
      if (this.frame) cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.snapshot = this.build();
      this.listeners.forEach((l) => l());
      return;
    }
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.snapshot = this.build();
      this.listeners.forEach((l) => l());
    });
  }
}

const queues = new Map<string, UploadQueue>();

export function queueFor(sessionId: string): UploadQueue {
  let queue = queues.get(sessionId);
  if (!queue) {
    queue = new UploadQueue(sessionId);
    queues.set(sessionId, queue);
  }
  return queue;
}

/** True while any session still has files going up; used for beforeunload. */
export function anyUploading(): boolean {
  for (const queue of queues.values()) {
    const s = queue.getSnapshot();
    if (s.active > 0 || (s.queued > 0 && !s.halted)) return true;
  }
  return false;
}

export function useUploadQueue(sessionId: string): [UploadQueue, QueueSnapshot] {
  const queue = queueFor(sessionId);
  const snapshot = useSyncExternalStore(queue.subscribe, queue.getSnapshot);
  return [queue, snapshot];
}
