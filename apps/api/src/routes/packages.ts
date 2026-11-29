import { validate } from '../lib/validate';
import { and, asc, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { schema } from '../db';
import { fail, ok } from '../lib/http';
import { requireStudio, requireUser } from '../lib/middleware';
import { toPackage } from '../lib/serialize';
import type { AppEnv } from '../types';

const packageInput = z.object({
  name: z.string().trim().min(2).max(60),
  description: z
    .string()
    .trim()
    .max(280)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  price: z.number().int().min(0).max(50_000_000),
  durationMinutes: z.number().int().min(5).max(480),
  maxPeople: z.number().int().min(1).max(100),
  active: z.boolean().optional(),
});

const MAX_PACKAGES = 30;

const packages = new Hono<AppEnv>();
packages.use('*', requireUser, requireStudio);

packages.get('/', async (c) => {
  const rows = await c.var.db
    .select()
    .from(schema.packages)
    .where(eq(schema.packages.studioId, c.var.studio!.id))
    .orderBy(asc(schema.packages.sort), asc(schema.packages.createdAt));
  return c.json({ packages: rows.map(toPackage) });
});

packages.post('/', validate('json', packageInput), async (c) => {
  const studioId = c.var.studio!.id;
  const body = c.req.valid('json');
  const [{ n } = { n: 0 }] = await c.var.db
    .select({ n: sql<number>`count(*)` })
    .from(schema.packages)
    .where(eq(schema.packages.studioId, studioId));
  if (Number(n) >= MAX_PACKAGES) return fail(400, 'too_many_packages');
  const [row] = await c.var.db
    .insert(schema.packages)
    .values({ ...body, studioId, active: body.active ?? true, sort: Number(n) })
    .returning();
  return c.json(toPackage(row!), 201);
});

packages.patch('/:id', validate('json', packageInput.partial()), async (c) => {
  const body = c.req.valid('json');
  const [row] = await c.var.db
    .update(schema.packages)
    .set(body)
    .where(
      and(
        eq(schema.packages.id, c.req.param('id')),
        eq(schema.packages.studioId, c.var.studio!.id),
      ),
    )
    .returning();
  if (!row) return fail(404, 'not_found');
  return c.json(toPackage(row));
});

packages.delete('/:id', async (c) => {
  // Sessions keep their history: the foreign key sets package_id to null.
  const [row] = await c.var.db
    .delete(schema.packages)
    .where(
      and(
        eq(schema.packages.id, c.req.param('id')),
        eq(schema.packages.studioId, c.var.studio!.id),
      ),
    )
    .returning({ id: schema.packages.id });
  if (!row) return fail(404, 'not_found');
  return ok(c);
});

export default packages;
