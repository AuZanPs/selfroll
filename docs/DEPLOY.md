# Deploy to Cloudflare

One Worker serves the API and the built web app. Data lives in D1, photos in
R2. Nothing here has been created yet; run these once, from `apps/api`.

## 1. Create the resources

```sh
npx wrangler login
npx wrangler d1 create selfroll
npx wrangler r2 bucket create selfroll-photos
```

Put the D1 `database_id` that the first command prints into
`[[env.production.d1_databases]]` in `wrangler.toml`. Change the route and
`PUBLIC_URL` under `[env.production]` to your domain (the file uses
`selfroll.app` as a placeholder).

## 2. Secrets

```sh
npx wrangler secret put BETTER_AUTH_SECRET --env production    # 32+ random characters
npx wrangler secret put GALLERY_TOKEN_SECRET --env production  # another random string
npx wrangler secret put MIDTRANS_SERVER_KEY --env production   # Midtrans server key
```

Generate the random strings with `openssl rand -base64 48`.

## 3. Database

```sh
pnpm -F @selfroll/api db:migrate:production
```

## 4. Deploy

```sh
pnpm -F @selfroll/api deploy
```

This builds `apps/web` into `apps/web/dist` and deploys the Worker with it.

## 5. Midtrans

In the Midtrans dashboard (sandbox first), set:

- **Payment Notification URL**: `https://<your-domain>/api/billing/midtrans/notify`
- **Finish Redirect URL**: `https://<your-domain>/studio/langganan`

When you switch to production keys, set `MIDTRANS_IS_PRODUCTION = "true"` in
`[env.production.vars]` and replace the `MIDTRANS_SERVER_KEY` secret.

## 6. Checks after a deploy

- `GET /api/health` answers `{ ok: true }`.
- Sign up, create a studio, start a session, upload one photo, deliver it,
  and open the gallery on a phone.
- Run the cron once from the dashboard (Workers > selfroll > Triggers) and
  confirm nothing breaks; it only touches galleries past their date.
