# Fidgets Welcome

Public family-events site for [fidgetswelcome.com](https://fidgetswelcome.com). It lists current events in Westchester County, NY and Greenwich / Stamford, CT for families with kids 0–17.

The site is static. Event pages are generated at build time from `data/events.json`.

## Local preview

```bash
npm run build
npm test
npm run preview
```

Then open `http://localhost:4173`.

## Refresh events from a new candidates.json

The working search file is `candidates.json`. It can contain internal notes, so do not commit it.

1. Copy the new file to `data/candidates.json`.
2. Run `npm run import`.
3. Run `npm run build` and `npm test`.
4. Commit the updated `data/events.json`.

`npm run import` keeps only public fields: title, dates, venue, address, town, ages, description, category, source URL, and the venue's own published sensory notes. Internal fields such as inquiry drafts, contact emails, staff names, and research notes are dropped. If a public field is missing or conflicting, the site shows `check with venue`.

Past events are hidden at build time, using the America/New_York date.

You can also pass a path:

```bash
node scripts/import-candidates.js /path/to/candidates.json
```

## Cloudflare Pages

This repo is meant to deploy with Cloudflare Pages connected to GitHub. The site is not hosted on Grok Build.

A Cloudflare API token was not available in this environment, so the Pages project still needs to be connected in the Cloudflare dashboard.

### Connect the GitHub repo

1. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Open **Workers & Pages**.
3. Choose **Create application**. If Cloudflare shows Workers first, use the link at the bottom to continue to **Pages**.
4. Choose **Import an existing Git repository**.
5. Connect GitHub if asked, then select `dbs35/fidgetswelcome`.
6. Use these build settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (leave blank) |
| Node.js version | `22` (optional environment variable `NODE_VERSION=22`) |

7. Save and deploy. Cloudflare will give the project a `*.pages.dev` URL.

After the first production deploy, every push to `main` rebuilds the live site.

### Attach fidgetswelcome.com

The domain is already on Cloudflare.

1. Open the Pages project.
2. Go to **Custom domains**.
3. Choose **Set up a custom domain**.
4. Add `fidgetswelcome.com`.
5. Repeat for `www.fidgetswelcome.com` if you want the www host as well.
6. Confirm the DNS records Cloudflare proposes. Because the zone is already on Cloudflare, Pages can create the needed CNAME records.

The custom domain will serve the site after the production deployment is live.

## Editorial notes

- Do not call an event free unless the source listing says so.
- Do not rate or certify an event as sensory-friendly. Repeat the venue's own label and name the venue.
- Ask visitors to confirm details with the venue before going.
- The newsletter box is a visual placeholder only. It does not collect email addresses.
