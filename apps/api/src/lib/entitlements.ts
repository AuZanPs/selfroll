import { GB, PLANS, type Plan } from '@selfroll/shared';
import type { StudioRow } from '../types';
import { fail } from './http';

export function planOf(studio: StudioRow): Plan {
  return PLANS[studio.plan];
}

export function planActive(studio: StudioRow, now = Date.now()): boolean {
  return studio.planExpiresAt.getTime() > now;
}

/** New sessions and uploads need a live plan; reading old data never does. */
export function requireActivePlan(studio: StudioRow) {
  if (!planActive(studio)) fail(402, 'plan_expired', 'Your plan has ended.');
}

export function storageLimitBytes(studio: StudioRow): number {
  return planOf(studio).storageGb * GB;
}

export function requireStorageFor(studio: StudioRow, incoming: number) {
  if (studio.storageBytes + incoming > storageLimitBytes(studio)) {
    fail(402, 'storage_full', 'Storage is full. Delete old sessions or upgrade your plan.');
  }
}

/** The plan caps how long a gallery may stay online. */
export function effectiveRetentionDays(studio: StudioRow): number {
  return Math.min(studio.retentionDays, planOf(studio).maxRetentionDays);
}
