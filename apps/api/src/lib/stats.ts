import { wibDate } from '@selfroll/shared';
import { sql } from 'drizzle-orm';
import type { Db } from '../db';
import { schema } from '../db';

type Counter = 'sessions' | 'photos' | 'views' | 'downloads';

/** The upsert that bumps one daily counter, for use alone or inside a batch. */
export function bumpDaily(db: Db, studioId: string, counter: Counter, by = 1, at = Date.now()) {
  const date = wibDate(at);
  const column = schema.dailyStats[counter];
  return db
    .insert(schema.dailyStats)
    .values({ studioId, date, [counter]: by })
    .onConflictDoUpdate({
      target: [schema.dailyStats.studioId, schema.dailyStats.date],
      set: { [counter]: sql`${column} + ${by}` },
    });
}
