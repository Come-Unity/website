import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const images = path.join(root, "public", "images");
const outFile = path.join(images, "og-default.png");

const width = 1200;
const height = 630;

const gradient = Buffer.from(`
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4d362c"/>
      <stop offset="100%" stop-color="#6b2330"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
</svg>
`);

const tagline = Buffer.from(`
<svg width="640" height="180" xmlns="http://www.w3.org/2000/svg">
  <text x="0" y="48" fill="#f8f5f2" font-family="Liberation Sans, Noto Sans, sans-serif" font-size="32">
    Building community in the
  </text>
  <text x="0" y="96" fill="#f8f5f2" font-family="Liberation Sans, Noto Sans, sans-serif" font-size="32">
    Arizona East Valley.
  </text>
  <rect x="0" y="124" width="120" height="4" rx="2" fill="#d8a26e"/>
</svg>
`);

await mkdir(images, { recursive: true });

const logo = await sharp(path.join(images, "logo-gradient.png"))
  .resize(340, 340)
  .png()
  .toBuffer();

const wordmark = await sharp(path.join(images, "logo-wordmark-white.png"))
  .resize(420, 194, { fit: "inside" })
  .png()
  .toBuffer();

await sharp(gradient)
  .composite([
    { input: logo, left: 78, top: 145 },
    { input: wordmark, left: 470, top: 168 },
    { input: tagline, left: 478, top: 372 },
  ])
  .png()
  .toFile(outFile);

console.log(`Wrote ${path.relative(root, outFile)}`);
