# Paid Worker Subscription Plan

## Goal

Launch a monthly paid subscription for workers (₹10 / ₹20 / ₹50 per month). Subscribers get profile highlighting and priority placement in search; the platform earns recurring revenue.

## Context (from codebase)

- **Mobile**: Expo Router + React Native, `packages/mobile`, no payment infra, no subscription UI.
- **Backend**: NestJS + Prisma + PostgreSQL, `packages/backend`, no payment/subscription models. `FEATURE_MONETIZATION_ENABLED=false` flag exists but is unused.
- **Worker model**: `User` (role=WORKER) + one-to-one `WorkerProfile`. No `Subscription` model exists.
- **Auth**: JWT + RolesGuard (`USER`/`WORKER`/`ADMIN`). Worker endpoints guarded with `@Roles(WORKER)`.
- **Payments**: None. Razorpay is the recommended gateway for INR (India).

---

## Decisions (recommended unless noted)

| Decision        | Recommendation                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Payment gateway | **Razorpay** — supports INR, has Subscriptions API for auto-renewal, widely used in India.                                              |
| Billing model   | Monthly auto-renewing subscription via Razorpay Subscriptions. Fallback to one-time Razorpay Order if Subscriptions API is unavailable. |
| Grace period    | 3 days after expiry before downgrading to free tier (avoids churn from failed retries).                                                 |
| Trial           | 7-day free trial for new workers who just completed verification (encourages conversion).                                               |
| Enforcement     | Backend middleware/service checks `subscription.active && subscription.endsAt > now` before applying highlighting.                      |

---

## Subscription Tiers

### Tier 1 — Basic: ₹10/month

- Verified badge emphasis (gold "Verified Pro" tag on card)
- Slight priority bump in search results (above free workers)
- Profile view count analytics

### Tier 2 — Standard: ₹20/month (recommended default)

- All Basic benefits
- Highlighted colored border on worker card in listings
- "Recently active" emphasis label
- Priority above Basic/free in category filters

### Tier 3 — Premium: ₹50/month

- All Standard benefits
- Top 3 slots in search results (always above Standard/Basic/free)
- Featured banner slot on home screen carousel
- WhatsApp call button emphasized (primary variant)
- Instant job-request push notification

---

## Data Model Changes (backend)

File: `packages/backend/prisma/schema.prisma`

Add models:

```prisma
enum SubscriptionTier { BASIC STANDARD PREMIUM }
enum SubscriptionStatus { ACTIVE PAST_DUE CANCELED EXPIRED }

model SubscriptionPlan {
  id          String       @id @default(uuid())
  tier        SubscriptionTier @unique
  name        String
  price       Int          // in paise (₹10 = 1000)
  currency    String       @default("INR")
  interval    String       @default("month")
  features    Json         // array of feature strings
  isActive    Boolean      @default(true)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  subscriptions Subscription[]
}

model Subscription {
  id            String           @id @default(uuid())
  userId        String           @unique
  user          User             @relation(fields: [userId], references: [id])
  planId        String
  plan          SubscriptionPlan @relation(fields: [planId], references: [id])
  razorpaySubscriptionId String?
  razorpayOrderId      String?
  status        SubscriptionStatus @default(EXPIRED)
  tier          SubscriptionTier
  startsAt      DateTime
  endsAt        DateTime
  trialEndsAt   DateTime?
  canceledAt    DateTime?
  autoRenew     Boolean        @default(true)
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  @@index([userId])
  @@index([status])
  @@index([endsAt])
}
```

Seed default plans (₹10/₹20/₹50) via `prisma/seed.ts`.

## Backend Implementation Tasks

### 1. Install Razorpay SDK

- `packages/backend`: `npm install razorpay` + `@types/razorpay` (dev)
- Add env vars: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

### 2. Subscription Module

Create `packages/backend/src/subscription/`:

- `subscription.module.ts` — module with `SubscriptionService`, `SubscriptionController`, `PrismaModule`
- `subscription.service.ts` — business logic:
  - `getPlans()` — list active plans
  - `createOrder(userId, planId)` — create Razorpay Order, return orderId + amount + key
  - `verifyPayment(userId, orderId, razorpayPaymentId, razorpaySignature)` — verify signature, activate subscription
  - `getStatus(userId)` — return active subscription + tier + endsAt
  - `handleWebhook(payload, signature)` — Razorpay webhook (payment.captured, subscription.activated, subscription.expired, subscription.canceled)
  - `isActive(userId)` — helper used by workers service for highlighting
