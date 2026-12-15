(() => {
  "use strict";

  const cfg = window.PRACTICE_CONFIG || {};
  const configured = cfg.people || {};
  const DEFAULT_LOOKS = [
    { emoji: "⭐️", color: "#34C759" },
    { emoji: "🚀", color: "#007AFF" },
    { emoji: "🐙", color: "#FF2D55" },
    { emoji: "🦊", color: "#5856D6" },
  ];
  const CHEERS = ["Nice one!", "Boom! 💥", "Keep it up!", "Groovy! 🕺", "Ba-dum-tss! 🥁", "Yes! 🙌"];
  const DONE_CHEERS = ["You smashed it! 🤘", "Drum hero! 🥁🔥", "Rock star! 🌟", "All done – legend! 🏆"];
  const SPARKS = ["✨", "⭐️", "🎵", "💥", "🎶"];
  const DEFAULT_EMOJI = ["🥁", "🎵", "🎸", "🎧", "⭐️", "🎶"];
  const PICKER_EMOJI = ["🥁", "🎵", "🎶", "🎸", "🎧", "🎤", "🎹", "⭐️", "🔥", "🐢", "🏃", "🔁"];

  const KEYS = { tasks: "pt.tasks.v1", checks: "pt.checks.v1", history: "pt.history.v1", person: "pt.person.v1", pin: "pt.pin.v1" };
  const load = (key, fallback) => {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
  };
  const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // ---------- Dates (local time, so "today" resets at the iPad's midnight) ----------
  const dayKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (key, n) => {
    const [y, m, d] = key.split("-").map(Number);
    return dayKey(new Date(y, m - 1, d + n));
  };

  // ---------- State ----------
  let data = load(KEYS.tasks, null);                       // { people, tasks, fetchedAt, source }
  let checks = load(KEYS.checks, { day: dayKey(), done: {} });
  let history = load(KEYS.history, {});                    // { person: ["2026-12-15", ...] } days fully done
  let current = load(KEYS.person, null);
  let statusNote = "";
  let editing = false;     // grown-up edit mode
  let confirmId = null;    // task showing its red "Remove" button
  let busy = false;        // an edit is being saved
  let loadSeq = 0;         // only the newest load or edit may replace the tasks

  function rollover() {
    const today = dayKey();
    if (checks.day === today) return false;
    checks = { day: today, done: {} };
    save(KEYS.checks, checks);
    return true;
  }

  // ---------- CSV ----------
  function parseCSV(text) {
    const rows = [];
    let row = [], field = "", quoted = false;
    text = text.replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function canonicalName(name) {
    const hit = Object.keys(configured).find((k) => k.toLowerCase() === name.toLowerCase());
    return hit || name;
  }

  function toData(rows, source) {
    if (!rows.length) throw new Error("The sheet is empty");
    const head = rows[0].map((h) => h.trim().toLowerCase());
    // Column names are matched loosely, e.g. "Task", "To-do Header" or "Title" all work for the task.
    const col = (words, avoid = []) =>
      head.findIndex((h) => words.some((w) => h.includes(w)) && !avoid.some((w) => h.includes(w)));
    const iPerson = col(["person", "name", "who"]);
    const iNotes = col(["description", "notes", "note", "detail", "info"]);
    const iEmoji = col(["emoji", "icon"]);
    const iTask = col(["task", "header", "title", "to-do", "todo", "item", "practi"], ["description", "note", "detail"]);
    if (iPerson < 0 || iTask < 0) throw new Error('The sheet needs "Person" and "Task" columns');

    const tasks = {}, seen = {};
    for (const r of rows.slice(1)) {
      const person = (r[iPerson] || "").trim();
      const text = (r[iTask] || "").trim();
      if (!person || !text) continue;
      const name = canonicalName(person);
      (tasks[name] ||= []);
      // The ID is based on the task text, so ticks survive reordering and edits to other rows.
      let id = `${name.toLowerCase()}|${text.toLowerCase()}`;
      seen[id] = (seen[id] || 0) + 1;
      const occurrence = seen[id];
      if (occurrence > 1) id += `#${occurrence}`;
      tasks[name].push({
        id,
        text,
        occurrence,
        emoji: iEmoji >= 0 ? (r[iEmoji] || "").trim() : "",
        notes: iNotes >= 0 ? (r[iNotes] || "").trim() : "",
      });
    }
    const people = [...Object.keys(configured), ...Object.keys(tasks).filter((n) => !(n in configured))];
    for (const n of people) tasks[n] ||= [];
    return { people, tasks, fetchedAt: Date.now(), source };
  }

  // Accepts a normal Google Sheets share link, a "Publish to web" link, or any CSV URL.
  function csvUrl(url) {
    if (!url) return "";
    if (/output=csv|tqx=out:csv|\.csv(\?|$)/.test(url)) return url;
    const pub = url.match(/\/spreadsheets\/d\/e\/([^/]+)/);
    if (pub) {
      const gid = url.match(/gid=(\d+)/);
      return `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?output=csv${gid ? `&gid=${gid[1]}` : ""}`;
    }
    const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (m) {
      const gid = url.match(/gid=(\d+)/);
      return `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv${gid ? `&gid=${gid[1]}` : ""}`;
    }
    return url;
  }

  async function fetchCsv(url) {
    const bust = `${url.includes("?") ? "&" : "?"}_=${Date.now()}`;
    const res = await fetch(url + bust, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (/^\s*</.test(text)) throw new Error("Got a web page, not CSV – check the sheet is shared");
    return text;
  }

  async function refresh() {
    const btn = $("refresh");
    btn.classList.add("spinning");
    const sheet = csvUrl(cfg.sheetUrl);
    const seq = ++loadSeq;
    try {
      const text = await fetchCsv(sheet || cfg.fallbackCsv || "tasks.sample.csv");
      if (seq !== loadSeq) return; // a newer load or an edit finished first
      data = toData(parseCSV(text), sheet ? "sheet" : "sample");
      statusNote = sheet ? "" : "Sample tasks – add your Google Sheet link in config.js";
      save(KEYS.tasks, data);
    } catch (err) {
      if (seq !== loadSeq) return;
      console.warn("Could not load tasks:", err);
      if (data) {
        statusNote = navigator.onLine ? `Couldn't update (${err.message}) – showing saved tasks` : "Offline – showing saved tasks";
      } else {
        statusNote = `Couldn't load tasks: ${err.message}`;
      }
    } finally {
      btn.classList.remove("spinning");
      render();
    }
  }

  // ---------- Progress ----------
  const lookFor = (name) => {
    if (configured[name]) return configured[name];
    const i = data.people.filter((n) => !configured[n]).indexOf(name);
    return DEFAULT_LOOKS[Math.max(0, i) % DEFAULT_LOOKS.length];
  };
  const tasksFor = (name) => (data && data.tasks[name]) || [];
  const doneSet = (name) => new Set(checks.done[name] || []);
  const progress = (name) => {
    const list = tasksFor(name), done = doneSet(name);
    const n = list.filter((t) => done.has(t.id)).length;
    return { n, total: list.length, all: list.length > 0 && n === list.length };
  };

  function streak(name) {
    const days = new Set(history[name] || []);
    let d = checks.day;
    if (!days.has(d)) d = addDays(d, -1);
    let count = 0;
    while (days.has(d)) { count++; d = addDays(d, -1); }
    return count;
  }

  // Returns true when this change completed the whole list today.
  function syncHistory(name) {
    const days = new Set(history[name] || []);
    const had = days.has(checks.day);
    const { all } = progress(name);
    if (all) days.add(checks.day); else days.delete(checks.day);
    history[name] = [...days].sort().slice(-400);
    save(KEYS.history, history);
    return all && !had;
  }

  function toggle(name, task, rowEl) {
    if (rollover()) { render(); return; }
    const done = doneSet(name);
    const nowDone = !done.has(task.id);
    if (nowDone) done.add(task.id); else done.delete(task.id);
    checks.done[name] = [...done];
    save(KEYS.checks, checks);
    const finished = syncHistory(name);
    render();
    if (nowDone) {
      sparkle(rowEl.querySelector(".check"));
      if (finished) { confetti(); toast(pick(DONE_CHEERS)); }
      else toast(pick(CHEERS));
    }
  }

  // ---------- Editing (via the Apps Script in apps-script/Code.gs) ----------
  const canEdit = () => Boolean(cfg.editUrl);

  async function callEdit(body, pin = localStorage.getItem(KEYS.pin)) {
    if (!navigator.onLine) throw new Error("You need the internet to change tasks");
    // text/plain keeps this a "simple" request, which Apps Script accepts from another site.
    ++loadSeq; // any load already in flight is now out of date
    const res = await fetch(cfg.editUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, pin }),
    });
    let out;
    try { out = await res.json(); } catch { throw new Error("The edit link didn't answer properly – check editUrl"); }
    if (!out.ok) {
      const err = new Error(out.error || "Something went wrong");
      err.badPin = /PIN/.test(out.error || "");
      throw err;
    }
    if (out.rows) {
      data = toData(out.rows, "sheet");
      save(KEYS.tasks, data);
      statusNote = "";
    }
    return out;
  }

  function handleEditError(err) {
    if (err.badPin && /^Wrong PIN/.test(err.message)) {
      localStorage.removeItem(KEYS.pin);
      editing = false;
      toast("PIN changed – tap Edit to enter it again");
    } else toast(`😕 ${err.message}`, 3200);
    render();
  }

  function toggleEditing() {
    if (busy) return;
    if (editing) { editing = false; confirmId = null; closeSheet(); render(); return; }
    if (localStorage.getItem(KEYS.pin)) { editing = true; render(); return; }
    openPinSheet();
  }

  async function removeTask(task) {
    if (busy) return;
    busy = true;
    toast("Removing…", 10000);
    try {
      await callEdit({ action: "remove", person: current, task: task.text, occurrence: task.occurrence });
      confirmId = null;
      toast("Removed 👋");
    } catch (err) { handleEditError(err); }
    finally { busy = false; render(); }
  }

  // --- Sheets (iOS-style pop-ups) ---
  function openSheet(...content) {
    $("sheet-body").replaceChildren(...content);
    $("sheet").hidden = false;
    requestAnimationFrame(() => $("sheet").classList.add("open"));
    const first = $("sheet-body").querySelector("input");
    if (first) setTimeout(() => first.focus(), 250);
  }
  function closeSheet() {
    $("sheet").classList.remove("open");
    setTimeout(() => { if (!$("sheet").classList.contains("open")) $("sheet").hidden = true; }, 250);
  }

  function sheetButtons(okLabel) {
    const ok = el("button", { class: "btn primary", type: "submit" }, okLabel);
    return [el("div", { class: "sheet-actions" },
      el("button", { class: "btn", type: "button", onclick: closeSheet }, "Cancel"), ok), ok];
  }

  function openPinSheet() {
    const input = el("input", {
      class: "field pin", type: "password", inputmode: "numeric", autocomplete: "off",
      maxlength: "12", placeholder: "PIN", "aria-label": "PIN",
    });
    const error = el("div", { class: "sheet-error", role: "alert" });
    const [actions, ok] = sheetButtons("Unlock");
    const form = el("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        const pin = input.value.trim();
        if (!pin) return;
        ok.disabled = true; ok.textContent = "Checking…"; error.textContent = "";
        try {
          await callEdit({ action: "ping" }, pin);
          localStorage.setItem(KEYS.pin, pin);
          editing = true;
          closeSheet();
          render();
        } catch (err) {
          error.textContent = err.message;
          form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
          input.select();
        } finally { ok.disabled = false; ok.textContent = "Unlock"; }
      },
    },
      el("div", { class: "sheet-icon", "aria-hidden": "true" }, "🔒"),
      el("h2", {}, "Grown-ups only"),
      el("p", { class: "sheet-sub" }, "Enter the PIN to add or remove tasks."),
      input, error, actions);
    openSheet(form);
  }

  function openAddSheet() {
    const name = current;
    let chosen = "";
    const task = el("input", { class: "field", type: "text", maxlength: "120", placeholder: "Task, e.g. Paradiddles", "aria-label": "Task", required: "" });
    const notes = el("input", { class: "field", type: "text", maxlength: "200", placeholder: "Notes (optional), e.g. 5 mins at 90 bpm", "aria-label": "Notes" });
    const grid = el("div", { class: "emoji-grid", role: "radiogroup", "aria-label": "Emoji" },
      ...PICKER_EMOJI.map((em) => el("button", {
        class: "emoji-pick", type: "button", role: "radio", "aria-checked": "false",
        onclick: (e) => {
          chosen = chosen === em ? "" : em;
          grid.querySelectorAll(".emoji-pick").forEach((b) => b.setAttribute("aria-checked", String(b.textContent === chosen)));
        },
      }, em)));
    const error = el("div", { class: "sheet-error", role: "alert" });
    const [actions, ok] = sheetButtons("Add");
    const form = el("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        if (!task.value.trim() || busy) return;
        busy = true; ok.disabled = true; ok.textContent = "Adding…"; error.textContent = "";
        try {
          await callEdit({ action: "add", person: name, task: task.value.trim(), notes: notes.value.trim(), emoji: chosen });
          closeSheet();
          toast("Added ✨");
        } catch (err) {
          if (err.badPin) { closeSheet(); handleEditError(err); }
          else error.textContent = err.message;
        } finally { busy = false; ok.disabled = false; ok.textContent = "Add"; render(); }
      },
    },
      el("h2", {}, `New task for ${name} ${lookFor(name).emoji}`),
      el("div", { class: "fields" }, task, notes),
      el("div", { class: "sheet-label" }, "Pick an emoji"),
      grid, error, actions);
    openSheet(form);
  }

  // ---------- Rendering ----------
  function el(tag, attrs = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k === "style") node.style.cssText = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
    return node;
  }

  function render() {
    $("date").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

    if (!data) {
      $("people").replaceChildren();
      $("summary").replaceChildren(el("div", { class: "headline" }, "Loading tasks… 🥁"));
      $("list").replaceChildren();
      $("status").textContent = statusNote;
      return;
    }

    if (!data.people.includes(current)) current = data.people[0];
    const look = lookFor(current);
    document.documentElement.style.setProperty("--accent", look.color);

    // People tabs
    $("people").replaceChildren(...data.people.map((name) => {
      const l = lookFor(name), p = progress(name);
      return el("button", {
        class: "person", role: "tab", type: "button",
        "aria-selected": String(name === current),
        style: `--c:${l.color}`,
        onclick: () => { if (current !== name) { current = name; save(KEYS.person, name); render(); } },
      },
        el("span", { class: "avatar", "aria-hidden": "true" }, l.emoji),
        el("span", { class: "who" },
          el("span", { class: "name" }, name),
          el("span", { class: "count" }, p.total === 0 ? "No tasks" : p.all ? "All done ✅" : `${p.n} of ${p.total} done`)),
      );
    }));

    // Summary
    const p = progress(current), s = streak(current);
    const C = 2 * Math.PI * 34;
    const frac = p.total ? p.n / p.total : 0;
    const ring = el("div", { class: "ring" });
    ring.innerHTML = `<svg viewBox="0 0 78 78"><circle class="track" cx="39" cy="39" r="34"/><circle class="fill" cx="39" cy="39" r="34" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg>`;
    ring.append(el("div", { class: "face", "aria-hidden": "true" }, p.all ? "🏆" : look.emoji));
    const headline = p.total === 0 ? "Nothing to practise yet"
      : p.all ? "All done today! 🎉"
      : `${p.n} of ${p.total} done today`;
    const sub = p.total === 0 ? "New tasks will show up here."
      : p.all ? "Come back tomorrow for more drumming."
      : "Tap each one when you've practised it.";
    $("summary").replaceChildren(ring, el("div", {},
      el("div", { class: "headline" }, headline),
      el("div", { class: "sub" }, sub),
      s > 0 ? el("div", { class: "streak" }, `🔥 ${s} day${s === 1 ? "" : "s"} in a row`) : null,
    ));

    // Task list
    const list = tasksFor(current), done = doneSet(current);
    const editBtn = $("edit");
    editBtn.hidden = !canEdit();
    editBtn.textContent = editing ? "Done" : "Edit";
    $("list-title").textContent = editing ? `Editing ${current}'s tasks` : "This week's practice";
    document.body.classList.toggle("editing", editing);
    if (editing) {
      $("list").replaceChildren(...list.map((task, i) => {
        const confirming = confirmId === task.id;
        return el("li", { class: `item edit-item${confirming ? " confirming" : ""}` },
          el("div", { class: "row" },
            el("button", {
              class: "minus", type: "button", "aria-label": `Remove ${task.text}`,
              onclick: () => { confirmId = confirming ? null : task.id; render(); },
            }),
            el("span", { class: "emoji", "aria-hidden": "true" }, task.emoji || DEFAULT_EMOJI[i % DEFAULT_EMOJI.length]),
            el("span", { class: "text" },
              el("div", { class: "title" }, task.text),
              task.notes ? el("div", { class: "notes" }, task.notes) : null),
            confirming ? el("button", { class: "remove", type: "button", onclick: () => removeTask(task) }, "Remove") : null,
          ));
      }), el("li", { class: "item add-item" },
        el("button", { class: "row", type: "button", onclick: openAddSheet },
          el("span", { class: "plus", "aria-hidden": "true" }),
          el("span", { class: "text" }, el("div", { class: "title" }, "Add a task")))));
      $("status").textContent = statusNote || (data.fetchedAt ? `Updated ${timeAgo(data.fetchedAt)}` : "");
      return;
    }
    $("list").replaceChildren(...(list.length ? list.map((task, i) => {
      const row = el("button", {
        class: "row", type: "button", role: "checkbox",
        "aria-checked": String(done.has(task.id)),
        onclick: () => toggle(current, task, row),
      },
        el("span", { class: "check", "aria-hidden": "true" }),
        el("span", { class: "emoji", "aria-hidden": "true" }, task.emoji || DEFAULT_EMOJI[i % DEFAULT_EMOJI.length]),
        el("span", { class: "text" },
          el("div", { class: "title" }, task.text),
          task.notes ? el("div", { class: "notes" }, task.notes) : null),
      );
      row.firstChild.innerHTML = '<svg viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>';
      return el("li", { class: "item" }, row);
    }) : [el("li", { class: "empty" }, el("span", { class: "big" }, "🎶"), `No tasks for ${current} this week.`)]));

    $("status").textContent = statusNote || (data.fetchedAt ? `Updated ${timeAgo(data.fetchedAt)}` : "");
  }

  function timeAgo(ts) {
    const mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  // ---------- Fun bits ----------
  let toastTimer;
  function toast(msg, ms = 1600) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms);
  }

  function sparkle(target) {
    if (reduceMotion || !target) return;
    const r = target.getBoundingClientRect();
    for (let i = 0; i < 7; i++) {
      const angle = (Math.PI * 2 * i) / 7 + Math.random() * 0.5;
      const dist = 40 + Math.random() * 30;
      const s = el("span", {
        class: "spark",
        style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist}px;--rot:${Math.random() * 180 - 90}deg`,
      }, pick(SPARKS));
      document.body.append(s);
      setTimeout(() => s.remove(), 850);
    }
  }

  function confetti() {
    if (reduceMotion) return;
    const canvas = $("confetti");
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ["#FF9500", "#AF52DE", "#34C759", "#007AFF", "#FF2D55", "#FFCC00"];
    const bits = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 120,
      y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 16,
      vy: -Math.random() * 16 - 6,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      color: pick(colors),
    }));
    const start = performance.now();
    (function frame(now) {
      const t = now - start;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const b of bits) {
        b.vy += 0.45; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.rot += b.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t / 2800);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      }
      if (t < 2800) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(start);
  }

  // ---------- Startup ----------
  $("refresh").addEventListener("click", refresh);
  $("edit").addEventListener("click", toggleEditing);
  $("sheet").addEventListener("click", (e) => { if (e.target === $("sheet")) closeSheet(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("sheet").hidden) closeSheet(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    rollover();
    refresh();
  });
  setInterval(() => { if (rollover()) render(); }, 60 * 1000);

  rollover();
  render();
  refresh();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service worker:", e));
  }
})();
