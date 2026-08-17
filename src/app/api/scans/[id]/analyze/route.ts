import { NextResponse } from "next/server";
import { analyzeScan, PipelineError } from "@/pipeline/analyze";

export const runtime = "nodejs";
export const maxDuration = 120; // vision + catalog calls take a while

/** POST /api/scans/:id/analyze — run the whole pipeline on this scan. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const detail = await analyzeScan(id);
    return NextResponse.json(detail);
  } catch (err) {
    if (err instanceof PipelineError) {
      return NextResponse.json({ error: err.message }, { status: err.httpStatus });
    }
    const message = err instanceof Error ? err.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
