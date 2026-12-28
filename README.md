# Come, Unity Website

Official website for [come-unity.us](https://come-unity.us) — *Building community in the Arizona East Valley.*

This is the v1 site: home, episodes, hosts, and a recommend-a-guest form. Episode pages are generated from the podcast RSS feed at build time.

`listen.come-unity.us` is a separate property and is not part of this repository.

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
| `npm run build` | Fetch the RSS feed, generate the social card, and write a static site to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run check` | Type-check, production build, and verify episode pages, cleaned links, sitemap, and internal links |

If the RSS feed cannot be fetched, the build fails on purpose. That keeps Cloudflare Pages serving the last good deploy instead of publishing an empty episode list.

The recommend form posts to `/api/recommend`. `astro preview` serves the static pages only. To exercise the Cloudflare Pages Function locally after a build:

```bash
npx wrangler pages dev dist
```

## How episodes stay current

Episode titles, audio, artwork, and show notes come from:

`https://anchor.fm/s/e9c0b7d4/podcast/rss`

Each episode URL is tied to the episode GUID, so a later title change does not break the page address. Known Season 1 and historical episodes have stable slugs in `src/data/episode-slugs.json`. A new GUID gets a slug from its title plus a short GUID suffix.

During the build, show notes are cleaned:

- Bare `www.gilbertacf.org` links become `https://www.gilbertacf.org`
- Outlook `urldefense.com` wrappers are unwrapped to the real target URL
- Invisible zero-width characters around link text are removed
- Only safe HTML is kept: `p`, `br`, `a`, `strong`, `em`, `ul`, `ol`, `li`

A daily GitHub Action (`.github/workflows/sync-rss.yml`) can ask Cloudflare Pages to rebuild, so a newly published episode appears without a manual deploy. You can also run that workflow by hand from the Actions tab.

## Cloudflare Pages setup

1. In the Cloudflare dashboard, create a Pages project connected to this GitHub repository.
2. Use these build settings:
   - Framework preset: Astro
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `/`
   - Node.js version: 22
3. Attach the custom domain `come-unity.us` (and `www` if you use it).
4. After the first successful deploy, copy the Pages deploy hook URL.
5. In GitHub, open **Settings → Secrets and variables → Actions** and add:
   - `CLOUDFLARE_DEPLOY_HOOK_URL` = the deploy hook URL

Until that secret exists, the daily sync workflow skips the hook and exits cleanly.

Production deploys should come from `main`. Preview deploys can come from pull requests.

## Turnstile and Resend

The recommend form uses Cloudflare Turnstile and sends mail through Resend.

### 1. Create a Turnstile widget

1. In Cloudflare, open **Turnstile** and add a widget for `come-unity.us`.
2. Copy the **site key** and **secret key**.

### 2. Create a Resend API key

1. Create a Resend account and verify the sending domain `come-unity.us` (or another domain you control).
2. Create an API key.
3. Choose a from-address on that domain, for example `Come, Unity <noreply@come-unity.us>`.

### 3. Add Pages environment variables

In the Pages project, open **Settings → Environment variables** and add these for Production (and Preview, if you want the form to work on preview deploys):

| Name | Where it is used | Example / default |
| --- | --- | --- |
| `PUBLIC_TURNSTILE_SITE_KEY` | Browser widget on `/recommend` | Turnstile site key |
| `TURNSTILE_SECRET_KEY` | Pages Function verifies the token | Turnstile secret key |
| `RESEND_API_KEY` | Pages Function sends the email | Resend API key |
| `RESEND_FROM_EMAIL` | From address | `Come, Unity <noreply@come-unity.us>` |
| `RECOMMEND_TO_EMAIL` | Inbox that receives submissions | `comeunitypodcast@gmail.com` |

`PUBLIC_TURNSTILE_SITE_KEY` must be available at **build** time, because the site is static. After adding or changing it, redeploy.

If the site key is missing, `/recommend` shows a short setup note instead of the widget. If `RESEND_API_KEY` is missing, the function returns a clear error and asks the visitor to email `comeunitypodcast@gmail.com`.

For local experiments, copy `.env.example` to `.env` and fill in the values you have. Never commit real secrets.

## Contributing

1. Create a branch from `main`.
2. Make your change.
3. Run `npm run check`.
4. Open a pull request. CI runs the same check on every pull request and on pushes to `main`.

Please keep Listen links pointed at `/episodes` on this site.
