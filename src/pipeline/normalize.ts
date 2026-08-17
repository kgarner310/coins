/**
 * Deterministic normalization shared by the ranker and the rules engine.
 * Vision output and Numista titles are both free-ish text; everything funnels
 * into these canonical forms before any matching happens.
 */

export type CanonicalDenomination =
  | "cent"
  | "nickel"
  | "dime"
  | "quarter"
  | "half_dollar"
  | "dollar"
  | "half_dime";

const US_NAMES = new Set([
  "united states",
  "united states of america",
  "usa",
  "us",
  "u s",
  "u s a",
  "america",
]);

/** Returns "US" for any recognizable United States spelling, else the trimmed input. */
export function normalizeCountry(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (US_NAMES.has(s) || s.startsWith("united states")) return "US";
  return raw.trim();
}

export function normalizeDenomination(
  raw: string | null | undefined,
): CanonicalDenomination | null {
  if (!raw) return null;
  const s = raw
    .toLowerCase()
    .replace(/¼/g, " quarter ")
    .replace(/½/g, " half ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Order matters: composite names first, bare "cent"/"dollar" last.
  if (/half ?dime/.test(s)) return "half_dime";
  if (/half ?dollar/.test(s) || /\b(50|fifty) ?cents?\b/.test(s)) return "half_dollar";
  if (/quarter/.test(s) || /\b(25|twenty ?five) ?cents?\b/.test(s)) return "quarter";
  if (/\bdime\b/.test(s) || /\b(10|ten) ?cents?\b/.test(s)) return "dime";
  if (/nickel/.test(s) || /\b(5|five) ?cents?\b/.test(s)) return "nickel";
  if (/dollar/.test(s) || /\bsba\b/.test(s)) return "dollar";
  if (/\b(1|one) ?cent\b/.test(s) || /penny|penn?ies/.test(s) || /\bcents?\b/.test(s)) {
    return "cent";
  }
  return null;
}

export function formatDenomination(d: CanonicalDenomination): string {
  switch (d) {
    case "cent":
      return "1 cent";
    case "nickel":
      return "5 cents (nickel)";
    case "dime":
      return "10 cents (dime)";
    case "quarter":
      return "25 cents (quarter)";
    case "half_dollar":
      return "50 cents (half dollar)";
    case "dollar":
      return "1 dollar";
    case "half_dime":
      return "half dime";
  }
}

/**
 * Mint marks: "D" -> "D", "none visible" -> "", unreadable/unknown -> null.
 * "" means "observed: no mint mark" (Philadelphia on most classic US coinage);
 * null means "not observed / can't tell". Rules treat those differently.
 */
export function normalizeMintMark(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const s = raw.trim().toUpperCase().replace(/\./g, "");
  if (s === "") return "";
  if (/^(NONE|NO MINT ?MARK|ABSENT|PLAIN)$/.test(s)) return "";
  if (/^(UNKNOWN|UNREADABLE|ILLEGIBLE|\?+|N\/A)$/.test(s)) return null;
  if (/^(P|D|S|W|CC|O|C|M)$/.test(s)) return s;
  // Something was read but it isn't a known US mint mark; keep it verbatim so
  // it can still fail loudly in the UI rather than silently matching nothing.
  return s;
}

export const MINT_CITY_BY_MARK: Record<string, string> = {
  P: "Philadelphia",
  D: "Denver",
  S: "San Francisco",
  W: "West Point",
  CC: "Carson City",
  O: "New Orleans",
  C: "Charlotte",
  "": "Philadelphia",
};

/** Uppercase, strip punctuation, collapse whitespace — for legend comparison. */
export function normalizeLegend(s: string): string {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set([
  "THE", "OF", "AND", "A", "AN", "IN", "ON", "WITH", "FACING",
  "LEFT", "RIGHT", "PORTRAIT", "BUST", "HEAD",
]);

/** Meaningful comparison tokens (length >= minLen, stopwords removed). */
export function tokens(s: string, minLen = 4): string[] {
  return normalizeLegend(s)
    .split(" ")
    .filter((t) => t.length >= minLen && !STOPWORDS.has(t));
}
