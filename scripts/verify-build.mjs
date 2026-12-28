import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

const EXPECTED_SLUGS = [
  "careys-story-teen-violence-hits-home",
  "jessica-nicely-on-child-abuse",
  "kathy-tilques-story",
  "communal-grief-part-2",
  "living-with-grief-part-1",
  "thomas-arbaughs-story",
  "fighting-fiercely-for-profound-connection",
  "sharon-kotsonas-story",
  "seasoned-grace",
  "meet-the-hosts",
  "historical-episode-2-seeking-unity-in-diversity",
  "historical-episode-1-getting-the-conversation-started",
];

const REQUIRED_ASSETS = [
  "media/hero-microphone-loop-1280.mp4",
  "media/hero-microphone-loop-1280.webm",
  "media/faces-collage-loop-1440.mp4",
  "media/faces-collage-loop-1440.webm",
  "images/hero-microphone-still.webp",
  "images/faces-collage-still.webp",
  "images/logo-gradient.webp",
  "images/social-share-og-1200x630.jpg",
  "images/host-ben-williams-photo.webp",
  "images/host-carey-bailey-photo.webp",
  "images/host-zybrena-porter-photo.webp",
  "images/host-ben-williams-polaroid-cutout.webp",
  "images/host-carey-bailey-polaroid-cutout.webp",
  "images/host-zybrena-porter-polaroid-cutout.webp",
];

const failures = [];

function fail(message) {
  failures.push(message);
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

if (!(await exists(dist))) fail("dist/ is missing. Run the production build first.");
if (!(await exists(path.join(dist, "robots.txt")))) fail("robots.txt is missing from dist.");
if (
  !(await exists(path.join(dist, "sitemap-index.xml"))) &&
  !(await exists(path.join(dist, "sitemap.xml")))
) {
  fail("sitemap-index.xml or sitemap.xml is missing from dist.");
}

for (const asset of REQUIRED_ASSETS) {
  if (!(await exists(path.join(dist, asset)))) {
    fail(`Missing media asset: ${asset}`);
  }
}

for (const slug of EXPECTED_SLUGS) {
  const dirFile = path.join(dist, "episodes", slug, "index.html");
  const flatFile = path.join(dist, "episodes", `${slug}.html`);
  if (!(await exists(dirFile)) && !(await exists(flatFile))) {
    fail(`Missing episode page for slug: ${slug}`);
  }
  if (!(await exists(path.join(dist, "images", "episodes", `${slug}.webp`)))) {
    fail(`Missing optimized artwork for slug: ${slug}`);
  }
}

const hostBio = path.join(dist, "hosts", "ben-williams", "index.html");
const hostBioFlat = path.join(dist, "hosts", "ben-williams.html");
if (!(await exists(hostBio)) && !(await exists(hostBioFlat))) {
  fail("Missing host bio page for ben-williams");
}
if ((await exists(path.join(dist, "hosts", "carey-bailey", "index.html"))) || (await exists(path.join(dist, "hosts", "zybrena-porter", "index.html")))) {
  fail("Emeritus hosts should not have bio pages yet");
}
if ((await exists(path.join(dist, "hosts", "index.html"))) || (await exists(path.join(dist, "hosts.html")))) {
  fail("The separate /hosts landing page should be removed");
}

const htmlFiles = (await exists(dist))
  ? (await walk(dist)).filter((file) => file.endsWith(".html"))
  : [];

const hrefs = [];
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  if (html.includes("urldefense.com")) {
    fail(`Found urldefense.com in ${path.relative(dist, file)}`);
  }
  if (html.includes('href="www.gilbertacf.org"') || html.includes("href='www.gilbertacf.org'")) {
    fail(`Found bare href="www.gilbertacf.org" in ${path.relative(dist, file)}`);
  }
  if (/Fraunces|turnstile|resend|cloudflare pages/i.test(html)) {
    fail(`Found retired v1/hosting markup in ${path.relative(dist, file)}`);
  }
  if (html.includes("listen.come-unity.us")) {
    fail(`Found listen.come-unity.us in ${path.relative(dist, file)}`);
  }
  if (html.includes('href="/hosts"') || html.includes("href='/hosts'")) {
    fail(`Found a link to the removed /hosts page in ${path.relative(dist, file)}`);
  }
  if (/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/i.test(html)) {
    fail(`Found empty show-note paragraph in ${path.relative(dist, file)}`);
  }

  const matches = html.matchAll(/\b(?:href|src|poster)=["']([^"']+)["']/g);
  for (const match of matches) {
    hrefs.push({ file, url: match[1] });
  }
}

for (const { file, url } of hrefs) {
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("mailto:") ||
    url.startsWith("tel:") ||
    url.startsWith("#") ||
    url.startsWith("data:")
  ) {
    continue;
  }

  const resolved = url.startsWith("/")
    ? url.split("#")[0].split("?")[0]
    : `/${path.posix.normalize(path.posix.join(path.dirname(path.relative(dist, file)).replaceAll("\\", "/"), url))}`;

  const candidates = [];
  if (resolved === "/" || resolved === "") {
    candidates.push(path.join(dist, "index.html"));
  } else {
    const clean = resolved.replace(/\/$/, "");
    candidates.push(path.join(dist, clean));
    candidates.push(path.join(dist, clean, "index.html"));
    candidates.push(path.join(dist, `${clean}.html`));
  }

  const found = (await Promise.all(candidates.map(exists))).some(Boolean);
  if (!found) {
    fail(`Broken internal link ${url} in ${path.relative(dist, file)}`);
  }
}

const homeFile = path.join(dist, "index.html");
if (await exists(homeFile)) {
  const home = await readFile(homeFile, "utf8");
  for (const name of ["Kathy Tilque", "Jessica Nicely", "Thomas Arbaugh", "Sharon Kotsonas"]) {
    if (!home.includes(name)) fail(`Home guests strip is missing ${name}`);
  }
  if (home.includes("guest-role")) {
    fail("Home guests strip should not show manual role blurbs");
  }
}

if (failures.length) {
  console.error("Build verification failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `Build verification passed: ${EXPECTED_SLUGS.length} episode pages, cleaned show notes, robots.txt, sitemap, media, and internal links.`,
);
