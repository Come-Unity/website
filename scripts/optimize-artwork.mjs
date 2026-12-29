import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { XMLParser } from "fast-xml-parser";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "images", "episodes");
const rssUrl = "https://anchor.fm/s/e9c0b7d4/podcast/rss";
const slugMap = JSON.parse(await readFile(path.join(root, "src/data/episode-slugs.json"), "utf8"));

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function readGuid(guid) {
  if (!guid) return "";
  if (typeof guid === "string") return guid.trim();
  return String(guid["#text"] ?? "").trim();
}

const response = await fetch(rssUrl, {
  headers: { Accept: "application/rss+xml, application/xml, text/xml" },
});
if (!response.ok) {
  throw new Error(`Could not fetch the RSS feed for artwork (${response.status}).`);
}

const xml = await response.text();
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name) => name === "item",
});
const items = parser.parse(xml)?.rss?.channel?.item ?? [];
if (!items.length) {
  throw new Error("RSS feed contained no episodes while preparing artwork.");
}

await mkdir(outDir, { recursive: true });
const used = new Set();

for (const item of items) {
  const guid = readGuid(item.guid);
  const title = String(item.title ?? "episode");
  const mapped = slugMap[guid];
  const base = mapped || `${slugify(title) || "episode"}-${guid.slice(0, 8)}`;
  let slug = base;
  let i = 2;
  while (used.has(slug)) slug = `${base}-${i++}`;
  used.add(slug);

  const artwork = item["itunes:image"]?.["@_href"];
  if (!artwork) {
    throw new Error(`Episode "${title}" is missing artwork.`);
  }

  const imageResponse = await fetch(artwork);
  if (!imageResponse.ok) {
    throw new Error(`Could not download artwork for "${title}" (${imageResponse.status}).`);
  }

  const buffer = Buffer.from(await imageResponse.arrayBuffer());
  const output = path.join(outDir, `${slug}.webp`);
  await sharp(buffer)
    .resize(800, 800, { fit: "cover" })
    .webp({ quality: 74, effort: 5 })
    .toFile(output);
  console.log(`Wrote ${path.relative(root, output)}`);
}
