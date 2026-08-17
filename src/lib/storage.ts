import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

/**
 * Local-filesystem image storage. The interface is deliberately tiny so this
 * can be swapped for Supabase Storage / S3 later: everything else only sees
 * opaque relative paths persisted on scan_images.storage_path.
 */

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export function extensionForMime(mime: string): string | null {
  return EXT_BY_MIME[mime.toLowerCase()] ?? null;
}

function root(): string {
  return path.resolve(process.cwd(), env.storageDir);
}

export async function saveImage(
  scanId: string,
  side: string,
  bytes: Buffer,
  contentType: string,
): Promise<string> {
  const ext = extensionForMime(contentType) ?? "bin";
  const relative = path.join(scanId, `${side}.${ext}`);
  const absolute = path.join(root(), relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, bytes);
  return relative;
}

export async function readImage(relativePath: string): Promise<Buffer> {
  // Contain reads to the storage root even if a stored path is ever malformed.
  const absolute = path.resolve(root(), relativePath);
  if (!absolute.startsWith(root() + path.sep)) {
    throw new Error(`Refusing to read outside storage root: ${relativePath}`);
  }
  return readFile(absolute);
}

export function mimeForStoragePath(relativePath: string): string {
  const ext = path.extname(relativePath).slice(1).toLowerCase();
  const entry = Object.entries(EXT_BY_MIME).find(([, e]) => e === ext);
  return entry?.[0] ?? "application/octet-stream";
}

export function toDataUrl(bytes: Buffer, contentType: string): string {
  return `data:${contentType};base64,${bytes.toString("base64")}`;
}
