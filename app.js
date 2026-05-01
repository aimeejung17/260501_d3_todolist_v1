(function () {
  "use strict";

  const STORAGE_KEY = "flowday_events";
  const THEME_KEY = "flowday_theme";
  const ACCENTS = ["#ff9f9f", "#ffe08a", "#c4b5fd", "#7ee8da"];

  const WEEKDAYS_KO = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
  const WEEKDAYS_SHORT = ["일", "월", "화", "수", "목", "금", "토"];

  /** @typedef {{ id: string, title: string, date: string, time: string | null, source: string, createdAt: string }} FlowEvent */

  const state = {
    /** @type {FlowEvent[]} */
    events: [],
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(),
    selectedDate: "",
    draftEvent: null,
    editingEventId: null,
    draftSource: "text",
    detailDate: null,
    isInputOpen: false,
    isMoreOpen: false,
  };

  const els = {
    monthLabel: document.getElementById("month-label"),
    btnPrev: document.getElementById("btn-prev-month"),
    btnNext: document.getElementById("btn-next-month"),
    btnToday: document.getElementById("btn-today"),
    btnExportIcs: document.getElementById("btn-export-ics"),
    inputPanel: document.getElementById("input-panel"),
    navCalendar: document.getElementById("nav-calendar"),
    navAdd: document.getElementById("nav-add"),
    navMore: document.getElementById("nav-more"),
    bottomCalendar: document.getElementById("bottom-calendar"),
    bottomAdd: document.getElementById("bottom-add"),
    bottomMore: document.getElementById("bottom-more"),
    moreSheet: document.getElementById("more-sheet"),
    moreClose: document.getElementById("more-close"),
    themeDots: Array.from(document.querySelectorAll(".theme-dot")),
    icsImport: document.getElementById("ics-import"),
    calendarGrid: document.getElementById("calendar-grid"),
    scheduleInput: document.getElementById("schedule-input"),
    btnParse: document.getElementById("btn-parse"),
    btnMic: document.getElementById("btn-mic"),
    statusMessage: document.getElementById("status-message"),
    eventList: document.getElementById("event-list"),
    emptyListMsg: document.getElementById("empty-list-msg"),
    selectedDateLabel: document.getElementById("selected-date-label"),
    confirmModal: document.getElementById("confirm-modal"),
    modalDate: document.getElementById("modal-date"),
    modalTime: document.getElementById("modal-time"),
    modalTitle: document.getElementById("modal-title"),
    confirmSave: document.getElementById("confirm-save"),
    confirmCancel: document.getElementById("confirm-cancel"),
    dayDetailModal: document.getElementById("day-detail-modal"),
    dayDetailTitle: document.getElementById("day-detail-title"),
    dayDetailList: document.getElementById("day-detail-list"),
    dayDetailClose: document.getElementById("day-detail-close"),
    exportGuideModal: document.getElementById("export-guide-modal"),
    exportGuideClose: document.getElementById("export-guide-close"),
  };

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toISODate(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /** @param {string} s */
  function parseISODate(s) {
    const [y, m, day] = s.split("-").map(Number);
    const d = new Date(y, m - 1, day);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.events)) {
        state.events = data.events.filter(
          (e) => e && typeof e.id === "string" && typeof e.title === "string" && typeof e.date === "string"
        );
      }
    } catch {
      state.events = [];
    }
  }

  function saveStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ events: state.events }));
  }

  function generateId() {
    return `event_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function accentForIndex(i) {
    return ACCENTS[i % ACCENTS.length];
  }

  function sortEventsForDay(arr) {
    return [...arr].sort((a, b) => {
      const ta = a.time || "99:99";
      const tb = b.time || "99:99";
      return ta.localeCompare(tb);
    });
  }

  function eventsForDate(dateStr) {
    return sortEventsForDay(state.events.filter((e) => e.date === dateStr));
  }

  /** @param {string} text */
  function extractTime(text) {
    let rest = text.trim();
    let hour = null;
    let minute = 0;

    const apply = (regex, fn) => {
      const m = rest.match(regex);
      if (!m) return false;
      fn(m);
      rest = (rest.slice(0, m.index) + rest.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim();
      return true;
    };

    if (
      apply(/오후\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/, (m) => {
        let h = parseInt(m[1], 10);
        const min = m[2] ? parseInt(m[2], 10) : 0;
        if (h < 12) h += 12;
        hour = h;
        minute = min;
      })
    ) {
      /* handled */
    } else if (
      apply(/오전\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/, (m) => {
        let h = parseInt(m[1], 10);
        const min = m[2] ? parseInt(m[2], 10) : 0;
        if (h === 12) h = 0;
        hour = h;
        minute = min;
      })
    ) {
      /* handled */
    } else if (
      apply(/(\d{1,2})\s*시\s*반/, (m) => {
        hour = parseInt(m[1], 10);
        minute = 30;
      })
    ) {
      /* handled */
    } else if (
      apply(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/, (m) => {
        hour = parseInt(m[1], 10);
        minute = m[2] ? parseInt(m[2], 10) : 0;
      })
    ) {
      /* handled */
    } else if (
      apply(/(\d{1,2}):(\d{2})/, (m) => {
        hour = parseInt(m[1], 10);
        minute = parseInt(m[2], 10);
      })
    ) {
      /* handled */
    }

    if (hour !== null) {
      hour = Math.min(23, Math.max(0, hour));
      minute = Math.min(59, Math.max(0, minute));
      return { time: `${pad(hour)}:${pad(minute)}`, rest };
    }
    return { time: null, rest };
  }

  function startOfWeekMonday(d) {
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    const mon = new Date(d);
    mon.setDate(d.getDate() + diff);
    mon.setHours(0, 0, 0, 0);
    return mon;
  }

  /** JS weekday 0–6 */
  function weekdayOffsetFromMonday(jsDay) {
    return jsDay === 0 ? 6 : jsDay - 1;
  }

  function dateInSameWeek(anchor, jsWeekday) {
    const mon = startOfWeekMonday(anchor);
    const d = new Date(mon);
    d.setDate(mon.getDate() + weekdayOffsetFromMonday(jsWeekday));
    return d;
  }

  function nextWeekMonday(anchor) {
    const mon = startOfWeekMonday(anchor);
    const n = new Date(mon);
    n.setDate(mon.getDate() + 7);
    return n;
  }

  function resolveKoWeekday(name) {
    const idx = WEEKDAYS_KO.findIndex((w) => name.includes(w));
    if (idx === -1) return null;
    return idx;
  }

  function resolveShortWeekday(ch) {
    const i = WEEKDAYS_SHORT.indexOf(ch);
    return i === -1 ? null : i;
  }

  /**
   * @param {string} text
   * @param {string} selectedDateStr
   */
  function parseNaturalLanguage(text, selectedDateStr) {
    const anchor = parseISODate(selectedDateStr);
    const raw = text.trim();
    if (!raw) {
      return { ok: false, error: "내용을 입력해 주세요." };
    }

    const { time, rest: afterTime } = extractTime(raw);
    let work = afterTime.replace(/\s+/g, " ").trim();

    let resolved = null;

    if (/오늘/.test(work)) {
      resolved = new Date(anchor);
      work = work.replace(/오늘/g, " ").replace(/\s+/g, " ").trim();
    } else if (/내일/.test(work)) {
      resolved = new Date(anchor);
      resolved.setDate(anchor.getDate() + 1);
      work = work.replace(/내일/g, " ").replace(/\s+/g, " ").trim();
    } else if (/모레/.test(work)) {
      resolved = new Date(anchor);
      resolved.setDate(anchor.getDate() + 2);
      work = work.replace(/모레/g, " ").replace(/\s+/g, " ").trim();
    } else {
      let m = work.match(/다음\s*주\s*(월요일|화요일|수요일|목요일|금요일|토요일|일요일)/);
      if (m) {
        const wd = resolveKoWeekday(m[1]);
        if (wd !== null) {
          const monNext = nextWeekMonday(anchor);
          const d = new Date(monNext);
          d.setDate(monNext.getDate() + weekdayOffsetFromMonday(wd));
          resolved = d;
          work = work.replace(m[0], " ").replace(/\s+/g, " ").trim();
        }
      }
    }

    if (!resolved) {
      const m = work.match(/이번\s*주\s*(월요일|화요일|수요일|목요일|금요일|토요일|일요일)/);
      if (m) {
        const wd = resolveKoWeekday(m[1]);
        if (wd !== null) {
          resolved = dateInSameWeek(anchor, wd);
          work = work.replace(m[0], " ").replace(/\s+/g, " ").trim();
        }
      }
    }

    if (!resolved) {
      const m = work.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
      if (m) {
        const month = parseInt(m[1], 10);
        const day = parseInt(m[2], 10);
        let year = anchor.getFullYear();
        let cand = new Date(year, month - 1, day);
        cand.setHours(0, 0, 0, 0);
        if (cand < anchor) {
          year += 1;
          cand = new Date(year, month - 1, day);
        }
        resolved = cand;
        work = work.replace(m[0], " ").replace(/\s+/g, " ").trim();
      }
    }

    if (!resolved) {
      const m = work.match(/\b(\d{1,2})\/(\d{1,2})\b/);
      if (m) {
        const month = parseInt(m[1], 10);
        const day = parseInt(m[2], 10);
        let year = anchor.getFullYear();
        let cand = new Date(year, month - 1, day);
        cand.setHours(0, 0, 0, 0);
        if (cand < anchor) {
          year += 1;
          cand = new Date(year, month - 1, day);
        }
        resolved = cand;
        work = work.replace(m[0], " ").replace(/\s+/g, " ").trim();
      }
    }

    if (!resolved) {
      for (const name of WEEKDAYS_KO) {
        if (work.includes(name)) {
          const wd = WEEKDAYS_KO.indexOf(name);
          let d = new Date(anchor);
          for (let i = 0; i < 7; i++) {
            if (d.getDay() === wd) {
              resolved = d;
              break;
            }
            d.setDate(d.getDate() + 1);
          }
          work = work.replace(name, " ").replace(/\s+/g, " ").trim();
          break;
        }
      }
    }

    if (!resolved) {
      const m = work.match(/\b([월화수목금토일])\s*요일\b/);
      if (m) {
        const wd = resolveShortWeekday(m[1]);
        if (wd !== null) {
          let d = new Date(anchor);
          for (let i = 0; i < 7; i++) {
            if (d.getDay() === wd) {
              resolved = d;
              break;
            }
            d.setDate(d.getDate() + 1);
          }
          work = work.replace(m[0], " ").replace(/\s+/g, " ").trim();
        }
      }
    }

    if (!resolved) {
      resolved = anchor;
    }

    const title = work.replace(/[,，]/g, " ").replace(/\s+/g, " ").trim();
    if (!title) {
      return { ok: false, error: "일정 제목을 찾을 수 없어요. 예: 「내일 오후 3시 회의」" };
    }

    return {
      ok: true,
      date: toISODate(resolved),
      time,
      title,
    };
  }

  function setStatus(msg) {
    els.statusMessage.textContent = msg || "";
  }

  function applyTheme(theme) {
    const root = document.documentElement;
    const map = {
      coral: { start: "#ff9f9f", end: "#c4b5fd" },
      butter: { start: "#ffe08a", end: "#c4b5fd" },
      lilac: { start: "#818cf8", end: "#a78bfa" },
      aqua: { start: "#7ee8da", end: "#c4b5fd" },
    };
    const v = map[theme] || map.lilac;
    root.style.setProperty("--primary-start", v.start);
    root.style.setProperty("--primary-end", v.end);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }

  function loadTheme() {
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t) applyTheme(t);
    } catch {
      /* ignore */
    }
  }

  function setInputOpen(open) {
    state.isInputOpen = !!open;
    els.inputPanel.hidden = !state.isInputOpen;
    if (els.navAdd) els.navAdd.setAttribute("aria-expanded", state.isInputOpen ? "true" : "false");
    if (els.bottomAdd) els.bottomAdd.setAttribute("aria-expanded", state.isInputOpen ? "true" : "false");
    if (state.isInputOpen) {
      setTimeout(() => els.scheduleInput.focus(), 0);
    }
  }

  function setMoreOpen(open) {
    state.isMoreOpen = !!open;
    els.moreSheet.hidden = !state.isMoreOpen;
    if (els.navMore) els.navMore.setAttribute("aria-expanded", state.isMoreOpen ? "true" : "false");
    if (els.bottomMore) els.bottomMore.setAttribute("aria-expanded", state.isMoreOpen ? "true" : "false");
    if (state.isMoreOpen) setTimeout(() => els.moreClose.focus(), 0);
  }

  function initSelectedDate() {
    const t = new Date();
    state.selectedDate = toISODate(t);
    state.viewYear = t.getFullYear();
    state.viewMonth = t.getMonth();
  }

  function updateMonthLabel() {
    els.monthLabel.textContent = `${state.viewYear}년 ${state.viewMonth + 1}월`;
  }

  function selectDate(iso) {
    state.selectedDate = iso;
    const d = parseISODate(iso);
    if (d.getFullYear() !== state.viewYear || d.getMonth() !== state.viewMonth) {
      state.viewYear = d.getFullYear();
      state.viewMonth = d.getMonth();
      updateMonthLabel();
    }
    renderCalendar();
    renderEventList();
  }

  function renderCalendar() {
    const grid = els.calendarGrid;
    grid.innerHTML = "";

    const first = new Date(state.viewYear, state.viewMonth, 1);
    const last = new Date(state.viewYear, state.viewMonth + 1, 0);
    let startPad = first.getDay();
    startPad = startPad === 0 ? 6 : startPad - 1;

    const todayISO = toISODate(new Date());

    const prevMonthLast = new Date(state.viewYear, state.viewMonth, 0).getDate();
    for (let i = 0; i < startPad; i++) {
      const dayNum = prevMonthLast - startPad + i + 1;
      const cellDate = new Date(state.viewYear, state.viewMonth - 1, dayNum);
      appendCell(grid, cellDate, true, todayISO);
    }

    for (let d = 1; d <= last.getDate(); d++) {
      const cellDate = new Date(state.viewYear, state.viewMonth, d);
      appendCell(grid, cellDate, false, todayISO);
    }

    const totalCells = startPad + last.getDate();
    const rem = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 1; i <= rem; i++) {
      const cellDate = new Date(state.viewYear, state.viewMonth + 1, i);
      appendCell(grid, cellDate, true, todayISO);
    }
  }

  function appendCell(grid, cellDate, otherMonth, todayISO) {
    const iso = toISODate(cellDate);
    const evts = eventsForDate(iso);
    const cell = document.createElement("div");
    cell.className = "cal-cell";
    cell.dataset.date = iso;
    cell.tabIndex = 0;
    cell.setAttribute("role", "gridcell");

    if (otherMonth) cell.classList.add("other-month");
    if (iso === todayISO) cell.classList.add("today");
    if (iso === state.selectedDate) {
      cell.classList.add("selected");
      cell.setAttribute("aria-selected", "true");
    } else {
      cell.setAttribute("aria-selected", "false");
    }

    const num = document.createElement("div");
    num.className = "cal-cell-num";
    num.textContent = String(cellDate.getDate());
    cell.appendChild(num);

    const preview = document.createElement("div");
    preview.className = "cal-events-preview";

    const maxShow = 2;
    evts.slice(0, maxShow).forEach((ev, idx) => {
      const row = document.createElement("div");
      row.className = "cal-event-row";
      const dot = document.createElement("span");
      dot.className = "cal-dot";
      dot.style.background = accentForIndex(state.events.indexOf(ev));
      const span = document.createElement("span");
      const timePrefix = ev.time ? `${ev.time} ` : "";
      span.textContent = `${timePrefix}${ev.title}`;
      row.appendChild(dot);
      row.appendChild(span);
      preview.appendChild(row);
    });

    if (evts.length > maxShow) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "cal-more";
      more.textContent = `+${evts.length - maxShow}`;
      more.dataset.date = iso;
      more.setAttribute("aria-label", `${iso} 추가 일정 ${evts.length - maxShow}개 보기`);
      preview.appendChild(more);
    }

    cell.appendChild(preview);
    grid.appendChild(cell);
  }

  function renderEventList() {
    const iso = state.selectedDate;
    els.selectedDateLabel.textContent = `(${iso})`;
    const evts = eventsForDate(iso);
    els.eventList.innerHTML = "";

    if (evts.length === 0) {
      els.emptyListMsg.hidden = false;
      return;
    }
    els.emptyListMsg.hidden = true;

    evts.forEach((ev) => {
      const idx = state.events.indexOf(ev);
      const li = document.createElement("li");
      li.className = "event-item";

      const dot = document.createElement("span");
      dot.className = "event-dot";
      dot.style.background = accentForIndex(idx);

      const body = document.createElement("div");
      body.className = "event-body";
      const title = document.createElement("div");
      title.className = "event-title";
      title.textContent = ev.title;
      const meta = document.createElement("div");
      meta.className = "event-meta";
      const timeStr = ev.time || "시간 미정";
      const src = ev.source === "voice" ? "음성" : "텍스트";
      meta.textContent = `${timeStr} · ${src}`;

      body.appendChild(title);
      body.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "event-actions";

      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.textContent = "수정";
      btnEdit.addEventListener("click", () => openEditModal(ev));

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.textContent = "삭제";
      btnDel.addEventListener("click", () => deleteEvent(ev.id));

      actions.appendChild(btnEdit);
      actions.appendChild(btnDel);

      li.appendChild(dot);
      li.appendChild(body);
      li.appendChild(actions);
      els.eventList.appendChild(li);
    });
  }

  function openConfirmModal() {
    document.getElementById("confirm-title").textContent = state.editingEventId ? "일정 수정" : "일정 확인";
    els.confirmModal.hidden = false;
    els.modalTitle.focus();
  }

  function closeConfirmModal() {
    els.confirmModal.hidden = true;
    state.draftEvent = null;
    state.editingEventId = null;
  }

  function fillModalFromDraft() {
    const d = state.draftEvent;
    if (!d) return;
    els.modalDate.value = d.date;
    els.modalTime.value = d.time ? d.time : "";
    els.modalTitle.value = d.title;
  }

  function parseAndOpenModal(source) {
    if (!state.isInputOpen) setInputOpen(true);
    const text = els.scheduleInput.value;
    const result = parseNaturalLanguage(text, state.selectedDate);
    if (!result.ok) {
      setStatus(result.error);
      return;
    }
    setStatus("");
    state.draftSource = source;
    state.editingEventId = null;
    state.draftEvent = {
      title: result.title,
      date: result.date,
      time: result.time,
      source,
    };
    fillModalFromDraft();
    openConfirmModal();
  }

  function openEditModal(ev) {
    state.editingEventId = ev.id;
    state.draftSource = ev.source || "text";
    state.draftEvent = {
      title: ev.title,
      date: ev.date,
      time: ev.time,
      source: ev.source,
    };
    fillModalFromDraft();
    openConfirmModal();
  }

  function confirmSaveHandler() {
    const title = els.modalTitle.value.trim();
    const date = els.modalDate.value;
    const timeVal = els.modalTime.value;

    if (!title) {
      setStatus("제목은 필수입니다.");
      els.modalTitle.focus();
      return;
    }
    if (!date) {
      setStatus("날짜를 선택해 주세요.");
      return;
    }

    const time = timeVal && timeVal.length ? timeVal.slice(0, 5) : null;

    if (state.editingEventId) {
      const ev = state.events.find((e) => e.id === state.editingEventId);
      if (ev) {
        ev.title = title;
        ev.date = date;
        ev.time = time;
      }
    } else {
      state.events.push({
        id: generateId(),
        title,
        date,
        time,
        source: state.draftSource === "voice" ? "voice" : "text",
        createdAt: new Date().toISOString(),
      });
    }

    saveStorage();
    closeConfirmModal();
    els.scheduleInput.value = "";
    setStatus("");
    setInputOpen(false);
    renderCalendar();
    renderEventList();
  }

  function icsEscape(text) {
    return String(text)
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function toIcsDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return `${y}${pad(m)}${pad(d)}`;
  }

  function toIcsDateTimeLocal(iso, time) {
    const [y, m, d] = iso.split("-").map(Number);
    const [hh, mm] = (time || "00:00").split(":").map(Number);
    return `${y}${pad(m)}${pad(d)}T${pad(hh)}${pad(mm)}00`;
  }

  function addMinutesToTime(time, minutes) {
    const [hh, mm] = time.split(":").map(Number);
    const total = hh * 60 + mm + minutes;
    const h = Math.floor((total % (24 * 60)) / 60);
    const m = total % 60;
    return `${pad(h)}:${pad(m)}`;
  }

  function exportIcsForVisibleMonth() {
    const y = state.viewYear;
    const m = state.viewMonth + 1;
    const prefix = `${y}-${pad(m)}-`;

    const monthEvents = state.events
      .filter((e) => typeof e.date === "string" && e.date.startsWith(prefix))
      .sort((a, b) => (a.date + (a.time || "99:99")).localeCompare(b.date + (b.time || "99:99")));

    if (monthEvents.length === 0) {
      setStatus("이번 달에는 내보낼 일정이 없어요.");
      return;
    }

    const dtstamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//FlowDay//FlowDay MVP//KO",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ];

    monthEvents.forEach((ev) => {
      const uid = icsEscape(ev.id || generateId());
      const summary = icsEscape(ev.title || "일정");
      const createdAt = ev.createdAt ? new Date(ev.createdAt) : new Date();
      const createdStamp = createdAt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${uid}`);
      lines.push(`DTSTAMP:${dtstamp}`);
      lines.push(`CREATED:${createdStamp}`);
      lines.push(`SUMMARY:${summary}`);

      if (ev.time) {
        const dtstart = toIcsDateTimeLocal(ev.date, ev.time);
        const dtend = toIcsDateTimeLocal(ev.date, addMinutesToTime(ev.time, 30));
        lines.push(`DTSTART:${dtstart}`);
        lines.push(`DTEND:${dtend}`);
      } else {
        const d0 = parseISODate(ev.date);
        const d1 = new Date(d0);
        d1.setDate(d1.getDate() + 1);
        lines.push(`DTSTART;VALUE=DATE:${toIcsDate(ev.date)}`);
        lines.push(`DTEND;VALUE=DATE:${toIcsDate(toISODate(d1))}`);
      }

      lines.push("END:VEVENT");
    });

    lines.push("END:VCALENDAR");

    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FlowDay_${y}-${pad(m)}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setStatus("ICS 파일을 내보냈어요. Google Calendar에서 가져오기(import)로 추가할 수 있어요.");
    openExportGuide();
  }

  function deleteEvent(id) {
    if (!confirm("이 일정을 삭제할까요?")) return;
    state.events = state.events.filter((e) => e.id !== id);
    saveStorage();
    renderCalendar();
    renderEventList();
    if (state.detailDate) renderDayDetailList();
  }

  function openDayDetail(dateStr) {
    state.detailDate = dateStr;
    els.dayDetailTitle.textContent = `${dateStr} 일정`;
    renderDayDetailList();
    els.dayDetailModal.hidden = false;
  }

  function renderDayDetailList() {
    const iso = state.detailDate;
    if (!iso) return;
    const evts = eventsForDate(iso);
    els.dayDetailList.innerHTML = "";
    evts.forEach((ev) => {
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "cal-dot";
      dot.style.background = accentForIndex(state.events.indexOf(ev));
      const wrap = document.createElement("div");
      const line = document.createElement("div");
      line.textContent = ev.title;
      const sub = document.createElement("div");
      sub.style.fontSize = "0.78rem";
      sub.style.color = "var(--text-muted)";
      sub.textContent = ev.time || "시간 미정";
      wrap.appendChild(line);
      wrap.appendChild(sub);
      li.appendChild(dot);
      li.appendChild(wrap);
      els.dayDetailList.appendChild(li);
    });
  }

  function closeDayDetail() {
    els.dayDetailModal.hidden = true;
    state.detailDate = null;
  }

  function openExportGuide() {
    els.exportGuideModal.hidden = false;
    els.exportGuideClose.focus();
  }

  function closeExportGuide() {
    els.exportGuideModal.hidden = true;
  }

  function parseIcsToEvents(icsText) {
    // unfold lines (RFC 5545): lines starting with space/tab are continuations
    const raw = icsText.split(/\r?\n/);
    const lines = [];
    for (const l of raw) {
      if (/^[ \t]/.test(l) && lines.length) {
        lines[lines.length - 1] += l.trimStart();
      } else {
        lines.push(l);
      }
    }

    const out = [];
    let inEvent = false;
    /** @type {Record<string, string>} */
    let ev = {};

    const take = (line) => {
      const idx = line.indexOf(":");
      if (idx === -1) return;
      const keyPart = line.slice(0, idx);
      const value = line.slice(idx + 1).trim();
      const key = keyPart.split(";")[0].trim().toUpperCase();
      ev[key] = value;
    };

    for (const l of lines) {
      const line = String(l).trim();
      if (line === "BEGIN:VEVENT") {
        inEvent = true;
        ev = {};
        continue;
      }
      if (line === "END:VEVENT") {
        inEvent = false;
        const summary = (ev.SUMMARY || "").trim();
        const dtstart = (ev.DTSTART || "").trim();
        if (summary && dtstart) {
          let date = null;
          let time = null;

          if (/^\d{8}T\d{6}/.test(dtstart)) {
            const y = dtstart.slice(0, 4);
            const m = dtstart.slice(4, 6);
            const d = dtstart.slice(6, 8);
            const hh = dtstart.slice(9, 11);
            const mm = dtstart.slice(11, 13);
            date = `${y}-${m}-${d}`;
            time = `${hh}:${mm}`;
          } else if (/^\d{8}$/.test(dtstart)) {
            const y = dtstart.slice(0, 4);
            const m = dtstart.slice(4, 6);
            const d = dtstart.slice(6, 8);
            date = `${y}-${m}-${d}`;
            time = null;
          }

          if (date) {
            out.push({
              id: generateId(),
              title: summary,
              date,
              time,
              source: "import",
              createdAt: new Date().toISOString(),
            });
          }
        }
        continue;
      }
      if (inEvent) take(line);
    }

    return out;
  }

  function setupSpeech() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      els.btnMic.disabled = true;
      els.btnMic.title = "이 브라우저는 음성 인식을 지원하지 않습니다";
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "ko-KR";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.addEventListener("start", () => {
      els.btnMic.classList.add("listening");
      setStatus("듣고 있어요… 말씀해 주세요.");
    });

    recognition.addEventListener("end", () => {
      els.btnMic.classList.remove("listening");
    });

    recognition.addEventListener("result", (event) => {
      const text = event.results[0][0].transcript.trim();
      if (!text) {
        setStatus("인식된 내용이 없습니다. 다시 시도해 주세요.");
        return;
      }
      els.scheduleInput.value = text;
      parseAndOpenModal("voice");
    });

    recognition.addEventListener("error", (event) => {
      els.btnMic.classList.remove("listening");
      const map = {
        not_allowed: "마이크 권한이 거부되었습니다. 브라우저 설정에서 허용해 주세요.",
        aborted: "음성 입력이 중단되었습니다.",
        no_speech: "말소리가 감지되지 않았습니다.",
        audio_capture: "마이크를 찾을 수 없습니다.",
        network: "네트워크 오류로 음성 인식에 실패했습니다.",
        service_not_allowed: "음성 인식 서비스를 사용할 수 없습니다.",
      };
      setStatus(map[event.error] || `음성 인식 오류: ${event.error}`);
    });

    els.btnMic.addEventListener("click", () => {
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
      try {
        recognition.start();
      } catch {
        setStatus("음성 인식을 시작할 수 없습니다. 잠시 후 다시 시도해 주세요.");
      }
    });
  }

  els.calendarGrid.addEventListener("click", (e) => {
    const more = e.target.closest(".cal-more");
    if (more && more.dataset.date) {
      e.stopPropagation();
      openDayDetail(more.dataset.date);
      return;
    }
    const cell = e.target.closest(".cal-cell");
    if (cell && cell.dataset.date) {
      selectDate(cell.dataset.date);
    }
  });

  els.calendarGrid.addEventListener("keydown", (e) => {
    const cell = e.target.closest(".cal-cell");
    if (!cell || !cell.dataset.date) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      selectDate(cell.dataset.date);
    }
  });

  els.btnPrev.addEventListener("click", () => {
    state.viewMonth--;
    if (state.viewMonth < 0) {
      state.viewMonth = 11;
      state.viewYear--;
    }
    updateMonthLabel();
    renderCalendar();
  });

  els.btnNext.addEventListener("click", () => {
    state.viewMonth++;
    if (state.viewMonth > 11) {
      state.viewMonth = 0;
      state.viewYear++;
    }
    updateMonthLabel();
    renderCalendar();
  });

  els.btnToday.addEventListener("click", () => {
    const n = new Date();
    state.viewYear = n.getFullYear();
    state.viewMonth = n.getMonth();
    selectDate(toISODate(n));
    updateMonthLabel();
  });

  if (els.navAdd) els.navAdd.addEventListener("click", () => setInputOpen(!state.isInputOpen));
  if (els.bottomAdd) els.bottomAdd.addEventListener("click", () => setInputOpen(!state.isInputOpen));

  if (els.navMore) els.navMore.addEventListener("click", () => setMoreOpen(!state.isMoreOpen));
  if (els.bottomMore) els.bottomMore.addEventListener("click", () => setMoreOpen(!state.isMoreOpen));
  if (els.moreClose) els.moreClose.addEventListener("click", () => setMoreOpen(false));

  if (els.btnExportIcs) els.btnExportIcs.addEventListener("click", exportIcsForVisibleMonth);

  if (els.themeDots && els.themeDots.length) {
    els.themeDots.forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(btn.dataset.theme));
    });
  }

  if (els.icsImport) {
    els.icsImport.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = parseIcsToEvents(text);
        if (imported.length === 0) {
          setStatus("가져올 일정이 없어요. (지원하지 않는 .ics 형식일 수 있어요)");
          return;
        }
        state.events = state.events.concat(imported);
        saveStorage();
        renderCalendar();
        renderEventList();
        setStatus(`${imported.length}개 일정을 가져왔어요.`);
      } catch {
        setStatus("ICS 파일을 읽을 수 없어요. 다른 파일로 다시 시도해 주세요.");
      } finally {
        // allow re-import same file
        e.target.value = "";
      }
    });
  }

  els.btnParse.addEventListener("click", () => parseAndOpenModal("text"));

  els.scheduleInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      parseAndOpenModal("text");
    }
  });

  els.confirmCancel.addEventListener("click", () => {
    closeConfirmModal();
    setStatus("");
    setInputOpen(false);
  });

  els.confirmSave.addEventListener("click", confirmSaveHandler);

  els.dayDetailClose.addEventListener("click", closeDayDetail);
  els.exportGuideClose.addEventListener("click", closeExportGuide);

  els.dayDetailModal.addEventListener("click", (e) => {
    if (e.target === els.dayDetailModal) closeDayDetail();
  });

  els.exportGuideModal.addEventListener("click", (e) => {
    if (e.target === els.exportGuideModal) closeExportGuide();
  });

  els.moreSheet.addEventListener("click", (e) => {
    if (e.target === els.moreSheet) setMoreOpen(false);
  });

  els.confirmModal.addEventListener("click", (e) => {
    if (e.target === els.confirmModal) {
      closeConfirmModal();
      setStatus("");
      setInputOpen(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.confirmModal.hidden) {
        closeConfirmModal();
        setStatus("");
        setInputOpen(false);
      }
      if (!els.dayDetailModal.hidden) closeDayDetail();
      if (!els.exportGuideModal.hidden) closeExportGuide();
      if (!els.moreSheet.hidden) setMoreOpen(false);
    }
  });

  loadStorage();
  loadTheme();
  initSelectedDate();
  setInputOpen(false);
  setMoreOpen(false);
  updateMonthLabel();
  renderCalendar();
  renderEventList();
  setupSpeech();
})();
