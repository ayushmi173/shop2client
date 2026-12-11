# MistriPe — Product & Engineering Research Dossier

> **Working title:** MistriPe — _Smart Contact Dictionary & Service Marketplace for Local Workers_ > **Codebase:** `shop2client` (yarn/lerna monorepo, branch `refine/ui-e2e-refine`)
> **Prepared:** December 2026
> **Purpose:** A single, accurate reference for every feature that exists in the product today, how it is built, what is still missing, and where OpenAI models can take it next. Intended to support an OpenAI-facing submission (program application, technical review, or partnership conversation).

---

## 0. TL;DR

MistriPe is an end-to-end local-services marketplace for India. A customer describes a problem in English, Hindi, or Hinglish; MistriPe identifies the right trade, shows a fair local price band, ranks real verified workers nearby, and takes the job through a tracked lifecycle: quote → accept → OTP-verified check-in → work → completion photos → customer confirmation → review → payment/refund/dispute if needed. Workers get a professional profile, document verification, availability management, a trust score, analytics, a leaderboard, and paid visibility plans. Admins get verification, moderation, disputes, escrow, safety incidents, and support in one console.

It is not a mockup: the repo contains a NestJS API with 16 controllers and ~16k lines of backend code, a Next.js 14 web app with ~18k lines, an Expo/React Native app with ~22k lines, 37 Prisma models, 16 enums, 19 migrations, and a seed that creates 15 professions and 5,000 demo workers across 10 Indian cities.

**What makes it interesting for OpenAI:** the highest-value problem in this market is not chat — it is _intake_. Customers do not know which trade to call, cannot describe the problem in a form, and cannot judge a fair price. MistriPe already has the deterministic rules, catalog, safety guardrails, price-band logic, and booking rails needed to turn a free-text (eventually voice) sentence into a grounded, bookable job. The current AI layer is deliberately local/rules-first; the next step is an OpenAI-backed intake and job-spec layer with strict structured outputs, tool-grounded search, and evaluation gates.

---

## 1. The problem and the product thesis

### 1.1 Problem

India's local-services market is large, informal, and trust-poor:

1. **Discovery is vocabulary-bound.** A customer with a leaking ceiling types “paani aa raha hai” (water is coming). A keyword search for “Plumber” returns nothing. They call a random number or a neighbour's mistri.
2. **Price is opaque.** The visit fee, hourly rate, and final scope are negotiated on the doorstep, after the worker has already invested time. This is the main source of arguments and distrust.
3. **Supply is invisible.** A good mistri cannot write a profile, take good photos, or market himself. Good workers stay cheap; bad workers stay reachable.
4. **Safety and accountability are thin.** Customers let strangers into their homes with no verified identity, no arrival proof, and no escalation path.
5. **Language is mixed.** Real requests arrive in Hindi, Hinglish, Devanagari, and broken English — often in the same sentence.

### 1.2 Product thesis

MistriPe treats **intake** as the money path, **verification** as the trust primitive, and **the job lifecycle** as the accountability layer:

- One box: say the problem in your own words → trade + urgency + fair price band + nearby verified workers.
- One profile: identity documents, skills, availability, and a computed trust score.
- One lifecycle: quote, accept, ETA, OTP check-in/out, completion proof, confirmation, review, payment.
- One operations console: verification, moderation, disputes, escrow, SOS, support.

The AI is not a general chatbot. It is an **intake engine**: it may only return a profession that exists in the database, an urgency from a fixed enum, and a price band computed from real worker rates. It writes search parameters, never SQL, and never assigns a worker without the customer's choice.

---

## 2. Product surfaces

| Surface                | Package                                                      | Stack                                                                           | Who it serves                   | What it does                                                                  |
| ---------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------- |
| Customer & pro web app | `packages/ui`                                                | Next.js 14 App Router, React 18, Tailwind, Radix, React Query, Zustand, Leaflet | Customers, workers, admins      | Discovery, booking, chat, payments, reviews, worker dashboard, admin console  |
| Native mobile app      | `packages/mobile`                                            | Expo SDK 58, React Native 0.88, React 19, expo-router, Zustand, i18next         | Customers and workers on phones | Same core journeys, native camera/location/push, Hindi/English                |
| API                    | `packages/backend`                                           | NestJS 10, Prisma 5, PostgreSQL 15, Redis 7, BullMQ, Razorpay                   | All clients, admin              | Auth, search, booking, payments, reviews, messaging, notifications, AI, admin |
| Shared scaffolding     | `packages/config`, `packages/entities`, `packages/apiClient` | TypeScript                                                                      | Legacy/shared                   | Environment schema, base entities, API client helpers (partly legacy)         |
| Infrastructure         | `docker-compose.yml`                                         | PostgreSQL 15, Redis 7, pgAdmin, Redis Commander                                | Local/dev                       | One-command local stack                                                       |

There is no separate admin package any more: an earlier `admin-ui` was removed and the admin experience now lives at `/admin` inside the main Next.js app.

---

## 3. Architecture

```
                    ┌──────────────────────────────┐
                    │  Next.js web (port 3004)     │
                    │  customer • worker • admin   │
                    └──────────────┬───────────────┘
                                   │  REST + SSE
                    ┌──────────────▼───────────────┐
                    │  NestJS API (port 3001)      │
                    │  JWT guard • roles • Zod     │
                    │  throttler • Swagger • logs  │
                    └───┬───────────┬───────────┬──┘
                        │           │           │
             ┌──────────▼──┐  ┌─────▼─────┐  ┌──▼─────────────┐
             │ PostgreSQL  │  │  Redis    │  │  BullMQ queue  │
             │ Prisma ORM  │  │ cache/geo │  │ notifications  │
             │ 37 models   │  │ rate-limit│  │ retries/backoff│
             └─────────────┘  └───────────┘  └──┬─────────────┘
                                                │
                    ┌───────────────────────────▼───────────────────────────┐
                    │ External: Razorpay • MSG91/Twilio • Meta WhatsApp     │
                    │ Expo Push • Photon geocoder • OSM tiles • Ollama (opt) │
                    └───────────────────────────────────────────────────────┘

                    ┌──────────────────────────────┐
                    │  Expo mobile (iOS/Android)   │
                    │  expo-router • native APIs   │
                    └──────────────┬───────────────┘
                                   │  REST
                                   ▼
                              NestJS API
```

### 3.1 Monorepo layout

```
shop2client/
├── packages/
│   ├── backend/
│   │   ├── prisma/                 # schema, 19 migrations, seed, scripts
│   │   └── src/
│   │       ├── auth/               # OTP, JWT, OAuth (Google/Facebook)
│   │       ├── workers/            # search, profiles, verification, analytics, leaderboard
│   │       ├── professions/        # catalog, grouped, popular
│   │       ├── service-requests/   # booking lifecycle, quotes, OTP, payments, SOS, disputes
│   │       ├── reviews/            # reviews, moderation, digest, helpful/report
│   │       ├── favorites/          # save/sync workers
│   │       ├── messages/           # conversations and messages
│   │       ├── notifications/      # in-app + SSE + SMS/WhatsApp/push channels
│   │       ├── notification-preferences/
│   │       ├── push-tokens/
│   │       ├── subscription/       # worker plans, Razorpay, checkout page
│   │       ├── ai/                 # intake rules, optional Ollama, price bands, job spec
│   │       ├── admin/              # verification, moderation, operations
│   │       ├── uploads/            # avatar/document upload + sharp optimization
│   │       ├── jobs/               # BullMQ queue + processor
│   │       ├── prisma/ redis/
│   │       └── common/             # guards, filters, pipes, logging, context, images
│   ├── ui/                         # Next.js app + components + lib + stores + types
│   ├── mobile/                     # Expo app + components + stores + locales + theme
│   ├── config/ entities/ apiClient/ # shared/legacy TS packages
├── docker-compose.yml
├── MISTRIPE_AI_PLAN.md             # design study for the AI intake feature
├── NOTIFICATION_SYSTEM_PLAN.md     # design study for multi-channel notifications
└── .kilo/plans/                    # subscription and infinite-scroll design notes
```

### 3.2 Runtime and data flow

- **Auth:** phone OTP or Google/Facebook OAuth → short-lived JWT + rotating refresh token.
- **Search:** Redis GEO index (`workers:geo`) with in-memory Haversine fallback → Prisma filters → trust/subscription ranking → 5-minute Redis cache for city searches.
- **Booking:** PostgreSQL transaction/conditional updates for status transitions; status history stored as JSON on the request; outbox-style notifications invoked in-process and via BullMQ.
- **Payments:** Razorpay order is persisted in a `ServicePayment` ledger before checkout; signature is verified with HMAC; webhook is the source of truth when the app closes; escrow is released only after customer confirmation.
- **Realtime:** Server-Sent Events (`/api/v1/notifications/stream`) backed by an in-process RxJS subject, used for notification, message, and booking-update toasts.
- **Notifications:** persisted in-app notification + BullMQ job → SMS/WhatsApp/push, all provider attempts logged in `OutboundMessage`.

---

