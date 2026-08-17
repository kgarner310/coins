import { query, queryOne } from "@/lib/db";
import type { CoinObservation } from "@/pipeline/schema";
import type { RankedCandidate } from "@/pipeline/rank";
import type { RarityRule, RuleHit, RuleType, Severity } from "@/pipeline/rules";
import type { CanonicalDenomination } from "@/pipeline/normalize";
import type { TriageResult } from "@/pipeline/triage";

/** Data access for the pipeline and API routes. All SQL lives here. */

export interface ScanRow {
  id: string;
  user_id: string | null;
  status: string;
  error: string | null;
  final_identification_id: string | null;
  triage_level: string | null;
  triage_score: number | null;
  triage_json: TriageResult | { rescan_instruction: string | null } | null;
  created_at: string;
  updated_at: string;
}

export interface ScanImageRow {
  id: string;
  scan_id: string;
  side: string;
  storage_path: string;
  content_type: string;
  width: number | null;
  height: number | null;
  quality_score: number | null;
}

export async function createScan(userId: string | null = null): Promise<ScanRow> {
  const row = await queryOne<ScanRow>(
    `INSERT INTO scans (user_id) VALUES ($1) RETURNING *`,
    [userId],
  );
  return row!;
}

export async function getScan(id: string): Promise<ScanRow | null> {
  return queryOne<ScanRow>(`SELECT * FROM scans WHERE id = $1`, [id]);
}

export async function listScans(limit = 20): Promise<ScanRow[]> {
  return query<ScanRow>(`SELECT * FROM scans ORDER BY created_at DESC LIMIT $1`, [limit]);
}

export async function updateScanStatus(id: string, status: string, error: string | null = null): Promise<void> {
  await query(`UPDATE scans SET status = $2, error = $3, updated_at = now() WHERE id = $1`, [id, status, error]);
}

export async function setScanTriage(
  id: string,
  status: string,
  triage: { level: string | null; score: number | null; payload: unknown },
  finalIdentificationId: string | null,
): Promise<void> {
  await query(
    `UPDATE scans
       SET status = $2, triage_level = $3, triage_score = $4, triage_json = $5,
           final_identification_id = $6, error = NULL, updated_at = now()
     WHERE id = $1`,
    [id, status, triage.level, triage.score, JSON.stringify(triage.payload), finalIdentificationId],
  );
}

export async function upsertScanImage(image: {
  scanId: string;
  side: string;
  storagePath: string;
  contentType: string;
  width: number | null;
  height: number | null;
  qualityScore: number | null;
}): Promise<ScanImageRow> {
  const row = await queryOne<ScanImageRow>(
    `INSERT INTO scan_images (scan_id, side, storage_path, content_type, width, height, quality_score)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (scan_id, side) DO UPDATE
       SET storage_path = EXCLUDED.storage_path,
           content_type = EXCLUDED.content_type,
           width = EXCLUDED.width,
           height = EXCLUDED.height,
           quality_score = EXCLUDED.quality_score
     RETURNING *`,
    [image.scanId, image.side, image.storagePath, image.contentType, image.width, image.height, image.qualityScore],
  );
  return row!;
}

export async function getScanImages(scanId: string): Promise<ScanImageRow[]> {
  return query<ScanImageRow>(`SELECT * FROM scan_images WHERE scan_id = $1 ORDER BY side`, [scanId]);
}

/** Clear derived artifacts so a scan can be re-analyzed idempotently. */
export async function deleteAnalysisArtifacts(scanId: string): Promise<void> {
  await query(`UPDATE scans SET final_identification_id = NULL WHERE id = $1`, [scanId]);
  await query(`DELETE FROM rule_hits WHERE scan_id = $1`, [scanId]);
  await query(`DELETE FROM valuations WHERE scan_id = $1`, [scanId]);
  await query(`DELETE FROM catalog_candidates WHERE scan_id = $1`, [scanId]);
  await query(`DELETE FROM identifications WHERE scan_id = $1`, [scanId]);
  await query(`DELETE FROM observations WHERE scan_id = $1`, [scanId]);
}

export async function insertObservation(scanId: string, observation: CoinObservation): Promise<string> {
  const obs = observation.observations;
  const row = await queryOne<{ id: string }>(
    `INSERT INTO observations
       (scan_id, country, denomination, year, mint_mark, metal_appearance,
        obverse_text, reverse_text, possible_anomalies, ai_confidence, raw_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      scanId, obs.country, obs.denomination, obs.year, obs.mint_mark, obs.metal_appearance,
      obs.obverse_text, obs.reverse_text, observation.possible_anomalies,
      observation.identification_confidence, JSON.stringify(observation),
    ],
  );
  return row!.id;
}

export async function insertCandidates(scanId: string, candidates: RankedCandidate[]): Promise<void> {
  for (const [index, c] of candidates.entries()) {
    await query(
      `INSERT INTO catalog_candidates
         (scan_id, source, source_id, candidate_name, match_score, match_band, rank, breakdown_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [scanId, c.source, c.sourceId, c.name, c.score, c.band, index + 1, JSON.stringify(c.breakdown)],
    );
  }
}

