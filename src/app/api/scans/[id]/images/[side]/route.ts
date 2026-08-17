import { NextResponse } from "next/server";
import { getScanImages } from "@/lib/repo";
import { mimeForStoragePath, readImage } from "@/lib/storage";

export const runtime = "nodejs";

/** GET /api/scans/:id/images/:side — serve a stored photo back to the UI. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; side: string }> },
) {
  const { id, side } = await params;
  const images = await getScanImages(id).catch(() => []);
  const image = images.find((i) => i.side === side);
  if (!image) return NextResponse.json({ error: "Image not found" }, { status: 404 });

  const bytes = await readImage(image.storage_path).catch(() => null);
  if (!bytes) return NextResponse.json({ error: "Image file missing" }, { status: 404 });

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mimeForStoragePath(image.storage_path),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