## 4. Feature catalogue (what exists today)

Status legend: **Shipped** = implemented end-to-end in this repo · **Scaffolded** = model/config exists but not fully wired · **Planned** = documented only.

### 4.1 Identity, access, and onboarding

| Feature                | Status  | Details                                                                                                                                                                                                                                                                                    |
| ---------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Phone OTP login/signup | Shipped | Cryptographically random 6-digit OTP (`crypto.randomInt`), 5-minute expiry, max 3 attempts, 3 requests/minute/phone rate limit. Only the newest code is valid; older unused codes are deleted in a transaction.                                                                            |
| OTP delivery channels  | Shipped | SMS via MSG91 or Twilio, or mock in dev. Development responses include the OTP for testing. Delivery failures return a 503 instead of falsely claiming success.                                                                                                                            |
| WhatsApp OTP           | Shipped | Meta Cloud API template (`otp_code`) via the notification channel service; queued variant exists in BullMQ.                                                                                                                                                                                |
| JWT sessions           | Shipped | Access token 15 min (configurable), refresh token 7 days. Refresh tokens are single-use, atomically revoked on rotation, and reused/expired/revoked tokens are rejected. Logout can revoke one token or all.                                                                               |
| Social sign-in         | Shipped | Google and Facebook OAuth with signed/random `state` stored in Redis, provider profile fetch, user find/create/link by verified email, one-time exchange code (never tokens in the URL), allowlisted frontend origins, and a `/profile/complete` step for social accounts without a phone. |
| Roles and guards       | Shipped | `USER`, `WORKER`, `ADMIN`; global JWT guard plus `@Public()` and `@Roles()`; workers cannot book themselves; admin can inspect all requests.                                                                                                                                               |
| Saved addresses        | Shipped | Up to multiple labeled addresses per user (Home, Office, etc.) with lat/lng and a default flag; create/list/delete.                                                                                                                                                                        |
| Profile completion     | Shipped | Name, email, phone, avatar; social users are routed to complete missing details.                                                                                                                                                                                                           |
| Account blocking       | Shipped | Admin can block/unblock a user with a reason; blocked users' refresh tokens are revoked and login is refused.                                                                                                                                                                              |
| Audit trail            | Shipped | `AuditLog` records actor, action, entity, old/new value, IP, user agent, metadata; used for admin actions and support tickets.                                                                                                                                                             |

### 4.2 Demand-side discovery

| Feature                               | Status  | Details                                                                                                                                                                                                       |
| ------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Professional search                   | Shipped | Full-text search across first name, last name, bio, profession name, and profession slug.                                                                                                                     |
| Location search                       | Shipped | City substring search, or latitude/longitude + radius (1–100 km, default 10). Uses Redis GEO (`GEORADIUS`) and falls back to in-memory Haversine if the index is empty (fresh seed).                          |
| Filters                               | Shipped | Profession, minimum rating, verified only, available only, emergency-ready, minimum experience, maximum hourly rate.                                                                                          |
| Sorting                               | Shipped | Trust score (default), distance, rating, price, experience; ascending/descending.                                                                                                                             |
| Pagination                            | Shipped | Page/limit with max 50; response includes total items/pages/hasNext; web uses infinite query with a “Load more” fallback.                                                                                     |
| Caching                               | Shipped | City-only searches cached 5 minutes; worker detail cached; cache invalidated on profile, verification, review, and rating changes.                                                                            |
| Subscription-aware ranking            | Shipped | For default relevance sort only, active paid tiers are prioritized (Premium > Standard > Basic > free), then trust score. Explicit sorts remain accurate.                                                     |
| Trust score                           | Shipped | `rating × 0.6 + min(completedJobs/100, 1) × 5 × 0.3 + verified × 5 × 0.1`; recomputed on completion, review aggregation, and admin approval.                                                                  |
| Auto tags                             | Shipped | `Top Rated` (4.5+ and 10+ reviews), `Experienced` (5+ years or 50+ jobs), `Reliable` (90%+ completion and 20+ jobs), `Emergency-ready`, `Verified`; old auto tags replaced on recompute.                      |
| Leaderboard                           | Shipped | Weekly/monthly/yearly boards in IST, opt-in only, verified workers, minimum 3 completed jobs and 2 approved reviews in the period, Bayesian quality score `(n × avg + 5 × 4.2) / (n + 5)`, top 100 with rank. |
| Featured reviews on home              | Shipped | Approved 4–5★ reviews with at least 20 characters, cached 5 minutes; author surnames abbreviated.                                                                                                             |
| Popular professions / grouped catalog | Shipped | Public list with worker counts, grouped by category (`Home Services`, `Personal Services`, etc.), popular endpoint, slug lookup; cached 1 hour.                                                               |
| Worker profile page                   | Shipped | Bio, professions, experience, hourly/minimum charge, radius, verification, trust score, tags, availability slots, recent reviews, review digest, distance, call/book actions.                                 |
| Contact privacy                       | Shipped | Public profile hides phone; authenticated contact endpoint returns the number and records the reveal; worker phone is only exposed to signed-in users.                                                        |
| Favorites                             | Shipped | Add/remove/check/update note/list; bulk sync from device; favorites list paginated.                                                                                                                           |
| Call tracking                         | Shipped | `WorkerCallEvent` records call taps on a job/worker; worker analytics shows total calls and last 7 days.                                                                                                      |
| Profile view analytics                | Shipped | Redis counters per worker and per day; worker dashboard shows total and 7-day views.                                                                                                                          |

### 4.3 Supply side: worker profile, verification, availability

| Feature                   | Status                 | Details                                                                                                                                                                                  |
| ------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Worker profile            | Shipped                | Bio (500 chars), experience 0–50 years, service radius 1–50 km, hourly rate, minimum charge, availability toggle, emergency availability, leaderboard opt-in.                            |
| Multi-profession          | Shipped                | Add/remove professions with primary flag and years of experience; unique per worker/profession.                                                                                          |
| Availability              | Shipped                | Up to many day-of-week slots (`HH:mm`–`HH:mm`), validated end > start; replace-all update.                                                                                               |
| Identity documents        | Shipped                | Selfie, Aadhaar front/back, PAN; base64 data URLs from camera or hosted URLs. Images are re-encoded server-side. Aadhaar/PAN number fields and verification status/rejection reason.     |
| Document review           | Shipped                | Admin sees documents, approves or rejects with a note; approval marks all docs verified; rejection stores the reason; `VerificationLog` records submitted/approved/rejected transitions. |
| Verification status       | Shipped                | Pending → Verified/Rejected; verified badge, verified tag, trust score recompute, notification to worker, caches invalidated.                                                            |
| Worker registration flow  | Shipped (web + mobile) | Multi-step registration: identity, profession(s), bio/experience/rates, service radius/city, availability, documents, review/submit.                                                     |
| Worker dashboard          | Shipped (web + mobile) | Stats, pending/active/completed counts, average rating, trust score, profile views, calls, acceptance rate, estimated earnings, open leads, quotes, job actions, subscription status.    |
| Public worker analytics   | Shipped                | Profile views, calls, requests, acceptance rate, completed jobs, estimated earnings, trust score.                                                                                        |
| Worker subscription plans | Shipped                | Three tiers (₹10/₹20/₹50 per month) with visibility benefits; Razorpay order/verify/webhook/cancel/status; hosted checkout HTML that redirects back to the app.                          |
| Subscription-tier UI      | Shipped                | Tier badges/colored borders and priority placement; subscription status page; mobile subscribe/payment/success screens.                                                                  |
| Monetization feature flag | Scaffolded             | `FEATURE_MONETIZATION_ENABLED` env var exists; plans and subscriptions work independently.                                                                                               |

### 4.4 Booking and job lifecycle

