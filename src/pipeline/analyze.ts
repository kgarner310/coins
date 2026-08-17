import * as vision from "@/pipeline/vision";
import * as numista from "@/pipeline/numista";
import * as candidates from "@/pipeline/rank";
import * as rules from "@/pipeline/rules";
import * as pcgs from "@/pipeline/pcgs";
import * as triage from "@/pipeline/triage";
import { buildQueries } from "@/pipeline/queries";
import { normalizeCountry, normalizeDenomination, formatDenomination } from "@/pipeline/normalize";
import { flags } from "@/lib/env";
import { readImage, mimeForStoragePath, toDataUrl } from "@/lib/storage";
import * as repo from "@/lib/repo";
import type { NumistaSearchType } from "@/pipeline/numista";
import type { IdentificationBand } from "@/pipeline/triage";

/**
 * The whole pipeline, one scan at a time:
 *
 *   images → vision.extract → numista.search → candidates.rank
 *          → rules.evaluate → pcgs.enrich → triage.calculate
 *
 * Each stage degrades explicitly: no Numista key still evaluates rules on the
 * raw observations; PCGS only runs when a PCGS number is already mapped.
 */

export class PipelineError extends Error {
  constructor(message: string, readonly httpStatus: number = 500) {
    super(message);
    this.name = "PipelineError";
  }
}

function combinedConfidence(visionConfidence: number, topScore: number | null): number {
  const catalogFactor = topScore === null ? 0.6 : topScore / 100;
  return Math.round(visionConfidence * catalogFactor * 100) / 100;
}

export async function analyzeScan(scanId: string): Promise<repo.ScanDetail> {
  const scan = await repo.getScan(scanId);
  if (!scan) throw new PipelineError(`Scan ${scanId} not found`, 404);

  const images = await repo.getScanImages(scanId);
  const obverse = images.find((i) => i.side === "obverse");
  const reverse = images.find((i) => i.side === "reverse");
  if (!obverse || !reverse) {
    throw new PipelineError("Upload both obverse and reverse photos before analyzing.", 400);
  }
  if (!flags.hasVision) {
    throw new PipelineError(
      "OPENAI_API_KEY is not configured. Set it in .env.local, or set DEMO_MODE=1 to run on fixtures.",
      503,
    );
  }

  await repo.updateScanStatus(scanId, "analyzing");
  await repo.deleteAnalysisArtifacts(scanId);

  try {
    // 1. OBSERVE — one vision call, both sides, high detail.
    const [obverseBytes, reverseBytes] = await Promise.all([
      readImage(obverse.storage_path),
      readImage(reverse.storage_path),
    ]);
    const observation = await vision.extract(
      {
        obverse: toDataUrl(obverseBytes, mimeForStoragePath(obverse.storage_path)),
        reverse: toDataUrl(reverseBytes, mimeForStoragePath(reverse.storage_path)),
      },
      { seed: scanId },
    );
    await repo.insertObservation(scanId, observation);

    // 2. Quality gate — the model asked for a better photo; stop early.
    if (observation.needs_rescan) {
      await repo.setScanTriage(
        scanId,
        "needs_rescan",
        { level: null, score: null, payload: { rescan_instruction: observation.rescan_instruction } },
        null,
      );
      return (await repo.getScanDetail(scanId))!;
    }

    const obs = observation.observations;

    // 3. IDENTIFY — 3-5 cheap text queries against Numista, then score every
    //    result ourselves instead of trusting catalog ordering.
    let ranked: candidates.RankedCandidate[] = [];
    let catalogAvailable = numista.isConfigured();
    if (catalogAvailable) {
      const merged = new Map<number, NumistaSearchType>();
      const issuer = normalizeCountry(obs.country) === "US" ? "united-states" : undefined;
      let anyQuerySucceeded = false;
      for (const q of buildQueries(obs)) {
        try {
          for (const t of await numista.search(q, { issuer })) merged.set(t.id, t);
          anyQuerySucceeded = true;
        } catch (err) {
          console.warn(`numista.search("${q}") failed:`, err instanceof Error ? err.message : err);
        }
      }
      if (!anyQuerySucceeded) {
        catalogAvailable = false; // degrade to observation-only rather than fail
      } else {
        ranked = await candidates.rank(obs, [...merged.values()], numista.getTypeSafe);
        await repo.insertCandidates(scanId, ranked.slice(0, 8));
      }
    }

    const top = ranked.length > 0 && ranked[0].score >= 50 ? ranked[0] : null;
    const band: IdentificationBand = top ? top.band : catalogAvailable ? "no_match" : "observation_only";

    const denom = normalizeDenomination(obs.denomination);
    const identificationId = await repo.insertIdentification({
      scanId,
      country: normalizeCountry(obs.country),
      denomination: denom ? formatDenomination(denom) : obs.denomination,
      year: obs.year,
      mintMark: obs.mint_mark,
      variety: null, // varieties are a rules-engine concern in V1, not a claim
      numistaId: top?.sourceId ?? null,
      pcgsNumber: null, // no automatic Numista→PCGS mapping yet
      confidence: combinedConfidence(observation.identification_confidence, top?.score ?? null),
      matchBand: band,
    });

    // 4. TRIAGE inputs — the deterministic rarity rules.
    const ruleSet = await repo.loadEnabledRules();
    const hits = rules.evaluate(
      {
        country: obs.country,
        denomination: obs.denomination,
        year: obs.year,
        mintMark: obs.mint_mark,
        metalAppearance: obs.metal_appearance,
        anomalies: observation.possible_anomalies,
      },
      ruleSet,
    );
    await repo.insertRuleHits(scanId, hits);

    // 5. Optional PCGS enrichment (skips itself unless configured AND mapped).
    const enrichment = await pcgs.enrich(null).catch((err) => {
      console.warn("pcgs.enrich failed:", err instanceof Error ? err.message : err);
      return { status: "skipped" as const, reason: "PCGS request failed" };
    });
    if (enrichment.status === "ok") {
      await repo.insertValuation({
        scanId,
        source: enrichment.source,
        gradeLow: enrichment.gradeLow,
        gradeHigh: enrichment.gradeHigh,
        valueLow: enrichment.valueLow,
        valueHigh: enrichment.valueHigh,
        currency: enrichment.currency,
      });
    }

    // 6. The verdict.
    const result = triage.calculate({
      observation,
      topCandidate: top,
      band,
      ruleHits: hits,
      catalogAvailable,
    });
    await repo.setScanTriage(
      scanId,
      "complete",
      { level: result.level, score: result.score, payload: result },
      identificationId,
    );

    return (await repo.getScanDetail(scanId))!;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await repo.updateScanStatus(scanId, "failed", message).catch(() => {});
    throw err instanceof PipelineError ? err : new PipelineError(message, 500);
  }
}
