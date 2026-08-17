import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";

/**
 * Generates the PWA icons (a copper coin on the app's dark ground) as PNGs
 * with zero image dependencies — raw RGBA pixels, hand-rolled PNG chunks.
 * Run once (`tsx scripts/generate-icons.ts`); outputs are committed.
 */

function crc32(buf: Buffer): number {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width: number, height: number, rgba: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

type RGB = [number, number, number];
const BG: RGB = [20, 16, 10]; // --bg
const COPPER_HI: RGB = [240, 178, 100];
const COPPER: RGB = [217, 143, 67];
const COPPER_DEEP: RGB = [138, 84, 32];

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function drawIcon(size: number): Buffer {
  const px = Buffer.alloc(size * size * 4);
  const c = size / 2;
  const coinR = size * 0.38;
  const lightX = c - coinR * 0.4;
  const lightY = c - coinR * 0.45;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.hypot(dx, dy);
      let color: RGB = BG;

      if (d <= coinR) {
        // radial sheen from an upper-left light
        const ld = Math.hypot(x - lightX, y - lightY) / (coinR * 1.9);
        color = ld < 0.35 ? mix(COPPER_HI, COPPER, ld / 0.35) : mix(COPPER, COPPER_DEEP, Math.min(1, (ld - 0.35) / 0.65));
        // reeded edge: alternating notches around the rim
        if (d > coinR * 0.94) {
          const notch = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 72) % 2 === 0;
          color = notch ? mix(color, COPPER_DEEP, 0.55) : color;
        }
        // inner rim ring, like a struck border
        if (d > coinR * 0.78 && d < coinR * 0.84) color = mix(color, COPPER_DEEP, 0.35);
        // center dot — the "hold this one" mark
        if (d < coinR * 0.1) color = mix(color, COPPER_HI, 0.6);
      } else if (d <= coinR + size * 0.012) {
        // soft edge against the ground
        const t = (d - coinR) / (size * 0.012);
        color = mix(COPPER_DEEP, BG, t);
      }

      const i = (y * size + x) * 4;
      px[i] = Math.round(color[0]);
      px[i + 1] = Math.round(color[1]);
      px[i + 2] = Math.round(color[2]);
      px[i + 3] = 255;
    }
  }
  return encodePng(size, size, px);
}

async function main() {
  const dir = path.resolve(process.cwd(), "public/icons");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "icon-192.png"), drawIcon(192));
  await writeFile(path.join(dir, "icon-512.png"), drawIcon(512));
  await writeFile(path.join(dir, "apple-touch-icon.png"), drawIcon(180));
  console.log("icons written to public/icons/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
