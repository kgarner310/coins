import { CoinObservationSchema, type CoinObservation } from "../src/pipeline/schema";
import { buildQueries } from "../src/pipeline/queries";
import { rank, type RankedCandidate } from "../src/pipeline/rank";
import { evaluate } from "../src/pipeline/rules";
import { calculate, type IdentificationBand } from "../src/pipeline/triage";
import { US_RULES } from "../src/rules/us-rules";
import fixture1972d from "../src/fixtures/vision-1972d-cent.json";
import fixture1955 from "../src/fixtures/vision-1955-cent.json";
import numistaFixture from "../src/fixtures/numista-us-cents.json";
import type { NumistaSearchType, NumistaTypeDetail } from "../src/pipeline/numista";

/**
 * npm run demo — the whole deterministic pipeline on fixtures, no keys, no
 * database, no network. Proves the plumbing: observations → queries → ranking
 * → rules → triage.
 */

const COLORS: Record<string, string> = {
  COMMON: "\x1b[32m",
  HOLD: "\x1b[33m",
  INSPECT: "\x1b[38;5;208m",
  PRIORITY: "\x1b[31m",
};
const RESET = "\x1b[0m";
const ICONS: Record<string, string> = { pass: "✓", warn: "⚠", fail: "✗" };

const searchResults = numistaFixture.types as NumistaSearchType[];
const details = numistaFixture.details as unknown as Record<string, NumistaTypeDetail>;
const fetchDetail = async (id: number) => details[String(id)] ?? null;

async function runOne(name: string, raw: unknown) {
  const observation: CoinObservation = CoinObservationSchema.parse(raw);
  const obs = observation.observations;

  console.log(`\n════════ ${name} ════════`);
  console.log(`queries → ${JSON.stringify(buildQueries(obs))}`);

  const ranked: RankedCandidate[] = await rank(obs, searchResults, fetchDetail);
  for (const c of ranked.slice(0, 3)) {
    console.log(`  ${String(c.score).padStart(3)}/100 [${c.band}] ${c.name}`);
  }

  const top = ranked.length > 0 && ranked[0].score >= 50 ? ranked[0] : null;
  const band: IdentificationBand = top ? top.band : "no_match";

  const hits = evaluate(
    {
      country: obs.country,
      denomination: obs.denomination,
      year: obs.year,
      mintMark: obs.mint_mark,
      metalAppearance: obs.metal_appearance,
      anomalies: observation.possible_anomalies,
    },
    US_RULES,
  );
  for (const hit of hits) {
    console.log(`  rule hit [sev ${hit.rule.severity}, conf ${hit.confidence}] ${hit.rule.ruleName}`);
  }

  const triage = calculate({ observation, topCandidate: top, band, ruleHits: hits, catalogAvailable: true });
  const color = COLORS[triage.level] ?? "";
  console.log(`\n${color}◉ ${triage.level}${RESET} — ${triage.headline}`);
  for (const check of triage.why) console.log(`  ${ICONS[check.status]} ${check.label}`);
  for (const reason of triage.reasons) console.log(`  · ${reason}`);
}

async function main() {
  await runOne("1972-D Lincoln Memorial cent (boring, and that's the point)", fixture1972d);
  await runOne("1955 wheat cent with possible doubling", fixture1955);
  console.log("\nDone. This ran with zero API keys and zero network calls.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
