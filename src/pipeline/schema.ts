import { z } from "zod";

/**
 * The contract between the vision model and the rest of the pipeline.
 *
 * The model is an evidence clerk, not an appraiser: it reports what is VISIBLE.
 * There is deliberately no grade, no value, and no "rare" flag in this schema —
 * those come from the deterministic rules engine, never from the AI.
 *
 * Every field is required (nullable rather than optional) so the same zod
 * schema converts cleanly to an OpenAI strict structured-output JSON schema.
 */

export const ImageQualityRating = z.enum(["good", "acceptable", "poor"]);

export const CoinObservationSchema = z.strictObject({
  image_quality: z.strictObject({
    obverse: ImageQualityRating,
    reverse: ImageQualityRating,
    glare: z.boolean(),
    blur: z.boolean(),
  }),
  observations: z.strictObject({
    country: z.string().nullable(),
    denomination: z.string().nullable(),
    year: z.number().int().nullable(),
    mint_mark: z.string().nullable(),
    obverse_subject: z.string().nullable(),
    reverse_subject: z.string().nullable(),
    obverse_text: z.array(z.string()),
    reverse_text: z.array(z.string()),
    metal_appearance: z.string().nullable(),
  }),
  possible_anomalies: z.array(z.string()),
  identification_confidence: z.number().min(0).max(1),
  needs_rescan: z.boolean(),
  rescan_instruction: z.string().nullable(),
});

export type CoinObservation = z.infer<typeof CoinObservationSchema>;
export type Observations = CoinObservation["observations"];

export const coinObservationJsonSchema = z.toJSONSchema(CoinObservationSchema);

/**
 * Kept remarkably boring on purpose. We don't want an imaginative coin expert;
 * we want a neurotic evidence clerk.
 */
export const VISION_PROMPT = `You are the visual-observation component of a numismatic coin-identification system.

Your job is to OBSERVE the supplied obverse and reverse coin photographs, not to appraise the coin.

Identify visible characteristics including:

* issuing country or authority
* denomination
* visible date
* mint mark
* readable legends and inscriptions
* major portrait, symbol, building, or design
* apparent metal color
* notable visible features that may distinguish a variety
* obvious abnormalities worth closer inspection

Never invent text, a date, mint mark, variety, error, grade, rarity, or monetary value.

If a date, mint mark, character, or feature cannot be read confidently, return null or unknown.

Distinguish between what is directly visible and what you infer.

Do not assign Sheldon grades or estimate monetary value.

Look especially carefully at:

* date digits
* mint marks
* doubled letters or numbers
* missing or unusual design elements
* obvious off-center strikes
* obvious die rotations only when orientation evidence is available
* unusual planchet/color characteristics

If photographic quality prevents reliable identification, set needs_rescan=true and state exactly what additional photograph is required.

Return only the structured response required by the supplied schema.`;
