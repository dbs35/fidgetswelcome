#!/usr/bin/env node
/**
 * Turn a working candidates.json file into public site data.
 *
 * Usage:
 *   node scripts/import-candidates.js
 *   node scripts/import-candidates.js path/to/candidates.json
 *
 * Default input: data/candidates.json (gitignored; may contain internal notes).
 * Public output: data/events.json
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DEFAULT_INPUT = path.join(ROOT, "data", "candidates.json");
const OUTPUT = path.join(ROOT, "data", "events.json");
const CHECK = "check with venue";

const MONTHS = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

const CATEGORY_BY_TYPE = {
  Library: "library",
  Cinema: "film",
  Museum: "museum",
  Theater: "theater",
  "Nature center": "nature",
  "County park": "nature",
};

const AREA_BY_ZONE = {
  "Southern Westchester": "southern",
  "Central Westchester": "central",
  "Northern Westchester": "northern",
  "Greenwich CT": "greenwich-stamford",
  "Stamford CT": "greenwich-stamford",
};

const AREA_LABELS = {
  southern: "Southern Westchester",
  central: "Central Westchester",
  northern: "Northern Westchester",
  "greenwich-stamford": "Greenwich / Stamford, CT",
};

const INTERNAL_SENTENCE =
  /(curated set|inquiry draft|unsent inquiry|already in the curated|verification notes|last_checked)/i;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function cleanText(value) {
  if (!value) return "";
  return String(value)
    .replace(/\s+with Beth\b/gi, "")
    .replace(/\s+with Deirdre\b/gi, "")
    .replace(/\s+with Lori Cohen\b/gi, "")
    .replace(/\bLori Cohen\b/gi, "")
    .replace(/\bElissa Schilmeister\b/gi, "")
    .replace(/\bDora Salm\b/gi, "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim();
}

function stripInternalSentences(text) {
  return cleanText(text)
    .split(/(?<=\.)\s+/)
    .filter((sentence) => sentence && !INTERNAL_SENTENCE.test(sentence))
    .join(" ")
    .trim();
}

function publicTitle(title) {
  return cleanText(title).replace(/!+/g, "").replace(/\s+\(SF screening\)$/i, "").trim();
}

function addDays(iso, days) {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function expandDateRange(start, end) {
  const dates = [];
  let current = start;
  while (current <= end) {
    dates.push(current);
    current = addDays(current, 1);
  }
  return dates;
}

function isoDate(value) {
  return String(value).slice(0, 10);
}

function yearForMonth(monthNum, event) {
  const startYear = Number((event.start_date || "2027-01-01").slice(0, 4));
  const startMonth = Number((event.start_date || "2027-01-01").slice(5, 7));
  if (monthNum < startMonth && startMonth >= 11) return startYear + 1;
  return startYear;
}

function parseDateLabel(label, event) {
  if (!label) return [];
  const dates = [];
  const monthName = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  // Day numbers must not be the start of a year (2027) or a clock time (10:30).
  const token = new RegExp(
    `${monthName}\\s+(\\d{1,2}(?!\\d)(?!:)(?:\\s*,\\s*\\d{1,2}(?!\\d)(?!:))*)(?:\\s*,\\s*(\\d{4}))?`,
    "gi"
  );
  let match;
  while ((match = token.exec(label))) {
    const monthNum = Number(MONTHS[match[1].slice(0, 3).toLowerCase()]);
    const year = match[3] ? Number(match[3]) : yearForMonth(monthNum, event);
    const days = match[2].split(/\s*,\s*/);
    for (const day of days) {
      dates.push(`${year}-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    }
  }

  const range = label.match(
    new RegExp(
      `${monthName}\\s+(\\d{1,2})\\s*[–-]\\s*(?:${monthName}\\s+)?(\\d{1,2}),\\s*(\\d{4})`,
      "i"
    )
  );
  if (range) {
    const startMonth = MONTHS[range[1].slice(0, 3).toLowerCase()];
    const endMonth = range[3] ? MONTHS[range[3].slice(0, 3).toLowerCase()] : startMonth;
    const start = `${range[5]}-${startMonth}-${String(range[2]).padStart(2, "0")}`;
    const end = `${range[5]}-${endMonth}-${String(range[4]).padStart(2, "0")}`;
    return expandDateRange(start, end);
  }

  return [...new Set(dates)].sort();
}

function occurrencesFor(event) {
  const sourceUrl = event.original_event_url || event.source_url;
  const fromArray = (event.occurrences || []).filter((item) => item.start);

  if (fromArray.length) {
    const expanded = [];
    for (const item of fromArray) {
      const start = isoDate(item.start);
      const end = item.end ? isoDate(item.end) : start;
      for (const date of expandDateRange(start, end)) {
        expanded.push({ date, url: item.url || sourceUrl });
      }
    }
    return expanded;
  }

  if (event.end_date && event.end_date !== event.start_date) {
    return expandDateRange(event.start_date, event.end_date).map((date) => ({
      date,
      url: sourceUrl,
    }));
  }

  const parsed = parseDateLabel(event.date_label || "", event).filter(
    (date) => !/snow date/i.test(event.date_label || "") || date === event.start_date || date >= event.start_date
  );

  // Keep the snow date out of the main date list; it is mentioned in the details.
  const withoutSnow = /snow date/i.test(event.date_label || "")
    ? parsed.filter((date) => date === event.start_date)
    : parsed;

  if (withoutSnow.length) {
    return withoutSnow.map((date) => ({ date, url: sourceUrl }));
  }

  return [{ date: event.start_date, url: sourceUrl }];
}

function listingBlob(event) {
  return [event.title, event.details, event.description, event.listing_text, (event.attributes || []).join(" ")]
    .filter(Boolean)
    .join(" ");
}

function parseAges(event) {
  const blob = listingBlob(event);

  const rules = [
    [/8 months to 5 years/i, "8 months to 5 years", 0, 5, false],
    [/18 months\s*[-–]\s*4 years|18 months-4 years/i, "18 months to 4 years", 1, 4, false],
    [/24 months and older/i, "24 months and older", 2, 17, false],
    [/birth to 5/i, "Birth to 5 years", 0, 5, false],
    [/all ages/i, "All ages", 0, 17, true],
    [/walking toddlers to preschool/i, "Walking toddlers to preschool age", 1, 5, false],
    [/preschool ages?,?\s*1 to 5|ages 1-5/i, "Ages 1 to 5", 1, 5, false],
    [/preschool to 1st grade|pre-k\s*[-–]\s*1st/i, "Preschool to 1st grade", 3, 7, false],
    [/grades?\s+pre-k\s*[-–]\s*5/i, "Grades Pre-K to 5", 4, 11, false],
    [/2nd grade and older/i, "2nd grade and older", 7, 17, false],
    [/ages 3-6/i, "Ages 3 to 6", 3, 6, false],
    [/3-5 year/i, "Ages 3 to 5", 3, 5, false],
    [/ages 6-14/i, "Ages 6 to 14", 6, 14, false],
    [/ages 9-12/i, "Ages 9 to 12", 9, 12, false],
    [/ages 8-13/i, "Ages 8 to 13, families encouraged", 0, 17, true],
    [/ages 7 to 12/i, "Ages 7 to 12", 7, 12, false],
    [/ages 3-18/i, "Ages 3 to 18", 3, 17, false],
    [/children 6 years old and up|children 6 years and older|adults and children 6\+/i, "Ages 6 and up", 6, 17, false],
    [/ages 8\+/i, "Ages 8 and up", 8, 17, false],
    [/ages 5 and up|ages 5\+|ages 5 & up/i, "Ages 5 and up", 5, 17, false],
    [/ages 4 and up/i, "Ages 4 and up", 4, 17, false],
    [/children ages 3 and up/i, "Ages 3 and up", 3, 17, false],
    [/free for all ages/i, "All ages", 0, 17, true],
  ];

  for (const [pattern, label, min, max, allAges] of rules) {
    if (pattern.test(blob)) return { label, min, max, allAges };
  }

  return { label: CHECK, min: null, max: null, allAges: false };
}

function hasUnresolvedTimeConflict(event) {
  return (event.verification_notes || []).some(
    (note) => /unresolved/i.test(note.conclusion || "") || /end time/i.test(note.issue || "")
  );
}

function parseTimeLabel(event) {
  if (hasUnresolvedTimeConflict(event)) return CHECK;
  const label = cleanText(event.time_label || "");
  if (!label || /^see dates$/i.test(label)) {
    if (/jan 5, 12, 19, 26, 10:30/i.test(event.date_label || "")) {
      return "10:30 AM. End time: check with venue";
    }
    if (event.start_time && event.end_time) return `${event.start_time}–${event.end_time}`;
    if (event.start_time) return `${event.start_time}. End time: ${CHECK}`;
    return CHECK;
  }
  if (!event.end_time) return `${label}. End time: ${CHECK}`;
  return label;
}

function costNote(event) {
  const details = event.details || "";
  const listing = event.listing_text || "";
  const blob = `${details} ${listing}`;

  if (/listing cost:\s*free|members and non-members:\s*free|admission:\s*free|program is free for all ages/i.test(blob)) {
    return "The listing says this event is free.";
  }
  if (/pay what you want/i.test(blob)) {
    return "The listing says you can pay what you want.";
  }
  if (/\$\d/.test(details)) {
    const snippet = details
      .split(/(?<=\.)\s+/)
      .filter((part) => /\$\d/.test(part))
      .join(" ");
    return snippet ? cleanText(snippet) : CHECK;
  }
  return CHECK;
}

function venueName(event) {
  return cleanText(event.venue).replace(/\s*\(.*\)$/, "") || cleanText(event.source_name);
}

function sensoryNotesFor(event) {
  const venue = venueName(event);
  const notes = [];
  const seen = new Set();

  function add(text) {
    const cleaned = cleanText(text).replace(/!+/g, ".");
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    notes.push(cleaned);
  }

  const title = event.title || "";
  if (/sensory[- ]friendly|sensory screening/i.test(title)) {
    add(`Listed by ${venue} as a sensory-friendly event.`);
  } else if (/\(SF screening\)/i.test(title) || /\bSF screening\b/i.test(event.description || "")) {
    add(`Listed by ${venue} as a sensory-friendly screening.`);
  } else if (/sensory playtime/i.test(title)) {
    add(`Listed by ${venue} as Sensory Playtime.`);
  }

  for (const quote of event.sensory_accessibility_quotes || []) {
    const text = quote.quote || "";
    if (/magic/i.test(text)) continue;
    if (/sensory|lights are turned up|sound is turned down|open captions|sensory sensitivities|sensory play/i.test(text)) {
      add(`${venue}: "${cleanText(text)}"`);
    }
  }

  const description = event.description || "";
  if (/noise-reduction headphones/i.test(description)) {
    add(`${venue} listing: noise-reduction headphones will be available for children who may benefit from a quieter listening experience.`);
  }
  if (/relaxed, supportive environment/i.test(description)) {
    add(`${venue} listing: a relaxed, supportive environment.`);
  }
  if (/softer sound, dimmed lights/i.test(description)) {
    add(`${venue} series page: softer sound, dimmed lights, and the freedom to move, talk, or sing along.`);
  }
  if (/lights turned up, the sound turned down/i.test(description)) {
    add(`${venue} accessibility page: lights turned up, sound turned down, open captions, no trailers, and audiences may move, talk, or make noise.`);
  }
  if (/small group, sensory-friendly evening/i.test(description)) {
    add(`${venue} listing: a small group, sensory-friendly evening.`);
  }

  return notes;
}

function publicDescription(event) {
  const venue = venueName(event);
  const title = publicTitle(event.title);
  const research = cleanText(event.description || "");

  if (/\(SF screening\)/i.test(event.title || "") || /marked SF/i.test(research)) {
    return `${title}. ${venue} marks this showtime as a sensory-friendly screening.`;
  }
  if (/venue labels sensory-friendly/i.test(research)) {
    return `A screening of ${title.replace(/\s+\(Sensory Screening\)$/i, "")}. ${venue} labels this showtime sensory-friendly.`;
  }
  if (/listing calls it a small group, sensory-friendly evening/i.test(research)) {
    return stripInternalSentences(research.split(". The listing calls")[0] + ".");
  }

  let text = stripInternalSentences(research).replace(/!+/g, ".").replace(/\bmagical\b/gi, "").trim();
  if (hasUnresolvedTimeConflict(event)) {
    text = text
      .split(/(?<=\.)\s+/)
      .filter((sentence) => !/ending at|end time|11:30|12:00 PM in one place/i.test(sentence))
      .join(" ")
      .trim();
    if (text) text += " Session times: check with venue.";
  }
  if (!text) text = title;
  return text;
}

function shortBlurb(description) {
  const sentence = description.split(/(?<=\.)\s+/)[0] || description;
  if (sentence.length <= 180) return sentence;
  return `${sentence.slice(0, 177).trim()}...`;
}

function toPublicEvent(event) {
  const ages = parseAges(event);
  const occurrences = occurrencesFor(event);
  const dates = [...new Set(occurrences.map((item) => item.date))].sort();
  const area = AREA_BY_ZONE[event.zone] || "";
  const description = publicDescription(event);

  return {
    id: event.id,
    title: publicTitle(event.title),
    venue: cleanText(event.venue),
    address: event.address ? cleanText(event.address) : CHECK,
    town: cleanText(event.town),
    area,
    areaLabel: AREA_LABELS[area] || event.zone || CHECK,
    category: CATEGORY_BY_TYPE[event.source_type] || "other",
    ages: ages.label,
    ageMin: ages.min,
    ageMax: ages.max,
    allAges: Boolean(ages.allAges),
    description,
    blurb: shortBlurb(description),
    details: stripInternalSentences(event.details || "").replace(/!+/g, "."),
    costNote: costNote(event),
    dates,
    startDate: dates[0] || event.start_date,
    endDate: dates[dates.length - 1] || event.end_date || event.start_date,
    dateLabel: cleanText(event.date_label),
    timeLabel: parseTimeLabel(event),
    sourceName: venueName(event),
    sourceUrl: event.original_event_url || event.source_url,
    sensoryNotes: sensoryNotesFor(event),
    occurrences,
  };
}

function main() {
  const inputPath = path.resolve(process.argv[2] || DEFAULT_INPUT);
  if (!fs.existsSync(inputPath)) {
    console.error(`Could not find ${inputPath}`);
    console.error("Place a new candidates.json at data/candidates.json, or pass the file path.");
    process.exit(1);
  }

  const raw = readJson(inputPath);
  const events = (raw.events || []).map(toPublicEvent);
  const payload = {
    site: "Fidgets Welcome",
    updated: raw.updated || new Date().toISOString().slice(0, 10),
    sourceCount: events.length,
    events,
  };

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${events.length} public events to data/events.json`);
}

main();
