import { zValidator } from '@hono/zod-validator';
import type { ValidationTargets } from 'hono';
import type { ZodType } from 'zod';

/**
 * zValidator with the API's error shape: `400 { error, message, field }`
 * instead of the raw Zod result, so the web app handles every failure alike.
 * A refinement's message (`slug_taken`, `pin_invalid`) becomes the code.
 */
export const validate = <T extends ZodType, Target extends keyof ValidationTargets>(
  target: Target,
  schema: T,
) =>
  zValidator(target, schema, (result, c) => {
    if (result.success) return;
    const issue = result.error.issues[0];
    const code =
      issue?.message && /^[a-z_]+$/.test(issue.message) ? issue.message : 'invalid_input';
    return c.json(
      {
        error: code,
        message: issue?.message ?? 'invalid_input',
        field: issue?.path.join('.') ?? null,
      },
      400,
    );
  });
