# MistriPe.ai — Feature Plan

**Repo reviewed**: `packages/backend` (NestJS 10 + Prisma/Postgres + Redis), `packages/ui` (Next.js 14), `packages/mobile` (Expo 58 + expo-router)
**Prepared**: 8 Dec 2026
**Status**: Plan only. No code written yet.

---

## 1. What the repo already has (ground truth)

| Area          | Fact that the AI feature must build on                                                                                                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trades        | `Profession` table, seeded with 15 real trades: Plumber, Electrician, Carpenter, Painter, Mechanic, Maid / House Helper, Cook, Milkman, Garbage Collector, Laundry / Dhobi, Gardener, AC Technician, Driver, Security Guard, Tutor |
| Search        | `GET /api/v1/workers/search` — city or lat/lng, `radiusKm` via Redis GEO, rating, trust score, price, experience, pagination, 5-min cache                                                                                          |
| Ranking       | `trustScore = rating*0.6 + jobs*0.3 + verification*0.1`, then paid subscription tier on top                                                                                                                                        |
| Requests      | `ServiceRequest` with `urgency` (NORMAL / URGENT / EMERGENCY), preferred date and slot, price estimate + final price, check-in/out OTP, status history                                                                             |
| Chat          | `Conversation` / `Message` models and `messages` module                                                                                                                                                                            |
| Notifications | SMS / WhatsApp / Push / in-app, BullMQ jobs, user channel preferences                                                                                                                                                              |
| Flags         | `FeatureFlag` table already seeds `ai_recommendations`                                                                                                                                                                             |
| Gaps          | No LLM provider, no AI env vars, no text-understanding endpoint, no price data product, no review digest                                                                                                                           |

Key constraint: customers and workers in this market type in **Hindi, Hinglish and broken English** ("bathroom ka tap leak ho raha hai, neeche chhat se paani aa raha hai"). The current search box only matches profession names and worker names. That is the broken step in the funnel.

---

## 2. The great problem

The customer does not know **which trade to call**, cannot describe the problem in a form, and cannot judge a fair price. So they:

