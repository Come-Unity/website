import type { Episode } from "../lib/rss";

export interface FeaturedGuest {
  name: string;
  role: string;
}

export interface GuestCard {
  name: string;
  role: string;
  artworkUrl: string;
  episodeSlug: string;
  episodeTitle: string;
  episodeCount: number;
}

// Names and roles come only from the synced RSS titles and show notes.
const FEATURED_GUESTS: FeaturedGuest[] = [
  {
    name: "Kathy Tilque",
    role: "Former Gilbert councilwoman and president of the Gilbert Advocacy Center Foundation",
  },
  {
    name: "Jessica Nicely",
    role: "CEO and Founder of Winged Hope",
  },
  {
    name: "Thomas Arbaugh",
    role: "Chaplain, therapist, and Faith Services Administrator",
  },
  {
    name: "Sharon Kotsonas",
    role: "Faith-filled ministry and public service",
  },
];

export function guestsFromEpisodes(episodes: Episode[]): GuestCard[] {
  return FEATURED_GUESTS.flatMap((guest) => {
    const matches = episodes.filter((episode) =>
      `${episode.title} ${episode.descriptionText}`.includes(guest.name),
    );
    const latest = matches[0];
    if (!latest) return [];
    return [
      {
        name: guest.name,
        role: guest.role,
        artworkUrl: latest.artworkUrl,
        episodeSlug: latest.slug,
        episodeTitle: latest.title,
        episodeCount: matches.length,
      },
    ];
  });
}
