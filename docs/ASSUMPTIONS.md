# Assumptions

- Single-region Node deployment is enough for a typical PG group; SSE is in-process.
- Demo payment provider is used unless Stripe/Razorpay keys are supplied.
- Email/SMS/push are best-effort. Missing SMTP logs messages instead of failing the user action.
- Currency is INR.
- Timezone default `Asia/Kolkata`.
- Seed password `Demo@1234` is for local/demo only and must be rotated in production.
- Phone OTP is delivered through the same email/console channel unless an SMS provider is configured.
- Playwright browsers are not required for CI; Vitest covers domain + auth routing. Run `npm run dev` for interactive QR camera tests.
- The previous notes app in this repository was replaced by Rentify PG.
