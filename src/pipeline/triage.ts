import { normalizeMintMark } from "@/pipeline/normalize";
import type { CoinObservation } from "@/pipeline/schema";
import type { MatchBand, RankedCandidate } from "@/pipeline/rank";
import type { RuleHit } from "@/pipeline/rules";

/**
 * triage.calculate — four honest outputs instead of a fake appraisal.
 *
 *   COMMON    confident identification, nothing interesting triggered
 *   HOLD      keep it: a rule fired (severity 2-3) or we aren't sure enough
 *   INSPECT   possible collectible variety/issue (severity 4) — macro photos
 *   PRIORITY  severity 5 — do not clean or spend; verify professionally
 *
 * Every result carries the "why": explicit checks the user can read instead
 * of a dollar figure we can't defend.
 */

export type TriageLevel = "COMMON" | "HOLD" | "INSPECT" | "PRIORITY";
export type IdentificationBand = MatchBand | "observation_only" | "no_match";

export interface WhyCheck {
  label: string;
  status: "pass" | "warn" | "fail";
}

export interface TriageResult {
  level: TriageLevel;
  score: number | null; // top catalog candidate score (0-100), null if no catalog
  headline: string;
  why: WhyCheck[];
  reasons: string[]; // human-readable causes, highest severity first
}

const LEVEL_ORDER: TriageLevel[] = ["COMMON", "HOLD", "INSPECT", "PRIORITY"];

const HEADLINES: Record<TriageLevel, string> = {
  COMMON: "Common — nothing here says keep it.",
  HOLD: "Hold — keep this one for a closer look.",
  INSPECT: "Inspect — possible collectible. Take macro photos.",
  PRIORITY: "Priority — do not clean or spend. Verify before doing anything.",
};

function maxLevel(a: TriageLevel, b: TriageLevel): TriageLevel {
  return LEVEL_ORDER.indexOf(a) >= LEVEL_ORDER.indexOf(b) ? a : b;
}

function levelForSeverity(severity: number): TriageLevel {
  if (severity >= 5) return "PRIORITY";
  if (severity >= 4) return "INSPECT";
  if (severity >= 2) return "HOLD";
  return "COMMON";
}

const STRONG_ANOMALY_HINTS = ["doubl", "off-center", "off center", "wrong", "missing", "unusual color", "unusual metal"];

export function calculate(input: {
  observation: CoinObservation;
  topCandidate: RankedCandidate | null;
  band: IdentificationBand;
  ruleHits: RuleHit[];
  catalogAvailable: boolean;
}): TriageResult {
  const { observation, topCandidate, band, ruleHits, catalogAvailable } = input;
  const obs = observation.observations;
  const anomalies = observation.possible_anomalies;

  let level: TriageLevel = "COMMON";
  const reasons: string[] = [];

  // 1. Deterministic rules dominate.
  for (const hit of ruleHits) {
    level = maxLevel(level, levelForSeverity(hit.rule.severity));
    reasons.push(
      `[severity ${hit.rule.severity}] ${hit.rule.ruleName} — ${hit.rule.instructions.split(". ")[0]}.`,
    );
  }

  // 2. AI-flagged anomalies can raise but never lower the level.
  if (anomalies.length > 0) {
    const strong = anomalies.some((a) =>
      STRONG_ANOMALY_HINTS.some((hint) => a.toLowerCase().includes(hint)),
    );
    level = maxLevel(level, strong ? "INSPECT" : "HOLD");
    for (const a of anomalies) reasons.push(`AI flagged for human eyes: ${a}`);
  }

  // 3. COMMON requires a confident identification. An unidentified coin is
  //    not "common", it's unknown — that's a HOLD.
  const confidentId = band === "strong" || band === "likely";
  if (level === "COMMON" && !confidentId) {
    level = "HOLD";
    reasons.push(
      catalogAvailable
        ? "Identification is not confident enough to clear this coin — retake photos or confirm manually."
        : "No catalog check ran (Numista not configured), so this coin can't be cleared as common.",
    );
  }

  if (level === "COMMON") {
    reasons.push("Strong identification and no rarity rules triggered.");
  }

  // The transparency block.
  const mint = normalizeMintMark(obs.mint_mark);
  const why: WhyCheck[] = [
    obs.year !== null
      ? { label: `Year read: ${obs.year}`, status: "pass" }
      : { label: "Year not read", status: "warn" },
    mint !== null
      ? { label: mint === "" ? "Mint mark: none visible (Philadelphia?)" : `Mint mark read: ${mint}`, status: "pass" }
      : { label: "Mint mark not read", status: "warn" },
    obs.obverse_subject || obs.reverse_subject
      ? { label: "Design recognized", status: "pass" }
      : { label: "Design not recognized", status: "warn" },
  ];

  if (!catalogAvailable) {
    why.push({ label: "Catalog not consulted (Numista key missing)", status: "warn" });
  } else if (topCandidate && confidentId) {
    why.push({ label: `Catalog match: ${topCandidate.name} (${topCandidate.score}/100)`, status: "pass" });
  } else if (topCandidate) {
    why.push({ label: `Best catalog match only ${topCandidate.score}/100`, status: "warn" });
  } else {
    why.push({ label: "No catalog match found", status: "fail" });
  }

  if (ruleHits.length > 0) {
    why.push({ label: `${ruleHits.length} rarity rule${ruleHits.length > 1 ? "s" : ""} triggered`, status: "warn" });
  } else {
    why.push({ label: "No rarity rules triggered", status: "pass" });
  }

  why.push({ label: "Grade not determined (this app never grades)", status: "warn" });

  return {
    level,
    score: topCandidate?.score ?? null,
    headline: HEADLINES[level],
    why,
    reasons,
  };
}
