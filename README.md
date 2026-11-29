# Selfroll

Every photo from a self photo session, on the customer's phone before they
leave the studio.

Selfroll is a delivery and booking system for self photo studios. The
operator drops a session's photos in and taps **Deliver**; the customer scans
a QR code or opens a WhatsApp link to a fast mobile gallery and downloads
everything in one tap. Studios also get packages, a public booking page with
time slots, a dashboard, CSV export, and monthly plans paid through Midtrans.

- [Product notes, market and pricing](docs/PRODUCT.md)
- [API reference](docs/API.md)
- [Deploying to Cloudflare](docs/DEPLOY.md)

## Highlights

- **Edge-native:** one Cloudflare Worker serves the API and the web app; D1
  holds the data, R2 holds the photos, an hourly cron removes expired
  galleries and gives the storage back.
- **Fast uploads:** the browser makes each preview (about 960px WebP) before
  uploading, three files at a time, so galleries open quickly on mobile data.
- **Safe by default:** uploads are checked by their bytes, not their file
  name; gallery photo URLs are signed and tied to the optional PIN; PINs are
  stored as PBKDF2 hashes; Midtrans notifications are verified by signature
  and re-checked against the status API before a plan is extended.
- **Link previews:** gallery and booking links show the studio's name when
  shared on WhatsApp, and galleries are marked `noindex`.
- **Typed end to end:** one shared package holds the API contract, plans and
  time helpers for both the Worker and the web app.

## Stack

| Part | Tech |
| --- | --- |
| Web | Astro 7 app shell, React 19, React Router 7, TanStack Query, Tailwind CSS 4 |
| API | Hono on Cloudflare Workers, Zod validation |
| Data | Cloudflare D1 with Drizzle ORM |
| Photos | Cloudflare R2 |
| Auth | Better Auth, email and password |
| Payments | Midtrans Snap (QRIS, GoPay, virtual accounts, cards) |

```
apps/
  api/        Worker: API, link previews, cron cleanup, serves the web app
  web/        Astro shell + React app
packages/
  shared/     API types, plans, time and format helpers
docs/
```

## Local development

Requirements: Node 22 or newer and pnpm 10.

```sh
pnpm install
cp apps/api/.dev.vars.example apps/api/.dev.vars   # fill in the secrets
pnpm db:migrate:local
pnpm build            # builds the web app the Worker serves
pnpm dev:api          # http://localhost:8787 (API + built web app)
pnpm dev:web          # optional: web dev server with hot reload, proxies /api
```

Payments need a Midtrans **sandbox** server key in `.dev.vars`. Without one,
checkout answers `503 payments_unavailable` and everything else works.

### Checks

```sh
pnpm typecheck
pnpm test
apps/api/scripts/smoke.sh   # end-to-end against a running `pnpm dev:api`
```

The smoke script signs up, creates a studio and a package, runs a walk-in
session with a PIN, uploads a photo, delivers it, opens the gallery as a
customer, books a slot twice to see the second refused, and deletes the
session. CI runs all of the above on every push.

## How a session flows

```
booked ──start──▶ shooting ──deliver──▶ delivered ──(date passes)──▶ expired
   │                                       │
   └──cancel──▶ cancelled                  └──take offline──▶ shooting
```

- Walk-ins start in `shooting`. Bookings start in `booked` and move to
  `shooting` when the operator starts them or uploads the first photo.
- Delivering sets the gallery's end date from the studio's retention
  setting, capped by the plan. Delivering again after adding photos keeps
  the same link.
- An hourly cron deletes expired galleries' photos from R2 and returns the
  storage to the studio.

## License

Proprietary. See [LICENSE](LICENSE).
