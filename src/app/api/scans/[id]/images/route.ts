import { NextResponse } from "next/server";
import { imageSize } from "image-size";
import { getScan, upsertScanImage } from "@/lib/repo";
import { extensionForMime, saveImage } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;
const MIN_DIMENSION = 400; // below this, mint marks are hopeless — reject early
const GOOD_DIMENSION = 1200; // at or above this, full quality score

const SIDES = new Set(["obverse", "reverse", "edge"]);

/**
 * POST /api/scans/:id/images — multipart upload of one side.
 * Fields: side = obverse | reverse | edge, file = the photo.
 *
 * A cheap resolution check runs here so obviously-unusable photos bounce
 * before anyone spends a vision call on them.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scan = await getScan(id);
  if (!scan) return NextResponse.json({ error: "Scan not found" }, { status: 404 });

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });

  const side = String(form.get("side") ?? "");
  if (!SIDES.has(side)) {
    return NextResponse.json({ error: "side must be obverse, reverse, or edge" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file field is required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Image exceeds 15 MB" }, { status: 413 });
  }
  if (!extensionForMime(file.type)) {
    return NextResponse.json(
      { error: `Unsupported image type "${file.type}" — use JPEG, PNG, WebP, or HEIC` },
      { status: 415 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  let width: number | null = null;
  let height: number | null = null;
  try {
    const dims = imageSize(bytes);
    width = dims.width ?? null;
    height = dims.height ?? null;
  } catch {
    // HEIC and some phone formats aren't probeable; accept without dimensions.
  }

  const minDim = width !== null && height !== null ? Math.min(width, height) : null;
  if (minDim !== null && minDim < MIN_DIMENSION) {
    return NextResponse.json(
      {
        error: `Photo is only ${width}×${height}px — too small to read a mint mark. Retake closer, filling the frame with the coin.`,
        needsRescan: true,
      },
      { status: 422 },
    );
  }
  const qualityScore = minDim === null ? null : Math.min(1, minDim / GOOD_DIMENSION);

  const storagePath = await saveImage(id, side, bytes, file.type);
  const image = await upsertScanImage({
    scanId: id,
    side,
    storagePath,
    contentType: file.type,
    width,
    height,
    qualityScore,
  });

  return NextResponse.json({
    side: image.side,
    width: image.width,
    height: image.height,
    qualityScore: image.quality_score,
    warning:
      qualityScore !== null && qualityScore < 0.5
        ? "Low resolution — fine details like doubling may not be readable."
        : null,
  });
}
