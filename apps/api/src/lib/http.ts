import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Throw from any handler; `onError` turns it into `{ error, message? }`. */
export class ApiFailure extends HTTPException {
  constructor(
    status: ContentfulStatusCode,
    readonly code: string,
    readonly detail?: string,
  ) {
    super(status, { message: code });
  }
}

export const fail = (status: ContentfulStatusCode, code: string, detail?: string): never => {
  throw new ApiFailure(status, code, detail);
};

export const ok = (c: Context) => c.json({ ok: true as const });

/** Epoch ms for a Drizzle timestamp column, keeping null. */
export const ms = (d: Date | null | undefined): number | null => (d ? d.getTime() : null);
export const msRequired = (d: Date): number => d.getTime();