| Feature                          | Status  | Details                                                                                                                                                                                                                                                        |
| -------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct booking                   | Shipped | Customer books a specific worker and profession; validates worker offers that profession; cannot book self.                                                                                                                                                    |
| Open lead / broadcast            | Shipped | Booking without a worker broadcasts to up to 10 verified, available pros in the trade, sorted by verification then trust score. Workers can claim it.                                                                                                          |
| Request number                   | Shipped | Human-readable `SR-YYYY-NNNNNN` generated with retry on collision.                                                                                                                                                                                             |
| Status machine                   | Shipped | `PENDING → ACCEPTED → IN_PROGRESS → COMPLETED`, plus `REJECTED`/`CANCELLED`; invalid transitions rejected; every change appended to JSON status history with timestamp and note.                                                                               |
| Race safety                      | Shipped | Accept/start/complete/reject/cancel use conditional `updateMany` on the expected status, so two workers or duplicate taps cannot both succeed.                                                                                                                 |
| Worker accept                    | Shipped | Optional estimated price; generates customer check-in OTP in VERIFIED mode; notifies customer.                                                                                                                                                                 |
| Worker reject                    | Shipped | Optional note; notifies customer; only from PENDING.                                                                                                                                                                                                           |
| Price confirmation               | Shipped | Customer accepts the worker's quote; recorded with timestamp and history; worker notified; required before work can start after a re-quote.                                                                                                                    |
| Re-quote                         | Shipped | Worker can update quote on an accepted, unpaid job; clears prior confirmation so the customer must re-accept.                                                                                                                                                  |
| Quote marketplace                | Shipped | Open requests accept multiple worker quotes with `FIXED`, `HOURLY`, or `VISIT` bid types, estimated hours, and note; customer compares quotes and accepts one in a transaction that assigns the worker, sets price, confirms it, and rejects the other quotes. |
| On-my-way / ETA                  | Shipped | Assigned worker sends arrival alert with ETA 5–120 minutes; customer notified; `enRouteAt`/`etaMinutes` visible.                                                                                                                                               |
| Check-in OTP                     | Shipped | 4-digit customer code generated on accept, encrypted at rest (AES-256-GCM, key derived from `JWT_SECRET_KEY`), never returned to the worker, max 5 wrong attempts.                                                                                             |
| Check-out OTP                    | Shipped | New code generated at check-in; worker must verify to complete in VERIFIED mode; attempts capped.                                                                                                                                                              |
| Quick mode                       | Shipped | Customer can choose `QUICK` verification at booking time; no OTP required, but timestamps and duration are still recorded, and the UI labels the job “Quick · not OTP-verified.”                                                                               |
| Completion proof                 | Shipped | Worker uploads completion photos (re-encoded, capped), records final price and note; service duration computed from check-in to check-out.                                                                                                                     |
| Customer completion confirmation | Shipped | Customer confirms the job was done; this is the trigger for escrow release and the anchor for disputes.                                                                                                                                                        |
| Reschedule                       | Shipped | Customer proposes a new date/time slot; both parties notified; history recorded.                                                                                                                                                                               |
| Rebook                           | Shipped | One tap recreates a completed booking with the same worker, profession, description, urgency, verification mode, payment method, and address; notifies worker and queues booking notifications.                                                                |
| Cancellation                     | Shipped | Customer, worker, or admin; free before work starts; customer cancelling after start owes 10% of the quoted price (recorded); worker cancellation increments cancelled/total counters; online payments refunded net of fee; counterpart notified.              |
| Open leads list                  | Shipped | Worker feed of unassigned PENDING requests in their trades.                                                                                                                                                                                                    |
| Request detail access control    | Shipped | Only customer, assigned worker, or admin; workers cannot see the service address before acceptance; customers see their own OTPs.                                                                                                                              |

### 4.5 Pricing, payments, escrow, refunds

| Feature                   | Status  | Details                                                                                                                                                                                                           |
| ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Offline payment recording | Shipped | Cash/UPI paid directly to worker; only after completion; cannot be used for ONLINE bookings; stores reference and notifies worker.                                                                                |
| Online booking payments   | Shipped | Razorpay order created server-side; amount is never client-supplied: agreed quote first, otherwise worker hourly rate × duration.                                                                                 |
| Payment ledger            | Shipped | `ServicePayment` row created before checkout with order id, amount (paise), currency, status (`CREATED/PAID/FAILED/REFUNDED/RELEASED/CANCELLED`), provider payment id/signature, method, failure/refund metadata. |
| Signature verification    | Shipped | HMAC-SHA256 of `orderId                                                                                                                                                                                           | paymentId`, timing-safe compare, then Razorpay `payments.fetch` re-checks order id, captured status, and exact amount. |
| Webhook reconciliation    | Shipped | Raw-body HMAC verification; handles `payment.captured`/`payment.failed`; idempotent; production refuses to run without a webhook secret.                                                                          |
| Escrow                    | Shipped | Money stays in the platform account until the customer confirms completion; then a Razorpay Route transfer releases it to the configured account, marked `RELEASED`.                                              |
| Refunds                   | Shipped | Cancel triggers a refund through Razorpay, net of any late-cancellation fee; admin can refund from the operations console; refund errors surface to support.                                                      |
| Subscription payments     | Shipped | Separate Razorpay order flow for worker plans; order persisted before checkout; idempotent activation; webhook + verify; cancel; expiry handling; hosted checkout page; deep-link callback to the app.            |
| Subscription plans        | Shipped | Basic ₹10, Standard ₹20, Premium ₹50 per month; seeded; feature lists stored as JSON; tier priority constant 1/2/3.                                                                                               |
| Health checks for money   | Shipped | `/api/v1/health` reports Razorpay key/secret, webhook secret, Route account (production), SMS, WhatsApp, and push configuration.                                                                                  |

### 4.6 Trust, safety, and disputes

| Feature                  | Status  | Details                                                                                                                                                                                                                                            |
| ------------------------ | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verified identity        | Shipped | Selfie + Aadhaar + PAN review by admin; verified badge and trust-score boost.                                                                                                                                                                      |
| OTP arrival/completion   | Shipped | Customer-held 4-digit codes prove the worker actually arrived and the job actually ended.                                                                                                                                                          |
| Quick mode transparency  | Shipped | Customer explicitly selects no-OTP mode; every screen labels it as not OTP-verified.                                                                                                                                                               |
| SOS                      | Shipped | Available to both participants only while a job is `IN_PROGRESS`; captures lat/lng, accuracy, address, message; de-duplicates taps within 5 minutes; creates a durable `ServiceSafetyIncident`; notifies every active admin; returns 112 guidance. |
| Safety incident workflow | Shipped | Admin list/filter/search, acknowledge/resolve with a note, append-only action log, timestamps and actor ids.                                                                                                                                       |
| Disputes                 | Shipped | Either participant raises a dispute on a booking with reason + description; statuses `OPEN/UNDER_REVIEW/RESOLVED/REJECTED`; admin resolution note and optional refund amount; both sides notified.                                                 |
| Completion proof         | Shipped | Photos + customer confirmation + duration + OTP flags form the evidence base for disputes.                                                                                                                                                         |
| Admin escrow queue       | Shipped | Operations summary shows held/released/failed/captured payments and open disputes; payment list shows customer, request, status.                                                                                                                   |
| Support tickets          | Shipped | Public form (name, contact, topic, message, optional request number), throttled 5/min, stored in audit log, fanned out to all admins as notifications.                                                                                             |
| Review spam heuristics   | Shipped | Links, email, long phone numbers, or >60% uppercase → rejected as spam.                                                                                                                                                                            |
| Review reporting         | Shipped | One report per user/review; report count increments; review can move to moderation.                                                                                                                                                                |
| Audit logging            | Shipped | Admin verification/moderation/block actions and support tickets recorded with before/after values.                                                                                                                                                 |

### 4.7 Reviews and reputation

| Feature                   | Status  | Details                                                                                                                                                                                                           |
| ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verified-purchase reviews | Shipped | Only the customer, only on their own completed request, one review per request, within 30 days of completion; self-review blocked.                                                                                |
| Ratings                   | Shipped | 1–5 stars, optional title (100 chars) and comment (1000 chars).                                                                                                                                                   |
| Instant publish           | Shipped | Clean reviews publish immediately as `APPROVED`; reports/moderation can later remove them.                                                                                                                        |
| Worker response           | Shipped | Worker can respond once (10–500 chars) to a published review.                                                                                                                                                     |
| Helpful votes             | Shipped | One per user/review; count maintained; unique constraint prevents inflation.                                                                                                                                      |
| Report                    | Shipped | One per user/review with optional reason.                                                                                                                                                                         |
| Aggregates                | Shipped | Average rating and total reviews recomputed from `APPROVED` reviews only; trust score and tags updated; caches invalidated.                                                                                       |
| Review digest             | Shipped | Last 40 approved reviews → average, positive share, up to 3 themes extracted with bilingual regexes (On time, Fair pricing, Clean work, Skilled & thorough, Polite & trustworthy), human summary; cached 6 hours. |
| Featured reviews          | Shipped | Home-page testimonials from approved 4–5★ reviews with meaningful comments.                                                                                                                                       |
| Admin moderation          | Shipped | Queue of pending/flagged/removed reviews; approve/remove/restore with note; audit; cache invalidation.                                                                                                            |
| Review analytics          | Shipped | Worker dashboard shows rating distribution/summary; request page shows review status and prompts.                                                                                                                 |

### 4.8 Messaging and notifications

