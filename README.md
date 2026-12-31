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

## Cloudflare

This repo is set up for the Cloudflare Worker already named `fidgetswelcome` and connected to this GitHub repo. The site is static. `wrangler.jsonc` tells Cloudflare to serve the files in `dist/`.

The Worker currently has no dashboard build command. Workers Builds goes straight to `npx wrangler deploy`. The Wrangler custom build in `wrangler.jsonc` runs `npm ci && npm run build` so `dist/` exists before the upload.

Setting the dashboard build command to `npm run build` is also fine. If both are set, the site may build twice.

A Cloudflare API token was not available in this environment, so the first successful deploy still depends on the connected Worker build.

### Worker build settings

If a build fails, open the `fidgetswelcome` Worker in the Cloudflare dashboard and check **Settings → Build**:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | Leave blank, or set `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` |
| Root directory | `/` (leave blank) |
| Node.js version | `22` or newer. Wrangler 4.177 needs Node `>=22.19.0`. Set build variable `NODE_VERSION=22` if the default is older. |

The Worker name in the dashboard must stay `fidgetswelcome`, matching `wrangler.jsonc`.

After a successful production deploy, Cloudflare serves the site at the Worker's `*.workers.dev` URL.

### Attach fidgetswelcome.com

The domain is already on Cloudflare. `www.fidgetswelcome.com` currently shows a registrar parking page, and the apex domain returns a 522 until it is attached to the Worker.

1. Open the `fidgetswelcome` Worker.
2. Go to **Settings → Domains & Routes → Add → Custom Domain**.
3. Add `fidgetswelcome.com` and select **Add Custom Domain**.
4. Repeat for `www.fidgetswelcome.com` if you want the www host as well.
5. Confirm the DNS records Cloudflare creates.

Cloudflare will not attach a custom domain to a hostname that already has a CNAME. If `www` still points at the parking page, remove that CNAME first, then add the Worker custom domain.

### Pages alternative

If you prefer Cloudflare Pages instead of the Worker:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (leave blank) |

Then attach `fidgetswelcome.com` under the Pages project's **Custom domains**.

## Editorial notes

- Do not call an event free unless the source listing says so.
- Do not rate or certify an event as sensory-friendly. Repeat the venue's own label and name the venue.
- Ask visitors to confirm details with the venue before going.
- The newsletter box is a visual placeholder only. It does not collect email addresses.
