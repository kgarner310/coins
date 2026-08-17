# Keepers — pocket-change treasure detector

**Dump your change. Find the keepers.**

Scan a U.S. coin (front + back) with your phone. The app identifies it, runs it
against a deterministic database of rarity rules, and answers the only question
that matters at the kitchen table:

> "Am I about to accidentally spend something valuable?"

This is **triage, not appraisal**. The app never assigns a grade and never
invents a price. It finds the interesting 1% and tells you what to do next.

```
SCAN → IDENTIFY → VERIFY → TRIAGE

iPhone camera
   ↓
Obverse + Reverse photos          POST /api/scans, /images
   ↓
Image quality check               (cheap resolution gate at upload)
   ↓
OpenAI Vision                     vision.extract()   — structured observations only
   ↓
Numista catalog search            numista.search()   — 3-5 cheap text queries
   ↓
Candidate ranking                 candidates.rank()  — we score, not the catalog
   ↓
Rules / rarity engine             rules.evaluate()   — 60 deterministic U.S. rules
   ↓
Optional PCGS enrichment          pcgs.enrich()      — only when a PCGS # is mapped
   ↓
┌────────────────────────────┐
│ 🟢 COMMON                  │
│ 🟡 HOLD                    │    triage.calculate()
│ 🟠 INSPECT                 │
│ 🔴 PRIORITY                │
└────────────────────────────┘
```

The architectural rule: **never ask the AI "what coin is this and what is it
worth?"** The vision model is an evidence clerk — it reports what is visible
(country, date, mint mark, legends, metal color, possible anomalies) into a
strict JSON schema with no fields for grade, value, or rarity. Identification
comes from scoring catalog candidates ourselves; "is it interesting" comes from
the deterministic rules database. No stage trusts the stage before it more than
it has to.

## Quick start

Prereqs: Node 20+, PostgreSQL.

```bash
npm install
cp .env.example .env.local          # then edit

createdb coins                       # or point DATABASE_URL anywhere
npm run db:migrate                   # apply db/migrations/*.sql
npm run db:seed                      # load the 60 U.S. rarity rules

npm run dev                          # http://localhost:3000 — mobile-first PWA
```

Three ways to run it, depending on which keys you have:

| Keys | What works |
|---|---|
| none, `DEMO_MODE=1` | Everything, on checked-in fixtures. Full click-through of the app. |
| `OPENAI_API_KEY` only | Real vision + rules + triage. Catalog step is skipped; coins can't be cleared as COMMON (by design). |
| + `NUMISTA_API_KEY` | The full pipeline: catalog candidates, match scores, confident COMMON verdicts. |
| + `PCGS_API_TOKEN` | Price-guide range enrichment for scans that carry a PCGS number (V1 has no automatic mapping). |

No database at all? `npm run demo` runs the entire deterministic pipeline
(fixtures → queries → ranking → rules → triage) in the terminal with zero
network calls. `npm test` runs the 49 unit tests over the same logic.

## How identification works

`vision.extract()` (src/pipeline/vision.ts) sends both photos in one Responses
API call at high image detail — mint marks and date digits are exactly the
small-text case that needs it — and forces the output into the
`CoinObservation` schema (src/pipeline/schema.ts) via strict structured
outputs.

`buildQueries()` (src/pipeline/queries.ts) turns those observations into 3-5
ordinary text queries. This is the deliberate cost move: Numista's free tier
(~2,000 requests/month) includes text search but not image search, so cheap
vision extraction + text search replaces paid image recognition.

`candidates.rank()` (src/pipeline/rank.ts) scores every result against a fixed
table, in two phases so only the top few candidates spend a detail request:

```
Country match                +20
Denomination match           +20
Year match                   +25
Mint mark match              +15
Obverse design match          +8
Reverse design match          +8
Legend/text agreement         +4
Maximum                     100

90-100  strong          75-89  likely
50-74   needs_confirmation     <50  weak
```

