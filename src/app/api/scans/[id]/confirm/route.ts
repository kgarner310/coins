import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmIdentification, getScan, getScanDetail, insertFeedback } from "@/lib/repo";

export const runtime = "nodejs";

const ConfirmBody = z.object({
  verdict: z.enum(["correct", "wrong_year", "wrong_mint_mark", "wrong_coin"]),
  correctIdentification: z.string().max(200).nullish(),
  correctYear: z.number().int().min(1600).max(2100).nullish(),
  correctMintMark: z.string().max(4).nullish(),
  notes: z.string().max(2000).nullish(),
});

/**
 * POST /api/scans/:id/confirm — the user tells us whether we got it right.
 * Every correction lands in the feedback table: free eval data for later.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scan = await getScan(id);
  if (!scan) return NextResponse.json({ error: "Scan not found" }, { status: 404 });

  const parsed = ConfirmBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid body", details: parsed.error.issues },
      { status: 400 },
    );
  }
  const body = parsed.data;

  await insertFeedback({
    scanId: id,
    verdict: body.verdict,
    correctIdentification: body.correctIdentification ?? null,
    correctYear: body.correctYear ?? null,
    correctMintMark: body.correctMintMark ?? null,
    notes: body.notes ?? null,
  });

  if (body.verdict === "correct" && scan.final_identification_id) {
    await confirmIdentification(scan.final_identification_id);
  }

  return NextResponse.json({ ok: true, detail: await getScanDetail(id) });
}
