/**
 * Link previews for the two pages customers receive by WhatsApp: a gallery
 * (/g/:code) and a studio's booking page (/b/:slug). The web app is a single
 * shell, so the Worker rewrites its title and Open Graph tags per page.
 * Galleries are also marked noindex: they are private links.
 */
import { CODE_PATTERN, SLUG_PATTERN } from '@selfroll/shared';
import { eq } from 'drizzle-orm';
import { createDb, schema } from '../db';
import type { Bindings } from '../types';

type Meta = { title: string; description: string; noindex: boolean };

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

async function metaFor(env: Bindings, path: string): Promise<Meta | null> {
  const db = createDb(env.DB);
  const gallery = /^\/g\/([^/]+)\/?$/.exec(path);
  if (gallery) {
    const code = gallery[1]!.toLowerCase();
    if (!CODE_PATTERN.test(code)) return null;
    const [row] = await db
      .select({ studio: schema.studios.name, status: schema.photoSessions.status })
      .from(schema.photoSessions)
      .innerJoin(schema.studios, eq(schema.studios.id, schema.photoSessions.studioId))
      .where(eq(schema.photoSessions.code, code))
      .limit(1);
    if (!row || row.status !== 'delivered') {
      return {
        title: 'Gallery · Selfroll',
        description: 'This gallery is not available.',
        noindex: true,
      };
    }
    return {
      title: `Your photos from ${row.studio}`,
      description: `Open to view and download every photo from your session at ${row.studio}.`,
      noindex: true,
    };
  }
  const booking = /^\/b\/([^/]+)\/?$/.exec(path);
  if (booking) {
    const slug = booking[1]!.toLowerCase();
    if (!SLUG_PATTERN.test(slug)) return null;
    const [row] = await db
      .select({ name: schema.studios.name, city: schema.studios.city })
      .from(schema.studios)
      .where(eq(schema.studios.slug, slug))
      .limit(1);
    if (!row) return null;
    return {
      title: `Book a session at ${row.name}`,
      description: `Pick a package and a time slot at ${row.name}${row.city ? `, ${row.city}` : ''}.`,
      noindex: false,
    };
  }
  return null;
}

/** The app shell with this page's preview tags, or the plain shell. */
export async function serveShell(request: Request, env: Bindings): Promise<Response> {
  const url = new URL(request.url);
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url), request));
  const meta = await metaFor(env, url.pathname).catch(() => null);
  if (!meta || !shell.headers.get('content-type')?.includes('text/html')) return shell;

  const setContent = (value: string) => ({
    element(el: Element) {
      el.setAttribute('content', value);
    },
  });
  const rewritten = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(meta.title);
      },
    })
    .on('meta[name="description"]', setContent(meta.description))
    .on('meta[property="og:title"]', setContent(meta.title))
    .on('meta[property="og:description"]', setContent(meta.description))
    .on('meta[name="twitter:title"]', setContent(meta.title))
    .on('meta[name="twitter:description"]', setContent(meta.description))
    .on('head', {
      element(el) {
        el.append(`<meta property="og:url" content="${escape(url.origin + url.pathname)}" />`, {
          html: true,
        });
        if (meta.noindex)
          el.append('<meta name="robots" content="noindex, nofollow" />', { html: true });
      },
    })
    .transform(shell);
  const headers = new Headers(rewritten.headers);
  headers.set('cache-control', 'no-store');
  if (meta.noindex) headers.set('x-robots-tag', 'noindex, nofollow');
  headers.delete('content-length');
  return new Response(rewritten.body, { status: shell.status, headers });
}
