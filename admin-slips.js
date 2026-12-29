/* PicksBible admin: "11. Slips" tab. Build the 2 odds and 5 odds slips BY HAND from the day's matches.
   The public pages /2-odds-predictions-today and /5-odds-predictions-today show the slip saved here.
   Uses page globals: db, Store, toast, esc, todayStr, showTab, fbOf, bbOf, compLabel, hhmm, lgSort.
   Each leg is ONE match with a market and odds typed by the admin (main tip, handicap, team over/under, corners, goals...).
   Saved in ONE public Firestore document: public/slips = { items:[{id,date,target,legs:[{id,home,away,league,time,market,pick,odds,st,auto}],ids:[...],created}], autoOff:[], updatedAt } */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  let date = "", target = 2, sel = [], doc = { items: [], autoOff: [] }, loaded = false;

  const vOf = f => f.sport === "basketball" ? bbOf(f) : fbOf(f);
  const oddsOf = f => {
    const v = vOf(f); let o = parseFloat(v.tipOdds);
    if (!(o > 1) && !String(v.spread || "").trim()) {
      const t = String(v.tip || ""), m = f.sport === "basketball" ? { "1": v.o1, "2": v.o2 } : { "1": v.o1, "X": v.oX, "2": v.o2 };
      o = parseFloat(m[t]);
    }
    return o > 1 ? o : 0;
  };
  const tipOf = f => { const v = vOf(f); return String(v.tip || "") + (String(v.spread || "").trim() ? " " + String(v.spread).trim() : ""); };
  const stOf = f => { const s = vOf(f).st; return s === "won" || s === "lost" ? s : ""; };
  const isLive = f => !!((f.fb && f.fb.live) || (f.bb && f.bb.live));
  const byId = id => (db.fixtures || []).find(f => f.id === id);
  const dayOf = f => String(f.kickoff || "").slice(0, 10);
  const num = x => { const n = parseFloat(String(x).replace(",", ".")); return n > 1 ? n : 0; };
  const combined = legs => legs.reduce((p, l) => p * (num(l.odds) || 1), 1);
  /* settleLeg: works out won / lost for ANY market from the final score. Returns "" when it cannot be sure (corners, cards, players, halves, quarter lines, pushes, combos): those stay pending until the admin sets them. */
  function settleLeg(L) {
    if (L.prop) { const v = parseFloat(String(L.score || "").replace(",", ".")); if (!isFinite(v)) return ""; const p = String(L.pick || "").toLowerCase().replace(/,/g, "."); let q = p.match(/(?:^|[^a-z])(over|under|o|u)\s*(\d+(?:\.\d+)?)/); if (q) { const ln = +q[2]; if (v === ln) return ""; return (q[1][0] === "o" ? v > ln : v < ln) ? "won" : "lost"; } q = p.match(/(\d+(?:\.\d+)?)\s*\+/); if (q) return v >= +q[1] ? "won" : "lost"; return ""; }
    const g = String(L.score || "").match(/^\s*(\d+)\s*[-:]\s*(\d+)\s*$/); if (!g) return "";
    const H = +g[1], A = +g[2], T = H + A, W = x => (x ? "won" : "lost");
    const mk = String(L.market || "").toLowerCase(), pk = String(L.pick || "").toLowerCase().replace(/,/g, ".").trim(), all = mk + " " + pk;
    if (/corner|card|booking|player|half|1h|2h|minute|offside|shot|assist|scorer|anytime|clean sheet|to nil|margin|first goal|last goal|penalt/.test(all)) return "";
    if (/&|\band\b|\+\s*(over|under|btts|gg|ng)/.test(pk)) return "";
    const STOP = { fc: 1, cf: 1, sc: 1, ac: 1, afc: 1, the: 1, and: 1, club: 1, real: 1, city: 1, united: 1, utd: 1, sporting: 1, sv: 1, vfl: 1, vfb: 1, fk: 1, ud: 1, cd: 1, de: 1, la: 1, bk: 1, if: 1 };
    const toks = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP[w]);
    const sideOf = s => {
      if (/\bhome\b/.test(s)) return "h"; if (/\baway\b/.test(s)) return "a";
      const t = new Set(toks(s)), sc = n => { const k = toks(n); return k.length ? k.filter(w => t.has(w)).length / k.length : 0; }, a = sc(L.home), b = sc(L.away);
      return a > b ? "h" : b > a ? "a" : "";
    };
    const out = H > A ? "1" : H < A ? "2" : "x";
    let m;
    if (/correct score/.test(mk) || /^\d+\s*[-:]\s*\d+$/.test(pk)) { m = pk.match(/(\d+)\s*[-:]\s*(\d+)/); return m ? W(+m[1] === H && +m[2] === A) : ""; }
    if (/both teams|btts/.test(all) || /^(gg|ng)$/.test(pk)) {
      const no = /\b(no|ng)\b/.test(pk), yes = /\b(yes|gg)\b/.test(pk) || /^(btts|both teams to score)$/.test(pk);
      return no ? W(!(H > 0 && A > 0)) : yes ? W(H > 0 && A > 0) : "";
    }
    if (/draw no bet|dnb/.test(all)) { const s = /^[12]$/.test(pk) ? (pk === "1" ? "h" : "a") : sideOf(pk); return !s || H === A ? "" : W((s === "h") === (H > A)); }
    const dc = pk.replace(/\s|or|\//g, "");
    if (/^(1x|x1|x2|2x|12|21)$/.test(dc)) return W(dc.indexOf(out) >= 0);
    if (/draw/.test(pk) && /\bor\b|\//.test(pk)) { const s = sideOf(pk.replace(/draw/g, "")); return s ? W(out === "x" || out === (s === "h" ? "1" : "2")) : ""; }
    if (/^(1|x|2)$/.test(pk)) return W(out === pk);
    if (/^(home win|home)$/.test(pk)) return W(out === "1"); if (/^(away win|away)$/.test(pk)) return W(out === "2"); if (/^draw$/.test(pk)) return W(out === "x");
    if (/[+-]\s*\d/.test(pk) && (/handicap|spread/.test(mk) || sideOf(pk))) {
      m = pk.match(/([+-])\s*(\d+(?:\.\d+)?)/); const s = sideOf(pk.replace(m[0], ""));
      if (!m || !s) return ""; const h = (m[1] === "-" ? -1 : 1) * parseFloat(m[2]); if ((h * 4) % 2 !== 0) return "";
      const adj = s === "h" ? H + h - A : A + h - H; return adj === 0 ? "" : W(adj > 0);
    }
    m = pk.match(/\b(over|under|o|u)\s*(\d+(?:\.\d+)?)/);
    if (m) {
      const line = parseFloat(m[2]); if ((line * 4) % 2 !== 0) return "";
      const s = /home team|home goals/.test(mk) ? "h" : /away team|away goals/.test(mk) ? "a" : sideOf(pk.replace(m[0], "")), v = s === "h" ? H : s === "a" ? A : T;
      if (v === line) return ""; return W(/^o/.test(m[1]) ? v > line : v < line);
    }
    m = pk.match(/(\d+)\s*\+/);
    if (m) { const s = /home team/.test(mk) ? "h" : /away team/.test(mk) ? "a" : sideOf(pk), v = s === "h" ? H : s === "a" ? A : T; return W(v >= +m[1]); }
    if (/moneyline|to win|\bwin\b|1x2|match result/.test(all)) { const s = sideOf(pk); return s ? W(out === (s === "h" ? "1" : "2")) : ""; }
    return "";
  }
  
  const isProp = l => { if (l.prop === true) return true; if (l.prop === false || l.auto) return false; const mk = String(l.market || "").toLowerCase(); if (!mk.trim() || /main tip/.test(mk)) return false; if (/corner|card|booking|shot|offside|foul|tackle|save|throw|player|\bprops?\b|scorer|anytime|assist|rebound|steal|block|yard|strikeout|minute|penalt|possession/.test(mk)) return true; if (/1x2|match result|full.?time|moneyline|money line|\bml\b|handicap|spread|draw no bet|\bdnb\b|double chance|correct score|both teams|btts|\bgg\b|goals|total points|team total|home team|away team|over\/under|over under|win to nil|half/.test(mk)) return false; return true; };
  const scoreOf = l => { const m = String(l.sc || "").trim(); if (m || isProp(l)) return m; const f = byId(l.id); return f ? String(vOf(f).score || "") : ""; };
  const autoSt = l => { if (l.auto) { const f = byId(l.id); return f ? (stOf(f) || settleLeg({ market: "", pick: l.pick, home: l.home, away: l.away, score: scoreOf(l) })) : ""; } return settleLeg({ market: l.market, pick: l.pick, home: l.home, away: l.away, score: scoreOf(l), ...(typeof l.prop === "boolean" ? { prop: l.prop } : {}) }); };
  const ovrOf = l => l.ovr === "won" || l.ovr === "lost" || l.ovr === "pending" ? l.ovr : (l.st === "won" || l.st === "lost" ? l.st : "");
  const legSt = l => { const o = ovrOf(l); return o === "pending" ? "" : o ? o : autoSt(l); };
  const resultOf = legs => { if (!legs.length) return ""; const r = legs.map(legSt); if (r.indexOf("lost") >= 0) return "lost"; return r.every(x => x === "won") ? "won" : ""; };
  const MARKETS = ["Main tip", "Player prop", "Asian handicap", "Handicap", "Total goals over/under", "Home team over/under", "Away team over/under", "Corners over/under", "Cards over/under", "Both teams to score", "Double chance", "Draw no bet", "Correct score", "1st half over/under", "Player to score", "Spread", "Moneyline", "Total points over/under"];
  const mkLeg = f => {
    const t = tipOf(f).trim(), o = oddsOf(f);
    const base = { id: f.id, home: f.home, away: f.away, league: compLabel(f), time: hhmm(f.kickoff) };
    return t && o ? Object.assign(base, { market: "Main tip", pick: t, odds: o.toFixed(2), st: "", ovr: "", auto: true }) : Object.assign(base, { market: "", pick: "", odds: "", st: "", auto: false });
  };
  /* an older saved slip only holds match ids: turn it into main-tip legs */
  const legsOf = x => Array.isArray(x.legs) && x.legs.length ? x.legs.map(l => Object.assign({}, l)) : (x.ids || []).map(id => { const f = byId(id); return f ? mkLeg(f) : null; }).filter(Boolean);

  const canon = o => JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, x) => (r[x] = v[x], r), {}) : v);
  let savedJson = "";
  async function save() {
    const before = savedJson;
    doc.updatedAt = new Date().toISOString();
    const keep = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    doc.items = (doc.items || []).filter(x => x.date >= keep);
    const body = JSON.parse(JSON.stringify(doc));
    await Store.fs.collection("public").doc("slips").set(body);
    const after = canon(Object.assign({}, body, { updatedAt: "" }));
    savedJson = after;
    if (window.PBHist) PBHist.slips(before ? before : null, after);
  }
  /* undo / restore from the History panel */
  window.PBSlipsRestore = async json => {
    try { const d = json ? JSON.parse(json) : { items: [], autoOff: [] }; doc = { items: d.items || [], autoOff: d.autoOff || [], updatedAt: d.updatedAt }; await save(); loadSaved(); render(); }
    catch (e) { toast("Could not restore slips: " + (e.message || e)); }
  };
  async function load() {
    try { const s = await Store.fs.collection("public").doc("slips").get(); if (s.exists) { const d = s.data(); doc = { items: d.items || [], autoOff: d.autoOff || [], updatedAt: d.updatedAt }; savedJson = canon(Object.assign({}, d, { updatedAt: "" })); } loaded = true; }
    catch (e) { toast("Could not load saved slips: " + (e.message || e)); }
  }

  function mount() {
    const nav = document.querySelector("nav.tabs");
    if (!nav || $("#tab-slips") || typeof Store === "undefined" || !Store.fs || typeof db === "undefined") return;
    const btn = document.createElement("button");
    btn.setAttribute("role", "tab"); btn.dataset.tab = "slips"; btn.setAttribute("aria-selected", "false"); btn.textContent = "11. Slips";
    (nav.querySelector('[data-tab="live"]') || nav.querySelector('[data-tab="xtips"]') || nav.lastElementChild).insertAdjacentElement("afterend", btn);
    btn.onclick = async () => { showTab("slips"); if (!loaded) await load(); render(); };
    const sec = document.createElement("section"); sec.id = "tab-slips"; sec.hidden = true;
    sec.innerHTML = `
<style>
#tab-slips .sb{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin-bottom:12px}
#tab-slips .seg button{background:var(--panel-2);color:var(--muted);border:1px solid var(--line);padding:8px 18px;font:inherit;cursor:pointer}
#tab-slips .seg button:first-child{border-radius:8px 0 0 8px}#tab-slips .seg button:last-child{border-radius:0 8px 8px 0}
#tab-slips .seg button[aria-pressed=true]{background:var(--purple);color:#fff;border-color:var(--purple)}
#tab-slips .card{background:var(--panel);border:1px solid var(--line);border-radius:12px;margin-bottom:14px;overflow:hidden}
#tab-slips .card h3{margin:0;padding:12px 14px;font-size:15px;border-bottom:1px solid var(--line)}
#tab-slips .sr{display:grid;grid-template-columns:26px 52px minmax(0,1fr) 120px 56px;gap:8px;align-items:center;padding:9px 14px;border-top:1px solid var(--line);font-size:14px;cursor:pointer}
#tab-slips .sr:first-of-type{border-top:0}
#tab-slips .sr.on{background:color-mix(in srgb,var(--cyan) 14%,transparent)}
#tab-slips .sr small{color:var(--muted);display:block}
#tab-slips .lgh{padding:7px 14px;background:var(--panel-2);font-weight:700;font-size:12.5px;text-transform:uppercase;letter-spacing:.04em}
#tab-slips .sum{position:sticky;bottom:0;display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:12px 14px;background:var(--panel-2);border:1px solid var(--line);border-radius:12px;margin:10px 0 16px}
#tab-slips .sum b{font-size:18px}
#tab-slips .btn{background:var(--cyan);color:var(--cyan-ink);border:0;border-radius:8px;padding:9px 16px;font:700 14px inherit;cursor:pointer}
#tab-slips .btn.g{background:var(--panel);color:var(--text);border:1px solid var(--line)}
#tab-slips .pill{display:inline-block;border-radius:99px;padding:2px 10px;font-size:12px;font-weight:700;background:var(--panel-2)}
#tab-slips .pill.won{background:var(--won);color:#04220f}#tab-slips .pill.lost{background:var(--lost);color:#fff}
#tab-slips .sv{padding:10px 14px;border-top:1px solid var(--line);display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;font-size:14px}
#tab-slips .hint{color:var(--muted);font-size:13px;margin:0 0 12px}
#tab-slips .ed{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1.6fr) 90px 120px;gap:8px;padding:8px 14px 12px 50px;background:color-mix(in srgb,var(--cyan) 8%,transparent);border-top:1px dashed var(--line)}
#tab-slips .ed label{font-size:11.5px;color:var(--muted);display:block}
#tab-slips .ed input,#tab-slips .ed select{width:100%;box-sizing:border-box;padding:7px 8px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--text);font:inherit;font-size:14px}
#tab-slips .ed .auto{grid-column:1/-1;font-size:12.5px;color:var(--muted)}#tab-slips .ed .auto a{color:var(--cyan)}
#tab-slips .qs{flex:1;min-width:180px}#tab-slips .qs input{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--text);font:inherit}
#tab-slips .dim{color:var(--muted);font-size:12px}
@media(max-width:700px){#tab-slips .sr{grid-template-columns:26px minmax(0,1fr) 92px}#tab-slips .sr .tm,#tab-slips .sr .cf{display:none}#tab-slips .ed{grid-template-columns:1fr 1fr;padding-left:14px}}
</style>
<p class="hint">Tick a match, then choose the market (main tip, handicap, home or away over/under, corners, goals, anything), type the pick and the odds you want. Any match of the day can be used, live or not. Save it and the public page shows it within a few minutes. The pages never build a slip by themselves: until you save one they say the selection is incoming.</p>
<div class="sb">
  <label>Date<br><input type="date" id="slDate"></label>
  <div><span style="display:block;font-size:13px;color:var(--muted)">Slip</span><div class="seg"><button data-t="2">2 odds</button><button data-t="5">5 odds</button></div></div>
  <div class="qs"><label>Find a match<br><input type="search" id="slQ" placeholder="Team or league"></label></div>
</div>
<div class="card"><h3>Matches</h3><div id="slList"></div></div>
<div class="sum"><div id="slSum"></div><div style="display:flex;gap:8px"><button class="btn g" id="slClear">Clear</button><button class="btn" id="slSave">Save slip</button></div></div>
<div class="card"><h3>Saved slips</h3><div id="slSaved"></div></div>`;
    const anchor = $("#tab-xtips") || $("#tab-live") || $("#tab-hub");
    if (anchor) anchor.insertAdjacentElement("afterend", sec); else document.body.appendChild(sec);
    date = todayStr();
    $("#slDate").value = date;
    $("#slDate").onchange = e => { date = e.target.value || todayStr(); loadSaved(); render(); };
    sec.querySelectorAll(".seg button").forEach(b => b.onclick = () => { target = +b.dataset.t; loadSaved(); render(); });
    $("#slQ").oninput = () => render();
    $("#slClear").onclick = () => { sel = []; render(); };
    $("#slSave").onclick = onSave;
  }

  function loadSaved() { const x = (doc.items || []).find(i => i.date === date && +i.target === target); sel = x ? legsOf(x) : []; }

  async function onSave() {
    if (sel.length < 2) return toast("Pick at least 2 matches");
    const bad = sel.find(l => !String(l.pick || "").trim() || !num(l.odds));
    if (bad) return toast("Fill in the pick and odds (above 1.00) for " + bad.home + " vs " + bad.away);
    const legs = sel.slice().sort((p, q) => { const a = byId(p.id), b = byId(q.id); return String(a && a.kickoff || "").localeCompare(String(b && b.kickoff || "")); })
      .map(l => ({ id: l.id, home: l.home, away: l.away, league: l.league, time: l.time, market: String(l.market || "").trim(), pick: String(l.pick).trim(), odds: num(l.odds), st: ovrOf(l) === "won" || ovrOf(l) === "lost" ? ovrOf(l) : "", ovr: ovrOf(l), auto: !!l.auto, lock: !!l.lock, sc: String(l.sc || "").trim(), prop: isProp(l) }));
    const tot = combined(legs);
    if (!confirm("Save this " + target + " odds slip for " + date + "?\n" + legs.length + " legs, combined odds " + tot.toFixed(2))) return;
    doc.items = (doc.items || []).filter(i => !(i.date === date && +i.target === target));
    doc.items.push({ id: date + "-" + target, date, target, legs, ids: legs.map(l => l.id), created: new Date().toISOString() });
    try { await save(); toast("Slip saved"); } catch (e) { toast("Save failed: " + (e.message || e)); }
    sel = legs.map(l => Object.assign({}, l));
    render();
  }

  function editor(l) {
    const f = byId(l.id), hasTip = f && tipOf(f).trim() && oddsOf(f);
    return `<div class="ed" data-ed="${esc(l.id)}">
<div><label>Market</label><input list="slMk" data-k="market" value="${esc(l.market)}" placeholder="e.g. Asian handicap"></div>
<div><label>Pick</label><input data-k="pick" value="${esc(l.pick)}" placeholder="e.g. Arsenal -1, Over 9.5 corners"></div>
<div><label>Odds</label><input data-k="odds" inputmode="decimal" value="${esc(l.odds)}" placeholder="1.85"></div>
<div><label>${isProp(l) ? "Result (the stat, e.g. 4)" : "Full-time score"}</label><input data-k="sc" value="${esc(l.sc || "")}" placeholder="${isProp(l) ? "e.g. 4 corners = 4" : "auto from Results, or type 2-1"}"></div>
<div><label>Result</label><select data-k="ovr"><option value=""${!ovrOf(l) ? " selected" : ""}>Auto (from final score)</option><option value="won"${ovrOf(l) === "won" ? " selected" : ""}>Won</option><option value="lost"${ovrOf(l) === "lost" ? " selected" : ""}>Lost</option><option value="pending"${ovrOf(l) === "pending" ? " selected" : ""}>Pending (locked)</option></select></div>
<div class="auto">${(() => { const a = autoSt(l), sc = scoreOf(l); return ovrOf(l) ? "You set this result by hand. Pick Auto to let the site work it out." : a ? "Auto: <b>" + (a === "won" ? "Won" : "Lost") + "</b>" + (l.auto ? "" : " from final score " + esc(sc)) : sc || l.auto ? "Auto cannot settle this pick (corners, cards, players, halves or a push). Set the result by hand." : "Waiting for the final score (add it in the Results tab) or set the result by hand."; })()}</div>
<div class="auto"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" data-pr${isProp(l) ? " checked" : ""} style="width:18px;height:18px"> One result box for a stat (corners, cards, player props, e.g. 4)</label></div>
<div class="auto"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" data-lk${l.lock ? " checked" : ""} style="width:18px;height:18px"> &#128274; Lock this tip on the site (visitors see a padlock until the match finishes)</label></div>
${hasTip && !l.auto ? `<div class="auto">Main tip for this match: <b>${esc(tipOf(f))} @ ${oddsOf(f).toFixed(2)}</b> <a href="#" data-usetip="${esc(l.id)}">use it</a></div>` : ""}
</div>`;
  }

  function summary() {
    const tot = combined(sel), near = sel.length >= 2 && tot >= target * 0.85 && tot <= target * 1.3;
    $("#slSum").innerHTML = sel.length ? `<b>${sel.length} legs · combined ${tot.toFixed(2)}</b> <span style="color:${near ? "var(--won)" : "var(--muted)"}">(aim for about ${target})</span>` : `<span style="color:var(--muted)">Nothing picked yet</span>`;
  }

  function render() {
    const sec = $("#tab-slips"); if (!sec) return;
    if (!$("#slMk")) { const dl = document.createElement("datalist"); dl.id = "slMk"; dl.innerHTML = MARKETS.map(m => `<option value="${esc(m)}">`).join(""); sec.appendChild(dl); }
    sec.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.t === target)));
    const q = ($("#slQ") && $("#slQ").value || "").trim().toLowerCase();
    const fx = (db.fixtures || []).filter(f => dayOf(f) === date && (!q || (f.home + " " + f.away + " " + compLabel(f)).toLowerCase().indexOf(q) >= 0)).sort(lgSort);
    let html = "", last = "";
    if (!fx.length) html = '<div style="padding:16px 14px;color:var(--muted)">No matches on this date' + (q ? " for that search" : "") + ".</div>";
    fx.forEach(f => {
      const lg = compLabel(f); if (lg !== last) { last = lg; html += `<div class="lgh">${esc(lg)}</div>`; }
      const leg = sel.find(l => l.id === f.id), on = !!leg, st = stOf(f), t = tipOf(f).trim(), o = oddsOf(f);
      html += `<div class="sr${on ? " on" : ""}" data-id="${esc(f.id)}"><input type="checkbox" ${on ? "checked" : ""} tabindex="-1"><span class="tm">${esc(hhmm(f.kickoff))}</span><span>${esc(f.home)} vs ${esc(f.away)}${isLive(f) ? "" : ' <span class="dim">(not live)</span>'}${st ? ` <span class="pill ${st}">${st}</span>` : ""}</span><b>${t && o ? esc(t) + " @ " + o.toFixed(2) : '<span class="dim">no tip</span>'}</b><span class="cf"></span></div>` + (on ? editor(leg) : "");
    });
    /* legs picked on another date or hidden by the search stay in the slip */
    const hidden = sel.filter(l => !fx.some(f => f.id === l.id));
    if (hidden.length) html += `<div class="lgh">Also in this slip (not shown above)</div>` + hidden.map(l => `<div class="sr on" data-id="${esc(l.id)}"><input type="checkbox" checked tabindex="-1"><span class="tm">${esc(l.time || "")}</span><span>${esc(l.home)} vs ${esc(l.away)}</span><b>${esc(l.pick)} @ ${esc(l.odds)}</b><span class="cf"></span></div>` + editor(l)).join("");
    const list = $("#slList"); list.innerHTML = html;
    list.querySelectorAll(".sr").forEach(r => r.onclick = () => {
      const id = r.dataset.id, i = sel.findIndex(l => l.id === id);
      if (i >= 0) sel.splice(i, 1); else { const f = byId(id); if (f) sel.push(mkLeg(f)); }
      render();
    });
    list.querySelectorAll(".ed").forEach(ed => {
      const l = sel.find(x => x.id === ed.dataset.ed); if (!l) return;
      ed.querySelectorAll("[data-k]").forEach(inp => {
        const k = inp.dataset.k;
        inp.oninput = () => { l[k] = inp.value; if (k !== "st" && k !== "ovr" && k !== "sc" && k !== "market" && l.auto) { l.auto = false; l.market = l.market === "Main tip" ? "Main tip" : l.market; } summary(); };
        inp.onchange = () => {
          l[k] = inp.value;
          if (k === "market") { const f = byId(l.id); if (String(l.market).trim().toLowerCase() === "main tip" && f && tipOf(f).trim() && oddsOf(f)) Object.assign(l, mkLeg(f)); else l.auto = false; render(); }
          else if (k === "ovr") { l.st = ""; render(); } else if (k === "st") summary();
        };
      });
      const pr = ed.querySelector("[data-pr]"); if (pr) pr.onchange = () => { l.prop = pr.checked; render(); };
      const lk = ed.querySelector("[data-lk]"); if (lk) lk.onchange = () => { l.lock = lk.checked; summary(); };
      const u = ed.querySelector("[data-usetip]"); if (u) u.onclick = e => { e.preventDefault(); const f = byId(l.id); if (f) { Object.assign(l, mkLeg(f)); render(); } };
    });
    summary();
    // saved list
    const items = (doc.items || []).slice().sort((a, b) => b.date.localeCompare(a.date) || a.target - b.target);
    $("#slSaved").innerHTML = items.length ? items.map(x => {
      const legs = legsOf(x), r = resultOf(legs);
      const names = legs.map(l => esc(l.home) + " vs " + esc(l.away) + " <b>" + esc(l.pick) + "</b>" + (l.market && l.market !== "Main tip" ? " <span class='dim'>(" + esc(l.market) + ")</span>" : "")).join("<br>");
      return `<div class="sv"><span><b>${esc(x.date)} · ${x.target} odds</b> · ${combined(legs).toFixed(2)} ${r ? `<span class="pill ${r}">${r === "won" ? "WON" : "LOST"}</span>` : '<span class="pill">pending</span>'}<br><small style="color:var(--muted)">${names}</small></span><span><button class="btn g" data-edit="${esc(x.id)}">Edit</button> <button class="btn g" data-del="${esc(x.id)}">Delete</button></span></div>`;
    }).join("") : '<div style="padding:14px;color:var(--muted)">No slips saved yet.</div>';
    $("#slSaved").querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { const x = doc.items.find(i => i.id === b.dataset.edit); if (!x) return; date = x.date; target = +x.target; $("#slDate").value = date; sel = legsOf(x); render(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    $("#slSaved").querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { if (!confirm("Delete this slip?")) return; doc.items = doc.items.filter(i => i.id !== b.dataset.del); try { await save(); toast("Deleted"); } catch (e) { toast("Delete failed: " + (e.message || e)); } render(); });
  }

  const iv = setInterval(() => { if (document.querySelector("nav.tabs") && typeof Store !== "undefined" && Store.fs && typeof db !== "undefined" && (document.querySelector('[data-tab="live"]') || document.querySelector('[data-tab="xtips"]'))) { clearInterval(iv); mount(); loadSaved(); } }, 400);
})();
