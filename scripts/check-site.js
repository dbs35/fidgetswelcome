#!/usr/bin/env node
/**
 * Sanity-check the public data and the built site.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const events = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "events.json"), "utf8")).events;
const dist = path.join(ROOT, "dist");

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const blob = JSON.stringify(events);
if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(blob)) fail("Public data still contains an email address.");
if (/inquiry draft|verification_notes|last_checked|curated set/i.test(blob)) fail("Public data still contains internal notes.");
if (/\bfree\b/i.test(blob)) {
  for (const event of events) {
    const text = JSON.stringify(event);
    if (/\bfree\b/i.test(text) && !/listing says this event is free|enter free/i.test(text)) {
      fail(`Event ${event.id} mentions free without a listing attribution.`);
    }
  }
}

if (!fs.existsSync(path.join(dist, "index.html"))) fail("dist/index.html is missing. Run npm run build.");

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const current = events.filter((event) => event.dates.some((date) => date >= today));
for (const event of current) {
  const page = path.join(dist, "events", event.id, "index.html");
  if (!fs.existsSync(page)) fail(`Missing detail page for ${event.id}`);
}

const home = fs.readFileSync(path.join(dist, "index.html"), "utf8");
if (!home.includes("This week") || !home.includes("Find an event")) fail("Homepage is missing expected sections.");
if (home.includes("smnc-animals-for-all")) fail("Past event is still on the homepage.");

if (!process.exitCode) {
  console.log(`Checked ${current.length} current events and ${events.length} public records.`);
}
