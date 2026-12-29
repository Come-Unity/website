export interface Host {
  slug: string;
  name: string;
  role: string;
  polaroid: string;
  polaroidAlt: string;
  polaroidWidth: number;
  polaroidHeight: number;
  portrait?: string;
  portraitAlt?: string;
  portraitWidth?: number;
  portraitHeight?: number;
  bio: string[];
  page: boolean;
}

export const HOSTS: Host[] = [
  {
    slug: "ben-williams",
    name: "Ben Williams",
    role: "Founder & Host",
    polaroid: "/images/host-ben-williams-polaroid-cutout.webp",
    polaroidAlt: "Polaroid portrait of Ben Williams",
    polaroidWidth: 640,
    polaroidHeight: 703,
    portrait: "/images/host-ben-williams-photo.webp",
    portraitAlt: "Ben Williams speaking with a microphone",
    portraitWidth: 1200,
    portraitHeight: 800,
    bio: [
      "Ben Williams is a storyteller at heart, deeply connected to his faith, family, and beauty he finds in the world and people around him. He has a passion for music and the diversity of languages and cultures. He is a former Marine and a current leader in civic collaboration and community engagement. His personal battles with addiction and his healing through connection with others have shaped his unique perspective on unity and community.",
      "As a host, Ben is committed to moving beyond stereotypes and assumptions. He believes in the power of listening, understanding, and sharing stories that often go unheard. Through \"Come, Unity,\" Ben aims to inspire listeners and guests to embark on their own journeys of connection, breaking down barriers, and building bridges of understanding in their communities.",
    ],
    page: true,
  },
  {
    slug: "carey-bailey",
    name: "Carey Bailey",
    role: "Founding Co-Host, Emeritus",
    polaroid: "/images/host-carey-bailey-polaroid-cutout.webp",
    polaroidAlt: "Polaroid portrait of Carey Bailey",
    polaroidWidth: 640,
    polaroidHeight: 724,
    portrait: "/images/host-carey-bailey-photo.webp",
    portraitAlt: "Carey Bailey",
    portraitWidth: 467,
    portraitHeight: 642,
    bio: [],
    page: false,
  },
  {
    slug: "zybrena-porter",
    name: "Zybrena Porter",
    role: "Founding Co-Host, Emeritus",
    polaroid: "/images/host-zybrena-porter-polaroid-cutout.webp",
    polaroidAlt: "Polaroid portrait of Zybrena Porter",
    polaroidWidth: 640,
    polaroidHeight: 724,
    portrait: "/images/host-zybrena-porter-photo.webp",
    portraitAlt: "Zybrena Porter",
    portraitWidth: 900,
    portraitHeight: 900,
    bio: [],
    page: false,
  },
];

export function hostsWithPages(): Host[] {
  return HOSTS.filter((host) => host.page);
}

export function hostBySlug(slug: string): Host | undefined {
  return HOSTS.find((host) => host.slug === slug && host.page);
}