## The rules engine (the actual product)

`rules.evaluate()` (src/pipeline/rules.ts) + `src/rules/us-rules.ts` — 60
deterministic rules covering key dates (1909-S VDB, 1914-D, 1916-D dime,
1932-D/S quarters…), transitional compositions (1943 bronze / 1944 steel
cents, 1965 silver quarters), error targets (1955/1969-S/1972 doubled dies,
1937-D three-legged buffalo, 2004-D extra leaf), silver by date range, escaped
proofs by mint mark, and obsolete types. No AI anywhere in this stage — that's
a feature.

Semantics worth knowing before adding rules:

- **Mint mark**: `null` = any mint, `''` = "no mint mark expected"
  (Philadelphia), letters = exact. Exact-letter rules only fire when the mark
  was actually read; `''` rules fire at reduced confidence when it wasn't —
  we'd rather over-hold than miss a 1955 doubled die.
- **Year-bounded rules never fire on an unreadable date.** No key-date claims
  from a coin we couldn't read.
- **`required_metal_appearance`** gates composition rules (a copper-looking
  1943 cent is severity 5; a steel-looking one is severity 1).
- **Anomaly synergy**: if the vision stage flagged "possible doubling" and the
  rule hunts doubling, the hit's confidence rises and the reason says so.

Severity → triage: `5 → PRIORITY`, `4 → INSPECT`, `2-3 → HOLD`,
`1 → informational`. Anomalies raise the level (never lower it), and a coin
that couldn't be confidently identified is never called COMMON — unidentified
is a HOLD, not a pass.

Add a rule: append to `src/rules/us-rules.ts`, `npm run db:seed` (idempotent
upsert keyed on country+denomination+rule name), done. Every scan's rule hits
are stored with confidence and a human-readable reason.

## API

```
POST /api/scans                     create a scan          → { id }
POST /api/scans/:id/images          multipart: side, file  (side = obverse|reverse|edge)
POST /api/scans/:id/analyze         run the pipeline       → full scan detail
GET  /api/scans/:id                 scan detail (triage, why-checks, candidates, rule hits)
GET  /api/scans/:id/images/:side    stored photo
POST /api/scans/:id/confirm         { verdict: correct | wrong_year | wrong_mint_mark | wrong_coin, ... }
GET  /api/scans                     recent scans
```

Every confirm lands in the `feedback` table — that's tomorrow's eval set.

## Database

Nine tables (db/migrations/0001_init.sql): `scans`, `scan_images`,
`observations` (normalized columns + raw vision JSON), `catalog_candidates`
(with per-criterion score breakdown), `identifications`, `rarity_rules`,
`rule_hits`, `valuations`, `feedback`. We store **our** data and reference
Numista/PCGS records by ID — their API terms restrict redistribution and
long-lived caching, so the catalog is never mirrored (the Numista client keeps
only a 30-minute in-process cache to protect the request budget). Candidate
data shown in the UI is attributed to Numista.

## Deliberately not in V1

Automated grading, authentication/accounts, payments, marketplace, world
coins, bulk scanning, AR, eBay scraping, custom ML training. First prove:
**can we scan 100 random U.S. coins and reliably flag the ones deserving
human attention?**

Phase 2, once single-coin accuracy is good: **Tray Mode** — one photo of 20-50
coins on a dark mat, circle detection crops each coin, cheap single-side
scans mark most COMMON, and the app says "flip coins 7, 16 and 31."

## Stack

Next.js 15 (App Router) + TypeScript, PostgreSQL via `pg` (SQL migrations, no
ORM), OpenAI Responses API with strict structured outputs, Numista v3 catalog
API, PCGS Public API, zod 4 for every boundary, vitest. Mobile-first PWA
(installable; add to home screen). Local-filesystem image storage behind a
three-function interface — swap for Supabase/S3 when hosting is real.
