# Security

- Passwords hashed with bcrypt (cost 12).
- Sessions stored as SHA-256 hashes; cookies HttpOnly, SameSite=Lax, Secure in production.
- CSRF: mutation origin must match `APP_URL` or localhost.
- Login and OTP are rate-limited per IP/identifier.
- RBAC is enforced in domain services; hiding a nav item is not the control.
- Hostel scoping prevents cross-property reads/writes.
- Prisma parameterised queries (no string SQL).
- Uploads allowlisted (jpeg/png/webp/pdf), size capped, keys cannot contain `..`.
- QR tokens expire, are bound to a hostel, and can be consumed once.
- Payment webhooks require HMAC comparison with `timingSafeEqual`.
- Audit logs are append-only from the application (no update/delete APIs).
- Secrets live in environment variables only.

Report issues to the organisation owner; rotate `AUTH_SECRET` / `QR_SECRET` / payment secrets independently.
