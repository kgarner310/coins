import {
  normalizeCountry,
  normalizeDenomination,
  normalizeMintMark,
  type CanonicalDenomination,
} from "@/pipeline/normalize";

/**
 * rules.evaluate — the deterministic rarity engine. No AI anywhere in here;
 * that's a feature, not a limitation. The catalog says what the coin is,
 * these rules say whether it deserves human attention.
 */

export type RuleType =
  | "key_date"
  | "semi_key_date"
  | "low_mintage"
  | "precious_metal"
  | "known_variety"
  | "known_error_target"
  | "proof"
  | "commemorative"
  | "transitional_composition"
  | "mintmark_alert"
  | "date_alert"
  | "obsolete_type";

export type Severity = 1 | 2 | 3 | 4 | 5;

export interface RarityRule {
  /** Present when loaded from the database; absent for in-memory rule sets. */
  id?: number;
  country: string; // 'US'
  denomination: CanonicalDenomination;
  yearStart: number | null;
  yearEnd: number | null;
  /** null = any mint; '' = no mint mark expected; letters = exact mark. */
  mintMark: string | null;
  /** null = any; else the observed metal appearance must mention one of these. */
  requiredMetalAppearance: string[] | null;
  ruleType: RuleType;
  ruleName: string;
  severity: Severity;
  instructions: string;
  referenceSource?: string;
}

export interface RuleEvaluationInput {
  country: string | null;
  denomination: string | null;
  year: number | null;
  mintMark: string | null;
  metalAppearance: string | null;
  anomalies: string[];
}

export interface RuleHit {
  rule: RarityRule;
  confidence: number; // 0-1: how sure we are the rule's conditions are met
  reason: string;
}

/**
 * Keyword families used to connect vision anomaly notes to error/variety
 * rules: when both the anomaly and the rule text mention the same family,
 * the hit's confidence gets a boost and the reason says why.
 */
const ANOMALY_FAMILIES = ["doubl", "leaf", "leg", "spear", "overdate", "off-center", "off center", "steel", "copper"];

function describeMint(mark: string | null): string {
  if (mark === null) return "mint mark not read";
  if (mark === "") return "no mint mark (Philadelphia)";
  return `mint mark ${mark}`;
}

export function evaluate(input: RuleEvaluationInput, rules: RarityRule[]): RuleHit[] {
  const country = normalizeCountry(input.country);
  if (country !== "US") return []; // V1 is U.S. coins only.

  const denomination = normalizeDenomination(input.denomination);
  if (!denomination) return [];

  const mint = normalizeMintMark(input.mintMark);
  const metal = input.metalAppearance?.toLowerCase() ?? null;
  const anomalies = input.anomalies.map((a) => a.toLowerCase());

  const hits: RuleHit[] = [];

  for (const rule of rules) {
    if (rule.country !== country || rule.denomination !== denomination) continue;

    // Year window. Year-bounded rules require a readable date: we never claim
    // a key date off a coin whose date we couldn't read.
    if (rule.yearStart !== null || rule.yearEnd !== null) {
      if (input.year === null) continue;
      if (rule.yearStart !== null && input.year < rule.yearStart) continue;
      if (rule.yearEnd !== null && input.year > rule.yearEnd) continue;
    }

    // Mint mark. Exact-letter rules need the letter actually read; "no mark"
    // rules tolerate an unread mark at reduced confidence, because "null"
    // might mean Philadelphia or might mean a photo problem.
    let confidence = 0.95;
    let mintNote = "";
    if (rule.mintMark !== null) {
      if (rule.mintMark === "") {
        if (mint === "") {
          mintNote = "no mint mark observed";
        } else if (mint === null) {
          confidence *= 0.65;
          mintNote = "mint mark not read — verify none is present";
        } else {
          continue;
        }
      } else {
        if (mint !== rule.mintMark) continue;
        mintNote = `mint mark ${mint} read from photo`;
      }
    }

    // Metal appearance requirement (e.g. a copper-looking 1943 cent). Color
    // judged from a photo is weaker evidence, so confidence drops.
    let metalNote = "";
    if (rule.requiredMetalAppearance !== null) {
      if (!metal) continue;
      const matched = rule.requiredMetalAppearance.find((term) => metal.includes(term.toLowerCase()));
      if (!matched) continue;
      confidence *= 0.75;
      metalNote = `metal looks ${matched} in the photo`;
    }

    const reasonParts = [
      `${rule.ruleName}: year ${input.year ?? "n/a"}`,
      mintNote || describeMint(mint),
    ];
    if (metalNote) reasonParts.push(metalNote);

    // Anomaly synergy: the AI may only *flag* a possible anomaly; if it lines
    // up with what this rule hunts for, confidence rises and we say so.
    const ruleText = `${rule.ruleName} ${rule.instructions}`.toLowerCase();
    for (const family of ANOMALY_FAMILIES) {
      const anomaly = anomalies.find((a) => a.includes(family));
      if (anomaly && ruleText.includes(family)) {
        confidence = Math.min(1, confidence + 0.15);
        reasonParts.push(`AI flagged a possible matching anomaly: "${anomaly}"`);
        break;
      }
    }

    hits.push({
      rule,
      confidence: Math.round(confidence * 100) / 100,
      reason: reasonParts.join("; "),
    });
  }

  hits.sort((a, b) => b.rule.severity - a.rule.severity || b.confidence - a.confidence);
  return hits;
}
