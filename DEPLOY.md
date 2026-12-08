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

Pushing to `main` builds `dist/` in GitHub Actions and uploads it to the
Cloudflare Pages project `lathiyaandco` (Direct Upload, no Git connection)
through `.github/workflows/deploy.yml`. `.github/workflows/deploy-studio.yml`
deploys the Sanity studio.

## Configuration: never in the repo

No project IDs, app IDs or other account details are committed. They live in:

- `.env` (site build) and `studio/.env` (studio), both gitignored. Copy the
  matching `.env.example` and fill in the values from sanity.io/manage.
- GitHub > Settings > Secrets and variables > Actions, for both workflows:
  - Variables: `SANITY_PROJECT_ID`, `SANITY_DATASET` (`production`),
    `SANITY_STUDIO_HOST`, `SANITY_STUDIO_APP_ID`
  - Secrets: `SANITY_AUTH_TOKEN` (Deploy Studio role, from the Sanity project's
    API > Tokens), `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`

Without `SANITY_PROJECT_ID` the build skips Sanity and the site deploys exactly
as before.

## Sanity project

Done on 8 December 2026: the project **Lathiya & Co Blogs** (its own
organisation, like TaxClaim and Nearby Tax), public dataset `production`, CORS
origin `http://localhost:3333`, and the studio deployed to
https://lathiyaandco.sanity.studio. Authors are documents in the studio: add
them there before the first article.

## A publish deploys itself

The Pages project is Direct Upload, so Cloudflare has no deploy hook to call.
The Sanity webhook calls GitHub instead, which runs the deploy workflow:

1. A GitHub fine-grained token, created while signed in as **lathiyaandco**,
   for repository `lathiyaandco/Lathiyaandco` only, permission **Contents:
   Read and write**. Treat it as a secret.
2. Sanity > project > API > **Webhooks**: **Rebuild lathiyaandco.com**
   - URL: `https://api.github.com/repos/lathiyaandco/Lathiyaandco/dispatches`
   - Dataset `production`; trigger on Create, Update, Delete
   - Filter: `_type == "post"`
   - Projection: `{"event_type": "sanity-publish"}`
   - HTTP method POST; headers `Authorization: Bearer <the token>` and
     `Accept: application/vnd.github+json`
   - Drafts: off (only publishes trigger it)

Each publish then runs the deploy workflow, about a minute end to end.
