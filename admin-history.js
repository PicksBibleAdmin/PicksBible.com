/* PicksBible admin: UNDO / REDO and CHANGE HISTORY.
   Every time the admin saves, the documents that changed (matches, props, picks, VIP packages) are logged with their previous and new content,
   plus the 2 odds / 5 odds slips document. Kept in THIS browser (localStorage), newest 60 saves, so it costs no extra database reads or writes.
   - Undo / Redo buttons (and Ctrl+Z / Ctrl+Y when you are not typing in a box) step through your saves.
   - "History" lists every save and lets you restore the earlier version of just that save.
   Hooks: Store.flush calls PBHist.begin / rec / end / abort; admin-slips.js calls PBHist.slips and exposes PBSlipsRestore. */
(function (root) {
  "use strict";
  const KEY = "pb.hist.v1", MAX = 60, MAXBYTES = 2400000, BIG = 700000;
  let log = [], redo = [], group = null, applied = {};
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s)) log = s; } catch (e) {}
  const persist = () => {
    while (log.length > MAX) log.shift();
    let s = JSON.stringify(log);
    while (s.length > MAXBYTES && log.length > 1) { log.shift(); s = JSON.stringify(log); }
    try { localStorage.setItem(KEY, s); } catch (e) { try { log = log.slice(-10); localStorage.setItem(KEY, JSON.stringify(log)); } catch (_) {} }
  };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const parse = j => { try { return j ? JSON.parse(j) : null; } catch (e) { return null; } };
  const short = v => { const s = typeof v === "object" ? JSON.stringify(v) : String(v == null ? "" : v); return s.length > 24 ? s.slice(0, 22) + "…" : s; };

  function labelOf(c, o) {
    if (!o) return c;
    if (c === "slips") return "2 odds / 5 odds slips";
    if (c === "fixtures") return (o.home || "?") + " vs " + (o.away || "?") + (o.kickoff ? " (" + String(o.kickoff).slice(0, 10) + ")" : "");
    if (c === "props") return (o.player || "Prop") + " " + (o.market || "") + (o.line != null ? " " + o.line : "");
    return o.title || o.name || (o.kind === "vip" ? "VIP package " + (o.ymd || "") : "Pick " + (o.id || ""));
  }
  function diffOf(b, a) {
    if (!b) return "added";
    if (!a) return "deleted";
    const out = [];
    const walk = (x, y, pre, depth) => {
      const keys = {}; Object.keys(x || {}).concat(Object.keys(y || {})).forEach(k => { keys[k] = 1; });
      Object.keys(keys).forEach(k => {
        if (k === "live" || k === "stAuto") return;
        const p = pre + k, u = x ? x[k] : undefined, v = y ? y[k] : undefined;
        if (JSON.stringify(u) === JSON.stringify(v)) return;
        if (depth < 1 && u && v && typeof u === "object" && typeof v === "object" && !Array.isArray(u) && !Array.isArray(v)) walk(u, v, p + ".", depth + 1);
        else out.push(p + ": " + (u == null || u === "" ? "empty" : short(u)) + " → " + (v == null || v === "" ? "empty" : short(v)));
      });
    };
    walk(b, a, "", 0);
    return out.length ? out.slice(0, 4).join("; ") + (out.length > 4 ? "; +" + (out.length - 4) + " more" : "") : "changed";
  }
  function summaryOf(entry) {
    if (entry.big) return "<b>" + entry.n + " items changed</b> <span class='muted'>(bulk save: too large to restore from here)</span>";
    const ch = entry.ch.slice(0, 3).map(x => { const b = parse(x.b), a = parse(x.a); return "<b>" + esc(labelOf(x.c, a || b)) + "</b> " + esc(diffOf(b, a)); });
    return ch.join("<br>") + (entry.ch.length > 3 ? "<br><span class='muted'>+" + (entry.ch.length - 3) + " more</span>" : "");
  }

  /* ---- called from Store.flush ---- */
  const api = {
    begin() { group = { t: Date.now(), ch: [] }; },
    rec(c, id, before, after) {
      if (!group) return;
      const key = c + ":" + id;
      if (key in applied && applied[key] === (after == null ? null : after)) { delete applied[key]; return; }
      group.ch.push({ c, id, b: before == null ? null : before, a: after == null ? null : after });
    },
    end() {
      const g = group; group = null; if (!g || !g.ch.length) return;
      const size = g.ch.reduce((n, x) => n + (x.b ? x.b.length : 0) + (x.a ? x.a.length : 0), 0);
      log.push(size > BIG ? { t: g.t, big: true, n: g.ch.length, ch: [] } : { t: g.t, ch: g.ch });
      redo = []; persist(); ui();
    },
    abort() { group = null; },
    slips(before, after) {
      if ("slips:slips" in applied && applied["slips:slips"] === after) { delete applied["slips:slips"]; return; }
      if (before === after) return;
      log.push({ t: Date.now(), ch: [{ c: "slips", id: "slips", b: before || null, a: after }] }); redo = []; persist(); ui();
    }
  };

  /* ---- restoring ---- */
  function putDoc(c, id, json) {
    if (c === "slips") { applied["slips:slips"] = json; if (root.PBSlipsRestore) root.PBSlipsRestore(json); return; }
    applied[c + ":" + id] = json == null ? null : json;
    const arrs = c === "picks" ? [db.picks, db.vip || (db.vip = [])] : [db[c]];
    arrs.forEach(arr => { const i = arr.findIndex(r => r.id === id); if (i >= 0) arr.splice(i, 1); });
    if (json == null) return;
    const o = JSON.parse(json); if (c !== "props") delete o.live;
    if (c === "picks") (o.kind === "vip" ? db.vip : db.picks).push(o); else db[c].push(o);
  }
  function applyEntry(entry, which) {            /* which: "b" = go back, "a" = go forward */
    if (entry.big || !entry.ch.length) return false;
    const list = which === "b" ? entry.ch.slice().reverse() : entry.ch;
    list.forEach(x => putDoc(x.c, x.id, x[which]));
    Store.save(); if (typeof render === "function") render();
    return true;
  }
  function undo() {
    const e = log.pop(); if (!e) return toast("Nothing to undo");
    if (!applyEntry(e, "b")) { log.push(e); return toast("That save was too large to undo from here"); }
    redo.push(e); persist(); ui(); toast("Undone");
  }
  function redoIt() {
    const e = redo.pop(); if (!e) return toast("Nothing to redo");
    if (!applyEntry(e, "a")) return;
    log.push(e); persist(); ui(); toast("Redone");
  }
  function restore(i) {                          /* put back the earlier version of one past save; it is logged as a new save, so it can be undone too */
    const e = log[i]; if (!e) return;
    if (e.big) return toast("That save was too large to restore from here");
    if (!confirm("Put back the earlier version of the " + e.ch.length + " item(s) in this save?")) return;
    e.ch.slice().reverse().forEach(x => { if (x.c === "slips") { if (root.PBSlipsRestore) root.PBSlipsRestore(x.b); } else { delete applied[x.c + ":" + x.id]; putDoc2(x); } });
    Store.save(); if (typeof render === "function") render(); toast("Earlier version restored"); closePanel();
  }
  function putDoc2(x) {                          /* same as putDoc but WITHOUT hiding the change from the log */
    const c = x.c, id = x.id, json = x.b;
    const arrs = c === "picks" ? [db.picks, db.vip || (db.vip = [])] : [db[c]];
    arrs.forEach(arr => { const k = arr.findIndex(r => r.id === id); if (k >= 0) arr.splice(k, 1); });
    if (json == null) return;
    const o = JSON.parse(json); if (c !== "props") delete o.live;
    if (c === "picks") (o.kind === "vip" ? db.vip : db.picks).push(o); else db[c].push(o);
  }

  /* ---- interface ---- */
  let bUndo, bRedo, bHist, panel;
  function ui() {
    if (bUndo) { bUndo.disabled = !log.length; bRedo.disabled = !redo.length; bHist.textContent = "History (" + log.length + ")"; }
    if (panel && !panel.hidden) fill();
  }
  function fmtT(t) { const d = new Date(t); return isNaN(d) ? "" : d.toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
  function fill() {
    const body = panel.querySelector("[data-body]");
    body.innerHTML = log.length ? log.map((e, i) => ({ e, i })).reverse().map(x => `<div class="hr"><div><small class="muted">${esc(fmtT(x.e.t))}</small><div>${summaryOf(x.e)}</div></div>${x.e.big ? "" : `<button class="btn ghost" data-restore="${x.i}">Restore earlier version</button>`}</div>`).join("")
      : '<p class="muted" style="padding:14px">Nothing saved yet in this browser. Every change you make from now on appears here.</p>';
    body.querySelectorAll("[data-restore]").forEach(b => b.onclick = () => restore(+b.dataset.restore));
  }
  function closePanel() { if (panel) panel.hidden = true; }
  function mount() {
    const sync = document.getElementById("sync"); if (!sync || document.getElementById("histUndo")) return;
    const mk = (id, txt, title, fn) => { const b = document.createElement("button"); b.id = id; b.type = "button"; b.className = "btn ghost"; b.textContent = txt; b.title = title; b.style.cssText = "padding:3px 10px;font-size:12px;margin-left:6px;vertical-align:middle"; b.onclick = fn; return b; };
    bUndo = mk("histUndo", "↶ Undo", "Undo your last save (Ctrl+Z)", undo);
    bRedo = mk("histRedo", "↷ Redo", "Redo (Ctrl+Y)", redoIt);
    bHist = mk("histOpen", "History", "See every change and restore an earlier version", () => { panel.hidden = !panel.hidden; if (!panel.hidden) fill(); });
    sync.insertAdjacentElement("afterend", bHist); sync.insertAdjacentElement("afterend", bRedo); sync.insertAdjacentElement("afterend", bUndo);
    panel = document.createElement("div"); panel.hidden = true;
    panel.style.cssText = "position:fixed;right:12px;top:64px;z-index:60;width:min(520px,calc(100vw - 24px));max-height:70vh;display:flex;flex-direction:column;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.45)";
    panel.innerHTML = '<style>#histPanel .hr{display:flex;gap:10px;justify-content:space-between;align-items:flex-start;padding:10px 14px;border-top:1px solid var(--line);font-size:13.5px}#histPanel .hr .btn{flex:none;padding:4px 10px;font-size:12px}</style>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px"><b>Change history</b><button type="button" class="btn ghost" data-close style="padding:2px 10px;font-size:12px">Close</button></div>' +
      '<p class="muted" style="margin:0;padding:0 14px 8px;font-size:12px">Kept in this browser: your last ' + MAX + ' saves. Restoring puts back the earlier version and is itself a save you can undo.</p><div data-body style="overflow:auto"></div>';
    panel.id = "histPanel"; document.body.appendChild(panel);
    panel.querySelector("[data-close]").onclick = closePanel;
    ui();
  }
  document.addEventListener("keydown", e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const t = e.target, tag = t && t.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    const k = e.key.toLowerCase(); if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redoIt(); }
  });
  const iv = setInterval(() => { if (document.getElementById("sync") && typeof Store !== "undefined" && typeof db !== "undefined") { clearInterval(iv); mount(); } }, 400);
  api.undo = undo; api.redo = redoIt; api._log = () => log;
  root.PBHist = api;
})(typeof window !== "undefined" ? window : globalThis);