1. Do not search at all (they call a random number or a neighbour's mistri).
2. Search the wrong word ("paani" instead of "Plumber") and see nothing.
3. Get a worker, then argue about price and scope.

The worker side is the mirror image: a good mistri cannot write a profile or a job note, so good workers stay invisible and cheap.

**So the feature is not a chatbot. It is an intake engine.** One box: the customer says the problem in their own words and language. MistriPe returns the correct trade, how urgent it is, a fair price band, and a ranked list of real nearby workers — then books the job. Everything else (reviews, profiles) is support for that path.

---

## 3. The feature: "Mistri" — say the problem, get the right mistri

### One-line pitch

> **MistriPe.ai** — describe the problem in Hindi or English. We find the right trade, the fair price, and the nearest verified mistri.

### Customer journey (MVP, one screen)

```
Home hero
  [ What is the problem?  "Bathroom me tap leak ho raha hai..." ]   [Find mistri] [🎤]
        │
        ▼  POST /api/v1/ai/intake
  ┌──────────────────────────────────────────────────────┐
  │  Plumbing  ·  URGENT  ·  92% sure                    │
  │  "Leaking tap with water seeping through the         │
  │   ceiling below — possible pipe joint failure."      │
  │  Fair price in your area:  ₹350 – ₹800 (visit)       │
  │  Two things to check: is the ceiling wet now? ...    │
  │  [ Show 8 plumbers near me ]  [ Book now ]           │
  └──────────────────────────────────────────────────────┘
        │  client calls the EXISTING /workers/search with the AI's filters
        ▼
  Real worker cards (trust score, rating, distance, verified)
        │
        ▼  "Book now" opens /requests/new with the AI job spec prefilled
  ServiceRequest created → existing notification + OTP flow
```

The AI **writes search parameters, not SQL**. It picks a profession from the DB list and returns urgency plus keywords. The existing geo + trust + subscription ranking still decides who the customer sees, and the customer still books a real worker. This keeps the feature cheap, grounded and impossible to hallucinate a worker.

### Why this is the right first AI feature

1. **It sits on the money path.** Every booking starts here. No one has to learn a new screen.
2. **It unlocks demand you currently lose.** "Paani aa raha hai" today returns zero results. After this, it returns plumbers.
3. **It creates a proprietary asset: a demand map.** Every intake stores trade + urgency + city + keywords. That tells you exactly where to recruit supply ("Patna asked for 240 AC repairs and we have 6 AC techs"). No competitor gets this from a search log of failed clicks.
4. **It is monetizable without breaking trust.** Premium workers can receive high-urgency, well-scoped leads. The AI job spec also cuts no-show and price disputes.
5. **It is safe to ship.** With no API key it still works (keyword fallback), so a demo never dies.

---

## 4. Scope

### MVP (ship this)

1. `POST /api/v1/ai/intake` — text → trade + urgency + summary + price band + clarifying questions + search filters.
2. Deterministic keyword fallback (Hindi / Hinglish / English) so the endpoint works with no LLM key.
3. Logging table `AiIntake` for quality, cost and demand analytics.
4. Web: hero input on `/`, results page `/ai` that reuses `WorkerCard`, and a prefilled `/requests/new`.
5. Mobile: `app/ai.tsx` screen + entry card on the Home tab. Keyboard dictation on the phone gives voice for free (no new dependency).
6. Admin: see top intakes and low-confidence ones, to grow the keyword map.

### Phase 2 (after MVP proves itself)

7. `POST /api/v1/ai/job-spec` — turns the intake into `{title, description, urgency, checklist, preferredSlot, priceBand}` for `ServiceRequest`.
8. AI review digest on the worker page: "What 42 customers say" + 3 tags, cached 24 h in Redis.
9. AI price band with real percentile data from `WorkerProfile.hourlyRate` / `minimumCharge` / `ServiceRequest.finalPrice` in the same city.

### Phase 3 (worker side — the second half of the problem)

10. `POST /api/v1/ai/profile-draft` — worker speaks 40 seconds in Hindi, gets a bio, tags and profession picks.
11. AI scope checker on completion photos (later; needs vision cost review).
12. WhatsApp intake: send a voice note to the MistriPe number, get a booking link. Uses the existing WhatsApp channel.

### Explicitly out of scope

- A general chat assistant or "ask anything" bot.
- Autonomous price setting per worker.
- Auto-assigning a worker without the customer's choice.
- Voice recording/upload in MVP (phone dictation covers it, and recording needs a new dependency).

---

## 5. Architecture

```
Next.js /ai page            Expo /ai screen
        │                          │
        └──────────► POST /api/v1/ai/intake ◄──────────┘
                             │
                     AiIntakeService
                     ├── normalize + strip PII
                     ├── Redis cache (hash of normalized text + city)
                     ├── AiProvider (interface)
                     │     ├── GeminiProvider   (default, cheap, strong Hindi)
                     │     ├── OpenAiProvider   (compatible client, flip via env)
                     │     └── MockProvider     (no key: keyword matcher)
                     ├── validate output with Zod
                     ├── clamp profession to the real Profession table
                     └── persist AiIntake row
                             │
                   { profession, slug, urgency, summary,
                     questions, priceBand, search }
                             │
        client ──► GET /api/v1/workers/search?professionSlug=plumber&...
```

Design rules:

- **Grounded output only.** The model may only return a `professionSlug` that exists in the DB, and a `urgency` from the enum. Anything else → fallback matcher.
- **No SDK, only `fetch`.** The backend has no OpenAI/Gemini package. `fetch` + `AbortController` + timeout keeps the dependency list unchanged.
- **Never block a booking.** 6 s timeout, then fallback. The route always returns 200 with a usable answer.
- **Cache before you pay.** Normalize text, hash it with city and language, cache the JSON for 7 days in Redis. Repeat questions ("tap leak") cost nothing.

### Files to add

```
packages/backend/src/ai/
├── ai.module.ts
├── ai.controller.ts                 # POST /ai/intake, GET /ai/admin/stats
├── ai.service.ts                    # orchestration, cache, validation, logging
├── providers/
│   ├── ai-provider.interface.ts     # completeJson(prompt, schema) → parsed
│   ├── gemini.provider.ts
│   ├── openai.provider.ts
│   └── mock.provider.ts             # keyword matcher
├── data/
│   ├── profession-catalog.ts        # slug + name + Hindi/Hinglish keywords
│   └── price-bands.ts              # per-trade visit/repair bands by city tier
├── dto/ai.dto.ts                    # Zod schemas + Swagger DTOs
└── ai.service.spec.ts               # tests for fallback + validation
```

Frontend:

```
packages/ui/app/ai/page.tsx                        # results screen
packages/ui/components/ai/problem-input.tsx        # hero input + examples
packages/ui/components/ai/intake-result.tsx        # trade card, urgency, price band
packages/mobile/app/ai.tsx                         # mobile screen
packages/mobile/src/components/ai/ProblemInput.tsx
```

Register `AiModule` in `packages/backend/src/app.module.ts` next to `WorkersModule`.

---

## 6. API contract

### `POST /api/v1/ai/intake` (public, throttled 10/min per IP+user)

Request

```json
{
  "text": "bathroom ka tap leak ho raha hai, neeche chhat se paani aa raha hai",
  "language": "auto",
  "city": "Patna",
  "latitude": 25.5941,
  "longitude": 85.1376
}
```

Response

```json
{
  "success": true,
  "data": {
    "profession": { "name": "Plumber", "slug": "plumber", "confidence": 0.92 },
    "urgency": "URGENT",
    "language": "hi-en",
    "summary": "Leaking tap with water seeping through the ceiling below; possible pipe joint failure.",
    "questions": [
      "Is water coming through the ceiling right now?",
      "Can you shut the main valve?"
    ],
    "safetyNote": null,
    "priceBand": {
      "min": 350,
      "max": 800,
      "unit": "visit",
      "basis": "Patna plumber median"
    },
    "search": {
      "professionSlug": "plumber",
      "sortBy": "distance",
      "radiusKm": 10,
      "keywords": ["leak", "tap", "pipe"]
    },
    "fallback": false,
    "cached": false
  }
}
```

- `profession` is `null` with `"reason": "not_a_home_service"` when the text is unrelated. The UI then shows the normal search box.
- `safetyNote` is set (and `urgency = "EMERGENCY"`) for gas leak, fire, live wire, electric shock, flooding. The UI shows a red banner: call the emergency number / shut the mains. We never let the model handle an emergency alone.
- `priceBand` comes from `price-bands.ts` keyed by city tier, not from the model. The model may only return a `scopeLevel` (`minor` / `repair` / `install` / `major`).
- `search` is exactly what the client passes to the existing `/workers/search`.

### `POST /api/v1/ai/job-spec` (auth optional, Phase 2)

Input: `{ intakeId?, text, professionSlug, answers? }`
Output: `{ title, description, urgency, checklist[], preferredSlot?, priceBand }` — used to prefill `/requests/new`.

### `GET /api/v1/ai/admin/stats` (ADMIN)

Top matched trades, low-confidence rate, fallback rate, cache hit rate, tokens and cost per day, top raw texts (truncated). This is the demand map and the quality dashboard in one screen.

---

## 7. Data model

One table is enough for the MVP (no changes to existing models):

```prisma
model AiIntake {
  id                     String   @id @default(uuid())
  userId                 String?
  rawText                String   // scrubbed of phone/email; purged after 90 days
  language               String?
  city                   String?
  matchedProfessionSlug  String?
  confidence             Float    @default(0)
  urgency                String   @default("NORMAL")
  scopeLevel             String?
  result                 Json
  provider               String   // gemini | openai | keyword
  model                  String?
  fallback               Boolean  @default(false)
  cached                 Boolean  @default(false)
  latencyMs              Int      @default(0)
  inputTokens            Int?
  outputTokens           Int?
  costMicros             Int?     // paise × 1000, for budget tracking
  createdAt              DateTime @default(now())

  @@index([createdAt])
  @@index([matchedProfessionSlug, createdAt])
  @@index([urgency, createdAt])
  @@map("ai_intakes")
}
```

Phase 2 adds `aiSummary String?` + `aiSummaryUpdatedAt DateTime?` to `WorkerProfile` only if Redis caching turns out to be too small. Redis-first avoids a migration now.

Retention: a nightly BullMQ job (the queue already exists) nulls `rawText` after 90 days and keeps the aggregates.

---

## 8. Prompt design and guardrails

**System prompt** (short, versioned in `ai.service.ts` as `PROMPT_VERSION = 'intake-v1'`):

1. Role: "You classify a home-service problem for an Indian marketplace."
2. Catalog: the 15 trades with slug + 3-6 Hindi/Hinglish keywords each, injected from `profession-catalog.ts` (single source of truth, never hardcoded twice).
3. Rules: pick exactly one slug from the catalog; if none fits, `null` + reason; urgency rules (EMERGENCY only for danger to life/property); `scopeLevel` in a fixed list; summary ≤ 2 sentences in the user's language, simple words; 0-2 questions, only ones that change the price or the trade; never give medical, legal or electrical-repair instructions.
4. Output: JSON only, matching the schema. Use the provider's JSON mode / response schema where available.
5. 3 few-shot examples: one Hinglish, one Devanagari, one vague ("kuch kharab hai ghar me" → null or low confidence + question).

**Guardrails**

- Zod-validate the model output; on failure, retry once with the error, then fall back.
- Clamp slug to the DB profession set; unknown slug → keyword matcher.
- Strip phone numbers, emails, OTPs and long digit runs before the call and before storage.
- Cap input at 600 characters; cap output tokens at 300.
- Prompt injection is contained by design: the output can only become a search filter, never an action.
- Blocked topics (medical emergency, legal dispute) → `reason` + emergency/support copy.
- Per-user daily cap (30 intakes) + global daily cost cap (`AI_DAILY_COST_CAP_PAISE`, default ₹200). Over the cap → fallback matcher, still useful.

---

## 9. Cost and latency budget

| Item                  | Target                                                         |
| --------------------- | -------------------------------------------------------------- |
| Latency p95           | < 2.5 s (6 s hard timeout → fallback)                          |
| Cost per intake       | ₹0.05 – ₹0.20 (8B–flash class model, ~350 in / 150 out tokens) |
| Cache hit rate        | > 25 % (short, repeated problem texts)                         |
| 10k intakes / month   | ≈ ₹500 – ₹2,000                                                |
| Calls per user action | exactly 1 (no multi-step agent loop in MVP)                    |

Use one non-streaming call. Streaming adds nothing here because the answer is a structured card. Reuse Redis `setJson/getJson` (already there) with key `ai:intake:v1:{sha256(text|city|lang)}`.

---

## 10. Fallback matcher (the insurance)

`profession-catalog.ts` holds, per trade, a keyword list in three scripts. Example:

```ts
{ slug: 'plumber', name: 'Plumber',
  keywords: ['tap', 'leak', 'pipe', 'nali', 'paani', 'टोंटी', 'पानी', 'लीक', 'नल', 'seepage', 'flush', 'commode'] },
{ slug: 'ac-technician',
  keywords: ['ac', 'cooling', 'gas charging', 'split ac', 'एसी', 'कूलिंग'] },
```

Scoring: exact keyword 2 points, substring 1 point, profession name 3 points; normalize case and common transliteration noise. Highest score wins; ties → ask one question and show the two trades. Confidence = score / max, capped at 0.75 (so the UI knows this is a guess). This ships on day one with zero API key and doubles as the accuracy baseline the LLM must beat.

---

## 11. Evaluation (do this before trusting it)

- Golden set: `packages/backend/test/fixtures/ai-intake-golden.json`, 120 labelled sentences — 40 Hindi/Hinglish typed as real users type, 40 English, 20 vague, 20 out-of-scope/emergency.
- Script: `yarn workspace @mistripe/backend test:ai-eval` prints top-1 trade accuracy, urgency accuracy, fallback rate, mean latency and cost, for both the LLM and the keyword matcher.
- Gate: do not enable for 100 % of traffic below **85 % top-1 trade accuracy** and **95 % on emergency detection**.
- Online metrics: intake → search rate, intake → booking rate, booking completion, dispute/price-edit rate, and 7-day repeat use. Roll out behind the existing `ai_recommendations` flag (city + percentage), which already exists in the schema.

---

## 12. Delivery plan

| Phase | Work                                                                                                   | Est.  | Done means                                                     |
| ----- | ------------------------------------------------------------------------------------------------------ | ----- | -------------------------------------------------------------- |
| 0     | Catalog + price bands + `AiProvider` interface + mock provider + env vars                              | 0.5 d | `/ai/intake` returns a keyword-based answer with no key        |
| 1     | Gemini/OpenAI providers, prompts, Zod validation, Redis cache, `AiIntake` migration, throttle, Swagger | 2–3 d | Golden-set run ≥ 85 % top-1, p95 < 2.5 s                       |
| 2     | Web: hero input, `/ai` results, worker grid reuse, prefilled `/requests/new`                           | 2 d   | A Hinglish sentence ends in a real booking on `localhost:3004` |
| 3     | Mobile: `app/ai.tsx` + Home entry card, `expo-router` push                                             | 1–2 d | Same flow in Expo                                              |
| 4     | Admin demand dashboard + low-confidence review queue                                                   | 1 d   | Admin sees top trades and fixes keywords                       |
| 5     | `job-spec`, review digest, price percentiles                                                           | 3–4 d | Booking form prefilled; worker page shows digest               |
| 6     | Worker voice profile draft, WhatsApp intake                                                            | 4–5 d | Worker registers from a voice note                             |

Total to a shippable MVP: **about one week of focused work** (Phases 0–2), plus mobile.

### Env vars to add (`.env` + `.env.example`)

```env
# Mistri AI
AI_PROVIDER=mock            # mock | gemini | openai
AI_API_KEY=
AI_MODEL=gemini-2.5-flash
AI_TIMEOUT_MS=6000
AI_MAX_INPUT_CHARS=600
AI_DAILY_COST_CAP_PAISE=20000
AI_INTAKE_CACHE_TTL=604800
```

`AI_PROVIDER=mock` must be the default so `yarn start:dev` works on a fresh clone, exactly like the SMS/OTP mock pattern already in this repo.

---

## 13. Risks

| Risk                            | Mitigation                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| Wrong trade shown → lost trust  | Confidence floor (0.6); below it show two trades + one question, not a single guess         |
| LLM invents a price or a worker | Price from static bands; workers only from the existing search API                          |
| Hindi/Hinglish accuracy is poor | Golden set gates the rollout; keyword matcher catches misses; admin queue tunes keywords    |
| Cost creep                      | 600-char cap, 300-token cap, 7-day cache, daily cap, one call per submit                    |
| Emergency handled by a bot      | Hard-coded emergency keywords → banner + emergency-available workers, before any model call |
| Privacy                         | PII scrub before call and before storage, 90-day raw-text purge, no photos in MVP           |
| Vendor lock-in                  | `AiProvider` interface; switching is one env var                                            |
| Latency blocks the funnel       | Timeout → fallback; the box always returns something in < 6 s                               |
| Feature seen as a gimmick       | It must end in a booking. The success metric is intake → booking rate, not messages sent    |

---

## 14. Defaults I will use unless you say otherwise

1. **Provider**: Gemini flash class as default, OpenAI-compatible adapter behind the same interface, `mock` keyword matcher as the no-key default.
2. **Placement**: web hero on `/` (inside the existing hero) plus a new `/ai` results page; mobile entry card on the Home tab plus `app/ai.tsx`.
3. **Name**: the assistant is called **Mistri**, and the brand line is "MistriPe.ai — say the problem, get the right mistri".
4. **First build step**: Phase 0 + Phase 1 (backend only), verified with the golden set. UI comes after the accuracy gate.

### Decisions needed from you

- **A.** Provider: Gemini first, or OpenAI first? (I recommend Gemini for Hindi quality per rupee.)
- **B.** Do you have an API key now? If yes, I can build Phases 0–1 and measure the golden set in this session. If not, I build mock + fallback and you add the key later.
- **C.** Should the MVP include the price band, or only trade + urgency + workers? (I recommend including it — "upfront pricing" is already a trust promise on your home page.)

---

## 15. One-line reason this is "MistriPe.ai"

Every other feature in this repo assumes the customer already knows what to type. This one removes that assumption. It turns a sentence in Hindi into a trade, a price and a verified worker two km away — and it turns every sentence into data that tells you which mistri to recruit next.
