/**
 * Browser-made thumbnails for uploads. The API stores the original and the
 * thumbnail we send; customers browse the thumbnails, so these are what make
 * a 200-photo gallery open fast on a phone.
 */

export const MAX_FILE_BYTES = 40 * 1024 * 1024;
export const THUMB_EDGE = 960;
/** A HEIC we cannot decode may stand in as its own thumbnail up to this size. */
const HEIC_AS_THUMB_BYTES = 3 * 1024 * 1024;

const PHOTO_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const TYPE_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};
const HEIC_EXT = /\.(heic|heif)$/i;

export function isHeic(file: File): boolean {
  return /image\/hei[cf]/i.test(file.type) || HEIC_EXT.test(file.name);
}

/**
 * The formats the API stores: JPEG, PNG, WebP, HEIC. Windows reports HEIC
 * with an empty type, so the name counts too. RAW files and sidecars in a
 * tethering folder are left out.
 */
export function isSupportedPhoto(file: File): boolean {
  return PHOTO_TYPES.has(file.type.toLowerCase()) || (!file.type && PHOTO_EXT.test(file.name));
}

/** The same file with its MIME type filled in from the name when the OS left it blank. */
export function withType(file: File): File {
  if (file.type) return file;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const type = TYPE_BY_EXT[ext];
  return type ? new File([file], file.name, { type, lastModified: file.lastModified }) : file;
}

export class ThumbError extends Error {
  readonly reason: 'heic' | 'decode';
  constructor(reason: 'heic' | 'decode', message: string) {
    super(message);
    this.name = 'ThumbError';
    this.reason = reason;
  }
}

export type Thumb = {
  blob: Blob;
  /** The original's size after EXIF rotation, or null when it could not be read. */
  width: number | null;
  height: number | null;
};

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      /* fall through: Safari decodes some formats only through <img> */
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  // <img> applies EXIF orientation by default, so natural size is upright.
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    release: () => URL.revokeObjectURL(url),
  };
}

async function encode(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  if (typeof OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(source, 0, 0, width, height);
      const webp = await canvas.convertToBlob({ type: 'image/webp', quality: 0.8 });
      if (webp.type === 'image/webp') return webp;
      // No WebP encoder (older Safari hands back PNG): redraw over white for JPEG.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ThumbError('decode', 'This browser could not make a preview.');
  ctx.drawImage(source, 0, 0, width, height);
  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob('image/webp', 0.8);
  if (webp && webp.type === 'image/webp') return webp;
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  const jpeg = await toBlob('image/jpeg', 0.82);
  if (!jpeg) throw new ThumbError('decode', 'This browser could not make a preview.');
  return jpeg;
}

/** A WebP (or JPEG) about 960px on the long edge, the right way up. */
export async function makeThumb(file: File): Promise<Thumb> {
  let decoded: Decoded;
  try {
    decoded = await decode(file);
  } catch {
    if (isHeic(file)) {
      if (file.size <= HEIC_AS_THUMB_BYTES) return { blob: file, width: null, height: null };
      throw new ThumbError(
        'heic',
        'This browser cannot preview HEIC yet. Convert it to JPEG first.',
      );
    }
    throw new ThumbError('decode', 'This file could not be read as a photo.');
  }
  try {
    const { width, height } = decoded;
    const scale = Math.min(1, THUMB_EDGE / Math.max(width, height));
    const tw = Math.max(1, Math.round(width * scale));
    const th = Math.max(1, Math.round(height * scale));
    const blob = await encode(decoded.source, tw, th);
    return { blob, width, height };
  } finally {
    decoded.release();
  }
}

/** Every file inside a dropped folder, however deep. */
export async function filesFromDrop(dt: DataTransfer): Promise<File[]> {
  const entries: FileSystemEntry[] = [];
  for (const item of Array.from(dt.items)) {
    if (item.kind !== 'file') continue;
    const entry = item.webkitGetAsEntry?.();
    if (entry) entries.push(entry);
  }
  if (entries.length === 0) return Array.from(dt.files);

  const out: File[] = [];
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject),
      );
      out.push(file);
      return;
    }
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      // readEntries hands back at most ~100 entries per call; read until empty.
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
          reader.readEntries(resolve, reject),
        );
        if (batch.length === 0) break;
        for (const child of batch) await walk(child);
      }
    }
  };
  for (const entry of entries) await walk(entry);
  return out;
}

/** Camera order: IMG_2, IMG_10, not IMG_10, IMG_2. */
export function byName(a: File, b: File): number {
  return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
}
