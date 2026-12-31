#!/usr/bin/env node
/**
 * Build the static Fidgets Welcome site into dist/.
 * Reads public event data from data/events.json.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATA_PATH = path.join(ROOT, "data", "events.json");
const DIST = path.join(ROOT, "dist");
const SRC = path.join(ROOT, "src");

const CATEGORY_LABELS = {
  library: "Library",
  film: "Film",
  nature: "Nature",
  museum: "Museum",
  theater: "Theater",
  other: "Other",
};

function nyToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(iso, days) {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekday(iso) {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

function weekRange(today) {
  const day = weekday(today);
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = addDays(today, mondayOffset);
  return [monday, addDays(monday, 6)];
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(iso) {
  const date = new Date(`${iso}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function dateSummary(event) {
  if (!event.dates.length) return "check with venue";
  if (event.dates.length === 1) return formatDate(event.dates[0]);
  if (event.dateLabel) return event.dateLabel;
  return `${formatDate(event.dates[0])} and more dates`;
}

function upcomingEvents(events, today) {
  return events
    .map((event) => ({
      ...event,
      dates: (event.dates || []).filter((date) => date >= today),
    }))
    .filter((event) => event.dates.length)
    .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.title.localeCompare(b.title));
}

function layout({ title, description, body, eventsJson }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/">
        <span class="mark" aria-hidden="true">FW</span>
        <span>
          <strong>Fidgets Welcome</strong>
          <span>Family events for Westchester and Greenwich / Stamford</span>
        </span>
      </a>
      <nav class="site-nav" aria-label="Primary">
        <a href="/">This week</a>
        <a href="/events/">All events</a>
      </nav>
    </div>
  </header>
  <main id="main">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-inner">
      <p>Fidgets Welcome is a weekly family events list for Westchester County, NY and Greenwich / Stamford, CT.</p>
      <p>Confirm details with the venue before going. Dates, times, ages, and registration can change.</p>
    </div>
  </footer>
  ${eventsJson ? `<script>window.FW_EVENTS = ${eventsJson};</script>` : ""}
  <script src="/site.js"></script>
</body>
</html>
`;
}

function filterForm() {
  return `<form class="filters" data-filters>
    <h2>Find an event</h2>
    <div class="filter-grid">
      <label>Search
        <input type="search" name="q" placeholder="Title, venue, or town">
      </label>
      <label>Date
        <select name="date">
          <option value="">Any date</option>
          <option value="today">Today</option>
          <option value="weekend">This weekend</option>
          <option value="week">This week</option>
          <option value="month">This month</option>
        </select>
      </label>
      <label>Area
        <select name="area">
          <option value="">All areas</option>
          <option value="southern">Southern Westchester</option>
          <option value="central">Central Westchester</option>
          <option value="northern">Northern Westchester</option>
          <option value="greenwich-stamford">Greenwich / Stamford, CT</option>
        </select>
      </label>
      <label>Age
        <select name="age">
          <option value="">Any age</option>
          <option value="0-2">0–2</option>
          <option value="3-5">3–5</option>
          <option value="6-8">6–8</option>
          <option value="9-12">9–12</option>
          <option value="13-17">13–17</option>
        </select>
      </label>
      <label>Category
        <select name="category">
          <option value="">All categories</option>
          <option value="library">Library</option>
          <option value="film">Film</option>
          <option value="nature">Nature</option>
          <option value="museum">Museum</option>
          <option value="theater">Theater</option>
        </select>
      </label>
    </div>
    <div class="filter-actions">
      <button class="secondary" type="reset">Clear filters</button>
    </div>
  </form>`;
}

function eventCard(event) {
  return `<article class="event-card" data-event-id="${escapeHtml(event.id)}">
    <div class="pill-row">
      <span class="pill">${escapeHtml(CATEGORY_LABELS[event.category] || event.category)}</span>
      <span class="pill clay">${escapeHtml(event.areaLabel)}</span>
    </div>
    <h3><a href="/events/${escapeHtml(event.id)}/">${escapeHtml(event.title)}</a></h3>
    <div class="meta">
      <span>${escapeHtml(dateSummary(event))}</span>
      <span>${escapeHtml(event.timeLabel)}</span>
    </div>
    <div class="meta">
      <span>${escapeHtml(event.venue)}</span>
      <span>${escapeHtml(event.town)}</span>
    </div>
    <div class="meta"><span>Ages: ${escapeHtml(event.ages)}</span></div>
    <p>${escapeHtml(event.blurb)}</p>
  </article>`;
}

function newsletterBlock() {
  return `<section class="wrap newsletter" aria-labelledby="newsletter-title">
    <h2 id="newsletter-title">The weekly list</h2>
    <p>Fidgets Welcome gathers family events for kids 0–17 with sensory and attention differences. A newsletter signup will live here once a provider is in place.</p>
    <p class="placeholder-note">Signup is not open yet. This box is a placeholder and does not collect email addresses.</p>
  </section>`;
}

function homePage(events, today) {
  const week = weekRange(today);
  const thisWeek = events.filter((event) => event.dates.some((date) => date >= week[0] && date <= week[1]));
  const upcoming = events.filter((event) => event.dates[0] > week[1]);
  const eventsJson = JSON.stringify(events);

  const body = `
    <section class="wrap hero">
      <h1>Family events, listed with care.</h1>
      <p class="lede">A calm weekly list for families in Westchester County and Greenwich / Stamford. Browse by date, area, age, and category. Always confirm details with the venue.</p>
    </section>
    <div class="wrap">
      ${filterForm()}
      <p class="count" data-result-count>${events.length} events</p>
    </div>
    <section class="wrap section" data-home-section>
      <div class="section-head">
        <h2>This week</h2>
        <p class="count">${thisWeek.length} events</p>
      </div>
      <div class="card-grid">
        ${thisWeek.map(eventCard).join("\n") || `<p class="empty">No events listed for this week. Check upcoming dates below.</p>`}
      </div>
    </section>
    <section class="wrap section" data-home-section>
      <div class="section-head">
        <h2>Upcoming</h2>
        <p class="count">${upcoming.length} events</p>
      </div>
      <div class="card-grid">
        ${upcoming.map(eventCard).join("\n")}
      </div>
    </section>
    <section class="wrap section hidden" data-filtered-results>
      <div class="section-head">
        <h2>Matching events</h2>
      </div>
      <div class="card-grid">
        ${events.map(eventCard).join("\n")}
      </div>
      <p class="empty hidden" data-empty>No events match those filters. Try a wider date or area.</p>
    </section>
    ${newsletterBlock()}
  `;

  return layout({
    title: "Fidgets Welcome · Family events",
    description: "Family events in Westchester County and Greenwich / Stamford for kids with sensory and attention differences.",
    body,
    eventsJson,
  });
}

function eventsPage(events) {
  const body = `
    <section class="wrap hero">
      <h1>All current events</h1>
      <p class="lede">Past dates are hidden. Use the filters to narrow the list, then open an event for the full listing and source link.</p>
    </section>
    <div class="wrap">
      ${filterForm()}
      <p class="count" data-result-count>${events.length} events</p>
    </div>
    <section class="wrap section" data-section>
      <div class="card-grid">
        ${events.map(eventCard).join("\n")}
      </div>
      <p class="empty hidden" data-empty>No events match those filters. Try a wider date or area.</p>
    </section>
    ${newsletterBlock()}
  `;

  return layout({
    title: "All events · Fidgets Welcome",
    description: "Browse current family events from Fidgets Welcome.",
    body,
    eventsJson: JSON.stringify(events),
  });
}

function detailPage(event) {
  const notes = event.sensoryNotes.length
    ? `<ul>${event.sensoryNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}</ul>`
    : `<p>No sensory notes were published on the source listing. Check with the venue.</p>`;

  const otherDates =
    event.dates.length > 1
      ? `<p>Other listed dates: ${event.dates.map(formatDate).join("; ")}</p>`
      : "";

  const body = `
    <article class="wrap detail">
      <p><a href="/events/">Back to all events</a></p>
      <div class="detail-card">
        <div class="pill-row">
          <span class="pill">${escapeHtml(CATEGORY_LABELS[event.category] || event.category)}</span>
          <span class="pill clay">${escapeHtml(event.areaLabel)}</span>
        </div>
        <h1>${escapeHtml(event.title)}</h1>
        <p>${escapeHtml(event.description)}</p>
        <dl>
          <dt>Date</dt><dd>${escapeHtml(dateSummary(event))}</dd>
          <dt>Time</dt><dd>${escapeHtml(event.timeLabel)}</dd>
          <dt>Venue</dt><dd>${escapeHtml(event.venue)}</dd>
          <dt>Address</dt><dd>${escapeHtml(event.address)}</dd>
          <dt>Town</dt><dd>${escapeHtml(event.town)}</dd>
          <dt>Ages</dt><dd>${escapeHtml(event.ages)}</dd>
          <dt>Cost</dt><dd>${escapeHtml(event.costNote)}</dd>
          <dt>Details</dt><dd>${escapeHtml(event.details || "check with venue")}</dd>
        </dl>
        ${otherDates}
        <div class="notes">
          <h2>Venue sensory notes</h2>
          <p>These notes repeat the venue or listing language. Fidgets Welcome does not rate or certify events.</p>
          ${notes}
        </div>
        <p><a href="${escapeHtml(event.sourceUrl)}" rel="noopener noreferrer">Original listing from ${escapeHtml(event.sourceName)}</a></p>
      </div>
    </article>
    ${newsletterBlock()}
  `;

  return layout({
    title: `${event.title} · Fidgets Welcome`,
    description: event.blurb,
    body,
  });
}

function notFoundPage() {
  return layout({
    title: "Page not found · Fidgets Welcome",
    description: "That page is not on the Fidgets Welcome site.",
    body: `<section class="wrap hero"><h1>Page not found</h1><p class="lede">The event may have passed, or the link may be incomplete.</p><p><a href="/">Return home</a></p></section>`,
  });
}

function writeFile(filePath, contents) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function main() {
  if (!fs.existsSync(DATA_PATH)) {
    console.error("Missing data/events.json. Run npm run import first.");
    process.exit(1);
  }

  const today = nyToday();
  const raw = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  const events = upcomingEvents(raw.events || [], today);

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  writeFile(path.join(DIST, "index.html"), homePage(events, today));
  writeFile(path.join(DIST, "events", "index.html"), eventsPage(events));
  writeFile(path.join(DIST, "404.html"), notFoundPage());
  writeFile(path.join(DIST, "data", "events.json"), `${JSON.stringify({ updated: raw.updated, events }, null, 2)}\n`);

  for (const event of events) {
    writeFile(path.join(DIST, "events", event.id, "index.html"), detailPage(event));
  }

  copyFile(path.join(SRC, "styles.css"), path.join(DIST, "styles.css"));
  copyFile(path.join(SRC, "site.js"), path.join(DIST, "site.js"));
  copyFile(path.join(SRC, "favicon.svg"), path.join(DIST, "favicon.svg"));

  console.log(`Built ${events.length} current events for ${today} into dist/`);
}

main();
