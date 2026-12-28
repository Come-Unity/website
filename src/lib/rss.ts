import { XMLParser } from "fast-xml-parser";
import slugMap from "../data/episode-slugs.json";
import { cleanShowNotes, htmlToPlainText } from "./sanitize";
import { SITE } from "./site";

export type EpisodeKind = "season-1" | "historical";

export interface Episode {
  guid: string;
  slug: string;
  title: string;
  descriptionHtml: string;
  descriptionText: string;
  pubDate: Date;
  pubDateIso: string;
  year: number;
  duration: string;
  durationLabel: string;
  durationSeconds: number;
  audioUrl: string;
  audioType: string;
  artworkUrl: string;
  episodeNumber: number | null;
  season: number | null;
  kind: EpisodeKind;
  badge: string;
  explicit: boolean;
  guests: string[];
}

interface RssItem {
  title?: string;
  description?: string;
  guid?: string | { "#text"?: string };
  pubDate?: string;
  enclosure?: { "@_url"?: string; "@_type"?: string };
  "itunes:duration"?: string | number;
  "itunes:season"?: string | number;
  "itunes:episode"?: string | number;
  "itunes:episodeType"?: string;
  "itunes:image"?: { "@_href"?: string };
  "itunes:explicit"?: string | boolean;
  "podcast:person"?: RssPerson | RssPerson[];
}

type RssPerson =
  | string
  | {
      "#text"?: string;
      "@_role"?: string;
    };

const SLUGS = slugMap as Record<string, string>;

let cached: Promise<Episode[]> | null = null;

export function getEpisodes(): Promise<Episode[]> {
  if (!cached) cached = loadEpisodes();
  return cached;
}

export async function getEpisodeBySlug(slug: string): Promise<Episode | undefined> {
  const episodes = await getEpisodes();
  return episodes.find((episode) => episode.slug === slug);
}

