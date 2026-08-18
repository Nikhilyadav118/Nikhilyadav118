# Architecture

Rentify PG is a Next.js App Router application.

```
Browser (management / resident / security / kitchen / maintenance)
        ↓ HTTPS
Next.js UI + Route Handlers
        ↓
Domain services (`src/lib/domain.ts`) + Prisma
        ↓
PostgreSQL
```

## Layers

- **UI** — Server Components for reads, client components for forms, QR, search.
- **API** — `src/app/api/**` route handlers. Mutations validate with Zod and session cookies.
- **Domain** — All business rules live in `src/lib/domain.ts` so UI and API cannot drift.
- **Auth** — HttpOnly session cookies, SHA-256 token hashes in `Session`, bcrypt passwords.
- **RBAC** — `src/lib/rbac.ts` enforced in domain functions, not only in the sidebar.
- **Realtime** — Server-Sent Events on `/api/events` using an in-process event bus (scale-out: replace with Redis pub/sub).
- **QR** — Short-lived HS256 JWTs + one-time `QrNonce` rows. No PII in the payload.
- **Files** — Local `UPLOAD_DIR` by default; swap `STORAGE_DRIVER` for S3.
- **Payments** — Server-side HMAC webhook verification. Demo provider still verifies signatures.

## Multi-property

`Organization → Hostel → Building → Floor → Room → Bed`

Users receive `UserPropertyAccess`. Super admins are global; owners are organisation-scoped; everyone else is hostel-scoped.

## Role homes

See `homeForRole` in `src/lib/rbac.ts`.