| Feature                      | Status  | Details                                                                                                                                                                                                    |
| ---------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct chat                  | Shipped | One conversation per customer/worker pair; customers can start a chat with any worker; workers can message a customer only for an accepted/in-progress/completed job (or as a customer to another worker). |
| Messages                     | Shipped | Text only, trimmed, max length enforced, read receipts, unread counts, last-message preview, pagination, sender membership checks.                                                                         |
| Realtime messaging           | Shipped | SSE event `message` sent to the recipient; in-app notification `NEW_MESSAGE` created; web thread polls every 6s as fallback, list every 15s.                                                               |
| In-app notifications         | Shipped | Persisted per user with type, title, message, JSON data, read/readAt; list/unread count/mark one/mark all.                                                                                                 |
| Real-time notifications      | Shipped | SSE `/api/v1/notifications/stream` emits `notification`, `message`, and `booking_update` events.                                                                                                           |
| Channel preferences          | Shipped | Per-user SMS, WhatsApp, push, in-app, marketing toggles; defaults on except marketing; get/update/delete; respected by the queue processor.                                                                |
| SMS                          | Shipped | MSG91, Twilio, or mock; 5 messages/minute/phone rate limit; every attempt logged with provider/message id/error.                                                                                           |
| WhatsApp                     | Shipped | Meta Cloud API template messages; configurable template names for OTP and booking; mock fallback in dev; 5/minute/phone.                                                                                   |
| Push                         | Shipped | Expo Push API to all active device tokens; token registration is an upsert; revoke own token; mock in dev.                                                                                                 |
| Background jobs              | Shipped | BullMQ queue `notification-queue`: booking notification, booking update, OTP SMS, OTP WhatsApp, push; 3 attempts, exponential backoff, bounded retention.                                                  |
| Failure isolation            | Shipped | Notification persistence never throws into the business action; delivery failures are logged in `OutboundMessage` and surfaced in admin ops.                                                               |
| Production config validation | Shipped | The notification channel service refuses to boot in production with mock/missing SMS, WhatsApp, or push credentials.                                                                                       |
| Support inbox                | Shipped | Admin notifications deliver support tickets with ticket id/topic/request number.                                                                                                                           |

### 4.9 AI intake and job specification

| Feature                    | Status                  | Details                                                                                                                                                                                                |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/v1/ai/intake`   | Shipped (rules default) | Free text + optional language/city/lat/lng → `{ professionSlug, confidenceBand, summary, urgency, questions, profession, priceBand, jobSpec, safetyMessage, provider, usedFallback }`.                 |
| `POST /api/v1/ai/job-spec` | Shipped                 | Turns text/answers/profession into `{ title, description, urgency, checklist }` for a prefilled booking.                                                                                               |
| Deterministic classifier   | Shipped                 | 15 professions with English/Hinglish/Devanagari keyword lists; exact/substring scoring; ambiguity detection; confidence bands HIGH/MEDIUM/LOW; 600-char cap.                                           |
| Emergency detection        | Shipped                 | Gas leak, fire, electric shock, live/sparking wire, flooding → `EMERGENCY` + safety message + 112 instruction. Deterministic emergency signals always win over model output.                           |
| Urgency detection          | Shipped                 | English/Hindi urgent terms → `URGENT`; otherwise `NORMAL`.                                                                                                                                             |
| PII scrubbing              | Shipped                 | Emails, phone numbers, and long digit runs replaced before storage/model calls.                                                                                                                        |
| Optional local model       | Shipped                 | `AI_PROVIDER=ollama` calls a local Ollama-compatible `/api/generate` with JSON mode, 5s timeout, Zod schema validation, and catalog clamping; any failure falls back to rules.                         |
| Price band                 | Shipped                 | Real worker hourly rates for the trade/city → p25/median/p75; falls back to nationwide rates, then curated static bands; returns sample size and basis.                                                |
| Grounded guardrails        | Shipped                 | Model may not invent a profession (clamped to active catalog), may not lower urgency, may not invent prices/workers; prompt-injection text is treated as untrusted input.                              |
| Web AI page                | Shipped                 | `/ai` intake box with examples, result card, confidence/urgency, price band, questions, safety banner, and “show workers” hand-off to the existing search.                                             |
| Mobile AI screen           | Shipped                 | `app/ai.tsx` with intake, results, safety call-to-action, and navigation to booking/search.                                                                                                            |
| AI provider abstraction    | Planned                 | `MISTRIPE_AI_PLAN.md` specifies Gemini/OpenAI providers behind an interface, Redis cache, golden-set evaluation, cost caps, and admin quality dashboard. Today only rules + optional Ollama are wired. |

### 4.10 Admin and operations console

| Feature             | Status  | Details                                                                                                                                                          |
| ------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard           | Shipped | Overview counts: pending approvals, verified workers, total workers, review queue, unresolved safety incidents; verification status breakdown.                   |
| Worker verification | Shipped | Pending/all lists with search/status filters; detail with documents, Aadhaar/PAN numbers, selfie, experience, city; approve/reject with note.                    |
| Review moderation   | Shipped | Pending/flagged/all reviews with author, worker, request, report count; approve/remove/restore.                                                                  |
| Safety incidents    | Shipped | Open/acknowledged/resolved filters, search, location/address, participants, message, action timeline, acknowledge/resolve with note.                             |
| Payments & disputes | Shipped | Escrow held/released/failed/captured; payment list; dispute list with raise/against users and resolution; admin refund action; notification failure count (24h). |
| User block/unblock  | Shipped | Reason required; revokes sessions; audit.                                                                                                                        |
| Support tickets     | Shipped | Incoming ticket notifications; public submission form.                                                                                                           |
| Audit               | Shipped | Actions recorded with actor, entity, old/new values, IP/user agent.                                                                                              |
| Health              | Shipped | Public health endpoint with dependency/config checks suitable for uptime monitoring.                                                                             |

### 4.11 Web app experience (Next.js)

| Area                        | What is implemented                                                                                                                                                                                                                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home                        | Hero search, popular problem shortcuts, trust points, featured testimonials, how-it-works, pro CTA, support cards, responsive phone/desktop layouts, admin redirect.                                                                                                                                                                   |
| Discovery                   | `/workers` with profession/city/rating/availability filters, debounced search, location suggestions (Photon), geolocation, map (Leaflet + OpenStreetMap), worker cards with trust bar, verified badge, distance, price, tags; infinite scroll and load-more fallback.                                                                  |
| Worker profile              | Cover/profile header, trust score, verification/documents, bio, professions, rates, radius, availability, reviews with digest, call and book actions, sticky mobile booking bar, share/report affordances.                                                                                                                             |
| Booking                     | `/requests/new` with profession, worker, title/description, urgency, date/slot, verification mode (VERIFIED/QUICK), payment method (ONLINE/CASH/LATER), saved addresses, location picker, AI-prefilled job spec.                                                                                                                       |
| Requests                    | Customer list with status filters, quote comparison and acceptance, price confirmation, OTP display, on-my-way/ETA, check-in/out state, completion confirmation, review prompt, online payment via Razorpay, record offline payment, reschedule, rebook, cancel, dispute, SOS.                                                         |
| Messaging                   | Conversation list with unread counts and chat thread with grouping, read receipts, polling fallback, SSE-ready.                                                                                                                                                                                                                        |
| Notifications               | List, unread count, mark one/all, SSE stream hook.                                                                                                                                                                                                                                                                                     |
| Favorites                   | Saved workers with notes and quick actions.                                                                                                                                                                                                                                                                                            |
| Leaderboard                 | Weekly/monthly/yearly tabs with rank, rating, completed jobs, profession, city.                                                                                                                                                                                                                                                        |
| AI                          | `/ai` intake page with examples and result card.                                                                                                                                                                                                                                                                                       |
| Auth                        | Phone/OTP, Google/Facebook buttons gated by configured providers, OAuth callback, return-to path, profile completion.                                                                                                                                                                                                                  |
| Worker dashboard            | Stats, analytics cards, open leads, quotes, request actions, OTP check-in/out modal, completion photos/final price, subscription status, profile/availability settings, documents.                                                                                                                                                     |
| Worker registration         | Multi-step with profession selection, rates/radius, availability, identity documents, camera capture, Aadhaar upload, review/submit.                                                                                                                                                                                                   |
| Worker subscription         | Plan cards ₹10/₹20/₹50, Razorpay checkout, status/cancel.                                                                                                                                                                                                                                                                              |
| Admin                       | Embedded admin console described above.                                                                                                                                                                                                                                                                                                |
| Support / legal             | Support FAQ + ticket form, privacy policy, terms, how-it-works, become-a-pro.                                                                                                                                                                                                                                                          |
| Platform                    | React Query caching, Zustand auth persistence, automatic token refresh before expiry and on 401, Razorpay checkout helper, image compression client-side, custom design system, mobile tab bar, SEO metadata, sitemap, robots, PWA manifest, favicons, Open Graph image.                                                               |
| Accessibility/UX            | Semantic forms, labels, focus states, `aria-live`, keyboard-friendly controls, responsive breakpoints, loading/empty/error states.                                                                                                                                                                                                     |
| Session/client architecture | Pre-emptive JWT refresh by decoding `exp` (30 s skew), single-flight `refreshPromise`, one replay on 401, rotated pair persisted, and a `storage` listener that syncs sessions across tabs. SSE over `fetch` with a manual `Authorization` header (because `EventSource` cannot send headers), plus a 30 s unread-count poll fallback. |
| Security posture (web)      | Auth is intentionally client-side: `middleware.ts` is a documented no-op because tokens live in `localStorage`. Protected pages guard on `hydrated`/`isAuthenticated`/role, so there is a brief render before redirect and an XSS token exposure to address.                                                                           |
| Analytics/flags             | No third-party product analytics (no GA/PostHog/Segment) and no feature-flag client. “Analytics” means first-party worker metrics from `/workers/me/analytics`.                                                                                                                                                                        |
| Legacy artifacts            | `server/index.ts` (Express + `next-routes`), `redux-store/`, and a “LocalConnect” logo variant remain but are unused; the primary brand is MistriPe. `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is dead config (Leaflet/OSM + Photon are used).                                                                                                 |

