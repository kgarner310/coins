import {
  MINT_CITY_BY_MARK,
  normalizeCountry,
  normalizeDenomination,
  normalizeLegend,
  normalizeMintMark,
  tokens,
} from "@/pipeline/normalize";
import type { Observations } from "@/pipeline/schema";
import type { NumistaSearchType, NumistaTypeDetail } from "@/pipeline/numista";

/**
 * candidates.rank — score every catalog result ourselves instead of trusting
 * whichever result happens to come back first.
 *
 * Scoring table (fixed, deterministic):
 *   Country match          +20
 *   Denomination match     +20
 *   Year match             +25
 *   Mint mark match        +15
 *   Obverse design match    +8
 *   Reverse design match    +8
 *   Legend/text agreement   +4
 *   Maximum               100
 *
 * Two phases to protect the Numista request budget: everything is scored on
 * search-result fields first (country/denomination/year = 65 points), then
 * only the top few candidates get a detail fetch for the remaining 35.
 */

export type MatchBand = "strong" | "likely" | "needs_confirmation" | "weak";

export interface ScoreComponent {
  criterion: string;
  points: number;
  max: number;
  note?: string;
}

export interface RankedCandidate {
  source: "numista";
  sourceId: string;
  name: string;
  score: number;
  band: MatchBand;
  breakdown: ScoreComponent[];
  minYear?: number;
  maxYear?: number;
}

export function bandForScore(score: number): MatchBand {
  if (score >= 90) return "strong";
  if (score >= 75) return "likely";
  if (score >= 50) return "needs_confirmation";
  return "weak";
}

const DETAIL_BUDGET_DEFAULT = 3;

function scoreCountry(obs: Observations, result: NumistaSearchType): ScoreComponent {
  const observed = normalizeCountry(obs.country);
  if (!observed) return { criterion: "country", points: 0, max: 20, note: "country not observed" };
  const issuerCode = result.issuer?.code ?? "";
  const issuerName = result.issuer?.name ?? "";
  const isUS = issuerCode === "united-states" || /united states/i.test(issuerName);
  if (observed === "US" && isUS) return { criterion: "country", points: 20, max: 20 };
  if (observed !== "US" && issuerName && observed.toLowerCase() === issuerName.toLowerCase()) {
    return { criterion: "country", points: 20, max: 20 };
  }
  return { criterion: "country", points: 0, max: 20, note: "issuer differs" };
}

function scoreDenomination(obs: Observations, result: NumistaSearchType): ScoreComponent {
  const observed = normalizeDenomination(obs.denomination);
  if (!observed) {
    return { criterion: "denomination", points: 0, max: 20, note: "denomination not observed" };
  }
  const fromTitle = normalizeDenomination(result.title);
  if (fromTitle && fromTitle === observed) return { criterion: "denomination", points: 20, max: 20 };
  return { criterion: "denomination", points: 0, max: 20, note: "title denomination differs" };
}

function scoreYear(obs: Observations, result: NumistaSearchType): ScoreComponent {
  if (obs.year == null) return { criterion: "year", points: 0, max: 25, note: "year not read" };
  const min = result.min_year ?? -Infinity;
  const max = result.max_year ?? Infinity;
  if (obs.year >= min && obs.year <= max) return { criterion: "year", points: 25, max: 25 };
  return { criterion: "year", points: 0, max: 25, note: `year ${obs.year} outside ${result.min_year}-${result.max_year}` };
}

function scoreMint(obs: Observations, detail: NumistaTypeDetail): ScoreComponent {
  const mark = normalizeMintMark(obs.mint_mark);
  if (mark === null) return { criterion: "mint_mark", points: 0, max: 15, note: "mint mark not read" };
  const mints = detail.mints ?? [];
  if (mints.length === 0) {
    return { criterion: "mint_mark", points: 0, max: 15, note: "catalog lists no mints" };
  }
  const city = MINT_CITY_BY_MARK[mark];
  if (!city) return { criterion: "mint_mark", points: 0, max: 15, note: `unrecognized mark "${mark}"` };
  const hit = mints.some((m) => (m.name ?? "").toLowerCase().includes(city.toLowerCase()));
  if (hit) {
    const label = mark === "" ? "no mark (Philadelphia)" : mark;
    return { criterion: "mint_mark", points: 15, max: 15, note: label };
  }
  return { criterion: "mint_mark", points: 0, max: 15, note: `${city} not among catalog mints` };
}

