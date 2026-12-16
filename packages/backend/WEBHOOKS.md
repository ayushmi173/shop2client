# Razorpay webhooks

Two public endpoints receive Razorpay callbacks. Neither takes a user token:
both are authenticated by verifying the `x-razorpay-signature` header, an
HMAC-SHA256 hex digest of the exact raw request body keyed with
`RAZORPAY_WEBHOOK_SECRET` (compared in constant time).

| Endpoint                                         | Events handled                                                                                                                                   | Effect                                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/service-requests/payments/webhook` | `payment.captured`, `order.paid`, `payment.failed`, `refund.created`, `refund.processed`                                                         | Marks the booking payment paid/failed/refunded. Source of truth when the app closes before the checkout callback returns. |
| `POST /api/v1/subscription/webhook`              | `payment.captured`, `subscription.activated`, `subscription.charged`, `subscription.completed`, `subscription.expired`, `subscription.cancelled` | Activates/extends/expires/cancels the worker subscription.                                                                |

Behaviour worth knowing:

- **Idempotent.** Replayed deliveries are normal. State changes use
  conditional updates (`EXPIRED -> ACTIVE` once, `CREATED -> PAID` once), so a
  retry, or the webhook racing the checkout verify call, applies exactly once.
- **Unknown orders are acknowledged** with `200 { "success": true }` (and
  logged) so Razorpay stops retrying. That includes a booking payment landing
  on the subscription endpoint and vice versa — both endpoints share the same
  webhook secret.
- **Bad signatures and malformed bodies get `400`.** A missing
  `RAZORPAY_WEBHOOK_SECRET` also gets `400` (the booking endpoint fails closed
  the same way in production; outside production it logs and acknowledges).
- `GET /api/v1/health` reports `checks.razorpayWebhook` so a forgotten secret
  is visible before go-live.

## Setup

1. In the Razorpay Dashboard go to **Settings → Webhooks** (separately for
   test mode and live mode).
2. Add each endpoint URL above with the events listed, and set a webhook
   secret (any long random string).
3. Put the **same** secret in the backend environment:

   ```env
   RAZORPAY_WEBHOOK_SECRET=<the secret from the dashboard>
   ```

   Locally that is `packages/backend/.env` (remove any duplicate blank
   `RAZORPAY_*` lines first — the first blank wins and silently disables the
   secret). In production set it in the Render service environment. Restart
   the backend afterwards.

Local URLs: `http://localhost:3001/api/v1/service-requests/payments/webhook`
and `http://localhost:3001/api/v1/subscription/webhook`. Production
(backend on Render): `https://shop2client.onrender.com/api/v1/...` with the
same suffixes. Razorpay cannot reach `localhost`, so local end-to-end tests
need a tunnel (ngrok/cloudflared) or a signed `curl` from your machine.

## Smoke test

```bash
BODY='{"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_test","order_id":"order_unknown","method":"upi","amount":50000,"currency":"INR"}}}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$RAZORPAY_WEBHOOK_SECRET" | awk '{print $NF}')
curl -i -X POST http://localhost:3001/api/v1/service-requests/payments/webhook \
  -H 'Content-Type: application/json' -H "x-razorpay-signature: $SIG" -d "$BODY"
# -> 200 {"success":true}   (unknown order is acknowledged; a bad signature gives 400)
```