### 4.12 Mobile app experience (Expo)

| Area               | What is implemented                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation         | expo-router with typed routes. A role-aware bottom bar swaps the whole tab set: customers get Home, Workers, Requests, Messages, Favorites, Profile; workers get Dashboard, Schedule, Insights, Messages, Profile. Inactive routes are registered with `href: null`. The root `Stack` is the control plane: first-launch routes to onboarding (native) then welcome, restores auth/language, hides the splash, and registers push only when authenticated on native. ~35 routes total. |
| Onboarding         | Welcome carousel, onboarding completion persisted, language selection, auth gate.                                                                                                                                                                                                                                                                                                                                                                                                      |
| Auth               | Phone login/signup, OTP, forgot password, social entry, persisted session, refresh handling.                                                                                                                                                                                                                                                                                                                                                                                           |
| Discovery          | Home service carousel, worker cards, search/filter, worker detail with call, favorites, saved addresses, current location hook.                                                                                                                                                                                                                                                                                                                                                        |
| Booking            | `book-service` flow with profession, description, urgency, date/time slot, address, verification mode, payment method; job request cards.                                                                                                                                                                                                                                                                                                                                              |
| Requests           | Customer and worker views, status timeline, accept/reject/start/complete, OTP entry, ETA, SOS with 112 call, reschedule/rebook/pay/review entry points.                                                                                                                                                                                                                                                                                                                                |
| Payments           | Razorpay checkout via hosted backend checkout page, deep-link callback parse, verify, success/failure screens.                                                                                                                                                                                                                                                                                                                                                                         |
| Subscriptions      | Plan comparison, subscribe, payment, success, status/cancel.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| AI                 | Problem intake screen with examples, results, safety call, booking/search hand-off.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Messaging          | Conversation screen, thread, unread counts, message-aarav demo thread.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Notifications      | In-app list, unread handling, Expo push registration and deep-link handling.                                                                                                                                                                                                                                                                                                                                                                                                           |
| Worker tools       | Worker dashboard, availability toggle, schedule, insights, accept/reject jobs, documents upload (camera/gallery), worker registration, subscription status.                                                                                                                                                                                                                                                                                                                            |
| Profile            | Edit profile, language, theme, support, legal, logout.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Native integration | expo-location (permission + current position), expo-camera, expo-image-picker, expo-notifications, AsyncStorage persistence, Linking for phone/mail/deep links, safe-area, reanimated, gesture handler.                                                                                                                                                                                                                                                                                |
| Localization       | i18next + react-i18next, English and Hindi locale files, persisted language. Coverage is partial today: only welcome/auth/common namespaces are translated; most product screens still ship hardcoded English. No RTL groundwork.                                                                                                                                                                                                                                                      |
| Theme              | `src/theme/colors.ts` is the system actually used (indigo `#4F46E5`, semantic colors, spacing/type/shadow tokens). A second `ThemeContext` light/dark provider exists but is **not mounted**, so `userInterfaceStyle: automatic` is effectively a no-op — dead code to wire or remove.                                                                                                                                                                                                 |
| Design system      | Button, Card, Input, Avatar, Badge, Rating, Toggle, Spinner, CallButton, VerifiedBadge, Carousel, BrandHeader, BrandMark, LocationRow, WorkerCard, JobRequestCard, plus hand-built animated auth illustrations (no Lottie/SVG dependency).                                                                                                                                                                                                                                             |
| Build and shipping | `app.json` (slug/scheme `localconnect`, bundle `com.localconnect.app`, version 1.0.0, camera/location permissions, typed routes, Metro web bundler). There is **no `eas.json`, no EAS project ID, and no `expo-updates`**, so OTA and reproducible cloud builds are not configured yet. Dependencies are duplicate-keyed in `package.json`; README advertises EAS and a 4-step registration that the code does not match (mobile registration is 5 steps).                             |

### 4.13 Growth, monetization, and platform features

| Feature                   | Status                    | Details                                                                                          |
| ------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------ |
| Worker subscriptions      | Shipped                   | Recurring revenue from workers, ₹10/₹20/₹50 tiers, visibility benefits.                          |
| Paid ranking              | Shipped                   | Tier priority in default search; explicit user sorts remain honest.                              |
| Featured home placement   | Shipped (Premium benefit) | Premium plan advertises home banner/top slots; UI supports tier emphasis.                        |
| Conversion assets         | Shipped                   | Home problem shortcuts, how-it-works, become-a-pro, trust points, featured reviews, leaderboard. |
| Shareable worker profiles | Shipped                   | Public profile route with metadata; share action.                                                |
| SEO/PWA                   | Shipped                   | Metadata, Open Graph, sitemap, robots, web manifest, icons.                                      |
| Referral/affiliate        | Not implemented           | No code found.                                                                                   |
| Email channel             | Scaffolded                | `EMAIL` exists in the notification enum, but no email provider is wired.                         |
| AI recommendations flag   | Scaffolded                | `ai_recommendations` feature flag seeded (10% rollout), not yet consumed.                        |

---

## 5. Data model

The Prisma schema has **37 models and 16 enums**. Grouped by domain:

### 5.1 Identity and access

| Model             | Purpose / notable fields                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `User`            | Phone/email (both optional for social), password hash, name, avatar, role, active/blocked, last login, soft delete, WhatsApp opt-in. |
| `RefreshToken`    | Single-use opaque token, expiry, revokedAt; index by user/token/expiry.                                                              |
| `OAuthAccount`    | Provider + provider account id unique per user; links Google/Facebook identities; stores email/display name/avatar.                  |
| `OtpVerification` | Phone, code, expiry, verified, attempts; newest code wins.                                                                           |
| `Location`        | One per user: lat/lng, address, street, city, state, country, postal code, formatted address.                                        |
| `SavedAddress`    | Multiple labeled addresses with lat/lng and default flag.                                                                            |

### 5.2 Supply

| Model              | Purpose / notable fields                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Profession`       | Name/slug unique, description, icon, category group, active, display order.                                                                           |
| `WorkerProfile`    | One per worker: bio, experience, radius, rates, verification, stats (jobs, rating, trust), availability, emergency, completeness, leaderboard opt-in. |
| `WorkerProfession` | Join table with primary flag and years of experience.                                                                                                 |
| `AvailabilitySlot` | Day of week, start/end `HH:mm`, active.                                                                                                               |
| `WorkerDocument`   | Type (selfie/Aadhaar/PAN/etc.), category, URL, Aadhaar/PAN number, verification, rejection reason, OCR JSON, attempts.                                |
| `WorkerTag`        | Auto/manual tag + score, unique per worker/tag.                                                                                                       |
| `VerificationLog`  | Submitted/approved/rejected transitions with actor and notes.                                                                                         |
| `AuditLog`         | Actor, action, entity, old/new JSON, IP, user agent.                                                                                                  |

### 5.3 Demand and jobs

| Model                   | Purpose / notable fields                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ServiceRequest`        | Customer/worker/profession, title, description, urgency, date/slot, address/coords, status + JSON history, estimated/final price, price confirmation, payment status/method/reference, completion photos, customer confirmation, verification mode + encrypted check-in/out OTP + attempts/timestamps/duration, cancellation fee/reason/actor, ETA, accepted/started/completed timestamps. |
| `ServiceQuote`          | Per request/worker quote: amount, estimated hours, bid type (FIXED/HOURLY/VISIT), note, status.                                                                                                                                                                                                                                                                                            |
| `WorkerCallEvent`       | Call tap tied to worker + request.                                                                                                                                                                                                                                                                                                                                                         |
| `ServiceSafetyIncident` | SOS/incident: reporter, request, coordinates/accuracy/address, message, status, append-only actions JSON, acknowledge/resolve actor/timestamps.                                                                                                                                                                                                                                            |
| `ServicePayment`        | Razorpay order ledger: request/user, provider, order id, payment id/signature, amount paise, currency, status, method, failure, refund details, release timestamp, metadata.                                                                                                                                                                                                               |
| `Dispute`               | Request, raised by/against, reason, description, status, resolution, refund amount, resolver/timestamp.                                                                                                                                                                                                                                                                                    |

### 5.4 Trust and social