function scoreDesign(
  side: "obverse" | "reverse",
  subject: string | null,
  detail: NumistaTypeDetail,
): ScoreComponent {
  if (!subject) return { criterion: `${side}_design`, points: 0, max: 8, note: "subject not observed" };
  const description = detail[side]?.description ?? "";
  if (!description) return { criterion: `${side}_design`, points: 0, max: 8, note: "catalog has no description" };
  const subjectTokens = tokens(subject);
  const descriptionText = normalizeLegend(description);
  const hit = subjectTokens.some((t) => descriptionText.includes(t));
  return hit
    ? { criterion: `${side}_design`, points: 8, max: 8 }
    : { criterion: `${side}_design`, points: 0, max: 8, note: "no shared design keywords" };
}

function scoreLegends(obs: Observations, detail: NumistaTypeDetail): ScoreComponent {
  const observedLines = [...obs.obverse_text, ...obs.reverse_text]
    .map(normalizeLegend)
    .filter((l) => l.length >= 4);
  const lettering = normalizeLegend(
    `${detail.obverse?.lettering ?? ""} ${detail.reverse?.lettering ?? ""}`,
  );
  if (observedLines.length === 0 || lettering.length === 0) {
    return { criterion: "legends", points: 0, max: 4, note: "no legends to compare" };
  }
  const matches = observedLines.filter((l) => lettering.includes(l)).length;
  if (matches >= 2) return { criterion: "legends", points: 4, max: 4, note: `${matches} legend lines match` };
  if (matches === 1) return { criterion: "legends", points: 2, max: 4, note: "1 legend line matches" };
  return { criterion: "legends", points: 0, max: 4, note: "no legend lines match" };
}

export async function rank(
  obs: Observations,
  results: NumistaSearchType[],
  fetchDetail: (id: number) => Promise<NumistaTypeDetail | null>,
  opts: { detailBudget?: number } = {},
): Promise<RankedCandidate[]> {
  // Phase 1: score on search-result fields only.
  const phase1 = results.map((result) => {
    const components = [scoreCountry(obs, result), scoreDenomination(obs, result), scoreYear(obs, result)];
    const score = components.reduce((sum, c) => sum + c.points, 0);
    return { result, components, score };
  });
  phase1.sort((a, b) => b.score - a.score);

  // Phase 2: spend detail fetches only on the leaders, and only when phase 1
  // gave them a plausible base (country or denomination agreed).
  const detailBudget = opts.detailBudget ?? DETAIL_BUDGET_DEFAULT;
  const leaders = phase1.filter((c) => c.score >= 20).slice(0, detailBudget);

  const ranked: RankedCandidate[] = [];
  for (const entry of phase1) {
    let components = entry.components;
    if (leaders.includes(entry)) {
      const detail = await fetchDetail(entry.result.id);
      if (detail) {
        components = [
          ...components,
          scoreMint(obs, detail),
          scoreDesign("obverse", obs.obverse_subject, detail),
          scoreDesign("reverse", obs.reverse_subject, detail),
          scoreLegends(obs, detail),
        ];
      } else {
        components = [
          ...components,
          { criterion: "detail", points: 0, max: 35, note: "detail fetch failed; scored on search fields only" },
        ];
      }
    }
    const score = components.reduce((sum, c) => sum + c.points, 0);
    ranked.push({
      source: "numista",
      sourceId: String(entry.result.id),
      name: entry.result.title,
      score,
      band: bandForScore(score),
      breakdown: components,
      minYear: entry.result.min_year,
      maxYear: entry.result.max_year,
    });
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}
