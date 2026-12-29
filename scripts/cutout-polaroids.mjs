import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const images = path.join(root, "public", "images");

const files = [
  "host-ben-williams-polaroid.png",
  "host-carey-bailey-polaroid.png",
  "host-zybrena-porter-polaroid.png",
];

function distance(data, index, color) {
  const dr = data[index] - color[0];
  const dg = data[index + 1] - color[1];
  const db = data[index + 2] - color[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

for (const file of files) {
  const input = path.join(images, file);
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const color = [data[0], data[1], data[2]];
  const visited = new Uint8Array(width * height);
  const stack = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];

  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const pixel = y * width + x;
    if (visited[pixel]) continue;
    visited[pixel] = 1;
    const index = pixel * 4;
    if (distance(data, index, color) > 38) continue;
    data[index + 3] = 0;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pixel = y * width + x;
      const index = pixel * 4;
      if (data[index + 3] === 0) continue;
      const touchesClear =
        data[((y - 1) * width + x) * 4 + 3] === 0 ||
        data[((y + 1) * width + x) * 4 + 3] === 0 ||
        data[(y * width + x - 1) * 4 + 3] === 0 ||
        data[(y * width + x + 1) * 4 + 3] === 0;
      if (touchesClear && distance(data, index, color) < 62) {
        data[index + 3] = 0;
      }
    }
  }

  const output = path.join(images, file.replace(".png", "-cutout.webp"));
  await sharp(data, { raw: { width, height, channels: 4 } })
    .resize({ width: 640, withoutEnlargement: true })
    .webp({ quality: 76, alphaQuality: 80, effort: 5 })
    .toFile(output);
  console.log(`Wrote ${path.relative(root, output)}`);
}
