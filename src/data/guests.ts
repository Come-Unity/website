import type { Episode } from "../lib/rss";

export interface GuestCard {
  name: string;
  artworkUrl: string;
  episodeSlug: string;
  episodeTitle: string;
  episodeCount: number;
}

// Existing episodes predate the Guest: show-note convention.
// Match these names in titles and descriptions so current guests still appear.
const LEGACY_GUEST_NAMES = [
  "Kathy Tilque",
  "Jessica Nicely",
  "Thomas Arbaugh",
  "Sharon Kotsonas",
];

const HOST_NAMES = new Set(
  [
    "Ben Williams",
    "Carey Bailey",
    "Carey Jensen Bailey",
    "Zybrena Porter",
    "Zybrena Crawford Porter",
  ].map((name) => name.toLowerCase()),
);

export function guestsFromEpisodes(episodes: Episode[]): GuestCard[] {
  const cards = new Map<string, GuestCard>();

  for (const episode of episodes) {
    for (const name of guestNamesForEpisode(episode)) {
      const key = name.toLowerCase();
      const existing = cards.get(key);
      if (existing) {
        existing.episodeCount += 1;
        continue;
      }
      cards.set(key, {
        name,
        artworkUrl: episode.artworkUrl,
        episodeSlug: episode.slug,
        episodeTitle: episode.title,
        episodeCount: 1,
      });
    }
  }

  return [...cards.values()];
}

function guestNamesForEpisode(episode: Episode): string[] {
  const haystack = `${episode.title} ${episode.descriptionText}`;
  const names = [
    ...episode.guests,
    ...LEGACY_GUEST_NAMES.filter((name) => haystack.includes(name)),
  ];
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.toLowerCase();
    if (!name || HOST_NAMES.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
