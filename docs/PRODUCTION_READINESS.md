# TripMind AI — Production Architecture, Setup & Operations Guide

See [production_readiness_audit.md](file:///Users/indetijoel/.gemini/antigravity/brain/f872a224-b03f-4f0f-91c8-9db05c4b749f/production_readiness_audit.md) or check `/api/health` and `/admin` for live subsystem status.

## Required Production Environment Variables

### Core Infrastructure (Provisioned)
- `DATABASE_URL` — Neon Serverless Postgres pooled connection string
- `AUTH_SECRET` — HMAC-SHA256 secret for HttpOnly cookie session signing
- `STRIPE_SECRET_KEY` — Stripe Secret Key (currently Sandbox until claimed for Live mode)

### Payment Webhooks & Razorpay Activation
- `STRIPE_WEBHOOK_SECRET` — Stripe Webhook signing secret (`whsec_...`) pointing to `https://tripmind-ai-chi.vercel.app/api/webhooks/stripe`
- `RAZORPAY_KEY_ID` — Razorpay Merchant Key ID (required to activate Razorpay INR/multi-currency orders)
- `RAZORPAY_KEY_SECRET` — Razorpay Key Secret (for backend order creation & HMAC signature verification)
- `RAZORPAY_WEBHOOK_SECRET` — Razorpay Webhook secret pointing to `https://tripmind-ai-chi.vercel.app/api/webhooks/razorpay`

### Authorised Travel Supplier Adapters (Awaiting Partner Credentials)
- `AMADEUS_CLIENT_ID` & `AMADEUS_CLIENT_SECRET` — Amadeus Flight & Hotel live inventory/booking
- `DUFFEL_ACCESS_TOKEN` — Duffel NDC flight offers & ticketing
- `HOTELBEDS_API_KEY` & `HOTELBEDS_API_SECRET` — Hotelbeds live rates & reservations
- `VIATOR_API_KEY` — Viator live tours & activities ticketing
- `RESEND_API_KEY` — Transactional email delivery for receipts and booking notifications

### AI & Administration
- `OPENAI_API_KEY` or `GEMINI_API_KEY` or `AI_GATEWAY_API_KEY` — Generative LLM synthesis
- `ADMIN_EMAILS` — Comma-separated list of authorized administrator emails allowed `/admin` RBAC access
- `OPENWEATHER_API_KEY` — Optional supplemental OpenWeatherMap feed alongside Open-Meteo

## Serverless Function Budget (Vercel Hobby <= 12)
Keep total `.js` handler files under `api/` (excluding `api/_lib/`) at <= 12:
1. `api/health.js`
2. `api/auth/[action].js`
3. `api/trips/index.js`
4. `api/offline/sync.js`
5. `api/bookings/[action].js`
6. `api/webhooks/[provider].js`
7. `api/admin/[action].js`
8. `api/ai/[action].js`
9. `api/destinations/live.js`
10. `api/hidden-gems.js`
11. `api/geo/detect.js`

## Database Backups & Rollback
- **Backups:** Neon automated point-in-time recovery (PITR) / branch snapshots before schema changes.
- **Deploy Rollback:** Use `vercel rollback <deployment-url> --scope asap-5357` or re-deploy prior verified commit from GitHub `main`.