async function loadEpisodes(): Promise<Episode[]> {
  let xml: string;
  try {
    const response = await fetch(SITE.rss, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    });
    if (!response.ok) {
      throw new Error(`RSS feed returned HTTP ${response.status}`);
    }
    xml = await response.text();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not fetch the Come, Unity RSS feed (${SITE.rss}): ${message}. Failing the build so the last good deploy stays live.`,
    );
  }

  if (!xml.includes("<rss") && !xml.includes("<channel")) {
    throw new Error(
      `RSS feed from ${SITE.rss} did not look like XML. Failing the build so the last good deploy stays live.`,
    );
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    trimValues: false,
    isArray: (name) => name === "item" || name === "podcast:person",
    stopNodes: ["*.description", "description"],
    processEntities: true,
  });

  const parsed = parser.parse(xml) as {
    rss?: { channel?: { item?: RssItem[]; "itunes:image"?: { "@_href"?: string } } };
  };

  const channel = parsed.rss?.channel;
  const items = channel?.item ?? [];
  if (items.length === 0) {
    throw new Error(
      "RSS feed contained no episodes. Failing the build so the last good deploy stays live.",
    );
  }

  const usedSlugs = new Set<string>();
  const episodes = items.map((item) => toEpisode(item, usedSlugs));

  episodes.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
  return episodes;
}

function toEpisode(item: RssItem, usedSlugs: Set<string>): Episode {
  const guid = readGuid(item.guid);
  if (!guid) {
    throw new Error(`Episode "${item.title ?? "untitled"}" is missing a GUID.`);
  }

  const title = decodeXml(String(item.title ?? "Untitled episode")).trim();
  const rawHtml = readHtml(item.description);
  const descriptionHtml = cleanShowNotes(rawHtml);
  const descriptionText = htmlToPlainText(descriptionHtml);
  const pubDate = new Date(item.pubDate ?? "");
  if (Number.isNaN(pubDate.getTime())) {
    throw new Error(`Episode "${title}" has an invalid publication date.`);
  }

  const audioUrl = item.enclosure?.["@_url"];
  if (!audioUrl) {
    throw new Error(`Episode "${title}" is missing an audio enclosure.`);
  }

  const season = toInt(item["itunes:season"]);
  const episodeNumber = toInt(item["itunes:episode"]);
  const episodeType = String(item["itunes:episodeType"] ?? "").toLowerCase();
  const historical =
    episodeType === "bonus" ||
    /^historical episode/i.test(title) ||
    pubDate.getUTCFullYear() === 2020;

  const kind: EpisodeKind = historical ? "historical" : "season-1";
  const badge = historical
    ? "Historical · 2020"
    : episodeNumber
      ? `Season 1 · Ep. ${episodeNumber}`
      : "Season 1";

  const duration = String(item["itunes:duration"] ?? "");
  const durationSeconds = parseDuration(duration);

  const slug = uniqueSlug(guid, title, usedSlugs);

  return {
    guid,
    slug,
    title,
    descriptionHtml,
    descriptionText,
    pubDate,
    pubDateIso: pubDate.toISOString(),
    year: pubDate.getUTCFullYear(),
    duration,
    durationLabel: formatDuration(durationSeconds, duration),
    durationSeconds,
    audioUrl,
    audioType: item.enclosure?.["@_type"] || "audio/mpeg",
    artworkUrl: `/images/episodes/${slug}.webp`,
    episodeNumber,
    season: historical ? null : season ?? 1,
    kind,
    badge,
    explicit: String(item["itunes:explicit"] ?? "false").toLowerCase() === "true",
    guests: uniqueNames([
      ...guestNamesFromDescription(descriptionHtml),
      ...guestNamesFromPeople(item["podcast:person"]),
    ]),
  };
}

export function guestNamesFromDescription(htmlOrText: string): string[] {
  const text = htmlOrText
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ");
  const names: string[] = [];
  for (const match of text.matchAll(/(?:^|\n)\s*Guests?:\s*([^\n]+)/gi)) {
    names.push(...splitGuestNames(match[1] ?? ""));
  }
  return uniqueNames(names);
}

function guestNamesFromPeople(people: RssItem["podcast:person"]): string[] {
  const list = people ? (Array.isArray(people) ? people : [people]) : [];
  return uniqueNames(
    list.flatMap((person) => {
      if (typeof person === "string") return [];
      const role = String(person["@_role"] ?? "").toLowerCase();
      if (role && role !== "guest") return [];
      if (!role) return [];
      const name = cleanGuestName(String(person["#text"] ?? ""));
      return name ? [name] : [];
    }),
  );
}

function splitGuestNames(value: string): string[] {
  return value
    .split(/\s*(?:,|;|\/|\band\b)\s*/i)
    .map(cleanGuestName)
    .filter(Boolean);
}

function cleanGuestName(value: string): string {
  return value
    .replace(/\s*[—–]\s*.+$/, "")
    .replace(/\s+-\s+.+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    unique.push(name);
  }
  return unique;
}

function uniqueSlug(guid: string, title: string, usedSlugs: Set<string>): string {
  const mapped = SLUGS[guid];
  const base = mapped || `${slugify(title) || "episode"}-${guid.slice(0, 8)}`;
  let slug = base;
  let i = 2;
  while (usedSlugs.has(slug)) {
    slug = `${base}-${i++}`;
  }
  usedSlugs.add(slug);
  return slug;
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function readGuid(guid: RssItem["guid"]): string {
  if (!guid) return "";
  if (typeof guid === "string") return guid.trim();
  return String(guid["#text"] ?? "").trim();
}

function readHtml(description: unknown): string {
  let value = "";
  if (!description) return "";
  if (typeof description === "string") value = description;
  else if (typeof description === "object") {
    const record = description as Record<string, unknown>;
    if (typeof record["#text"] === "string") value = record["#text"];
    else if (typeof record["#cdata"] === "string") value = record["#cdata"];
    else value = String(description);
  } else {
    value = String(description);
  }

  return value.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "").trim();
}

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function toInt(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDuration(value: string): number {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const parts = value.split(":").map((part) => Number(part));
  if (parts.some((part) => Number.isNaN(part))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function formatDuration(seconds: number, fallback: string): string {
  if (!seconds) return fallback || "";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours} hr ${minutes} min`;
  return `${minutes} min`;
}

export function formatEpisodeDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function adjacentEpisodes(episodes: Episode[], slug: string) {
  const index = episodes.findIndex((episode) => episode.slug === slug);
  return {
    newer: index > 0 ? episodes[index - 1] : undefined,
    older: index >= 0 && index < episodes.length - 1 ? episodes[index + 1] : undefined,
  };
}
