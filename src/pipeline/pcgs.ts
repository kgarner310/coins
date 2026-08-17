import { env } from "@/lib/env";

/**
 * pcgs.enrich — optional U.S. enrichment, deliberately last in the pipeline.
 *
 * The PCGS Public API looks up by cert number / barcode / PCGS number+grade —
 * it is not an identification service. So enrichment only runs once a scan
 * already carries a PCGS number (V1 has no automatic Numista→PCGS mapping;
 * the column exists so mappings can be added by hand or by later tooling).
 *
 * With no grade determined, we bracket "circulated" with VG8..XF45 price
 * guide values and label it exactly that — a range, never an appraisal.
 * Public API budget is ~1,000 calls/day.
 */

const PCGS_BASE = "https://api.pcgs.com/publicapi";
const GRADE_LOW = 8; // VG8
const GRADE_HIGH = 45; // XF45

export type PcgsEnrichment =
  | { status: "skipped"; reason: string }
  | {
      status: "ok";
      source: "pcgs";
      pcgsNumber: string;
      name: string | null;
      gradeLow: number;
      gradeHigh: number;
      valueLow: number | null;
      valueHigh: number | null;
      currency: "USD";
    };

export function isConfigured(): boolean {
  return Boolean(env.pcgsApiToken);
}

interface PcgsCoinFacts {
  PCGSNo?: string;
  Name?: string;
  PriceGuideValue?: number;
  [key: string]: unknown;
}

async function coinFactsByNumber(pcgsNumber: string, grade: number): Promise<PcgsCoinFacts | null> {
  const url = new URL(`${PCGS_BASE}/coindetail/GetCoinFactsByPCGSNo`);
  url.searchParams.set("PCGSNo", pcgsNumber);
  url.searchParams.set("GradeNo", String(grade));
  url.searchParams.set("PlusGrade", "false");
  const res = await fetch(url, {
    headers: { Authorization: `bearer ${env.pcgsApiToken}` },
  });
  if (!res.ok) {
    throw new Error(`PCGS GetCoinFactsByPCGSNo failed: HTTP ${res.status}`);
  }
  return (await res.json()) as PcgsCoinFacts;
}

export async function enrich(pcgsNumber: string | null): Promise<PcgsEnrichment> {
  if (!isConfigured()) return { status: "skipped", reason: "PCGS_API_TOKEN not set" };
  if (!pcgsNumber) {
    return { status: "skipped", reason: "no PCGS number mapped for this identification yet" };
  }

  const [low, high] = await Promise.all([
    coinFactsByNumber(pcgsNumber, GRADE_LOW),
    coinFactsByNumber(pcgsNumber, GRADE_HIGH),
  ]);

  return {
    status: "ok",
    source: "pcgs",
    pcgsNumber,
    name: low?.Name ?? high?.Name ?? null,
    gradeLow: GRADE_LOW,
    gradeHigh: GRADE_HIGH,
    valueLow: typeof low?.PriceGuideValue === "number" ? low.PriceGuideValue : null,
    valueHigh: typeof high?.PriceGuideValue === "number" ? high.PriceGuideValue : null,
    currency: "USD",
  };
}
