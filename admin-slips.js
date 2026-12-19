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
  const legSt = l => { if (l.auto) { const f = byId(l.id); return f ? stOf(f) : ""; } return l.st === "won" || l.st === "lost" ? l.st : ""; };
  const resultOf = legs => { if (!legs.length) return ""; const r = legs.map(legSt); if (r.indexOf("lost") >= 0) return "lost"; return r.every(x => x === "won") ? "won" : ""; };
  const MARKETS = ["Main tip", "Asian handicap", "Handicap", "Total goals over/under", "Home team over/under", "Away team over/under", "Corners over/under", "Cards over/under", "Both teams to score", "Double chance", "Draw no bet", "Correct score", "1st half over/under", "Player to score", "Spread", "Moneyline", "Total points over/under"];
  const mkLeg = f => {
    const t = tipOf(f).trim(), o = oddsOf(f);
    const base = { id: f.id, home: f.home, away: f.away, league: compLabel(f), time: hhmm(f.kickoff) };
    return t && o ? Object.assign(base, { market: "Main tip", pick: t, odds: o.toFixed(2), st: "", auto: true }) : Object.assign(base, { market: "", pick: "", odds: "", st: "", auto: false });
  };
  /* an older saved slip only holds match ids: turn it into main-tip legs */
  const legsOf = x => Array.isArray(x.legs) && x.legs.length ? x.legs.map(l => Object.assign({}, l)) : (x.ids || []).map(id => { const f = byId(id); return f ? mkLeg(f) : null; }).filter(Boolean);

  async function save() {
    doc.updatedAt = new Date().toISOString();
    const keep = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    doc.items = (doc.items || []).filter(x => x.date >= keep);
    await Store.fs.collection("public").doc("slips").set(JSON.parse(JSON.stringify(doc)));
  }
  async function load() {
    try { const s = await Store.fs.collection("public").doc("slips").get(); if (s.exists) { const d = s.data(); doc = { items: d.items || [], autoOff: d.autoOff || [], updatedAt: d.updatedAt }; } loaded = true; }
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
      .map(l => ({ id: l.id, home: l.home, away: l.away, league: l.league, time: l.time, market: String(l.market || "").trim(), pick: String(l.pick).trim(), odds: num(l.odds), st: l.auto ? "" : (l.st || ""), auto: !!l.auto }));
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
<div>${l.auto ? '<label>Result</label><span class="dim">follows the match result</span>' : `<label>Result</label><select data-k="st"><option value=""${!l.st ? " selected" : ""}>Pending</option><option value="won"${l.st === "won" ? " selected" : ""}>Won</option><option value="lost"${l.st === "lost" ? " selected" : ""}>Lost</option></select>`}</div>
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
        inp.oninput = () => { l[k] = inp.value; if (k !== "st" && k !== "market" && l.auto) { l.auto = false; l.market = l.market === "Main tip" ? "Main tip" : l.market; } summary(); };
        inp.onchange = () => {
          l[k] = inp.value;
          if (k === "market") { const f = byId(l.id); if (String(l.market).trim().toLowerCase() === "main tip" && f && tipOf(f).trim() && oddsOf(f)) Object.assign(l, mkLeg(f)); else l.auto = false; render(); }
          else if (k === "st") summary();
        };
      });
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
