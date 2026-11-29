/**
 * Photo storage on R2. Keys are grouped by studio and session so a whole
 * session can be removed with one prefix listing.
 *
 *   s/<studioId>/<sessionId>/<photoId>          original
 *   s/<studioId>/<sessionId>/<photoId>.thumb    browser-made preview
 */
export const photoKey = (studioId: string, sessionId: string, photoId: string) =>
  `s/${studioId}/${sessionId}/${photoId}`;

export const thumbKey = (studioId: string, sessionId: string, photoId: string) =>
  `${photoKey(studioId, sessionId, photoId)}.thumb`;

/** Delete every object under a session. Returns how many were removed. */
export function deleteSessionObjects(bucket: R2Bucket, studioId: string, sessionId: string) {
  return deletePrefix(bucket, `s/${studioId}/${sessionId}/`);
}

/** Delete every object under a key prefix. Returns how many were removed. */
export async function deletePrefix(bucket: R2Bucket, prefix: string): Promise<number> {
  let cursor: string | undefined;
  let removed = 0;
  do {
    const page = await bucket.list({ prefix, cursor, limit: 1000 });
    const keys = page.objects.map((o) => o.key);
    if (keys.length) {
      await bucket.delete(keys);
      removed += keys.length;
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return removed;
}

/** Stream an object back with caching and an optional download name. */
export async function serveObject(
  bucket: R2Bucket,
  key: string,
  opts: { download?: string; cache: 'private' | 'public'; request: Request },
): Promise<Response> {
  const object = await bucket.get(key, {
    onlyIf: opts.request.headers,
    range: opts.request.headers,
  });
  if (!object) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set(
    'cache-control',
    opts.cache === 'public' ? 'public, max-age=86400, immutable' : 'private, max-age=3600',
  );
  headers.set('x-content-type-options', 'nosniff');
  if (opts.download) {
    const ascii = opts.download.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
    headers.set(
      'content-disposition',
      `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(opts.download)}`,
    );
  }
  if (!('body' in object)) {
    // A conditional request matched: the browser's copy is current.
    return new Response(null, { status: 304, headers });
  }
  const status = object.range && opts.request.headers.has('range') ? 206 : 200;
  if (status === 206 && object.range && 'offset' in object.range) {
    const offset = object.range.offset ?? 0;
    const length = object.range.length ?? object.size - offset;
    headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set('content-length', String(length));
  } else {
    headers.set('content-length', String(object.size));
  }
  return new Response(object.body, { status, headers });
}
