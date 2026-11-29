import type { Package, Photo, SessionSummary, Studio } from '@selfroll/shared';
import type { schema } from '../db';
import type { StudioRow } from '../types';
import { ms, msRequired } from './http';

type PackageRow = typeof schema.packages.$inferSelect;
type SessionRow = typeof schema.photoSessions.$inferSelect;
type PhotoRow = typeof schema.photos.$inferSelect;

export function toStudio(s: StudioRow): Studio {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    city: s.city,
    address: s.address,
    whatsapp: s.whatsapp,
    instagram: s.instagram,
    retentionDays: s.retentionDays,
    galleryNote: s.galleryNote,
    bookingEnabled: s.bookingEnabled,
    openMinute: s.openMinute,
    closeMinute: s.closeMinute,
    slotMinutes: s.slotMinutes,
    capacity: s.capacity,
    plan: s.plan,
    planExpiresAt: msRequired(s.planExpiresAt),
    createdAt: msRequired(s.createdAt),
  };
}

export function toPackage(p: PackageRow): Package {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    durationMinutes: p.durationMinutes,
    maxPeople: p.maxPeople,
    active: p.active,
    sort: p.sort,
  };
}

export function toSessionSummary(s: SessionRow, packageName: string | null): SessionSummary {
  return {
    id: s.id,
    code: s.code,
    customerName: s.customerName,
    customerWhatsapp: s.customerWhatsapp,
    people: s.people,
    packageId: s.packageId,
    packageName,
    status: s.status,
    source: s.source,
    startsAt: ms(s.startsAt),
    deliveredAt: ms(s.deliveredAt),
    expiresAt: ms(s.expiresAt),
    photoCount: s.photoCount,
    bytes: s.bytes,
    viewCount: s.viewCount,
    downloadCount: s.downloadCount,
    hasPin: s.pinHash !== null,
    createdAt: msRequired(s.createdAt),
  };
}

/** `base` is the photo's URL prefix; `query` carries the gallery token, if any. */
export function toPhoto(p: PhotoRow, base: string, query = ''): Photo {
  const sep = query ? `?${query}` : '';
  return {
    id: p.id,
    filename: p.filename,
    bytes: p.bytes,
    width: p.width,
    height: p.height,
    createdAt: msRequired(p.createdAt),
    thumbUrl: `${base}/${p.id}/thumb${sep}`,
    url: `${base}/${p.id}/original${sep}`,
  };
}
