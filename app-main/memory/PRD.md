# Bizleap - PRD

## Original Problem Statement
User uploaded "Bizleap Flutter System Architecture" PDF and asked to build all features (skip deployment). The PDF describes a marketing automation platform for Indian SMBs running Meta (Facebook/Instagram) ad campaigns with AI creative generation, lead capture & scoring, analytics.

## Adaptation
Originally Flutter mobile + Node.js + Postgres. Adapted to **React + FastAPI + MongoDB** (this platform's stack), preserving 100% of the documented capabilities.

## Architecture
- **Frontend**: React 19 + React Router + Recharts + lucide-react + Tailwind. Bricolage Grotesque (display) + DM Sans (body) + JetBrains Mono. "Swiss & High-Contrast" archetype.
- **Backend**: FastAPI + Motor (MongoDB). JWT auth (httpOnly cookies). emergentintegrations for LLM (Claude Sonnet 4.5 + Gemini Nano Banana image gen).
- **DB**: MongoDB (`bizleap_db`). Collections: users, brands, campaigns, leads, campaign_stats, ai_jobs, ad_copies, password_reset_tokens.

## Personas
- **SMB Owner** (primary) - creates brand, launches campaigns, reviews leads.
- **Admin** - approves campaigns, manages users.

## Implemented Features (2026-01-06)
- ✅ Landing page (hero, features, how-it-works, pricing, testimonial, footer)
- ✅ Auth: register, login, logout, /me, forgot/reset password (DEV token), OTP simulation
- ✅ 4-step Brand Onboarding (Brand info → Audience → Competitors+AI job → Assets) with **AI progress card visible on step 3 + Skip option**
- ✅ AI competitor analysis (Claude 4.5) with job polling
- ✅ Dashboard (KPIs, trend chart, city chart, AI recommendations)
- ✅ Campaign Manager (list, create with AI ad-copy + Nano Banana creative, launch/pause/resume, seed stats & leads on launch)
- ✅ Leads CRM (filter by Hot/Warm/Cold, detail view, AI scoring & reasoning, status updates, CSV export, MOCKED WhatsApp send)
- ✅ Analytics (multiple charts, period 7d/30d/90d, PDF download via print)
- ✅ AI Studio (Ad Copy via Claude, **real image creatives via Nano Banana (gemini-3.1-flash-image-preview)**, Competitor Insights history)
- ✅ Billing (Starter/Standard/Growth plans, MOCKED checkout, active sub display)
- ✅ Settings (profile, brand, notification prefs, subscription summary)
- ✅ Admin (users list, campaigns approval queue)

## Mocked vs Real Integrations
- ✅ **Stripe Checkout (REAL, test mode)** — `/api/checkout/session` creates a real `cs_test_*` Stripe Checkout URL via emergentintegrations.payments. `/api/checkout/status/{id}` polling + `/api/webhook/stripe` activate subscriptions only on `payment_status=paid`. Card 4242 4242 4242 4242 works.
- ✅ **File Uploads (REAL, disk)** — `POST /api/uploads` (multipart, ≤5MB streamed) saves to `/app/backend/uploads/<user_id>/<uuid>.<ext>` and serves via `/api/uploads/*` static mount. One-function swap to S3/Cloudinary later.
- ✅ **WhatsApp 360dialog (REAL HTTP client, graceful fallback)** — `send_whatsapp_message()` calls `https://waba-v2.360dialog.io/messages` with template params. When `D360_API_KEY` is missing returns `{configured:false, reason}`. Lead doc keeps `whatsapp_meta` for debugging.
- ✅ **Meta Marketing API (REAL Graph v23.0, graceful fallback)** — `meta_create_campaign()` posts to `/<ad_account>/campaigns`; `meta_update_campaign_status()` toggles ACTIVE/PAUSED. Without `META_ACCESS_TOKEN` falls back to `meta_sim_*` id.
- ✅ **Meta Lead Webhook (REAL, HMAC-SHA256)** — `GET /api/webhook/meta` verify handshake; `POST /api/webhook/meta` ingests `entry[].changes[].value.field_data` into leads, with optional `META_APP_SECRET` signature validation and DEV-mode warning log.

## Pending Real Keys (add to /app/backend/.env to activate)
- `D360_API_KEY`, `D360_PHONE_ID` (and approve `new_lead_alert` template)
- `META_APP_SECRET`, `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`

## Backlog / Future
- Real Meta Marketing API integration (requires Meta business approval).
- Real WhatsApp 360dialog integration.
- Real Stripe checkout flow with webhooks.
- Puppeteer-based Meta Ad Library scraping (currently the AI generates insights from competitor names).
- FCM browser push.
- File upload to S3/Cloudinary (logos currently stored as base64).

## Test Status (2026-01-06)
- Backend: 27/27 endpoints passing (testing_agent iteration_1)
- Frontend: 17/18 e2e flows; remaining UX issue fixed (onboarding step 3 + logout + nano banana)
