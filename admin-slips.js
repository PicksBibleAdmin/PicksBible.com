/* PicksBible admin: "11. Slips" tab. Build the 2 odds and 5 odds slips BY HAND from the day's matches.
   The public pages /2-odds-predictions-today and /5-odds-predictions-today show the slip saved here.
   Uses page globals: db, Store, toast, esc, todayStr, showTab, fbOf, bbOf, compLabel, hhmm, lgSort.
   Saved in ONE public Firestore document: public/slips = { items:[{id,date,target,ids:[fixtureId,...],created}], autoOff:[2,5], updatedAt } */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  let date = "", target = 2, sel = [], doc = { items: [], autoOff: [] }, loaded = false;

  const isLive = f => !!((f.fb && f.fb.live) || (f.bb && f.bb.live));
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
  const byId = id => (db.fixtures || []).find(f => f.id === id);
  const dayOf = f => String(f.kickoff || "").slice(0, 10);
  const combined = ids => ids.reduce((p, id) => { const f = byId(id); return f ? p * (oddsOf(f) || 1) : p; }, 1);
  const resultOf = ids => {
    const fs = ids.map(byId); if (!fs.length || fs.some(f => !f)) return "";
    if (fs.some(f => stOf(f) === "lost")) return "lost";
    return fs.every(f => stOf(f) === "won") ? "won" : "";
  };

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
@media(max-width:700px){#tab-slips .sr{grid-template-columns:26px minmax(0,1fr) 92px}#tab-slips .sr .tm,#tab-slips .sr .cf{display:none}}
</style>
<p class="hint">Pick the matches for the 2 odds or 5 odds slip. Only live matches with a tip and odds are listed. Save it and the public page shows it within a few minutes.</p>
<div class="sb">
  <label>Date<br><input type="date" id="slDate"></label>
  <div><span style="display:block;font-size:13px;color:var(--muted)">Slip</span><div class="seg"><button data-t="2">2 odds</button><button data-t="5">5 odds</button></div></div>
</div>
<div class="card"><h3>Matches</h3><div id="slList"></div></div>
<div class="sum"><div id="slSum"></div><div style="display:flex;gap:8px"><button class="btn g" id="slClear">Clear</button><button class="btn" id="slSave">Save slip</button></div></div>
<div class="card"><h3>Saved slips</h3><div id="slSaved"></div></div>
<div class="card"><h3>When I have not made a slip</h3><div id="slAuto" style="padding:12px 14px"></div></div>`;
    const anchor = $("#tab-xtips") || $("#tab-live") || $("#tab-hub");
    if (anchor) anchor.insertAdjacentElement("afterend", sec); else document.body.appendChild(sec);
    date = todayStr();
    $("#slDate").value = date;
    $("#slDate").onchange = e => { date = e.target.value || todayStr(); loadSaved(); render(); };
    sec.querySelectorAll(".seg button").forEach(b => b.onclick = () => { target = +b.dataset.t; loadSaved(); render(); });
    $("#slClear").onclick = () => { sel = []; render(); };
    $("#slSave").onclick = onSave;
  }

  function loadSaved() { const x = (doc.items || []).find(i => i.date === date && +i.target === target); sel = x ? x.ids.slice() : []; }

  async function onSave() {
    if (sel.length < 2) return toast("Pick at least 2 matches");
    const tot = combined(sel);
    if (!confirm("Save this " + target + " odds slip for " + date + "?\n" + sel.length + " matches, combined odds " + tot.toFixed(2))) return;
    doc.items = (doc.items || []).filter(i => !(i.date === date && +i.target === target));
    doc.items.push({ id: date + "-" + target, date, target, ids: sel.slice(), created: new Date().toISOString() });
    try { await save(); toast("Slip saved"); } catch (e) { toast("Save failed: " + (e.message || e)); }
    render();
  }

  function render() {
    const sec = $("#tab-slips"); if (!sec) return;
    sec.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.t === target)));
    const fx = (db.fixtures || []).filter(f => isLive(f) && dayOf(f) === date && tipOf(f).trim() && oddsOf(f)).sort(lgSort);
    let html = "", last = "";
    if (!fx.length) html = '<div style="padding:16px 14px;color:var(--muted)">No live matches with a tip and odds on this date.</div>';
    fx.forEach(f => {
      const lg = compLabel(f); if (lg !== last) { last = lg; html += `<div class="lgh">${esc(lg)}</div>`; }
      const on = sel.indexOf(f.id) >= 0, v = vOf(f), st = stOf(f);
      html += `<div class="sr${on ? " on" : ""}" data-id="${esc(f.id)}"><input type="checkbox" ${on ? "checked" : ""} tabindex="-1"><span class="tm">${esc(hhmm(f.kickoff))}</span><span>${esc(f.home)} vs ${esc(f.away)}${st ? ` <span class="pill ${st}">${st}</span>` : ""}</span><b>${esc(tipOf(f))} @ ${oddsOf(f).toFixed(2)}</b><span class="cf">${esc(v.conf ? v.conf + "%" : "")}</span></div>`;
    });
    $("#slList").innerHTML = html;
    $("#slList").querySelectorAll(".sr").forEach(r => r.onclick = () => { const id = r.dataset.id, i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id); render(); });
    const tot = combined(sel), near = sel.length >= 2 && tot >= target * 0.85 && tot <= target * 1.3;
    $("#slSum").innerHTML = sel.length ? `<b>${sel.length} legs · combined ${tot.toFixed(2)}</b> <span style="color:${near ? "var(--won)" : "var(--muted)"}">(aim for about ${target})</span>` : `<span style="color:var(--muted)">Nothing picked yet. Aim for combined odds of about ${target}.</span>`;
    // saved list
    const items = (doc.items || []).slice().sort((a, b) => b.date.localeCompare(a.date) || a.target - b.target);
    $("#slSaved").innerHTML = items.length ? items.map(x => {
      const names = x.ids.map(id => { const f = byId(id); return f ? esc(f.home) + " vs " + esc(f.away) : "(match removed)"; }).join(" · "), r = resultOf(x.ids);
      return `<div class="sv"><span><b>${esc(x.date)} · ${x.target} odds</b> · ${combined(x.ids).toFixed(2)} ${r ? `<span class="pill ${r}">${r === "won" ? "WON" : "LOST"}</span>` : '<span class="pill">pending</span>'}<br><small style="color:var(--muted)">${names}</small></span><span style="display:flex;gap:8px"><button class="btn g" data-edit="${esc(x.id)}">Edit</button><button class="btn g" data-del="${esc(x.id)}">Delete</button></span></div>`;
    }).join("") : '<div style="padding:14px;color:var(--muted)">No slips saved yet.</div>';
    $("#slSaved").querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { const x = doc.items.find(i => i.id === b.dataset.edit); if (!x) return; date = x.date; target = +x.target; $("#slDate").value = date; sel = x.ids.slice(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    $("#slSaved").querySelectorAll("[data-del]").forEach(b => b.onclick = async () => { if (!confirm("Delete this slip?")) return; doc.items = doc.items.filter(i => i.id !== b.dataset.del); try { await save(); toast("Deleted"); } catch (e) { toast("Failed: " + (e.message || e)); } loadSaved(); render(); });
    // auto fallback
    $("#slAuto").innerHTML = [2, 5].map(t => `<label style="display:flex;gap:10px;align-items:flex-start;margin-bottom:10px"><input type="checkbox" data-auto="${t}" ${(doc.autoOff || []).indexOf(t) < 0 ? "checked" : ""}><span><b>${t} odds page: show the automatic slip when I have not made one</b><br><small style="color:var(--muted)">Untick it and the page shows only slips you made, and its win record counts only your slips.</small></span></label>`).join("");
    $("#slAuto").querySelectorAll("[data-auto]").forEach(c => c.onchange = async () => {
      const t = +c.dataset.auto; const off = (doc.autoOff || []).filter(x => x !== t); if (!c.checked) off.push(t); doc.autoOff = off;
      try { await save(); toast("Saved"); } catch (e) { toast("Failed: " + (e.message || e)); }
    });
  }

  const iv = setInterval(() => { if (document.querySelector("nav.tabs") && typeof Store !== "undefined" && Store.fs && typeof db !== "undefined" && (document.querySelector('[data-tab="live"]') || document.querySelector('[data-tab="xtips"]'))) { clearInterval(iv); mount(); loadSaved(); } }, 400);
})();
