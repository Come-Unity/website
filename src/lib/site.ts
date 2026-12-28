export const SITE = {
  name: "Come, Unity",
  title: "Come, Unity",
  tagline: "Building community in the Arizona East Valley.",
  description:
    "Come, Unity is a community-building podcast in the Arizona East Valley. We invite unity and understanding through genuine, heartfelt conversation.",
  url: "https://come-unity.us",
  email: "comeunitypodcast@gmail.com",
  rss: "https://anchor.fm/s/e9c0b7d4/podcast/rss",
  locale: "en_US",
} as const;

export const SUBSCRIBE = [
  {
    name: "Apple Podcasts",
    href: "https://podcasts.apple.com/us/podcast/come-unity/id1727078101",
  },
  {
    name: "Spotify",
    href: "https://open.spotify.com/show/6lcSUNqB6woox67oK9MRI7",
  },
  {
    name: "RSS",
    href: "https://anchor.fm/s/e9c0b7d4/podcast/rss",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@ComeUnityPodcast",
  },
] as const;

export const NAV = [
  { href: "/episodes", label: "Episodes" },
  { href: "/hosts", label: "Hosts" },
  { href: "/recommend", label: "Recommend" },
] as const;

export function absoluteUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, SITE.url).href.replace(/\/$/, "") || SITE.url;
}

export function pageTitle(title?: string): string {
  if (!title || title === SITE.name) return `${SITE.name} · ${SITE.tagline}`;
  return `${title} · ${SITE.name}`;
}
