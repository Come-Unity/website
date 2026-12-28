# Come, Unity Website

Official website for [come-unity.us](https://come-unity.us) — *Building community in the Arizona East Valley.*

This is the v2 site: a warm editorial redesign of the home, episodes, hosts, and recommend pages. Episode pages are generated from the podcast RSS feed at build time.

Episode pages live on this website, and visitors can play each episode here.

## Local development

You need Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Then open the local URL Astro prints (usually `http://localhost:4321`).

Useful scripts:

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the local Astro server |
| `npm run build` | Fetch the RSS feed, prepare host polaroids and episode artwork, and write a static site to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run check` | Type-check, production build, and verify episode pages, cleaned links, sitemap, and internal links |

If the RSS feed cannot be fetched, the build fails on purpose. That keeps the last good deploy live instead of publishing an empty episode list.

The recommend page uses a plain `mailto:comeunitypodcast@gmail.com` link. No server code or form secrets are required.

## How episodes stay current

Episode titles, audio, artwork, and show notes come from:

`https://anchor.fm/s/e9c0b7d4/podcast/rss`

Each episode URL is tied to the episode GUID, so a later title change does not break the page address. Known Season 1 and historical episodes have stable slugs in `src/data/episode-slugs.json`. A new GUID gets a slug from its title plus a short GUID suffix.

During the build, show notes are cleaned:

- Bare `www.gilbertacf.org` links become `https://www.gilbertacf.org`
- Outlook `urldefense.com` wrappers are unwrapped to the real target URL
- Invisible zero-width characters around link text are removed
- Only safe HTML is kept: `p`, `br`, `a`, `strong`, `em`, `ul`, `ol`, `li`
- Empty paragraphs, leftover `<br>` tags, and extra blank lines are collapsed so show notes use normal paragraph spacing

A daily GitHub Action (`.github/workflows/sync-rss.yml`) can ask Vercel to rebuild, so a newly published episode appears without a manual deploy. You can also run that workflow by hand from the Actions tab.

To add a guest to the Home page strip, put a line in the Spotify episode description:

`Guest: Jane Doe`

For more than one guest, use `Guests: Jane Doe, John Smith`. A role after an em dash is ignored. The site reads that line, or a `<podcast:person role="guest">` tag if the feed includes one, and shows the guest name, episode artwork, and latest episode title.

## Vercel setup

1. In the Vercel dashboard, import this GitHub repository.
2. Use these build settings:
   - Framework preset: Astro
   - Build command: `npm run build`
   - Output directory: `dist`
   - Node.js version: 22
3. Attach the custom domain `come-unity.us` (and `www` if you use it).
4. After the first successful deploy, create a Deploy Hook in the Vercel project settings.
5. In GitHub, open **Settings → Secrets and variables → Actions** and add:
   - `VERCEL_DEPLOY_HOOK_URL` = the deploy hook URL

Until that secret exists, the daily sync workflow skips the hook and exits cleanly.

Production deploys should come from `main`. Preview deploys can come from pull requests.

## Contributing

1. Create a branch from `main`.
2. Make your change.
3. Run `npm run check`.
4. Open a pull request. CI runs the same check on every pull request and on pushes to `main`.

Please keep Listen buttons pointed at the on-site `/episodes` pages.
