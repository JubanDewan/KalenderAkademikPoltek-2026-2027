const MONTHS_FULL = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

const DAYS_FULL = [
  "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"
];

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(iso) {
  if (typeof iso !== "string" || !ISO_DATE_RE.test(iso)) {
    throw new Error(`Format tanggal tidak valid: ${iso}`);
  }
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function toUtcMs(iso) {
  const { year, month, day } = parseIsoDate(iso);
  return Date.UTC(year, month - 1, day);
}

export function formatIso(year, month, day) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function addDaysIso(iso, deltaDays) {
  const dt = new Date(toUtcMs(iso) + deltaDays * MS_PER_DAY);
  return formatIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDays(startIso, endIso) {
  return Math.round((toUtcMs(endIso) - toUtcMs(startIso)) / MS_PER_DAY);
}

export function getDaysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getLocalTodayIso(now = new Date()) {
  return formatIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function formatDateRange(startIso, endIso, mode = "short") {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  const months = mode === "full" ? MONTHS_FULL : MONTHS_SHORT;

  if (mode === "full") {
    const startWeekday = DAYS_FULL[new Date(toUtcMs(startIso)).getUTCDay()];
    const endWeekday = DAYS_FULL[new Date(toUtcMs(endIso)).getUTCDay()];
    const startText = `${startWeekday}, ${s.day} ${months[s.month - 1]} ${s.year}`;
    if (startIso === endIso) return startText;
    return `${startText} s.d. ${endWeekday}, ${e.day} ${months[e.month - 1]} ${e.year}`;
  }

  if (startIso === endIso) {
    return `${s.day} ${months[s.month - 1]} ${s.year}`;
  }
  if (s.year === e.year && s.month === e.month) {
    return `${s.day} s.d. ${e.day} ${months[s.month - 1]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${months[s.month - 1]} s.d. ${e.day} ${months[e.month - 1]} ${s.year}`;
  }
  return `${s.day} ${months[s.month - 1]} ${s.year} s.d. ${e.day} ${months[e.month - 1]} ${e.year}`;
}

export function formatSingleDayFull(iso) {
  const { year, month, day } = parseIsoDate(iso);
  const weekday = DAYS_FULL[new Date(toUtcMs(iso)).getUTCDay()];
  return `${weekday}, ${day} ${MONTHS_FULL[month - 1]} ${year}`;
}

export function getEventStatus(event, todayIso) {
  if (todayIso < event.start) {
    const days = diffDays(todayIso, event.start);
    return { kind: "upcoming", days, label: days === 1 ? "Besok" : `${days} hari lagi` };
  }
  if (todayIso > event.end) {
    return { kind: "past", days: 0, label: "Sudah berlalu" };
  }
  return { kind: "ongoing", days: 0, label: "Sedang berlangsung" };
}

export function normalizeCalendarData(raw) {
  if (!raw || !Array.isArray(raw.kategori_agenda) || !Array.isArray(raw.semesters)) {
    throw new Error("Struktur data.json tidak memiliki kategori_agenda atau semesters.");
  }

  const categories = raw.kategori_agenda.map((cat) => ({
    id: Number(cat.id_kategori),
    name: String(cat.nama_kategori || ""),
    color: String(cat.warna_label || "#1A4480")
  }));
  const catById = new Map(categories.map((c) => [c.id, c]));

  const semesters = [];
  const events = [];

  for (const sem of raw.semesters) {
    const semId = Number(sem.id_semester);
    const semName = String(sem.nama_semester || `Semester ${semId}`);
    const semShort = /ganjil/i.test(semName) ? "Ganjil" : /genap/i.test(semName) ? "Genap" : semName;
    semesters.push({ id: semId, name: semName, short: semShort });

    for (const item of sem.agenda || []) {
      const start = item.tanggal_mulai;
      const end = item.tanggal_selesai >= start ? item.tanggal_selesai : start;
      parseIsoDate(start);
      parseIsoDate(end);
      const catId = Number(item.id_kategori);
      const cat = catById.get(catId);
      const durationDays = diffDays(start, end) + 1;
      const startParts = parseIsoDate(start);
      const endParts = parseIsoDate(end);

      events.push({
        id: Number(item.id_agenda),
        categoryId: catId,
        categoryName: cat ? cat.name : "Lainnya",
        categoryColor: cat ? cat.color : "#1A4480",
        semesterId: semId,
        semesterName: semName,
        semesterShort: semShort,
        title: String(item.nama_kegiatan || ""),
        start,
        end,
        durationDays,
        note: item.keterangan ? String(item.keterangan) : null,
        isTentative: Boolean(item.is_tentatif),
        searchBlob: [
          item.nama_kegiatan,
          item.keterangan || "",
          cat ? cat.name : "",
          semName,
          MONTHS_FULL[startParts.month - 1],
          MONTHS_FULL[endParts.month - 1],
          String(startParts.year),
          String(endParts.year)
        ].join(" ").toLowerCase()
      });
    }
  }

  // Show specific single-day milestones ahead of multi-month windows starting on the same date.
  events.sort((a, b) => {
    if (a.start !== b.start) return a.start.localeCompare(b.start);
    if (a.durationDays !== b.durationDays) return a.durationDays - b.durationDays;
    return a.id - b.id;
  });

  const months = buildAcademicMonths(events);

  return {
    academicYear: String(raw.tahun_akademik || "2026/2027"),
    institution: String(raw.institusi || "Politeknik Negeri Batam"),
    note: String(raw.catatan || ""),
    categories,
    semesters,
    events,
    months
  };
}

export function buildAcademicMonths(events) {
  if (!events.length) return [];
  let minIso = events[0].start;
  let maxIso = events[0].end;
  for (const ev of events) {
    if (ev.start < minIso) minIso = ev.start;
    if (ev.end > maxIso) maxIso = ev.end;
  }
  const start = parseIsoDate(minIso);
  const end = parseIsoDate(maxIso);
  const list = [];
  let y = start.year;
  let m = start.month;
  while (y < end.year || (y === end.year && m <= end.month)) {
    list.push({
      key: `${y}-${String(m).padStart(2, "0")}`,
      year: y,
      month: m,
      labelFull: `${MONTHS_FULL[m - 1]} ${y}`,
      labelShort: MONTHS_SHORT[m - 1],
      yearShort: String(y).slice(-2)
    });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return list;
}

export function eventOverlapsMonth(event, year, month) {
  const monthStart = formatIso(year, month, 1);
  const monthEnd = formatIso(year, month, getDaysInMonth(year, month));
  return event.start <= monthEnd && event.end >= monthStart;
}

export function eventCoversDay(event, dayIso) {
  return event.start <= dayIso && event.end >= dayIso;
}

export function filterEvents(events, { semester = "all", categories = null, query = "" }) {
  const q = query.trim().toLowerCase();
  return events.filter((ev) => {
    if (semester !== "all" && String(ev.semesterId) !== String(semester)) return false;
    if (categories && !categories.has(ev.categoryId)) return false;
    if (q && !ev.searchBlob.includes(q)) return false;
    return true;
  });
}

export function buildMonthGrid(year, month) {
  const firstWeekdayMon = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const totalDays = getDaysInMonth(year, month);
  const totalCells = Math.ceil((firstWeekdayMon + totalDays) / 7) * 7;
  const firstGridIso = addDaysIso(formatIso(year, month, 1), -firstWeekdayMon);

  const cells = [];
  for (let i = 0; i < totalCells; i += 1) {
    const iso = addDaysIso(firstGridIso, i);
    const parts = parseIsoDate(iso);
    cells.push({
      iso,
      day: parts.day,
      month: parts.month,
      year: parts.year,
      isCurrentMonth: parts.year === year && parts.month === month
    });
  }
  return cells;
}

function escapeIcsText(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function toIcsDate(iso) {
  return iso.replace(/-/g, "");
}

export function buildIcs(events, meta) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Politeknik Negeri Batam//Kalender Akademik//ID",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(`Kalender Akademik ${meta.academicYear} ${meta.institution}`)}`
  ];

  for (const ev of events) {
    // RFC 5545 all-day DTEND is exclusive, so add 1 day to inclusive end date.
    const dtEndExclusive = addDaysIso(ev.end, 1);
    const descParts = [ev.semesterName, ev.note, meta.note].filter(Boolean);
    lines.push(
      "BEGIN:VEVENT",
      `UID:polibatam-${meta.academicYear.replace(/\W+/g, "")}-${ev.id}@kalender.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(ev.start)}`,
      `DTEND;VALUE=DATE:${toIcsDate(dtEndExclusive)}`,
      `SUMMARY:${escapeIcsText(ev.title)}`,
      `CATEGORIES:${escapeIcsText(ev.categoryName)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join(" | "))}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function pickSpotlight(events, todayIso) {
  const ongoing = events.filter((ev) => eventCoversDay(ev, todayIso));
  if (ongoing.length > 0) {
    return { kind: "ongoing", primary: ongoing[0], extraCount: ongoing.length - 1 };
  }
  const upcoming = events.filter((ev) => ev.start > todayIso);
  if (upcoming.length > 0) {
    const first = upcoming[0];
    const sameDayExtras = upcoming.filter((ev) => ev.start === first.start).length - 1;
    return {
      kind: "upcoming",
      primary: first,
      daysUntil: diffDays(todayIso, first.start),
      extraCount: sameDayExtras
    };
  }
  return { kind: "finished", primary: events[events.length - 1] || null, extraCount: 0 };
}

export function getMonthDirection(prevIndex, nextIndex) {
  if (nextIndex > prevIndex) return 1;
  if (nextIndex < prevIndex) return -1;
  return 0;
}

const EASE_ENTER = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_MOVE = "cubic-bezier(0.22, 1, 0.36, 1)";

function prefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function animateEl(el, keyframes, { duration = 240, easing = EASE_ENTER, delay = 0, reducedFadeFrom = 0 } = {}) {
  if (!el || typeof el.animate !== "function") return;
  for (const running of el.getAnimations()) running.cancel();

  if (prefersReducedMotion()) {
    el.animate([{ opacity: reducedFadeFrom }, { opacity: 1 }], {
      duration: Math.min(duration, 150),
      easing: "ease-out"
    });
    return;
  }

  el.animate(keyframes, {
    duration,
    easing,
    delay,
    fill: delay > 0 ? "backwards" : "none"
  });
}

function staggerItems(container, selector, { distance = 8, duration = 220, step = 28, cap = 6 } = {}) {
  if (!container) return;
  const items = [...container.querySelectorAll(selector)].slice(0, cap);
  if (items.length === 0) return;

  if (prefersReducedMotion()) {
    animateEl(container, [{ opacity: 0.4 }, { opacity: 1 }], { duration: 140, reducedFadeFrom: 0.4 });
    return;
  }

  items.forEach((item, index) => {
    animateEl(
      item,
      [
        { opacity: 0, transform: `translateY(${distance}px)` },
        { opacity: 1, transform: "translateY(0)" }
      ],
      { duration, easing: EASE_ENTER, delay: index * step }
    );
  });
}

function syncSegmentIndicator(groupEl, activeSelector, animate = true) {
  if (!groupEl) return;
  const indicator = groupEl.querySelector(".seg-indicator");
  const activeBtn = groupEl.querySelector(activeSelector);
  if (!indicator || !activeBtn) return;

  // Batch layout reads before writing styles to prevent layout thrashing.
  const hadIndicator = groupEl.classList.contains("has-indicator");
  const prevRect = hadIndicator ? indicator.getBoundingClientRect() : null;
  const groupRect = groupEl.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  if (btnRect.width === 0) return;

  const targetLeft = btnRect.left - groupRect.left - groupEl.clientLeft;
  indicator.style.transform = `translateX(${targetLeft}px)`;
  indicator.style.width = `${btnRect.width}px`;
  indicator.style.opacity = "1";
  groupEl.classList.add("has-indicator");

  if (!animate || !prevRect || prevRect.width === 0 || typeof indicator.animate !== "function") return;
  const dx = prevRect.left - btnRect.left;
  const sx = prevRect.width / btnRect.width;
  if (Math.abs(dx) < 0.5 && Math.abs(sx - 1) < 0.01) return;

  for (const running of indicator.getAnimations()) running.cancel();
  if (prefersReducedMotion()) {
    indicator.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 140, easing: "ease-out" });
    return;
  }

  indicator.animate(
    [
      { transform: `translateX(${targetLeft + dx}px) scaleX(${sx})` },
      { transform: `translateX(${targetLeft}px) scaleX(1)` }
    ],
    { duration: 220, easing: EASE_MOVE }
  );
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function createCheckSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "12");
  svg.setAttribute("height", "12");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M2.5 6.2 4.8 8.5 9.5 3.5");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  return svg;
}

function triggerIcsDownload(filename, content) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function initApp() {
  const dom = {
    pageTitle: document.getElementById("page-title"),
    institution: document.getElementById("institution-name"),
    footerInstitution: document.getElementById("footer-institution"),
    exportIcsBtn: document.getElementById("export-ics-btn"),
    printBtn: document.getElementById("print-btn"),
    liveStatus: document.getElementById("live-status"),
    loading: document.getElementById("state-loading"),
    error: document.getElementById("state-error"),
    errorDetail: document.getElementById("error-detail"),
    retryBtn: document.getElementById("retry-load-btn"),
    localFileInput: document.getElementById("local-json-input"),
    appContent: document.getElementById("app-content"),
    spotlightBlock: document.getElementById("spotlight-block"),
    officialNoteText: document.getElementById("official-note-text"),
    yearStrip: document.getElementById("year-strip"),
    visibleCountLabel: document.getElementById("visible-count-label"),
    viewTabs: document.querySelector(".view-tabs"),
    tabCalendar: document.getElementById("tab-calendar"),
    tabAgenda: document.getElementById("tab-agenda"),
    semesterFilters: document.getElementById("semester-filters"),
    searchInput: document.getElementById("search-input"),
    searchResultMeta: document.getElementById("search-result-meta"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    categoryFilters: document.getElementById("category-filters"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    emptyState: document.getElementById("state-empty"),
    emptyDetail: document.getElementById("empty-detail"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    detailSection: document.getElementById("detail-section"),
    panelCalendar: document.getElementById("panel-calendar"),
    panelAgenda: document.getElementById("panel-agenda"),
    monthTitle: document.getElementById("calendar-month-title"),
    todayBtn: document.getElementById("today-btn"),
    prevMonthBtn: document.getElementById("prev-month-btn"),
    nextMonthBtn: document.getElementById("next-month-btn"),
    calendarGrid: document.getElementById("calendar-grid"),
    selectedDayHeading: document.getElementById("selected-day-heading"),
    selectedDayMeta: document.getElementById("selected-day-meta"),
    selectedDayList: document.getElementById("selected-day-list"),
    monthEventsCount: document.getElementById("month-events-count"),
    monthEventsList: document.getElementById("month-events-list"),
    agendaGroups: document.getElementById("agenda-groups"),
    dialog: document.getElementById("event-dialog"),
    dialogMeta: document.getElementById("dialog-meta"),
    dialogTitle: document.getElementById("dialog-title"),
    dialogDate: document.getElementById("dialog-date"),
    dialogDuration: document.getElementById("dialog-duration"),
    dialogStatus: document.getElementById("dialog-status"),
    dialogSemester: document.getElementById("dialog-semester"),
    dialogNoteRow: document.getElementById("dialog-note-row"),
    dialogNote: document.getElementById("dialog-note"),
    dialogDisclaimer: document.getElementById("dialog-disclaimer"),
    dialogIcsBtn: document.getElementById("dialog-ics-btn"),
    dialogCloseBtn: document.getElementById("dialog-close-btn"),
    dialogCloseIcon: document.getElementById("dialog-close-icon")
  };

  const todayIso = getLocalTodayIso();
  const state = {
    data: null,
    view: "calendar",
    semester: "all",
    activeCategories: new Set(),
    query: "",
    activeMonthIndex: 0,
    selectedDayIso: todayIso,
    dialogEvent: null,
    lastTriggerEl: null
  };

  function announce(message) {
    dom.liveStatus.textContent = "";
    requestAnimationFrame(() => {
      dom.liveStatus.textContent = message;
    });
  }

  function showLoading() {
    dom.loading.hidden = false;
    dom.error.hidden = true;
    dom.appContent.hidden = true;
    dom.exportIcsBtn.disabled = true;
    dom.printBtn.disabled = true;
  }

  function showError(message) {
    dom.loading.hidden = true;
    dom.error.hidden = false;
    dom.appContent.hidden = true;
    dom.exportIcsBtn.disabled = true;
    dom.printBtn.disabled = true;
    dom.errorDetail.textContent = message;
    announce(`Gagal memuat kalender: ${message}`);
  }

  function getInitialMonthAndDay(data) {
    const todayParts = parseIsoDate(todayIso);
    const idx = data.months.findIndex((m) => m.year === todayParts.year && m.month === todayParts.month);
    if (idx !== -1) {
      return { monthIndex: idx, dayIso: todayIso };
    }
    const firstMonth = data.months[0];
    return {
      monthIndex: 0,
      dayIso: firstMonth ? formatIso(firstMonth.year, firstMonth.month, 1) : todayIso
    };
  }

  function hydrateData(raw) {
    const data = normalizeCalendarData(raw);
    state.data = data;
    state.activeCategories = new Set(data.categories.map((c) => c.id));
    state.semester = "all";
    state.query = "";
    dom.searchInput.value = "";
    dom.clearSearchBtn.hidden = true;

    const initial = getInitialMonthAndDay(data);
    state.activeMonthIndex = initial.monthIndex;
    state.selectedDayIso = initial.dayIso;

    const titleText = `Kalender Akademik ${data.academicYear}`;
    dom.pageTitle.textContent = titleText;
    dom.institution.textContent = data.institution;
    dom.footerInstitution.textContent = `${data.institution}, Tahun Akademik ${data.academicYear}`;
    document.title = `${titleText} | ${data.institution}`;
    dom.officialNoteText.textContent = data.note;

    dom.loading.hidden = true;
    dom.error.hidden = true;
    dom.appContent.hidden = false;
    dom.exportIcsBtn.disabled = false;
    dom.printBtn.disabled = false;

    renderAll({ reason: "init" });
    syncSegmentIndicator(dom.viewTabs, '[aria-selected="true"]', false);
    syncSegmentIndicator(dom.semesterFilters, '[aria-pressed="true"]', false);
    announce(`Kalender Akademik ${data.academicYear} dimuat dengan ${data.events.length} agenda.`);
  }

  async function loadFromFetch() {
    showLoading();
    try {
      const response = await fetch("./data.json", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Server mengembalikan status ${response.status} saat mengambil data.json.`);
      }
      const json = await response.json();
      hydrateData(json);
    } catch (err) {
      const isFileProto = window.location.protocol === "file:";
      const msg = isFileProto
        ? "Browser membatasi pembacaan data.json langsung dari file://. Jalankan lewat server lokal atau klik Pilih data.json lokal di bawah."
        : `Tidak dapat memuat data.json (${err.message}). Periksa berkas lalu coba muat ulang.`;
      showError(msg);
    }
  }

  function hasActiveFilters() {
    if (!state.data) return false;
    return (
      state.semester !== "all" ||
      state.query.trim() !== "" ||
      state.activeCategories.size !== state.data.categories.length
    );
  }

  function getFilteredEvents() {
    return filterEvents(state.data.events, {
      semester: state.semester,
      categories: state.activeCategories,
      query: state.query
    });
  }

  function openEventDialog(ev, triggerEl) {
    state.dialogEvent = ev;
    state.lastTriggerEl = triggerEl || document.activeElement;

    dom.dialogMeta.replaceChildren();
    const catTag = createEl("span", `cat-tag cat-${ev.categoryId}`);
    catTag.appendChild(createEl("span", "cat-square"));
    catTag.appendChild(document.createTextNode(ev.categoryName));
    dom.dialogMeta.appendChild(catTag);

    if (ev.isTentative) {
      dom.dialogMeta.appendChild(createEl("span", "semester-tag", "Tentatif"));
    }

    dom.dialogTitle.textContent = ev.title;
    dom.dialogDate.textContent = formatDateRange(ev.start, ev.end, "full");
    dom.dialogDuration.textContent = `${ev.durationDays} hari`;
    dom.dialogStatus.textContent = getEventStatus(ev, todayIso).label;
    dom.dialogSemester.textContent = ev.semesterName;

    if (ev.note) {
      dom.dialogNoteRow.hidden = false;
      dom.dialogNote.textContent = ev.note;
    } else {
      dom.dialogNoteRow.hidden = true;
      dom.dialogNote.textContent = "";
    }
    dom.dialogDisclaimer.textContent = state.data.note;

    if (typeof dom.dialog.showModal === "function") {
      dom.dialog.showModal();
    } else {
      dom.dialog.setAttribute("open", "");
    }
  }

  function closeEventDialog() {
    if (dom.dialog.open) {
      dom.dialog.close();
    }
    if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
      state.lastTriggerEl.focus();
    }
  }

  function jumpToEvent(ev) {
    const startParts = parseIsoDate(ev.start);
    const idx = state.data.months.findIndex(
      (m) => m.year === startParts.year && m.month === startParts.month
    );
    if (idx !== -1) {
      const dir = getMonthDirection(state.activeMonthIndex, idx);
      state.activeMonthIndex = idx;
      state.selectedDayIso = ev.start;
      setView("calendar", false);
      renderAll({ reason: "month", direction: dir });
    }
    openEventDialog(ev, document.activeElement);
  }

  function renderSpotlight() {
    const spot = pickSpotlight(state.data.events, todayIso);
    dom.spotlightBlock.replaceChildren();

    const copy = createEl("div", "spotlight-copy");
    if (spot.kind === "ongoing") {
      const kicker = spot.extraCount > 0
        ? `Sedang berlangsung hari ini (+${spot.extraCount} agenda lain)`
        : "Sedang berlangsung hari ini";
      copy.appendChild(createEl("p", "spotlight-kicker", kicker));
      copy.appendChild(createEl("p", "spotlight-title", spot.primary.title));
      copy.appendChild(createEl("p", "spotlight-date", formatDateRange(spot.primary.start, spot.primary.end, "short")));
      dom.spotlightBlock.appendChild(copy);

      const action = createEl("button", "btn btn-secondary btn-compact", "Lihat rincian");
      action.type = "button";
      action.addEventListener("click", (e) => openEventDialog(spot.primary, e.currentTarget));
      dom.spotlightBlock.appendChild(action);
    } else if (spot.kind === "upcoming") {
      const daysLabel = spot.daysUntil === 1 ? "besok" : `${spot.daysUntil} hari lagi`;
      const kicker = spot.extraCount > 0
        ? `Agenda terdekat (${daysLabel}, +${spot.extraCount} agenda di tanggal sama)`
        : `Agenda terdekat (${daysLabel})`;
      copy.appendChild(createEl("p", "spotlight-kicker", kicker));
      copy.appendChild(createEl("p", "spotlight-title", spot.primary.title));
      copy.appendChild(createEl("p", "spotlight-date", formatDateRange(spot.primary.start, spot.primary.end, "short")));
      dom.spotlightBlock.appendChild(copy);

      const action = createEl("button", "btn btn-secondary btn-compact", "Lihat jadwal");
      action.type = "button";
      action.addEventListener("click", () => jumpToEvent(spot.primary));
      dom.spotlightBlock.appendChild(action);
    } else {
      copy.appendChild(createEl("p", "spotlight-kicker", `Tahun Akademik ${state.data.academicYear}`));
      copy.appendChild(createEl("p", "spotlight-title", "Seluruh jadwal tahun akademik telah berlangsung"));
      dom.spotlightBlock.appendChild(copy);
    }
  }

  function renderYearStrip(filteredEvents) {
    dom.yearStrip.replaceChildren();
    const total = state.data.events.length;
    dom.visibleCountLabel.textContent = filteredEvents.length === total
      ? `${total} agenda`
      : `${filteredEvents.length} dari ${total} agenda`;

    state.data.months.forEach((m, index) => {
      const monthEvents = filteredEvents.filter((ev) => eventOverlapsMonth(ev, m.year, m.month));
      const uniqueCats = [...new Set(monthEvents.map((ev) => ev.categoryId))].slice(0, 4);
      const isActive = index === state.activeMonthIndex;

      const btn = createEl("button", `month-pill${monthEvents.length === 0 ? " month-pill-empty" : ""}`);
      btn.type = "button";
      btn.dataset.monthKey = m.key;
      btn.setAttribute("role", "listitem");
      btn.setAttribute("aria-label", `${m.labelFull}, ${monthEvents.length} agenda`);
      if (isActive) btn.setAttribute("aria-current", "true");

      const top = createEl("span", "month-pill-top");
      top.appendChild(createEl("span", "month-pill-name", m.labelShort));
      top.appendChild(createEl("span", "month-pill-year", m.yearShort));

      const bottom = createEl("span", "month-pill-bottom");
      const dots = createEl("span", "month-pill-dots");
      for (const catId of uniqueCats) {
        const dotWrap = createEl("span", `cat-${catId}`);
        dotWrap.appendChild(createEl("span", "cat-square"));
        dots.appendChild(dotWrap);
      }
      bottom.appendChild(dots);
      bottom.appendChild(createEl("span", "month-pill-count", String(monthEvents.length)));

      btn.appendChild(top);
      btn.appendChild(bottom);

      btn.addEventListener("click", () => {
        const dir = getMonthDirection(state.activeMonthIndex, index);
        state.activeMonthIndex = index;
        state.selectedDayIso = formatIso(m.year, m.month, 1);
        renderAll({ reason: "month", direction: dir });
        const freshBtn = dom.yearStrip.querySelector(`[data-month-key="${m.key}"]`);
        if (freshBtn) freshBtn.focus({ preventScroll: true });
        if (state.view === "agenda") {
          const targetGroup = document.getElementById(`agenda-month-${m.key}`);
          if (targetGroup) {
            targetGroup.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
          }
        }
        announce(`Menampilkan ${m.labelFull}, ${monthEvents.length} agenda.`);
      });

      dom.yearStrip.appendChild(btn);
    });

    // Scroll only the horizontal month strip so clicking calendar arrows never jumps the page vertically.
    const activePill = dom.yearStrip.querySelector('[aria-current="true"]');
    if (activePill && dom.yearStrip.scrollWidth > dom.yearStrip.clientWidth) {
      const stripRect = dom.yearStrip.getBoundingClientRect();
      const pillRect = activePill.getBoundingClientRect();
      if (pillRect.left < stripRect.left || pillRect.right > stripRect.right) {
        dom.yearStrip.scrollLeft += pillRect.left - stripRect.left - (stripRect.width - pillRect.width) / 2;
      }
    }
  }

  function renderCategoryFilters() {
    const baseEvents = filterEvents(state.data.events, {
      semester: state.semester,
      categories: null,
      query: state.query
    });

    dom.categoryFilters.replaceChildren();
    for (const cat of state.data.categories) {
      const count = baseEvents.filter((ev) => ev.categoryId === cat.id).length;
      const isPressed = state.activeCategories.has(cat.id);

      const btn = createEl("button", `cat-filter-btn cat-${cat.id}`);
      btn.type = "button";
      btn.dataset.categoryId = String(cat.id);
      btn.setAttribute("aria-pressed", String(isPressed));

      const checkBox = createEl("span", "cat-filter-check");
      if (isPressed) {
        checkBox.appendChild(createCheckSvg());
      } else {
        checkBox.appendChild(createEl("span", "cat-square"));
      }

      btn.appendChild(checkBox);
      btn.appendChild(createEl("span", null, cat.name));
      btn.appendChild(createEl("span", "cat-filter-count", `(${count})`));

      btn.addEventListener("click", () => {
        if (state.activeCategories.has(cat.id)) {
          state.activeCategories.delete(cat.id);
        } else {
          state.activeCategories.add(cat.id);
        }
        renderAll({ reason: "filter" });
        const freshBtn = dom.categoryFilters.querySelector(`[data-category-id="${cat.id}"]`);
        if (freshBtn) freshBtn.focus({ preventScroll: true });
        const visible = getFilteredEvents().length;
        announce(`Filter ${cat.name} ${state.activeCategories.has(cat.id) ? "aktif" : "nonaktif"}. ${visible} agenda ditampilkan.`);
      });

      dom.categoryFilters.appendChild(btn);
    }

    dom.resetFiltersBtn.hidden = !hasActiveFilters();
  }

  function renderEventItemButton(ev) {
    const btn = createEl("button", "event-item-btn");
    btn.type = "button";

    const meta = createEl("div", "event-item-meta");
    const catTag = createEl("span", `cat-tag cat-${ev.categoryId}`);
    catTag.appendChild(createEl("span", "cat-square"));
    catTag.appendChild(document.createTextNode(ev.categoryName));
    meta.appendChild(catTag);
    meta.appendChild(createEl("span", "event-date-meta", formatDateRange(ev.start, ev.end, "short")));

    btn.appendChild(meta);
    btn.appendChild(createEl("span", "event-item-title", ev.title));
    if (ev.note) {
      btn.appendChild(createEl("span", "event-item-note", ev.note));
    }

    btn.addEventListener("click", (e) => openEventDialog(ev, e.currentTarget));
    return btn;
  }

  function renderCalendarView(filteredEvents, { reason = "none", direction = 0 } = {}) {
    const activeMonth = state.data.months[state.activeMonthIndex];
    if (!activeMonth) return;

    dom.monthTitle.textContent = activeMonth.labelFull;
    dom.prevMonthBtn.disabled = state.activeMonthIndex <= 0;
    dom.nextMonthBtn.disabled = state.activeMonthIndex >= state.data.months.length - 1;

    const cells = buildMonthGrid(activeMonth.year, activeMonth.month);
    dom.calendarGrid.replaceChildren();

    for (const cell of cells) {
      const dayEvents = filteredEvents.filter((ev) => eventCoversDay(ev, cell.iso));
      const cellClasses = ["cal-cell"];
      if (!cell.isCurrentMonth) cellClasses.push("is-outside");
      if (cell.iso === todayIso) cellClasses.push("is-today");
      if (cell.iso === state.selectedDayIso) cellClasses.push("is-selected");

      const cellEl = createEl("div", cellClasses.join(" "));
      cellEl.setAttribute("role", "gridcell");

      const dayBtn = createEl("button", "cal-day-btn");
      dayBtn.type = "button";
      dayBtn.dataset.dayIso = cell.iso;
      const labelSuffix = dayEvents.length > 0 ? `, ${dayEvents.length} agenda` : ", tidak ada agenda";
      dayBtn.setAttribute("aria-label", `${formatSingleDayFull(cell.iso)}${labelSuffix}`);
      if (cell.iso === state.selectedDayIso) {
        dayBtn.setAttribute("aria-pressed", "true");
      }

      dayBtn.appendChild(createEl("span", "cal-day-num", String(cell.day)));

      const dotRow = createEl("span", "cal-day-dots");
      dotRow.setAttribute("aria-hidden", "true");
      const uniqueCats = [...new Set(dayEvents.map((ev) => ev.categoryId))].slice(0, 4);
      for (const catId of uniqueCats) {
        const dotWrap = createEl("span", `cat-${catId}`);
        dotWrap.appendChild(createEl("span", "cat-square"));
        dotRow.appendChild(dotWrap);
      }
      dayBtn.appendChild(dotRow);

      dayBtn.addEventListener("click", () => {
        runWithCalendarAnchor(() => {
          const prevMonthIdx = state.activeMonthIndex;
          state.selectedDayIso = cell.iso;
          let monthChanged = false;
          if (!cell.isCurrentMonth) {
            const targetIdx = state.data.months.findIndex(
              (m) => m.year === cell.year && m.month === cell.month
            );
            if (targetIdx !== -1 && targetIdx !== prevMonthIdx) {
              state.activeMonthIndex = targetIdx;
              monthChanged = true;
            }
          }
          const reason = monthChanged ? "month" : "day";
          const dir = monthChanged ? getMonthDirection(prevMonthIdx, state.activeMonthIndex) : 0;
          renderCalendarView(filteredEvents, { reason, direction: dir });
          renderYearStrip(filteredEvents);
          const freshDay = dom.calendarGrid.querySelector(`[data-day-iso="${cell.iso}"]`);
          if (freshDay) freshDay.focus({ preventScroll: true });
          announce(`${formatSingleDayFull(cell.iso)}, ${dayEvents.length} agenda.`);
        });
      });

      cellEl.appendChild(dayBtn);

      if (dayEvents.length > 0) {
        const eventsWrap = createEl("div", `cal-events${dayEvents.length > 2 ? " is-dense" : ""}`);
        const maxVisible = 3;
        for (const ev of dayEvents.slice(0, maxVisible)) {
          const chip = createEl("button", `cal-event-chip cat-${ev.categoryId}`);
          chip.type = "button";
          chip.title = `${ev.title} (${formatDateRange(ev.start, ev.end, "short")})`;
          chip.appendChild(createEl("span", "cat-square"));
          chip.appendChild(createEl("span", "cal-event-text", ev.title));
          chip.addEventListener("click", (e) => openEventDialog(ev, e.currentTarget));
          eventsWrap.appendChild(chip);
        }
        if (dayEvents.length > maxVisible) {
          const moreBtn = createEl("button", "cal-more-btn", `+${dayEvents.length - maxVisible} lainnya`);
          moreBtn.type = "button";
          moreBtn.addEventListener("click", () => {
            state.selectedDayIso = cell.iso;
            renderCalendarView(filteredEvents, { reason: "day" });
            dom.selectedDayHeading.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
          });
          eventsWrap.appendChild(moreBtn);
        }
        cellEl.appendChild(eventsWrap);
      }

      dom.calendarGrid.appendChild(cellEl);
    }

    const selectedDayEvents = filteredEvents.filter((ev) => eventCoversDay(ev, state.selectedDayIso));
    dom.selectedDayHeading.textContent = formatSingleDayFull(state.selectedDayIso);
    dom.selectedDayMeta.textContent = selectedDayEvents.length > 0
      ? `${selectedDayEvents.length} agenda aktif pada tanggal ini`
      : "Tidak ada agenda pada tanggal terpilih";

    dom.selectedDayList.replaceChildren();
    if (selectedDayEvents.length === 0) {
      dom.selectedDayList.appendChild(
        createEl("p", "panel-empty", "Pilih tanggal bertanda warna di kalender atau lihat daftar agenda bulan ini di bawah.")
      );
    } else {
      for (const ev of selectedDayEvents) {
        dom.selectedDayList.appendChild(renderEventItemButton(ev));
      }
    }

    const monthEvents = filteredEvents.filter((ev) =>
      eventOverlapsMonth(ev, activeMonth.year, activeMonth.month)
    );
    dom.monthEventsCount.textContent = `${monthEvents.length} agenda`;
    dom.monthEventsList.replaceChildren();
    if (monthEvents.length === 0) {
      dom.monthEventsList.appendChild(
        createEl("p", "panel-empty", `Tidak ada agenda yang cocok pada ${activeMonth.labelFull}.`)
      );
    } else {
      for (const ev of monthEvents) {
        dom.monthEventsList.appendChild(renderEventItemButton(ev));
      }
    }

    if (reason === "month" && direction !== 0) {
      animateEl(
        dom.monthTitle,
        [
          { opacity: 0, transform: `translateX(${direction * 12}px)` },
          { opacity: 1, transform: "translateX(0)" }
        ],
        { duration: 240 }
      );
      animateEl(
        dom.calendarGrid,
        [
          { opacity: 0.25, transform: `translateX(${direction * 20}px)` },
          { opacity: 1, transform: "translateX(0)" }
        ],
        { duration: 260, reducedFadeFrom: 0.45 }
      );
      staggerItems(dom.selectedDayList, ".event-item-btn, .panel-empty", { distance: 8, duration: 220 });
      staggerItems(dom.monthEventsList, ".event-item-btn, .panel-empty", { distance: 8, duration: 220 });
    } else if (reason === "day") {
      animateEl(
        dom.selectedDayHeading,
        [
          { opacity: 0.35, transform: "translateY(4px)" },
          { opacity: 1, transform: "translateY(0)" }
        ],
        { duration: 180, reducedFadeFrom: 0.5 }
      );
      staggerItems(dom.selectedDayList, ".event-item-btn, .panel-empty", { distance: 8, duration: 210 });
    } else if (reason === "filter") {
      animateEl(
        dom.calendarGrid,
        [{ opacity: 0.6 }, { opacity: 1 }],
        { duration: 180, reducedFadeFrom: 0.6 }
      );
      staggerItems(dom.selectedDayList, ".event-item-btn, .panel-empty", { distance: 6, duration: 190 });
      staggerItems(dom.monthEventsList, ".event-item-btn, .panel-empty", { distance: 6, duration: 190 });
    }
  }

  function renderAgendaView(filteredEvents) {
    dom.agendaGroups.replaceChildren();

    for (const m of state.data.months) {
      const monthEvents = filteredEvents.filter((ev) => eventOverlapsMonth(ev, m.year, m.month));
      if (monthEvents.length === 0) continue;

      const group = createEl("section", "agenda-month-group");
      group.id = `agenda-month-${m.key}`;
      group.setAttribute("aria-labelledby", `agenda-head-${m.key}`);

      const head = createEl("div", "agenda-month-head");
      const h2 = createEl("h2", "agenda-month-title", m.labelFull);
      h2.id = `agenda-head-${m.key}`;
      head.appendChild(h2);
      head.appendChild(createEl("span", "count-text", `${monthEvents.length} agenda`));
      group.appendChild(head);

      const ul = createEl("ul", "agenda-rows");
      for (const ev of monthEvents) {
        const li = createEl("li", "agenda-row-li");
        const rowBtn = createEl("button", "agenda-row-btn");
        rowBtn.type = "button";

        const dateCol = createEl("div", "agenda-row-date");
        dateCol.appendChild(createEl("span", "agenda-row-span", formatDateRange(ev.start, ev.end, "short")));
        dateCol.appendChild(createEl("span", "agenda-row-dur", `${ev.durationDays} hari`));

        const mainCol = createEl("div", "agenda-row-main");
        mainCol.appendChild(createEl("span", "agenda-row-title", ev.title));
        if (ev.note) {
          mainCol.appendChild(createEl("span", "agenda-row-sub", ev.note));
        }

        const tagsCol = createEl("div", "agenda-row-tags");
        const catTag = createEl("span", `cat-tag cat-${ev.categoryId}`);
        catTag.appendChild(createEl("span", "cat-square"));
        catTag.appendChild(document.createTextNode(ev.categoryName));
        tagsCol.appendChild(catTag);
        tagsCol.appendChild(createEl("span", "semester-tag", ev.semesterShort));

        rowBtn.appendChild(dateCol);
        rowBtn.appendChild(mainCol);
        rowBtn.appendChild(tagsCol);
        rowBtn.addEventListener("click", (e) => openEventDialog(ev, e.currentTarget));

        li.appendChild(rowBtn);
        ul.appendChild(li);
      }

      group.appendChild(ul);
      dom.agendaGroups.appendChild(group);
    }
  }

  function setView(viewName, shouldAnnounce = true) {
    if (state.view === viewName && shouldAnnounce) return;
    state.view = viewName;
    const isCal = viewName === "calendar";
    dom.tabCalendar.setAttribute("aria-selected", String(isCal));
    dom.tabCalendar.tabIndex = isCal ? 0 : -1;
    dom.tabAgenda.setAttribute("aria-selected", String(!isCal));
    dom.tabAgenda.tabIndex = isCal ? -1 : 0;

    syncSegmentIndicator(dom.viewTabs, '[aria-selected="true"]', true);
    renderAll({ reason: "view" });
    if (shouldAnnounce) {
      announce(isCal ? "Tampilan kalender bulanan aktif." : "Tampilan daftar agenda aktif.");
    }
  }

  function resetAllFilters() {
    if (!state.data) return;
    state.semester = "all";
    state.query = "";
    state.activeCategories = new Set(state.data.categories.map((c) => c.id));
    dom.searchInput.value = "";
    dom.clearSearchBtn.hidden = true;
    for (const btn of dom.semesterFilters.querySelectorAll(".seg-btn")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.semester === "all"));
    }
    syncSegmentIndicator(dom.semesterFilters, '[aria-pressed="true"]', true);
    renderAll({ reason: "filter" });
    announce(`Semua filter direset. ${state.data.events.length} agenda ditampilkan.`);
  }

  function renderAll({ reason = "none", direction = 0 } = {}) {
    if (!state.data) return;
    const filtered = getFilteredEvents();
    const wasEmpty = !dom.emptyState.hidden;

    renderSpotlight();
    renderYearStrip(filtered);
    renderCategoryFilters();

    const total = state.data.events.length;
    if (dom.searchResultMeta) {
      dom.searchResultMeta.textContent = state.query.trim()
        ? `${filtered.length} dari ${total} agenda cocok`
        : `${filtered.length} agenda ditampilkan`;
    }

    dom.exportIcsBtn.disabled = filtered.length === 0;

    if (filtered.length === 0) {
      dom.emptyState.hidden = false;
      dom.detailSection.hidden = true;
      dom.panelCalendar.hidden = true;
      dom.panelAgenda.hidden = true;
      dom.emptyDetail.textContent = state.query.trim()
        ? `Tidak ditemukan agenda untuk "${state.query.trim()}" pada filter yang aktif.`
        : "Tidak ada kategori atau semester yang cocok. Aktifkan kembali filter untuk menampilkan agenda.";
      if (!wasEmpty) {
        animateEl(
          dom.emptyState,
          [
            { opacity: 0, transform: "translateY(8px)" },
            { opacity: 1, transform: "translateY(0)" }
          ],
          { duration: 220 }
        );
      }
      return;
    }

    dom.emptyState.hidden = true;
    const isCal = state.view === "calendar";
    dom.detailSection.hidden = false;
    dom.panelCalendar.hidden = !isCal;
    dom.panelAgenda.hidden = isCal;

    // Keep detail cards synced even when Daftar agenda tab is active.
    if (isCal) {
      renderCalendarView(filtered, { reason, direction });
      if (reason === "view" || wasEmpty) {
        animateEl(
          dom.panelCalendar,
          [
            { opacity: 0, transform: "translateY(10px)" },
            { opacity: 1, transform: "translateY(0)" }
          ],
          { duration: 260 }
        );
      }
    } else {
      renderCalendarView(filtered, { reason: "none", direction: 0 });
      renderAgendaView(filtered);
      if (reason === "view" || reason === "filter" || wasEmpty) {
        staggerItems(dom.agendaGroups, ".agenda-month-group", { distance: 10, duration: 250, step: 34, cap: 6 });
      }
    }

    if (reason === "init") {
      animateEl(
        dom.appContent,
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "translateY(0)" }
        ],
        { duration: 280 }
      );
    }
  }

  dom.tabCalendar.addEventListener("click", () => setView("calendar"));
  dom.tabAgenda.addEventListener("click", () => setView("agenda"));

  for (const tab of [dom.tabCalendar, dom.tabAgenda]) {
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const nextTab = tab === dom.tabCalendar ? dom.tabAgenda : dom.tabCalendar;
      nextTab.focus();
      setView(nextTab === dom.tabCalendar ? "calendar" : "agenda");
    });
  }

  dom.semesterFilters.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    const nextSem = btn.dataset.semester || "all";
    if (nextSem === state.semester) return;
    state.semester = nextSem;
    for (const item of dom.semesterFilters.querySelectorAll(".seg-btn")) {
      item.setAttribute("aria-pressed", String(item === btn));
    }
    syncSegmentIndicator(dom.semesterFilters, '[aria-pressed="true"]', true);
    renderAll({ reason: "filter" });
    announce(`Filter semester diubah ke ${btn.textContent}. ${getFilteredEvents().length} agenda ditampilkan.`);
  });

  dom.searchInput.addEventListener("input", () => {
    state.query = dom.searchInput.value;
    dom.clearSearchBtn.hidden = state.query.length === 0;
    renderAll({ reason: "search" });
  });

  dom.clearSearchBtn.addEventListener("click", () => {
    state.query = "";
    dom.searchInput.value = "";
    dom.clearSearchBtn.hidden = true;
    dom.searchInput.focus();
    renderAll({ reason: "filter" });
    announce("Kata kunci pencarian dihapus.");
  });

  dom.resetFiltersBtn.addEventListener("click", resetAllFilters);
  dom.emptyResetBtn.addEventListener("click", resetAllFilters);

  // Anchor calendar toolbar viewport position when cards above it change height.
  function runWithCalendarAnchor(fn) {
    const beforeTop = dom.monthTitle.getBoundingClientRect().top;
    fn();
    const afterTop = dom.monthTitle.getBoundingClientRect().top;
    const delta = afterTop - beforeTop;
    if (Math.abs(delta) > 1) {
      window.scrollBy(0, delta);
    }
  }

  dom.prevMonthBtn.addEventListener("click", () => {
    if (state.activeMonthIndex > 0) {
      runWithCalendarAnchor(() => {
        state.activeMonthIndex -= 1;
        const m = state.data.months[state.activeMonthIndex];
        state.selectedDayIso = formatIso(m.year, m.month, 1);
        renderAll({ reason: "month", direction: -1 });
        announce(`Pindah ke ${m.labelFull}.`);
      });
    }
  });

  dom.nextMonthBtn.addEventListener("click", () => {
    if (state.activeMonthIndex < state.data.months.length - 1) {
      runWithCalendarAnchor(() => {
        state.activeMonthIndex += 1;
        const m = state.data.months[state.activeMonthIndex];
        state.selectedDayIso = formatIso(m.year, m.month, 1);
        renderAll({ reason: "month", direction: 1 });
        announce(`Pindah ke ${m.labelFull}.`);
      });
    }
  });

  dom.todayBtn.addEventListener("click", () => {
    runWithCalendarAnchor(() => {
      const initial = getInitialMonthAndDay(state.data);
      const dir = getMonthDirection(state.activeMonthIndex, initial.monthIndex);
      state.activeMonthIndex = initial.monthIndex;
      state.selectedDayIso = initial.dayIso;
      renderAll({ reason: dir !== 0 ? "month" : "day", direction: dir });
      announce(`Kembali ke ${formatSingleDayFull(initial.dayIso)}.`);
    });
  });

  window.addEventListener("resize", () => {
    syncSegmentIndicator(dom.viewTabs, '[aria-selected="true"]', false);
    syncSegmentIndicator(dom.semesterFilters, '[aria-pressed="true"]', false);
  });

  dom.exportIcsBtn.addEventListener("click", () => {
    const filtered = getFilteredEvents();
    if (!filtered.length) return;
    const slug = state.data.academicYear.replace(/\W+/g, "-");
    triggerIcsDownload(`kalender-polibatam-${slug}.ics`, buildIcs(filtered, state.data));
    announce(`Mengekspor ${filtered.length} agenda ke berkas .ics.`);
  });

  dom.printBtn.addEventListener("click", () => window.print());

  dom.dialogIcsBtn.addEventListener("click", () => {
    if (!state.dialogEvent) return;
    const safeName = state.dialogEvent.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    triggerIcsDownload(`${safeName || "agenda-polibatam"}.ics`, buildIcs([state.dialogEvent], state.data));
  });

  dom.dialogCloseBtn.addEventListener("click", closeEventDialog);
  dom.dialogCloseIcon.addEventListener("click", closeEventDialog);
  dom.dialog.addEventListener("click", (e) => {
    if (e.target === dom.dialog) closeEventDialog();
  });
  dom.dialog.addEventListener("cancel", () => {
    requestAnimationFrame(() => {
      if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
        state.lastTriggerEl.focus();
      }
    });
  });

  dom.retryBtn.addEventListener("click", loadFromFetch);
  dom.localFileInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      hydrateData(JSON.parse(text));
    } catch (err) {
      showError(`Berkas JSON tidak valid: ${err.message}`);
    }
  });

  loadFromFetch();
}

if (typeof document !== "undefined") {
  initApp();
}
