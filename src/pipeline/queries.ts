import { normalizeCountry, normalizeDenomination, formatDenomination } from "@/pipeline/normalize";
import type { Observations } from "@/pipeline/schema";

/**
 * Turn structured observations into 3-5 plain catalog queries. This is the
 * cost-saving move: cheap vision extraction feeding ordinary Numista text
 * search instead of paid image recognition.
 */

/** Words that describe layout rather than the design itself. */
const GENERIC_SUBJECT_WORDS = new Set([
  "portrait", "bust", "head", "facing", "left", "right", "the", "and", "with",
  "denomination", "value", "design", "flanking", "surrounded", "above", "below",
]);

/** Distinctive words of a subject: "Wheat ears flanking denomination" -> "Wheat ears". */
function subjectKeyword(subject: string | null): string | null {
  if (!subject) return null;
  const words = subject
    .replace(/[^A-Za-z ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GENERIC_SUBJECT_WORDS.has(w.toLowerCase()));
  return words.length ? words.slice(0, 2).join(" ") : null;
}

export function buildQueries(obs: Observations): string[] {
  const country = normalizeCountry(obs.country) === "US" ? "United States" : obs.country;
  const denom = normalizeDenomination(obs.denomination);
  const denomText = denom ? formatDenomination(denom).replace(/\s*\(.*\)$/, "") : obs.denomination;
  const year = obs.year ? String(obs.year) : null;
  const mint = obs.mint_mark?.trim() || null;
  const obverse = subjectKeyword(obs.obverse_subject);
  const reverse = subjectKeyword(obs.reverse_subject);

  const combos: (string | null)[][] = [
    [country, denomText, year, mint, obverse],
    [country, denomText, year, reverse],
    [year, mint, denomText],
    [country, denomText, obverse, reverse],
    [country, denomText, year],
  ];

  const queries: string[] = [];
  for (const combo of combos) {
    const q = combo.filter((part): part is string => Boolean(part && part.trim())).join(" ").trim();
    // A one-word query is noise; require at least two meaningful parts.
    if (q && q.includes(" ") && !queries.includes(q)) queries.push(q);
  }
  return queries.slice(0, 5);
}