export async function insertIdentification(ident: {
  scanId: string;
  country: string | null;
  denomination: string | null;
  year: number | null;
  mintMark: string | null;
  variety: string | null;
  numistaId: string | null;
  pcgsNumber: string | null;
  confidence: number | null;
  matchBand: string;
}): Promise<string> {
  const row = await queryOne<{ id: string }>(
    `INSERT INTO identifications
       (scan_id, country, denomination, year, mint_mark, variety, numista_id, pcgs_number, confidence, match_band)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [
      ident.scanId, ident.country, ident.denomination, ident.year, ident.mintMark,
      ident.variety, ident.numistaId, ident.pcgsNumber, ident.confidence, ident.matchBand,
    ],
  );
  return row!.id;
}

export async function confirmIdentification(id: string): Promise<void> {
  await query(`UPDATE identifications SET confirmed_by_user = TRUE WHERE id = $1`, [id]);
}

interface RarityRuleRow {
  id: number;
  country: string;
  denomination: string;
  year_start: number | null;
  year_end: number | null;
  mint_mark: string | null;
  required_metal_appearance: string[] | null;
  rule_type: string;
  rule_name: string;
  severity: number;
  instructions: string;
  reference_source: string | null;
}

export async function loadEnabledRules(): Promise<RarityRule[]> {
  const rows = await query<RarityRuleRow>(`SELECT * FROM rarity_rules WHERE enabled = TRUE`);
  return rows.map((r) => ({
    id: r.id,
    country: r.country,
    denomination: r.denomination as CanonicalDenomination,
    yearStart: r.year_start,
    yearEnd: r.year_end,
    mintMark: r.mint_mark,
    requiredMetalAppearance: r.required_metal_appearance,
    ruleType: r.rule_type as RuleType,
    ruleName: r.rule_name,
    severity: r.severity as Severity,
    instructions: r.instructions,
    referenceSource: r.reference_source ?? undefined,
  }));
}

export async function insertRuleHits(scanId: string, hits: RuleHit[]): Promise<void> {
  for (const hit of hits) {
    if (hit.rule.id === undefined) continue; // in-memory rules can't be referenced
    await query(
      `INSERT INTO rule_hits (scan_id, rule_id, confidence, reason) VALUES ($1, $2, $3, $4)`,
      [scanId, hit.rule.id, hit.confidence, hit.reason],
    );
  }
}

export async function insertValuation(v: {
  scanId: string;
  source: string;
  gradeLow: number | null;
  gradeHigh: number | null;
  valueLow: number | null;
  valueHigh: number | null;
  currency: string;
}): Promise<void> {
  await query(
    `INSERT INTO valuations (scan_id, source, grade_low, grade_high, value_low, value_high, currency)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [v.scanId, v.source, v.gradeLow, v.gradeHigh, v.valueLow, v.valueHigh, v.currency],
  );
}

export async function insertFeedback(f: {
  scanId: string;
  verdict: string;
  correctIdentification: string | null;
  correctYear: number | null;
  correctMintMark: string | null;
  notes: string | null;
}): Promise<void> {
  await query(
    `INSERT INTO feedback (scan_id, verdict, correct_identification, correct_year, correct_mint_mark, notes)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [f.scanId, f.verdict, f.correctIdentification, f.correctYear, f.correctMintMark, f.notes],
  );
}

/** Everything the result screen needs, in one shape. */
export async function getScanDetail(scanId: string) {
  const scan = await getScan(scanId);
  if (!scan) return null;
  const [images, observations, candidates, identifications, ruleHits, valuations, feedback] =
    await Promise.all([
      getScanImages(scanId),
      query(`SELECT * FROM observations WHERE scan_id = $1 ORDER BY created_at DESC LIMIT 1`, [scanId]),
      query(
        `SELECT * FROM catalog_candidates WHERE scan_id = $1 ORDER BY rank ASC LIMIT 5`,
        [scanId],
      ),
      query(`SELECT * FROM identifications WHERE scan_id = $1 ORDER BY created_at DESC LIMIT 1`, [scanId]),
      query(
        `SELECT h.*, r.rule_name, r.rule_type, r.severity, r.instructions, r.reference_source
           FROM rule_hits h JOIN rarity_rules r ON r.id = h.rule_id
          WHERE h.scan_id = $1
          ORDER BY r.severity DESC, h.confidence DESC`,
        [scanId],
      ),
      query(`SELECT * FROM valuations WHERE scan_id = $1 ORDER BY retrieved_at DESC`, [scanId]),
      query(`SELECT * FROM feedback WHERE scan_id = $1 ORDER BY created_at DESC LIMIT 1`, [scanId]),
    ]);
  return {
    scan,
    images: images.map((i) => ({ side: i.side, width: i.width, height: i.height, url: `/api/scans/${scanId}/images/${i.side}` })),
    observation: observations[0] ?? null,
    candidates,
    identification: identifications[0] ?? null,
    ruleHits,
    valuations,
    feedback: feedback[0] ?? null,
  };
}

export type ScanDetail = NonNullable<Awaited<ReturnType<typeof getScanDetail>>>;
