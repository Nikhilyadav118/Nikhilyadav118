# Setup

## Prerequisites

- Node.js 20+
- PostgreSQL 16

## Local Postgres (apt / cluster)

```bash
sudo pg_ctlcluster 16 main start
sudo -u postgres psql -c "CREATE USER rentify WITH PASSWORD 'rentify_dev' CREATEDB;"
sudo -u postgres psql -c "CREATE DATABASE rentify OWNER rentify;"
```

## Docker

```bash
docker compose up -d db
```

## App

```bash
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

SMTP, S3, Stripe/Razorpay, Twilio are optional. Empty values log email to the console and use the demo payment provider.
