# API

The Worker in `apps/api` serves the JSON API under `/api` and the built web
app as static assets. Request and response types live in
`packages/shared/src/api.ts`; import them from `@selfroll/shared`.

Every request is same-origin and uses the session cookie set by Better Auth.
Errors are `{ "error": "code", "message"?: "text" }` with a 4xx or 5xx status.
Validation failures also carry `field`, the path of the first invalid field.

## Auth (Better Auth)

| Method | Path                       | Body                         |
| ------ | -------------------------- | ---------------------------- |
| POST   | `/api/auth/sign-up/email`  | `{ name, email, password }`  |
| POST   | `/api/auth/sign-in/email`  | `{ email, password }`        |
| POST   | `/api/auth/sign-out`       | `{}`                         |
| GET    | `/api/auth/get-session`    |                              |

The web app uses `better-auth/react` (`createAuthClient({ baseURL: origin })`).

## Studio (signed in)

| Method | Path                  | Body / query            | Returns        |
| ------ | --------------------- | ----------------------- | -------------- |
| GET    | `/api/me`             |                         | `Me`           |
| POST   | `/api/studio`         | `CreateStudioInput`     | `Studio`       |
| PATCH  | `/api/studio`         | `UpdateStudioInput`     | `Studio`       |
| GET    | `/api/studio/stats`   |                         | `StudioStats`  |
| GET    | `/api/slug-available` | `?slug=`                | `{ available, reason? }`|
| DELETE | `/api/account`        | `{ confirm }`           | `{ ok: true }` |

`DELETE /api/account` removes every photo, the studio and the account. `confirm`
must be the studio's address (or the account email before a studio exists);
otherwise `400 confirm_mismatch`.

`POST /api/studio` answers `409 { error: "slug_taken" }` when the address is
in use and `409 { error: "studio_exists" }` when the account already has one.

## Packages (signed in)

| Method | Path                 | Body           | Returns                   |
| ------ | -------------------- | -------------- | ------------------------- |
| GET    | `/api/packages`      |                | `{ packages: Package[] }` |
| POST   | `/api/packages`      | `PackageInput` | `Package`                 |
| PATCH  | `/api/packages/:id`  | `PackageInput` (partial) | `Package`       |
| DELETE | `/api/packages/:id`  |                | `{ ok: true }`            |

## Sessions (signed in)

| Method | Path                           | Body / query                          | Returns          |
| ------ | ------------------------------ | ------------------------------------- | ---------------- |
| GET    | `/api/sessions`                | `?status=&date=YYYY-MM-DD&q=&limit=`  | `SessionList`    |
| GET    | `/api/sessions/export.csv`     |                                       | CSV file         |
| POST   | `/api/sessions`                | `CreateSessionInput` (walk-in)        | `SessionDetail`  |
| GET    | `/api/sessions/:id`            |                                       | `SessionDetail`  |
| PATCH  | `/api/sessions/:id`            | `UpdateSessionInput`                  | `SessionDetail`  |
| DELETE | `/api/sessions/:id`            |                                       | `{ ok: true }`   |
| POST   | `/api/sessions/:id/photos`     | multipart: `file`, `thumb`, `width`, `height` | `Photo`  |
| DELETE | `/api/sessions/:id/photos/:photoId` |                                  | `{ ok: true }`   |
| POST   | `/api/sessions/:id/deliver`    | `{}`                                  | `DeliverResult`  |

Upload one photo per request. `file` is the original (JPEG, PNG, HEIC or WebP,
up to 40 MB). `thumb` is a WebP or JPEG the browser made, about 960px on the
long edge. Both are checked by their bytes; anything that is not a JPEG,
PNG, WebP or HEIC/HEIF image is refused with `415 unsupported_type`. Errors: `413 file_too_large`, `402 storage_full`,
`402 session_limit` (plan cap for the month), `402 plan_expired`.

`GET /api/sessions` with no `status` returns every status except `cancelled`,
newest first. `date` filters by the WIB day of `startsAt` (booked) or
`createdAt` (walk-in).

Studio-side image URLs inside `Photo`:
`/api/sessions/:id/photos/:photoId/thumb` and `/api/sessions/:id/photos/:photoId/original`.

## Public booking (no auth)

| Method | Path                                   | Body / query                 | Returns               |
| ------ | -------------------------------------- | ---------------------------- | --------------------- |
| GET    | `/api/public/studios/:slug`            |                              | `PublicStudio`        |
| GET    | `/api/public/studios/:slug/slots`      | `?date=YYYY-MM-DD&packageId=`| `SlotList`            |
| POST   | `/api/public/studios/:slug/bookings`   | `CreateBookingInput`         | `BookingConfirmation` |

`409 slot_full` when the slot filled up meanwhile; `403 booking_disabled`.

## Public gallery (no auth)

| Method | Path                                        | Query          | Returns           |
| ------ | ------------------------------------------- | -------------- | ----------------- |
| GET    | `/api/g/:code`                              | `?pin=`        | `GalleryResponse` |
| GET    | `/api/g/:code/photos/:photoId/thumb`        | `?t=`          | image             |
| GET    | `/api/g/:code/photos/:photoId/original`     | `?t=&download=1` | image           |
| POST   | `/api/g/:code/downloaded`                   | `{ count }`    | `{ ok: true }`    |

A PIN-protected gallery answers `{ locked: true, studioName }` until the right
`pin` is sent; the photo URLs in the unlocked answer already carry the `t`
token. `404 not_found` for an unknown code, `410 expired` once the gallery
has passed its date.

## Billing (signed in, Midtrans Snap)

| Method | Path                         | Body             | Returns          |
| ------ | ---------------------------- | ---------------- | ---------------- |
| POST   | `/api/billing/checkout`      | `CheckoutInput`  | `CheckoutResult` |
| GET    | `/api/billing/payments`      |                  | `PaymentList`    |
| GET    | `/api/billing/orders/:id`    |                  | `Payment` (re-checks Midtrans while pending) |
| POST   | `/api/billing/midtrans/notify` | Midtrans HTTP notification | `{ ok: true }` |

The web app sends the studio to `redirectUrl`; Midtrans returns it to
`/studio/langganan?order=<orderId>`.

## Link previews

`GET /g/:code` and `GET /b/:slug` return the web app's shell with the title
and Open Graph tags filled in for that gallery or studio, so a link shared on
WhatsApp shows the studio's name. Galleries also send
`X-Robots-Tag: noindex, nofollow`.
