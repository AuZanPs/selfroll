import { defineConfig } from 'drizzle-kit';

// Drizzle Kit writes the SQL migrations; `wrangler d1 migrations apply` runs them.
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  strict: true,
});
