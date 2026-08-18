# Rentify PG

**Smart PG Management. Simple Living.**

Rentify PG is a production-ready PG and hostel operating system: management dashboard, resident app, security scanning, kitchen counts, maintenance, rent, parking, visitors, inventory, notifications, and activity monitoring — all on one shared backend.

## Quick start

```bash
cp .env.example .env
# Start PostgreSQL (Docker or local)
docker compose up -d db
# or use the DATABASE_URL in .env.example against a local Postgres

npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

Open http://localhost:3000

### Demo logins (password `Demo@1234`)

| Role | Email |
| --- | --- |
| Owner | owner@rentify.test |
| Admin | admin@rentify.test |
| Warden | warden@rentify.test |
| Accountant | accounts@rentify.test |
| Security | security@rentify.test |
| Kitchen | kitchen@rentify.test |
| Maintenance | maintenance@rentify.test |
| Resident | resident1@rentify.test |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm start` | Production server |
| `npm test` | Unit + integration tests |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run db:seed` | Demo data |

See `docs/` for architecture, API, security, deployment, and business rules.