| Model           | Purpose / notable fields                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Review`        | One per completed request, author/target, rating, title/comment, moderation status/actor/note, verified purchase, helpful count, report count, worker response/timestamp, soft delete. |
| `ReviewReport`  | Unique review/reporter pair.                                                                                                                                                           |
| `ReviewHelpful` | Unique review/user pair.                                                                                                                                                               |
| `Favorite`      | Unique user/worker pair with note.                                                                                                                                                     |

### 5.5 Communication and operations

| Model                    | Purpose / notable fields                                                     |
| ------------------------ | ---------------------------------------------------------------------------- |
| `Notification`           | Type, title, message, JSON data, read/readAt.                                |
| `NotificationPreference` | SMS/WhatsApp/push/in-app/marketing flags.                                    |
| `PushToken`              | Expo token unique, platform, active.                                         |
| `WhatsAppTemplate`       | Name unique, category, language, status.                                     |
| `OutboundMessage`        | Channel/type/status/provider/message id/error ledger.                        |
| `Conversation`           | Unique customer/worker pair, last message timestamp.                         |
| `Message`                | Body, sender, readAt.                                                        |
| `FeatureFlag`            | Name, enabled, city allowlist, rollout percent, metadata.                    |
| `UserFeatureFlag`        | Per-user override.                                                           |
| `ScheduledJob`           | Name/type/payload/schedule/status/retry.                                     |
| `CacheInvalidation`      | Cache key + reason + timestamp for invalidation tracking.                    |
| `SubscriptionPlan`       | Tier unique, price paise, interval, features JSON.                           |
| `Subscription`           | User/plan, Razorpay ids, status, tier, start/end, trial, cancel, auto-renew. |

### 5.6 Key enums

`UserRole`, `VerificationStatus`, `ServiceRequestStatus`, `SafetyVerificationMode`, `PaymentStatus`, `ServicePaymentStatus`, `DisputeStatus`, `DayOfWeek`, `ReviewStatus`, `NotificationType`, `NotificationChannel`, `DocumentType`, `DocumentCategory`, `AuditAction`, `SubscriptionTier`, `SubscriptionStatus`.

---

## 6. API surface

All routes are under `/api/v1` unless noted. Auth is JWT unless marked public.

| Module           | Routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Notes                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Health           | `GET /health` (public)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DB, Redis, Razorpay, webhook, Route, SMS, WhatsApp, push checks. |
| Auth             | `POST /auth/otp/send`, `POST /auth/otp/verify`, `GET /auth/oauth/providers`, `GET /auth/oauth/:provider`, `GET /auth/oauth/:provider/callback`, `POST /auth/oauth/exchange`, `POST /auth/register/complete`, `POST /auth/register/worker`, `POST /auth/refresh`, `POST /auth/logout`, `GET/PUT /auth/me`, `GET/POST /auth/addresses`, `DELETE /auth/addresses/:id`                                                                                                                                    | OTP and OAuth are public; the rest require auth.                 |
| Workers          | `GET /workers/search`, `GET /workers/leaderboard`, `GET /workers/:id`, `GET /workers/:id/contact`, `GET /workers/me/profile`, `GET /workers/me/analytics`, `POST/GET /workers/me/call-events`, `GET/PATCH /workers/me/documents`, `PUT /workers/me/profile`, `PUT /workers/me/availability`, `POST /workers/me/professions`, `DELETE /workers/me/professions/:professionId`                                                                                                                           | Search/public profile public; “me” routes worker-only.           |
| Professions      | `GET /professions`, `GET /professions/grouped`, `GET /professions/popular`, `GET /professions/:slug`                                                                                                                                                                                                                                                                                                                                                                                                  | Public, cached.                                                  |
| Service requests | `POST /service-requests`, `GET /service-requests/my-requests`, `GET /service-requests/worker-requests`, `GET /service-requests/open-leads`, `GET /service-requests/:id`, `POST /service-requests/:id/accept`, `/reject`, `/quote`, `/quotes`, `/quotes/:quoteId/accept`, `/confirm-price`, `/on-my-way`, `/start`, `/complete`, `/confirm-completion`, `/cancel`, `/reschedule`, `/rebook`, `/payment`, `/payment/order`, `/payment/verify`, `/disputes`, `/sos`, admin dispute/payment/safety routes | Status transitions are guarded; payment webhook public.          |
| Reviews          | `GET /reviews/featured`, `GET /reviews/worker/:workerId`, `GET /reviews/worker/:workerId/digest`, `POST /reviews`, `GET /reviews/mine`, `GET /reviews/eligibility/:serviceRequestId`, `GET /reviews/received`, `POST /reviews/:id/respond`, `POST /reviews/:id/helpful`, `POST /reviews/:id/report`                                                                                                                                                                                                   | Public read; write requires completed job.                       |
| Favorites        | `POST/GET /favorites`, `GET /favorites/:workerId/check`, `PUT/DELETE /favorites/:workerId`, `POST /favorites/sync`                                                                                                                                                                                                                                                                                                                                                                                    | Auth.                                                            |
| Messages         | `POST /messages/start`, `GET /messages/conversations`, `GET /messages/conversations/:id`, `POST /messages/conversations/:id`, `POST /messages/conversations/:id/read`                                                                                                                                                                                                                                                                                                                                 | Auth; membership checked.                                        |
| Notifications    | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `SSE /notifications/stream`                                                                                                                                                                                                                                                                                                                                                 | Auth.                                                            |
| Preferences      | `GET/PATCH/DELETE /notification-preferences`                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Auth.                                                            |
| Push tokens      | `POST /push-tokens`, `DELETE /push-tokens/:id`                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Auth.                                                            |
| Support          | `POST /support/tickets` (public, throttled)                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Creates audit + admin notifications.                             |
| Subscription     | `GET /subscription/plans`, `POST /subscription/create-order`, `POST /subscription/verify`, `GET /subscription/status`, `POST /subscription/cancel`, `POST /subscription/webhook` (public), `GET /subscription/checkout` (public HTML), `GET /subscription/checkout/callback` (public redirect)                                                                                                                                                                                                        | Worker-only except plans/checkout/webhook.                       |
| AI               | `POST /ai/intake`, `POST /ai/job-spec`                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Public; rules default.                                           |
| Admin            | `GET /admin/operations/summary`, `GET /admin/operations/payments`, `GET /admin/workers/pending`, `GET /admin/workers`, `GET /admin/workers/:workerId`, `POST /admin/workers/:workerId/verify`, `GET /admin/reviews`, `POST /admin/reviews/:id/moderate`, `POST /admin/users/:userId/block`, `POST /admin/users/:userId/unblock`                                                                                                                                                                       | Admin-only.                                                      |
| Uploads          | `POST /uploads/avatar`, `POST /uploads/document`                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Auth; multipart; sharp re-encode.                                |

---

## 7. Engineering deep dive

### 7.1 Concurrency and idempotency

- **Atomic state transitions.** Accept, reject, start, complete, cancel, and claim-lead all use `updateMany` with the expected status and worker constraint, then check `count`. Two workers cannot claim the same open lead; two taps cannot double-advance a job.
- **Refresh-token rotation.** The presented token is revoked atomically; a second use fails rather than minting duplicate sessions.
- **Payment idempotency.** Replayed Razorpay callbacks return the already-paid booking; duplicate webhook deliveries are tolerated; one open Razorpay order per booking (older `CREATED` rows are cancelled).
- **Subscription idempotency.** Verify/webhook returns the active subscription if it already exists; order rows are persisted before checkout so a redirect without a webhook can still activate.
- **SOS de-duplication.** Duplicate taps within 5 minutes return the existing open incident instead of flooding admins.

### 7.2 Security

- Helmet, explicit CORS allowlist in production, global JWT guard with opt-out `@Public()`, role guard.
- Zod validation plus Nest `ValidationPipe` (whitelist, forbid non-whitelisted, transform).
- Global rate limiting (100/min) plus tighter endpoint limits (OTP 3/min, SMS/WhatsApp 5/min, support 5/min).
- OTPs: CSPRNG, expiry, attempt cap, newest-only, rate limit; dev-only echo.
- Service OTPs: AES-256-GCM with random IV and auth tag; key derived from a 32+ char secret; 5-attempt lockout; worker never receives customer codes.
- Razorpay: HMAC timing-safe signature checks, amount/order re-fetch, raw-body webhook verification, production config checks.
- File uploads: MIME allowlist (JPEG/PNG/WebP/HEIC), 5 MB default limit, UUID filenames, `X-Content-Type-Options: nosniff`, image re-encode strips EXIF/metadata, decompression-bomb guard.
- Access control: request detail restricted to participants/admin; worker address hidden pre-acceptance; conversation membership checked; push-token revocation scoped to owner; messages limited to legitimate job relationships.
- Audit logging and request correlation ids.

### 7.3 Caching and performance

- Redis JSON cache for professions (1h), worker detail, city searches (5m), featured reviews (5m), review digest (6h), user records (5m).
- Redis GEO for proximity search, with in-memory distance fallback and manual pagination when needed.
- Denormalized worker stats (`averageRating`, `totalReviews`, `completedJobs`, `trustScore`) for cheap ranking.
- Image optimization: avatars → 512 px WebP quality 80; documents → 1800 px JPEG quality 84; auto-rotate by EXIF; keep original if re-encode is larger or fails.
- Indexes on all high-traffic foreign keys, status, timestamps, rating, trust score, phone/email, tokens, and composite review/workflow lookups.
- Pagination caps (50 workers, 50 notifications, 100 admin rows, 24h estimates).

### 7.4 Observability and operations

- AsyncLocalStorage request context with correlation id, user, role, and nesting depth; `X-Request-Id` header.
- One “start” and one “finish” log line per request with handler name, status, duration, and user; slow requests (>1s) warned.
- Global exception filter with stack traces; process-level `unhandledRejection`/`uncaughtException` logging.
- `/api/v1/health` reports dependency and provider configuration without leaking secrets.
- Outbound message ledger for delivery debugging; admin operations summary surfaces failures in the last 24h.
- BullMQ job lifecycle events logged (`active`, `completed`, `failed`).

### 7.5 Background jobs and notifications

- BullMQ queue with 3 attempts and exponential backoff; booking notifications, booking updates, OTP SMS/WhatsApp, and push.
- Notification preferences checked before send.
- In-app notification is written synchronously (non-blocking), then SSE pushes it; external channels are queued.
- Provider abstractions allow mock in development; production refuses mock/missing config.

### 7.6 Seed and demo readiness

- 15 real trades seeded with categories: Plumber, Electrician, Carpenter, Painter, Mechanic, Maid/House Helper, Cook, Milkman, Garbage Collector, Laundry/Dhobi, Gardener, AC Technician, Driver, Security Guard, Tutor.
- 5,000 demo workers across New Delhi, Mumbai, Bangalore, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow; phones, avatars, bios, experience, radius, rates, ratings, completed jobs; geo index synced when Redis is available.
- Feature flags (`instant_booking` on, `ai_recommendations` 10%), subscription plans, demo leaderboard bookings/reviews for 5 opted-in workers.
- Prisma seed is idempotent via upserts.

### 7.7 Testing and code quality

- Unit tests exist for AI rules and leaderboard utilities; an e2e scaffold exists.
- The repo is TypeScript throughout, with Zod schemas shared across DTO/validation layers.
- Gaps: broad service/E2E coverage is thin, and the Jest run currently fails in this environment due to a missing transitive Babel package (`@babel/highlight`); that is a dependency-install issue, not a failing assertion.

---

## 8. Where OpenAI fits: from rules-first intake to grounded AI

### 8.1 What is already true

- The product has a **closed, small output space**: 15 professions, 3 urgency levels, 3 confidence bands, a job-spec schema.
- It already has the **grounding data**: real professions, real worker rates by city, real availability, real booking rails.
- It already has **deterministic safety**: emergency keyword rules, PII scrubbing, 600-char input cap, 5s timeout, fallback classifier, and urgency that cannot be downgraded.
- It already has the **hand-off**: AI returns search filters → existing `/workers/search` ranks real workers → booking prefilled with job spec.

This is the ideal shape for an LLM: the model does language understanding and structured extraction; the platform does retrieval, pricing, ranking, and actions.

### 8.2 Five concrete OpenAI use cases

1. **Multilingual intake (highest value).**
   Input: “bathroom ka tap leak ho raha hai, neeche chhat se paani aa raha hai”.
   Output (structured): `professionSlug=plumber`, `urgency=URGENT`, `summary`, `questions`, `scopeLevel`, `searchFilters`.
   Model: a small/medium GPT model with JSON schema/structured outputs. Keep the deterministic classifier as a zero-cost fallback and accuracy baseline.

2. **Job-spec generation.**
   Turn the intake + answers into `{title, description, urgency, checklist, preferredSlot}` for the booking form. This reduces no-shows and price disputes because scope is written down before the visit.

3. **Review digest (already rule-based, ready for LLM).**
   “What 42 customers say” plus 3 themes, in the customer's language, cached 24h. Today it uses regex theme extraction; an LLM would produce more faithful, localized summaries with citations to review ids and a strict “no new claims” instruction.

4. **Worker profile drafting (supply side).**
   Worker speaks 30–60 seconds in Hindi; Whisper transcribes; the model produces a clean bio, tags, and profession picks. This directly solves the “good mistri is invisible” problem and is a strong differentiator.

5. **WhatsApp voice intake.**
   Customer sends a voice note to the MistriPe WhatsApp number; Whisper transcribes; intake returns a booking link. This meets users where they already are and removes typing entirely.

Optional later: photo-based scope checks (vision) for completion proof, and a demand-map analyst that clusters intake text by city/trade to guide supply recruitment.

### 8.3 Reference architecture (target state)

```
Web / Mobile / WhatsApp
        │  text or voice
        ▼
