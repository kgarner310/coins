-- 0001_init.sql
-- Core schema for the coin triage pipeline.
--
-- Deliberate choices:
--   * We store OUR data: scans, observations, scores, rule hits, feedback.
--     Numista/PCGS records are referenced by ID, not mirrored (their API terms
--     restrict redistribution and long-term caching).
--   * Every AI output is kept twice: normalized columns for querying, and the
--     raw JSON for auditing/eval later.

CREATE TABLE scans (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  TEXT,
  status                   TEXT NOT NULL DEFAULT 'created',
    -- created | images_uploaded | analyzing | complete | needs_rescan | failed
  error                    TEXT,
  final_identification_id  UUID,
  triage_level             TEXT,     -- COMMON | HOLD | INSPECT | PRIORITY
  triage_score             INTEGER,  -- 0-100 top candidate match score
  triage_json              JSONB,    -- full triage payload: headline, why-checks, reasons
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX scans_created_at_idx ON scans (created_at DESC);

CREATE TABLE scan_images (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id       UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  side          TEXT NOT NULL,  -- obverse | reverse | edge
  storage_path  TEXT NOT NULL,
  content_type  TEXT NOT NULL,
  width         INTEGER,
  height        INTEGER,
  quality_score REAL,           -- 0-1, cheap resolution-based pre-check
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scan_id, side)
);

CREATE TABLE observations (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id            UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  country            TEXT,
  denomination       TEXT,
  year               INTEGER,
  mint_mark          TEXT,
  metal_appearance   TEXT,
  obverse_text       TEXT[] NOT NULL DEFAULT '{}',
  reverse_text       TEXT[] NOT NULL DEFAULT '{}',
  possible_anomalies TEXT[] NOT NULL DEFAULT '{}',
  ai_confidence      REAL,
  raw_json           JSONB NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX observations_scan_id_idx ON observations (scan_id);

CREATE TABLE catalog_candidates (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id        UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  source         TEXT NOT NULL,  -- numista | pcgs
  source_id      TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  match_score    INTEGER NOT NULL,
  match_band     TEXT NOT NULL,  -- strong | likely | needs_confirmation | weak
  rank           INTEGER NOT NULL,
  breakdown_json JSONB,          -- per-criterion points, for the "why" UI
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX catalog_candidates_scan_id_idx ON catalog_candidates (scan_id);

CREATE TABLE identifications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id           UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  country           TEXT,
  denomination      TEXT,
  year              INTEGER,
  mint_mark         TEXT,
  variety           TEXT,
  numista_id        TEXT,
  pcgs_number       TEXT,
  confidence        REAL,  -- 0-1 combined vision x catalog confidence
  match_band        TEXT,  -- strong | likely | needs_confirmation | weak | observation_only
  confirmed_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX identifications_scan_id_idx ON identifications (scan_id);

ALTER TABLE scans
  ADD CONSTRAINT scans_final_identification_fk
  FOREIGN KEY (final_identification_id) REFERENCES identifications(id)
  ON DELETE SET NULL;

-- The deterministic "secret sauce". Seeded from src/rules/us-rules.ts.
CREATE TABLE rarity_rules (
  id                        SERIAL PRIMARY KEY,
  country                   TEXT NOT NULL,      -- ISO-ish: 'US'
  denomination              TEXT NOT NULL,      -- canonical: cent | nickel | dime | quarter | half_dollar | dollar | half_dime
  year_start                INTEGER,
  year_end                  INTEGER,
  mint_mark                 TEXT,               -- NULL = any; '' = no mint mark; letter(s) = exact match
  required_metal_appearance TEXT[],             -- NULL = any; else observation must mention one of these
  rule_type                 TEXT NOT NULL,
    -- key_date | semi_key_date | low_mintage | precious_metal | known_variety |
    -- known_error_target | proof | commemorative | transitional_composition |
    -- mintmark_alert | date_alert | obsolete_type
  rule_name                 TEXT NOT NULL,
  severity                  SMALLINT NOT NULL CHECK (severity BETWEEN 1 AND 5),
    -- 1 informational | 2 mildly interesting | 3 hold | 4 important | 5 priority
  instructions              TEXT NOT NULL,
  reference_source          TEXT,
  enabled                   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (country, denomination, rule_name)
);

CREATE INDEX rarity_rules_lookup_idx ON rarity_rules (country, denomination, year_start, year_end);

CREATE TABLE rule_hits (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id    UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  rule_id    INTEGER NOT NULL REFERENCES rarity_rules(id),
  confidence REAL NOT NULL,
  reason     TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX rule_hits_scan_id_idx ON rule_hits (scan_id);

CREATE TABLE valuations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id      UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  source       TEXT NOT NULL,  -- pcgs
  grade_low    INTEGER,
  grade_high   INTEGER,
  value_low    NUMERIC,
  value_high   NUMERIC,
  currency     TEXT NOT NULL DEFAULT 'USD',
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX valuations_scan_id_idx ON valuations (scan_id);

-- Every correction is future training/eval data. Guard it well.
CREATE TABLE feedback (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id                UUID NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  verdict                TEXT NOT NULL,  -- correct | wrong_year | wrong_mint_mark | wrong_coin
  correct_identification TEXT,
  correct_year           INTEGER,
  correct_mint_mark      TEXT,
  notes                  TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX feedback_scan_id_idx ON feedback (scan_id);
