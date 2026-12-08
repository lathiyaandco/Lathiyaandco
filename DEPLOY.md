# Deploying lathiyaandco.com

The site is hand-written HTML. Articles are written in Sanity, the same
arrangement as taxclaim.co and nearbytax.com, and turned into pages at build
time by `scripts/build.mjs`:

- each published article becomes `/resources/<slug>`
- its card goes at the top of the grid on `/resources` (the `href="#"`
  placeholder cards are dropped once at least one article exists)
- its URL is added to `sitemap.xml`

Nothing from Sanity ships to the visitor's browser, and only published
documents are read, so a draft never reaches the site.

```
npm run build     # builds dist/
npm run preview   # serves dist/ on http://localhost:3000
npm run studio    # Sanity studio on http://localhost:3333 (npm install in studio/ first)
```

Cloudflare Pages (project `lathiyaandco`) is connected to this repository and
builds it itself, the same as taxclaim.co and nearbytax.com: build command
`npm run build`, output `dist`, production branch `main`. GitHub Actions only
deploys the Sanity studio (`.github/workflows/deploy-studio.yml`).

## Configuration: never in the repo

No project IDs, app IDs or other account details are committed. They live in:

- `.env` (site build) and `studio/.env` (studio), both gitignored. Copy the
  matching `.env.example` and fill in the values from sanity.io/manage.
- Cloudflare > the `lathiyaandco` Pages project > Settings > Variables and
  secrets, for the site build: `SANITY_PROJECT_ID`, `SANITY_DATASET`
- GitHub > Settings > Secrets and variables > Actions, for the studio deploy:
  - Variables: `SANITY_PROJECT_ID`, `SANITY_DATASET` (`production`),
    `SANITY_STUDIO_HOST`, `SANITY_STUDIO_APP_ID`
  - Secret: `SANITY_AUTH_TOKEN` (Deploy Studio role, from the Sanity project's
    API > Tokens)

Without `SANITY_PROJECT_ID` the build skips Sanity and the site deploys exactly
as before.

## Sanity project

Done on 8 December 2026: the project **Lathiya & Co Blogs** (its own
organisation, like TaxClaim and Nearby Tax), public dataset `production`, CORS
origin `http://localhost:3333`, and the studio deployed to
https://lathiyaandco.sanity.studio. Authors are documents in the studio: add
them there before the first article.

## A publish deploys itself

Same as Nearby Tax: the Cloudflare deploy hook `sanity-publish` (branch `main`)
is called by the Sanity webhook **Rebuild lathiyaandco.com** on create, update
and delete of published articles (filter `_type == "post"`, drafts off). The
hook URL is a secret: anyone with it can trigger builds. A publish is live in
about a minute.
