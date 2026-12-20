import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  addDaysIso,
  buildIcs,
  buildMonthGrid,
  eventCoversDay,
  eventOverlapsMonth,
  filterEvents,
  formatDateRange,
  getEventStatus,
  getMonthDirection,
  normalizeCalendarData,
  pickSpotlight
} from "./app.js";

const raw = JSON.parse(readFileSync(new URL("./data.json", import.meta.url), "utf8"));
const data = normalizeCalendarData(raw);

test("normalizes all 62 events and 15 months from data.json", () => {
  assert.equal(data.academicYear, "2026/2027");
  assert.equal(data.institution, "Politeknik Negeri Batam");
  assert.equal(data.categories.length, 6);
  assert.equal(data.semesters.length, 2);
  assert.equal(data.events.length, 62);
  assert.equal(data.months.length, 15);
  assert.equal(data.months[0].key, "2026-07");
  assert.equal(data.months.at(-1).key, "2027-09");
});

test("multi-day overlap and inclusive duration math work across month boundaries", () => {
  const liburGenap = data.events.find((ev) => ev.id === 1);
  assert.equal(liburGenap.durationDays, 33);
  assert.equal(eventOverlapsMonth(liburGenap, 2026, 7), true);
  assert.equal(eventOverlapsMonth(liburGenap, 2026, 8), true);
  assert.equal(eventOverlapsMonth(liburGenap, 2026, 9), false);
  assert.equal(eventCoversDay(liburGenap, "2026-08-01"), true);
  assert.equal(eventCoversDay(liburGenap, "2026-08-22"), false);
});

test("filterEvents narrows by semester, categories, and search query", () => {
  const onlyHolidays = filterEvents(data.events, { categories: new Set([4]) });
  assert.ok(onlyHolidays.length > 0);
  assert.ok(onlyHolidays.every((ev) => ev.categoryId === 4));

  const atsMatches = filterEvents(data.events, { query: "ATS" });
  assert.equal(atsMatches.length, 4);

  const genapOnly = filterEvents(data.events, { semester: "2" });
  assert.equal(genapOnly.length, 31);

  const none = filterEvents(data.events, { query: "tidak-ada-agenda-ini" });
  assert.equal(none.length, 0);
});

test("buildMonthGrid starts Monday and covers full weeks", () => {
  const dec2026 = buildMonthGrid(2026, 12);
  assert.equal(dec2026.length % 7, 0);
  assert.equal(dec2026[0].iso, "2026-11-30");
  assert.equal(dec2026.filter((c) => c.isCurrentMonth).length, 31);
});

test("date range uses Indonesian s.d. with zero em dashes", () => {
  assert.equal(formatDateRange("2026-08-17", "2026-08-17", "short"), "17 Agu 2026");
  assert.equal(formatDateRange("2026-11-02", "2026-11-13", "short"), "2 s.d. 13 Nov 2026");
  assert.equal(formatDateRange("2026-07-20", "2026-08-21", "short"), "20 Jul s.d. 21 Agu 2026");
  assert.equal(formatDateRange("2026-12-24", "2026-12-25", "full").includes("\u2014"), false);
});

test("ICS export uses RFC 5545 exclusive DTEND", () => {
  const natal = data.events.find((ev) => ev.id === 19);
  const ics = buildIcs([natal], data);
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20261224"));
  assert.ok(ics.includes(`DTEND;VALUE=DATE:${addDaysIso("2026-12-25", 1).replace(/-/g, "")}`));
  assert.ok(ics.includes("SUMMARY:Hari Raya Natal"));
});

test("spotlight and event status compute real relative state", () => {
  const spot = pickSpotlight(data.events, "2026-12-21");
  assert.equal(spot.kind, "upcoming");
  assert.equal(spot.primary.id, 19);
  assert.equal(spot.daysUntil, 3);
  assert.equal(getEventStatus(spot.primary, "2026-12-24").kind, "ongoing");
});

test("getMonthDirection computes directional sign for month transitions", () => {
  assert.equal(getMonthDirection(4, 5), 1);
  assert.equal(getMonthDirection(5, 4), -1);
  assert.equal(getMonthDirection(5, 5), 0);
});