POST /api/v1/ai/intake
        │
        ├─ normalize + PII scrub + 600-char cap
        ├─ Redis cache (sha256(text|city|lang), 7 days)
        ├─ deterministic safety pass (emergency terms → EMERGENCY)
        ├─ provider interface
        │    ├─ OpenAiProvider (structured outputs)
        │    ├─ GeminiProvider (optional)
        │    └─ RulesProvider (default / fallback)
        ├─ Zod validation + catalog clamp
        ├─ price band from real worker rates (never the model)
        └─ persist AiIntake (text scrubbed, provider, latency, tokens, cost)
        │
        ▼
{ profession, urgency, summary, questions, priceBand, search, jobSpec }
        │
        ▼
GET /workers/search (existing ranking) → Book (existing lifecycle)
```

### 8.4 Guardrails and evaluation

- **Grounded output only:** profession must exist in the active catalog; urgency must be an enum; price comes from data, not the model; workers only from search.
- **Safety first:** deterministic emergency detection runs before the model and cannot be downgraded. Gas/fire/shock/flood → red banner + 112 + emergency-capable workers.
- **Privacy:** strip phone/email/OTP/long digit runs before the call and before storage; raw text purge after 90 days; no photos in the first version.
- **Cost/latency:** one non-streaming call, 600-char input, ~300 output tokens, 6s timeout → fallback, 7-day cache, per-user daily cap (30) and global daily cost cap.
- **Quality gates:** a golden set of 120 labelled sentences (40 Hindi/Hinglish as typed, 40 English, 20 vague, 20 out-of-scope/emergency); do not enable for 100% of traffic below 85% top-1 trade accuracy and 95% emergency detection. Track intake → search → booking → completion → dispute rates.
- **Provider abstraction:** switching providers is an env change; rules remain the no-key default so a demo never dies.

### 8.5 Why this is a credible OpenAI story

- It is **not** “a chatbot for home services.” It is a high-frequency, high-stakes extraction problem with a measurable business outcome (bookings), a small grounded output space, and a real safety perimeter.
- The data flywheel is proprietary: every intake creates a demand map (trade + urgency + city + scope) that tells the platform where to recruit supply. That is more valuable than click logs.
- The same architecture generalizes to other informal economies: multilingual intake → catalog → price band → verified supply → tracked job.

---

## 9. Honest gaps and risks

| Gap                                                                                             | Impact                                                            | Suggested next step                                                                         |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| AI provider is rules + optional Ollama; no OpenAI provider wired                                | The “AI” is currently deterministic, not LLM-powered              | Add `OpenAiProvider` behind the existing interface, structured outputs, cache, eval harness |
| No `AiIntake` logging table yet                                                                 | No accuracy/cost/demand analytics                                 | Add the model described in `MISTRIPE_AI_PLAN.md`                                            |
| Thin automated test coverage                                                                    | Regressions in money/safety flows are risky                       | Add service/E2E tests for auth, booking, payments, reviews, AI fallback                     |
| SSE bus is in-process                                                                           | Horizontal scaling breaks realtime fan-out                        | Move to Redis pub/sub or a managed realtime service                                         |
| Local disk uploads; S3 env exists but unused                                                    | Not durable on ephemeral hosts                                    | Implement S3/Cloudinary adapter with signed URLs                                            |
| 200 MB JSON body limit for base64 uploads                                                       | Memory pressure / DoS surface                                     | Move web uploads to multipart; lower the limit                                              |
| JWT in `localStorage` on web                                                                    | XSS token exposure                                                | Consider httpOnly cookie + CSRF strategy                                                    |
| OTPs stored in plaintext in `otp_verifications`                                                 | DB read exposes live codes                                        | Hash OTPs or encrypt at rest; keep the rate/attempt controls                                |
| OTP expiration is 5 min but no resend cooldown beyond rate limit                                | Minor abuse vector                                                | Add per-phone cooldown and device fingerprint                                               |
| Feature flags scaffolded but not consumed                                                       | Rollout control is manual                                         | Wire `FeatureFlagService` into AI/subscription/instant booking                              |
| No email provider                                                                               | `EMAIL` channel is unused                                         | Add transactional email for receipts/support                                                |
| Deep-link scheme mismatch (`localconnect` app scheme vs `mistripe://payment-callback` redirect) | Subscription return may not open the app                          | Align scheme or use universal links                                                         |
| Docker Redis host port 6374 vs `.env` 6379                                                      | Local setup friction                                              | Align defaults or document the override                                                     |
| Duplicate keys in `packages/mobile/package.json`                                                | Ambiguous dependency versions                                     | Clean the JSON                                                                              |
| Mobile: no EAS config/project ID                                                                | `registerForPush()` returns `null`; no OTA or reproducible builds | Add `eas.json`, `extra.eas.projectId`, and `expo-updates` if OTA is wanted                  |
| Mobile: tokens in `AsyncStorage`                                                                | Bearer/refresh tokens are not hardware-protected                  | Migrate to `expo-secure-store`                                                              |
| Mobile: dead `ThemeContext`                                                                     | Dark mode appears configurable but does nothing                   | Mount the provider in the root layout or delete it                                          |
| Mobile: partial Hindi coverage                                                                  | India-first UX is still mostly English                            | Move screen strings into `en.json`/`hi.json`; plan RTL                                      |
| Mobile: no in-app maps                                                                          | No live pro tracking; directions link out to Google Maps          | Evaluate `react-native-maps`; OTP/ETA data already exists                                   |
| Mobile: checkout is a web redirect                                                              | No native Razorpay SDK                                            | Acceptable for v1; consider native SDK if conversion demands it                             |
| Web: no server components/SSR data                                                              | Weaker SEO for worker profiles and slower first paint             | Add RSC/streaming for public profile and discovery pages                                    |
| No CI beyond a placeholder GitHub Action                                                        | No automated gates                                                | Add lint/typecheck/test/build workflow                                                      |
| No real-time chat WebSocket; SSE + polling                                                      | Fine at small scale, not chat-grade                               | Add WebSocket gateway or managed service if needed                                          |
| Admin is embedded in the customer web app                                                       | Bundle/access separation is weaker                                | Split admin app or gate by role at the edge                                                 |
| Seed data is synthetic                                                                          | Demo is compelling but not market proof                           | Add design-partner pilot data and outcome metrics                                           |