- `subscription.controller.ts` — routes:
  - `GET /subscription/plans` (public)
  - `POST /subscription/create-order` (@Roles(WORKER), JwtAuthGuard)
  - `POST /subscription/verify` (@Roles(WORKER), JwtAuthGuard)
  - `GET /subscription/status` (@Roles(WORKER), JwtAuthGuard)
  - `POST /subscription/webhook` (public, signature-verified)
- `subscription/dto/subscription.dto.ts` — zod validation schemas

### 3. Register Module

- Add `SubscriptionModule` to `packages/backend/src/app.module.ts` imports.
- Add env vars to root `.env`.

### 4. Highlighting Integration

- In `WorkersService.getWorkers()` / search: join `Subscription`, order by tier priority (PREMIUM > STANDARD > BASIC > none), then by rating.
- Expose `subscriptionTier` on `WorkerListItem` type (mobile type).

---

## Mobile Implementation Tasks

### 1. Install Razorpay React Native

- `packages/mobile`: `npm install @razorpay/razorpay-react-native-cordova` (or Expo-compatible Razorpay wrapper). Verify Expo compatibility; if no Expo module exists, use `WebView`-based Razorpay checkout or redirect to backend payment page.

### 2. New Screens

- `app/subscribe.tsx` — tier selection card (₹10/₹20/₹50), feature list per tier, "Subscribe" button → creates backend order.
- `app/payment.tsx` — Razorpay checkout (amount, plan name), success/failure handling.
- `app/subscription-success.tsx` — confirmation screen, "View my profile" CTA.
- `app/subscription-status.tsx` (inside worker profile tab) — current plan, expiry date, auto-renew toggle, cancel option.

### 3. Highlighting in UI

- `app/worker/[id].tsx` — render tier badge ("Pro ₹50/mo"), colored card border based on tier, emphasize call button for Premium.
- `app/(tabs)/workers.tsx` — sort workers by subscription tier priority; show featured badge on Premium workers.
- `app/(tabs)/index.tsx` (home) — featured carousel slot for Premium workers.

### 4. Types

- Update `src/types/index.ts`: add `subscriptionTier?: 'BASIC' | 'STANDARD' | 'PREMIUM'` to `WorkerListItem` and `WorkerDetail`.

---

## Value Proposition (what workers get)

| Benefit                      | Basic ₹10 | Standard ₹20 | Premium ₹50 |
| ---------------------------- | --------- | ------------ | ----------- |
| Verified badge emphasis      | ✅        | ✅           | ✅          |
| Search priority (above free) | ✅ (low)  | ✅ (medium)  | ✅ (top 3)  |
| Colored card border          | ❌        | ✅           | ✅          |
| Category featured placement  | ❌        | ✅           | ✅          |
| Profile view analytics       | ✅        | ✅           | ✅          |
| Home screen banner           | ❌        | ❌           | ✅          |
| Emphasized WhatsApp call     | ❌        | ❌           | ✅          |
| Instant job notifications    | ❌        | ❌           | ✅          |

---

## Validation Steps

1. Backend: `npx prisma migrate dev --name add_subscription` then `npx prisma generate`.
2. Backend: seed plans, verify `GET /subscription/plans` returns 3 tiers.
3. Backend: create Razorpay order in test mode, verify signature, confirm `Subscription` row created with `status=ACTIVE`.
4. Backend: webhook test — simulate `subscription.expired`, confirm status flips to `EXPIRED`.
5. Mobile: tier selection screen loads with correct prices/features.
6. Mobile: Razorpay checkout opens, success redirects to subscription-success screen.
7. Mobile: worker card in search shows tier badge + border; Premium workers sort to top.
8. Typecheck: `npx tsc --noEmit` passes in both `packages/mobile` and `packages/backend`.

---

## Open Questions (needs user confirmation)

1. **Razorpay vs other gateway**: Confirm Razorpay is acceptable for INR payments, or specify an alternative.
2. **Auto-renewal vs manual monthly**: Confirm monthly auto-renewing subscriptions (Razorpay Subscriptions API) vs one-time orders renewed manually each month.
3. **Trial period**: Confirm 7-day free trial for newly verified workers, or no trial.
4. **Admin approval**: Should subscriptions require admin activation before highlighting applies, or auto-activate on payment success?
5. **Revenue split**: Is there any payout to workers from subscription fees, or is it pure platform revenue?

---

## Rollout Order

1. Backend: schema + seed + subscription module + webhook.
2. Backend: highlighting logic in worker search.
3. Mobile: subscribe/payment screens + Razorpay integration.
4. Mobile: highlighting UI (badge, border, sorting).
5. End-to-end test in Razorpay test mode.
