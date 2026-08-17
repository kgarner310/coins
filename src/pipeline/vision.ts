import OpenAI from "openai";
import { env } from "@/lib/env";
import {
  CoinObservationSchema,
  coinObservationJsonSchema,
  VISION_PROMPT,
  type CoinObservation,
} from "@/pipeline/schema";
import fixture1972d from "@/fixtures/vision-1972d-cent.json";
import fixture1955 from "@/fixtures/vision-1955-cent.json";

/**
 * vision.extract — the OBSERVE stage.
 *
 * One Responses API call with both photographs at high detail (mint marks and
 * date digits are exactly the "small text" case high-detail input exists for),
 * forced into the CoinObservation schema via strict structured outputs. The
 * model never returns a grade, a value, or a rarity claim — the schema has no
 * fields for them.
 */

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!env.openaiApiKey) {
    throw new Error("OPENAI_API_KEY is not set. Set it in .env.local, or set DEMO_MODE=1 to run on fixtures.");
  }
  client ??= new OpenAI({ apiKey: env.openaiApiKey });
  return client;
}

/** Deterministic per-scan fixture pick so DEMO_MODE exercises both triage paths. */
function demoObservation(seed: string): CoinObservation {
  const last = seed.replace(/[^0-9a-f]/gi, "").slice(-1) || "0";
  const fixture = parseInt(last, 16) % 2 === 0 ? fixture1972d : fixture1955;
  return CoinObservationSchema.parse(fixture);
}

export async function extract(
  images: { obverse: string; reverse: string },
  opts: { seed?: string } = {},
): Promise<CoinObservation> {
  if (env.demoMode) return demoObservation(opts.seed ?? "");

  const response = await getClient().responses.create({
    model: env.openaiVisionModel,
    instructions: VISION_PROMPT,
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: "Photograph 1 is the OBVERSE (front). Photograph 2 is the REVERSE (back). Both show the same single coin.",
          },
          { type: "input_image", image_url: images.obverse, detail: "high" },
          { type: "input_image", image_url: images.reverse, detail: "high" },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "coin_observation",
        strict: true,
        schema: coinObservationJsonSchema as Record<string, unknown>,
      },
    },
  });

  const text = response.output_text;
  if (!text) {
    const detail = response.incomplete_details?.reason ?? response.error?.message ?? "empty output";
    throw new Error(`Vision model returned no structured output (${detail}).`);
  }

  try {
    return CoinObservationSchema.parse(JSON.parse(text));
  } catch (err) {
    throw new Error(
      `Vision output failed schema validation: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
