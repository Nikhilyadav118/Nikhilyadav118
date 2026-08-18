# Deployment

## Build

```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm start
```

Set `PORT` as required. Bind `0.0.0.0` in container platforms.

## Environment

Copy `.env.example`. At minimum:

- `DATABASE_URL`
- `AUTH_SECRET` (32+ random bytes)
- `QR_SECRET`
- `APP_URL` (public origin — used for CSRF origin checks and reset links)
- `PAYMENT_WEBHOOK_SECRET` if online payments are enabled

## Process

Run a single Node process for SSE realtime, or put a Redis bus behind `src/lib/events.ts` for multiple instances.

## Files

Mount `UPLOAD_DIR` as a persistent volume, or set `STORAGE_DRIVER=s3`.

## Database backups

Use managed Postgres PITR, or:

```bash
pg_dump "$DATABASE_URL" -Fc -f backup.dump
```

## Health

`GET /api/health` → `{ "status": "ok", "name": "Rentify PG" }`

## Logging / monitoring

Application errors are logged from `src/lib/errors.ts`. Wire `console` to your platform logger. Add an APM agent without changing business code.

## Cloud Agent / scripts

- Install: `./scripts/install.sh`
- Start: `./scripts/start.sh`
