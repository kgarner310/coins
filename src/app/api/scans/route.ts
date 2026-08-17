import { NextResponse } from "next/server";
import { createScan, listScans } from "@/lib/repo";

export const runtime = "nodejs";

/** POST /api/scans — start a new scan session for one coin. */
export async function POST() {
  const scan = await createScan();
  return NextResponse.json({ id: scan.id, status: scan.status }, { status: 201 });
}

/** GET /api/scans — recent scans, newest first (the pile you just went through). */
export async function GET() {
  const scans = await listScans(30);
  return NextResponse.json({
    scans: scans.map((s) => ({
      id: s.id,
      status: s.status,
      triageLevel: s.triage_level,
      triageScore: s.triage_score,
      createdAt: s.created_at,
    })),
  });
}
