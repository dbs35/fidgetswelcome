(function () {
  const CHECK = "check with venue";

  function nyToday() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  function addDays(iso, days) {
    const date = new Date(iso + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  function weekday(iso) {
    return new Date(iso + "T12:00:00Z").getUTCDay();
  }

  function weekendRange(today) {
    const day = weekday(today);
    if (day === 6) return [today, addDays(today, 1)];
    if (day === 0) return [today, today];
    const saturday = addDays(today, 6 - day);
    return [saturday, addDays(saturday, 1)];
  }

  function weekRange(today) {
    const day = weekday(today);
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = addDays(today, mondayOffset);
    return [monday, addDays(monday, 6)];
  }

  function monthRange(today) {
    const start = today.slice(0, 8) + "01";
    const date = new Date(today.slice(0, 8) + "01T12:00:00Z");
    date.setUTCMonth(date.getUTCMonth() + 1);
    date.setUTCDate(0);
    return [start, date.toISOString().slice(0, 10)];
  }

  function overlaps(dates, start, end) {
    return dates.some((date) => date >= start && date <= end);
  }

  function stillCurrent(event, today) {
    return (event.dates || []).some((date) => date >= today);
  }

  function ageMatches(event, age) {
    if (!age) return true;
    if (event.allAges) return true;
    if (event.ageMin == null || event.ageMax == null) return true;
    const value = Number(age);
    return event.ageMin <= value && event.ageMax >= value;
  }

  function textMatches(event, query) {
    if (!query) return true;
    const haystack = [
      event.title,
      event.venue,
      event.town,
      event.areaLabel,
      event.category,
      event.ages,
      event.description,
      event.details,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query.toLowerCase());
  }

  function dateMatches(event, preset, today) {
    if (!preset) return true;
    if (preset === "today") return event.dates.includes(today);
    if (preset === "weekend") {
      const range = weekendRange(today);
      return overlaps(event.dates, range[0], range[1]);
    }
    if (preset === "week") {
      const range = weekRange(today);
      return overlaps(event.dates, range[0], range[1]);
    }
    if (preset === "month") {
      const range = monthRange(today);
      return overlaps(event.dates, range[0], range[1]);
    }
    return true;
  }

  function readFilters(form) {
    return {
      date: form.date.value,
      area: form.area.value,
      age: form.age.value,
      category: form.category.value,
      q: form.q.value.trim(),
    };
  }

  function applyFilters() {
    const form = document.querySelector("[data-filters]");
    if (!form || !window.FW_EVENTS) return;

    const today = nyToday();
    const filters = readFilters(form);
    const browsing = Boolean(filters.date || filters.area || filters.age || filters.category || filters.q);
    const cards = document.querySelectorAll("[data-event-id]");
    let visible = 0;

    cards.forEach((card) => {
      const event = window.FW_EVENTS.find((item) => item.id === card.dataset.eventId);
      const show =
        event &&
        stillCurrent(event, today) &&
        dateMatches(event, filters.date, today) &&
        (!filters.area || event.area === filters.area) &&
        ageMatches(event, filters.age) &&
        (!filters.category || event.category === filters.category) &&
        textMatches(event, filters.q);
      card.classList.toggle("hidden", !show);
    });

    const visibleCards = [...document.querySelectorAll("[data-event-id]:not(.hidden)")].filter((card) => {
      if (!browsing && card.closest("[data-filtered-results]")) return false;
      if (browsing && card.closest("[data-home-section]")) return false;
      return !card.closest(".hidden");
    });
    visible = visibleCards.length;

    document.querySelectorAll("[data-section]").forEach((section) => {
      const anyVisible = section.querySelector("[data-event-id]:not(.hidden)");
      section.classList.toggle("hidden", !anyVisible && Boolean(filters.date || filters.area || filters.age || filters.category || filters.q));
    });

    const filtered = document.querySelector("[data-filtered-results]");
    if (filtered) filtered.classList.toggle("hidden", !browsing);

    const homeSections = document.querySelectorAll("[data-home-section]");
    homeSections.forEach((section) => section.classList.toggle("hidden", browsing));

    const count = document.querySelector("[data-result-count]");
    if (count) count.textContent = visible + (visible === 1 ? " event" : " events");

    const empty = document.querySelector("[data-empty]");
    if (empty) empty.classList.toggle("hidden", visible !== 0);
  }

  document.addEventListener("DOMContentLoaded", function () {
    const form = document.querySelector("[data-filters]");
    if (!form) return;
    form.addEventListener("input", applyFilters);
    form.addEventListener("change", applyFilters);
    form.addEventListener("reset", function () {
      setTimeout(applyFilters, 0);
    });
    applyFilters();
  });
})();
