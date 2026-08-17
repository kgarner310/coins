import { NextResponse } from "next/server";
import { getScanDetail } from "@/lib/repo";

export const runtime = "nodejs";

/** GET /api/scans/:id — everything the result screen needs. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getScanDetail(id).catch(() => null);
  if (!detail) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }
  return NextResponse.json(detail);
}
