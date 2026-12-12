# CraftPool

CraftPool is a mobile-first handmade marketplace built with Next.js 15, TypeScript, Tailwind CSS, Prisma, and Neon Postgres. It includes customer, seller, and admin accounts; a product catalog and cart; Stripe Checkout; Pusher chat and group deals; and Vercel Blob uploads.

## Local setup

Requirements: Node.js 20.9 or newer, npm, a Neon/Postgres database, and the service credentials below.

```bash
npm ci
cp .env.example .env
```

Set `DATABASE_URL` to Neon’s pooled connection string and `DIRECT_URL` to its direct (non-pooled) connection string. Fill in the other local credentials in `.env`, then run:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

`postinstall` generates Prisma Client automatically. `.env` is git-ignored. The seed creates three demo sellers and 20 demo products; set a strong `SEED_SELLER_PASSWORD` before running it. The seed does not reset existing seller passwords or overwrite existing product stock and prices.

## Vercel environment variables

Add these in the Vercel project’s **Settings → Environment Variables**. Use Production values for production and separate Neon/service credentials for Preview and Development.

1. **Neon**
   - `DATABASE_URL` — pooled Neon connection string for serverless app queries.
   - `DIRECT_URL` — direct, non-pooled Neon connection string for Prisma migrations and database tools.
2. **Auth.js**
   - `AUTH_SECRET` — generate with `openssl rand -base64 32`.
   - `AUTH_URL` — canonical production origin, such as `https://craftpool.example.com`.
3. **Rate limiting** (required in production; fails closed when absent)
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. **Stripe** (use test-mode credentials until ready for live payments)
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PUBLISHABLE_KEY` (optional; public key, not a secret)
5. **Pusher**
   - `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`
   - `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` (public client config only)
6. **Vercel Blob**
   - `BLOB_READ_WRITE_TOKEN`
7. **Cron and marketplace setup**
   - `CRON_SECRET` — long random secret used to authorize `/api/cron/close-deals`.
   - `GROUP_DEAL_SHIPPING_COUNTRIES` — optional comma-separated ISO country codes; defaults to `US,CA,GB,AU,BD,IN`.
   - `SEED_SELLER_PASSWORD` — temporary strong password, only needed if you intentionally seed demo sellers in production; remove it afterward.

Only `NEXT_PUBLIC_PUSHER_KEY` and `NEXT_PUBLIC_PUSHER_CLUSTER` are exposed to browser code. Never use a `NEXT_PUBLIC_` prefix for a secret.

## Production migrations, seed, and deploy

The first migration is checked in at `prisma/migrations/20261212000000_initial`. Link this directory to the Vercel project and add the Production environment values above before proceeding.

```bash
npm install --global vercel
vercel link
npm ci
npm run build
vercel env run -e production -- npm run db:migrate
```

Those commands apply the initial migration to a new, empty database. If the production database already has this schema from `prisma db push`, verify it matches the checked-in migration, then baseline it instead of recreating tables:

```bash
vercel env run -e production -- npx prisma migrate resolve --applied 20261212000000_initial
```

If the live marketplace should start with the sample catalog, temporarily set `SEED_SELLER_PASSWORD` in Vercel Production, then run:

```bash
vercel env run -e production -- npm run db:seed
```

This creates the demo seller accounts and product listings in the live store. Skip this command if demo inventory is not intended for customers. Remove the temporary `SEED_SELLER_PASSWORD` after seeding. Deploy after the build and migrations:

```bash
vercel deploy --prod
```

`vercel.json` runs `/api/cron/close-deals` every five minutes on production. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; the route rejects requests when the secret is missing or invalid.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run db:migrate
```

## Database backups and recovery

Use Neon point-in-time restore within the project’s configured history window. In the Neon Console, open the branch’s **Postgres database → Backup & Restore**, choose a timestamp or LSN, review it, and restore. Check the project’s configured history window and plan limits. [Neon instant restore](https://neon.com/docs/postgres/backup-restore/branch-restore) · [History window](https://neon.com/docs/postgres/backup-restore/history-window).

Also keep a weekly logical backup outside Neon. Use the direct connection string (`DIRECT_URL`) with PostgreSQL client tools and store encrypted dumps in access-controlled offsite storage:

```bash
mkdir -p backups
pg_dump -Fc -v -d "$DIRECT_URL" -f "backups/craftpool-$(date +%F).dump"
```

Schedule that command weekly and alert on failed runs. Test restores on a fresh Neon branch or disposable database before restoring into a live database:

```bash
pg_restore --clean --if-exists --no-owner -d "$DIRECT_URL" backups/craftpool-YYYY-MM-DD.dump
```

The `/backups` directory is ignored by Git.
