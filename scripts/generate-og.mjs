import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const images = path.join(root, "public", "images");
const source = path.join(images, "social-share-og-1200x630.jpg");
const outFile = path.join(images, "og-default.jpg");

await mkdir(images, { recursive: true });
await copyFile(source, outFile);
console.log(`Wrote ${path.relative(root, outFile)}`);