---

## 10. Impact and metrics to prove

### 10.1 Product metrics

- Intake → search rate, search → booking rate, booking completion rate.
- Time from request to first quote/accept.
- Quote acceptance rate, price-confirmation rate, re-quote rate.
- Dispute rate, refund rate, SOS/incident rate.
- Review completion rate, average rating, repeat booking rate (7/30/90 days).
- Worker activation: registration → verification → first job → 5 jobs.
- Supply coverage per trade/city and demand/supply ratio.

### 10.2 AI metrics

- Top-1 trade accuracy and urgency accuracy on the golden set.
- Emergency recall (target ≥95%) and false-emergency rate.
- Fallback rate, cache hit rate, p95 latency, cost per intake.
- Intake → booking conversion lift vs. keyword search.
- Human review queue size for low-confidence intakes.

### 10.3 Business metrics

- Paid worker conversion and churn by tier.
- GMV, take rate, escrow release time, refund rate.
- CAC/LTV by city and trade.

---

## 11. Demo script (10 minutes)

1. **Home → AI intake.** Type a Hinglish problem (“bathroom ka tap leak ho raha hai, neeche chhat se paani aa raha hai”). Show trade, urgency, price band, questions, safety note.
2. **Search → worker profile.** Show verified badge, trust score, tags, reviews, digest, distance, availability.
3. **Book.** Choose date/slot, VERIFIED mode, online payment. Show request created and worker notified.
4. **Worker side.** Accept with quote, send “on my way” ETA, start with customer check-in OTP, complete with photos and final price.
5. **Customer side.** Confirm price, see OTP, confirm completion, pay online (Razorpay test), leave a review.
6. **Trust and safety.** Show review digest update, worker analytics, and an SOS incident appearing in the admin console.
7. **Admin.** Approve a worker, moderate a review, resolve a dispute/refund, show operations summary.
8. **Mobile.** Repeat intake → book in Expo; show Hindi language switch, push notification, and Razorpay return.
9. **AI roadmap slide.** Show the provider interface and the OpenAI structured-output plan with guardrails and eval gates.

---

## 12. Repository map and how to run

### 12.1 Key files

| Concern                                  | File                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| Prisma schema                            | `packages/backend/prisma/schema.prisma`                                    |
| Seed and demo data                       | `packages/backend/prisma/seed.ts`                                          |
| App wiring                               | `packages/backend/src/app.module.ts`                                       |
| Bootstrap, CORS, Swagger, static uploads | `packages/backend/src/main.ts`                                             |
| Auth                                     | `packages/backend/src/auth/**`                                             |
| Worker search/ranking                    | `packages/backend/src/workers/workers.service.ts`                          |
| Booking/payments/SOS                     | `packages/backend/src/service-requests/service-requests.service.ts`        |
| Reviews/digest                           | `packages/backend/src/reviews/reviews.service.ts`                          |
| Notifications/channels                   | `packages/backend/src/notifications/**`, `packages/backend/src/jobs/**`    |
| AI intake                                | `packages/backend/src/ai/**`                                               |
| Admin                                    | `packages/backend/src/admin/**`                                            |
| Uploads/image pipeline                   | `packages/backend/src/uploads/**`, `packages/backend/src/common/images/**` |
| Web routes                               | `packages/ui/app/**`                                                       |
| Web API client                           | `packages/ui/lib/api.ts`                                                   |
| Mobile routes                            | `packages/mobile/app/**`                                                   |
| Mobile API client                        | `packages/mobile/src/lib/api.ts`                                           |
| AI design study                          | `MISTRIPE_AI_PLAN.md`                                                      |
| Notification design study                | `NOTIFICATION_SYSTEM_PLAN.md`                                              |
| Subscription design                      | `.kilo/plans/1796632430633-worker-subscription-plan.md`                    |

### 12.2 Commands

```bash
# install
yarn install

# infra
docker compose up -d postgres redis

# backend
yarn workspace @mistripe/backend prisma:generate
yarn workspace @mistripe/backend prisma:migrate:dev
yarn workspace @mistripe/backend prisma:db:seed
yarn backend

# web
yarn ui

# mobile
yarn mobile
```

Default ports: API `3001`, web `3004`, PostgreSQL `5432`, Redis `6379` (compose maps `6374` by default — override `REDIS_PORT`).

### 12.3 Environment highlights

- Database: `DATABASE_URL`
- Redis: `REDIS_HOST/PORT/PASSWORD/DB`
- Auth: `JWT_SECRET_KEY`, `JWT_ACCESS_TOKEN_EXPIRY`, `JWT_REFRESH_TOKEN_EXPIRY`
- OTP: `OTP_EXPIRY_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_PROVIDER`
- SMS/WhatsApp/push: `SMS_PROVIDER`, `MSG91_*`, `TWILIO_*`, `WHATSAPP_*`, `EXPO_ACCESS_TOKEN`
- Payments: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_ROUTE_ACCOUNT_ID`
- Uploads: `UPLOAD_DIR`, `MAX_FILE_SIZE` (S3 vars exist but are not wired)
- OAuth: `GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL`, `FACEBOOK_APP_ID/SECRET/CALLBACK_URL`, `OAUTH_ALLOWED_ORIGINS`
- AI: `AI_PROVIDER=rules|ollama`, `AI_OLLAMA_URL`, `AI_OLLAMA_MODEL`, `AI_TIMEOUT_MS`
- Feature flags: `FEATURE_MONETIZATION_ENABLED`, `FEATURE_EXPERIMENTAL_ENABLED`

---

## Appendix A — Scale snapshot

| Metric                    | Value                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend TypeScript LOC    | ~16,300                                                                                                                                                                   |
| Web TypeScript/TSX LOC    | ~18,650                                                                                                                                                                   |
| Mobile TypeScript/TSX LOC | ~22,150                                                                                                                                                                   |
| Prisma models             | 37                                                                                                                                                                        |
| Prisma enums              | 16                                                                                                                                                                        |
| Migrations                | 19                                                                                                                                                                        |
| Backend controllers       | 16                                                                                                                                                                        |
| Backend services          | 20                                                                                                                                                                        |
| Seeded professions        | 15                                                                                                                                                                        |
| Seeded demo workers       | 5,000                                                                                                                                                                     |
| Seeded cities             | 10                                                                                                                                                                        |
| Web routes                | 30+ (27 page/route files, incl. dynamic)                                                                                                                                  |
| Mobile screens            | ~35 routes (9 role-specific tabs + 5 auth + ~18 stack/modal screens)                                                                                                      |
| Largest screens           | Mobile `worker/register` 1,568 lines, `book-service` 1,101, `(tabs)/workers` 884; web `/admin` 1,846, `/requests` 1,383, `/requests/new` 1,072, `/worker/dashboard` 1,225 |

## Appendix B — What to emphasize in an OpenAI conversation

1. **Real, end-to-end product, not a prompt demo.** Money, identity, safety, disputes, and admin operations are implemented.
2. **AI is on the money path.** Intake is the first step of every booking, not a side feature.
3. **Grounded by design.** Small output space, real catalog, real rates, deterministic safety, fallback that always answers.
4. **Multilingual reality.** Hindi/Hinglish/Devanagari are first-class, not an afterthought.
5. **A proprietary data asset.** Every intake becomes a demand map for supply recruitment.
6. **A clear next milestone.** Add an OpenAI structured-output provider, an `AiIntake` ledger, a 120-example golden set, and a 4-week pilot with accuracy gates before broad rollout.

---

_This dossier is based on the repository state on 10 Dec 2026, including uncommitted quote `bidType` work. It distinguishes shipped, scaffolded, and planned functionality to keep the record honest._
