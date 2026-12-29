/**
 * PicksBible programmatic SEO pages.
 *
 * ONE Vercel serverless function that renders every SEO page on demand from the same Firestore
 * data the admin already writes (public/live + public/day-*). Pages are cached at Vercel's CDN
 * (s-maxage) so Firestore is barely touched. Nothing to rebuild, nothing to upload per day:
 * upload a CSV in admin and the match page, league page, date page, market hubs and sitemap
 * all exist/refresh by themselves.
 *
 * Routes (see vercel.json rewrites)
 *   /predictions/<home>-vs-<away>-prediction-<yyyy-mm-dd>   match page
 *   /leagues/<league>                                       league hub
 *   /football-predictions/<yyyy-mm-dd>                      date archive (also /basketball-predictions/<date>)
 *   /over-2-5-goals-predictions-today ... (HUBS below)      market hubs
 *   /blog/<id>                                              blog posts from data.js
 *   /sitemap-seo.xml                                        everything above
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SITE = 'https://picksbible.com';
const FS_BASE = 'https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/';
const FS_KEY = 'AIzaSyBBnSFHx_z1YWwOXz6sdKOSzelTIuvusa8'; // the public web key the site already ships in app.js
const DAYS_BACK = 14;

/* ───────────── small helpers ───────────── */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const aOrAn = w => (/^[aeiou]/i.test(String(w || '').trim()) ? 'an ' : 'a ') + w;
const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>';
const fmtLong = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtShort = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtDay = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
function watYmd(off) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());
  const t = new Date(p + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + (off || 0)); return t.toISOString().slice(0, 10);
}
const addDays = (ymd, n) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

/* ───────────── Firestore (REST, public read) ───────────── */
function fsVal(v) {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsVal);
  if ('mapValue' in v) return fsMap(v.mapValue.fields || {});
  return null;
}
function fsMap(f) { const o = {}; Object.keys(f || {}).forEach(k => { o[k] = fsVal(f[k]); }); return o; }

/* Read through our own cached /api/fs first (Vercel's edge keeps the answer, so a crowd of crawlers or cold starts
   cost about one database read a minute); fall back to a direct read only if that fails. */
async function getDoc(name) {
  try {
    const ctl0 = new AbortController(); const t0 = setTimeout(() => ctl0.abort(), 5000);
    try {
      const r0 = await fetch('https://www.picksbible.com/api/fs?d=' + encodeURIComponent(name) + (name === 'live' ? '&f=plain' : ''), { signal: ctl0.signal });   /* same cached copy the pages use: one database read serves both */
      if (r0.ok) { const j0 = await r0.json(); if (name === 'live') return j0 && j0.p ? j0.p : null; return j0 && j0.fields ? fsMap(j0.fields) : null; }
    } finally { clearTimeout(t0); }
  } catch (e) { /* fall through to the direct read */ }
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(FS_BASE + name + '?key=' + FS_KEY, { signal: ctl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Firestore ' + r.status);
    const j = await r.json();
    return j && j.fields ? fsMap(j.fields) : null;
  } finally { clearTimeout(to); }
}

/* ───────────── static reference data (blog posts, league list) ───────────── */
function loadWindowFile(file) {
  try {
    const w = {}; w.window = w; w.self = w; // browser-style global so bare references (PB.x) work too
    try { vm.runInNewContext(fs.readFileSync(path.join(process.cwd(), file), 'utf8'), w, { timeout: 2000 }); }
    catch (e) { /* data.js ends with browser-only code (analytics); the data above it is already set */ }
    return w;
  } catch (e) { return {}; }
}
let STATIC = null;
function statics() {
  if (STATIC) return STATIC;
  const posts = ((loadWindowFile('data.js').PB || {}).posts) || [];
  const L = loadWindowFile('leagues.js').PB_LEAGUES || {};
  STATIC = { posts, leagues: L };
  return STATIC;
}

/* ───────────── league naming ───────────── */
const isContinental = c => /\(|^international$|^world$/i.test(String(c || '').trim());
function leagueInfo(country, comp, sport) {
  const c = String(country || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  let name = String(comp || '').trim();
  if (c && name.toLowerCase().startsWith(c.toLowerCase() + ' ') && name.length > c.length + 1) name = name.slice(c.length).replace(/^[\s:\-\u00b7]+/, '');
  const cont = isContinental(country);
  return {
    sport, country: String(country || ''), name,
    slug: slug(cont ? name : (c + ' ' + name)),
    label: cont ? name : (c ? c + ': ' + name : name)
  };
}

/* ───────────── data layer ───────────── */
let MEM = { t: 0, data: null };
function normalise(f) {
  const sport = f.sport === 'basketball' ? 'basketball' : 'football';
  const v = (sport === 'basketball' ? f.bb : f.fb) || {};
  const k = String(f.kickoff || '');
  if (!v.live || !v.tip || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(k)) return null;
  const lg = leagueInfo(f.country, f.competition, sport);
  const o = sport === 'basketball' ? [v.o1, v.o2] : [v.o1, v.oX, v.o2];
  const spread = sport === 'basketball' ? String(v.spread || '').trim() : '';
  const tipFull = v.tip + (spread ? ' ' + spread : '');
  let tipOdds = v.tipOdds || '';
  if (!tipOdds && !spread) { const i = sport === 'basketball' ? { '1': 0, '2': 1 }[v.tip] : { '1': 0, 'X': 1, '2': 2 }[v.tip]; if (i !== undefined && o[i]) tipOdds = o[i]; }
  const m = {
    id: f.id, sport, league: lg, home: String(f.home || ''), away: String(f.away || ''),
    date: k.slice(0, 10), time: k.slice(11, 16),
    tip: String(v.tip), spread, tipFull, tipOdds: tipOdds ? String(tipOdds) : '',
    o: o.map(x => (x ? String(x) : '')), conf: String(v.conf || '').replace('%', ''),
    ou: sport === 'football' ? (v.ou || '') : '', ouOdds: v.ouOdds || '', btts: sport === 'football' ? (v.btts || '') : '', bttsOdds: v.bttsOdds || '',
    cs: sport === 'football' ? (v.cs || '') : '', totalSide: sport === 'basketball' ? (v.totalSide || '') : '', totalLine: sport === 'basketball' ? (v.totalLine || '') : '',
    score: v.score || '', st: v.st === 'won' || v.st === 'lost' ? v.st : '', sure: !!v.sure
  };
  m.slug = slug(m.home) + '-vs-' + slug(m.away) + '-prediction-' + m.date;
  m.url = '/predictions/' + m.slug;
  return m;
}

function normaliseProp(p) {
  const k = String((p && p.kickoff) || '');
  if (!p || !p.live || !/^\d{4}-\d{2}-\d{2}/.test(k)) return null;
  return {
    date: k.slice(0, 10), time: k.slice(11, 16), market: String(p.market || 'Player prop'), player: String(p.player || p.team || ''),
    team: String(p.team || ''), home: String(p.home || ''), away: String(p.away || ''), line: String(p.line || ''), side: String(p.side || ''),
    odds: p.odds ? String(p.odds) : '', st: p.st === 'won' || p.st === 'lost' ? p.st : ''
  };
}

/* a light record of ANY fixture (with or without a tip, live or not): used only to find the score and time of a leg in a hand-made slip. It never creates a page. */
function fxLite(f) {
  const v = (f.sport === 'basketball' ? f.bb : f.fb) || {}, k = String(f.kickoff || '');
  if (!f.id || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(k)) return null;
  return { id: f.id, home: String(f.home || ''), away: String(f.away || ''), date: k.slice(0, 10), time: k.slice(11, 16), score: v.score || '', st: v.st === 'won' || v.st === 'lost' ? v.st : '', url: '', league: { name: '' } };
}

async function loadAll() {
  if (MEM.data && Date.now() - MEM.t < 15 * 60 * 1000) return MEM.data;
  const names = ['live'];
  for (let i = 2; i <= DAYS_BACK; i++) names.push('day-' + addDays(watYmd(0), -i));
  const [slipsDoc, ...docs] = await Promise.all([getDoc('slips').catch(() => null)].concat(names.map((n, i) => getDoc(n).catch(e => { if (i === 0) throw e; return null; }))));
  if (!docs[0]) throw new Error('live document missing');
  const seen = {}, matches = [];
  docs.forEach(d => ((d && d.fixtures) || []).forEach(f => {
    const m = normalise(f); if (!m || seen[m.slug]) return; seen[m.slug] = 1; matches.push(m);
  }));
  matches.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const fx = {}; docs.forEach(d => ((d && d.fixtures) || []).forEach(f => { const n = fxLite(f); if (n) fx[n.id] = n; }));
  const pseen = {}, props = [];
  docs.forEach(d => ((d && d.props) || []).forEach(x => {
    const q = normaliseProp(x); if (!q) return; const key = [q.date, q.market, q.player, q.line, q.side].join('|'); if (pseen[key]) return; pseen[key] = 1; props.push(q);
  }));
  props.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const leagues = {};
  matches.forEach(m => { (leagues[m.league.slug] = leagues[m.league.slug] || m.league); });
  const S = statics();
  ['football', 'basketball'].forEach(sp => ((S.leagues || {})[sp] || []).forEach(g => (g.l || []).forEach(l => {
    const li = leagueInfo(g.c, l, sp); if (!leagues[li.slug]) leagues[li.slug] = li;
  })));
  MEM = { t: Date.now(), data: { matches, fx, props, leagues, slips: (slipsDoc && slipsDoc.items) || [], autoOff: ((slipsDoc && slipsDoc.autoOff) || []).map(Number), updated: new Date().toISOString() } };
  return MEM.data;
}

/* ───────────── result maths (from the full-time score) ───────────── */
function goals(score) { const m = String(score || '').match(/^\s*(\d+)\s*[-:]\s*(\d+)\s*$/); return m ? [+m[1], +m[2]] : null; }
function marketResult(m, market) {
  const g = goals(m.score);
  if (market === 'tip') return m.st || null;
  if (!g) return null;
  if (market === 'ou') return !m.ou ? null : ((m.ou === 'Over') === (g[0] + g[1] > 2.5) ? 'won' : 'lost');
  if (market === 'btts') return !m.btts ? null : ((m.btts === 'GG') === (g[0] > 0 && g[1] > 0) ? 'won' : 'lost');
  if (market === 'cs') { const c = goals(m.cs); return !c ? null : (c[0] === g[0] && c[1] === g[1] ? 'won' : 'lost'); }
  return null;
}
function record(list, market) {
  let w = 0, n = 0;
  list.forEach(m => { const r = marketResult(m, market); if (r) { n++; if (r === 'won') w++; } });
  return { won: w, total: n, pct: n ? Math.round(w * 100 / n) : 0 };
}
const recordLine = (r, what) => r.total >= 3 ? `In the last ${DAYS_BACK} days our ${what} landed ${r.won} of ${r.total} (${r.pct}%). Every result is published, wins and losses.` : '';

/* ───────────── text helpers ───────────── */
function tipText(m) {
  const h = m.home, a = m.away;
  if (m.sport === 'basketball') {
    const team = m.tip === '1' ? h : a;
    if (!m.spread) return `${team} to win the game outright`;
    const sp = parseFloat(m.spread); if (isNaN(sp)) return `${team} ${m.spread}`;
    const abs = Math.abs(sp);
    return sp < 0
      ? `${team} ${m.spread} on the spread (${team} must win by more than ${abs} points)`
      : `${team} ${m.spread} on the spread (${team} can lose by fewer than ${abs} points, or win, and the bet still wins)`;
  }
  return ({
    '1': `${h} to win`, '2': `${a} to win`, 'X': 'a draw',
    '1X': `${h} to win or draw (double chance 1X)`, 'X2': `${a} to win or draw (double chance X2)`, '12': 'either team to win, no draw (double chance 12)'
  })[m.tip] || m.tip;
}
const ouText = m => m.ou ? `${m.ou} 2.5 goals` : '';
const bttsText = m => m.btts === 'GG' ? 'Yes, both teams to score (GG)' : m.btts === 'NG' ? 'No, a team keeps a clean sheet (NG)' : '';
const sportWord = sp => sp === 'basketball' ? 'basketball' : 'football';
const confClass = c => { const n = parseFloat(c); return isNaN(n) ? '' : n < 45 ? 'lo' : n <= 55 ? 'mid' : 'hi'; };

/* ───────────── HTML building blocks ───────────── */
const CSS = `
.sp-head{background:#07051a;border-bottom:1px solid var(--line)}
.sp-head .wrap{display:flex;align-items:center;justify-content:space-between;gap:10px 18px;flex-wrap:wrap;padding-block:10px}
.sp-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--text);font:700 22px/1 var(--display)}
.sp-brand img{height:40px;width:auto;border-radius:6px}.sp-brand b{color:var(--cyan)}
.sp-nav{display:flex;gap:4px 16px;flex-wrap:wrap;font-size:14px}.sp-nav a{color:var(--text);text-decoration:none}.sp-nav a:hover{color:var(--cyan)}
main.sp{padding-block:18px 44px}
.sp-crumbs{font-size:13px;color:var(--muted);margin-bottom:8px}.sp-crumbs a{color:var(--muted)}
.sp h1{font-size:clamp(28px,5vw,44px);margin:4px 0 10px}
.sp h2{font-size:25px;margin:30px 0 10px}
.sp h3{font-size:18px;margin:16px 0 6px}
.sp p{max-width:76ch;margin:0 0 12px}
.sp-meta{color:var(--muted);font-size:13.5px}
.sp-card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:16px}
.sp-hero{display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between}
.sp-tbl{overflow-x:auto;background:var(--panel);border:1px solid var(--line);border-radius:var(--r)}
.sp-tbl table{width:100%;border-collapse:collapse;min-width:620px}
.sp-tbl th{font:600 11px var(--body);text-transform:uppercase;letter-spacing:.06em;color:var(--muted);text-align:center;padding:9px 6px}
.sp-tbl td{padding:9px 6px;text-align:center;border-top:1px solid var(--line);font-size:14px}
.sp-tbl td.m{text-align:left;min-width:170px}.sp-tbl td.m a{color:var(--text);text-decoration:none;font-weight:600}.sp-tbl td.m a:hover{color:var(--cyan)}
.sp-tbl td.m small{color:var(--muted);margin-left:6px;font-weight:600}
.sp-tbl tr.lg td{background:var(--purple);text-align:left;font:700 15px var(--display);letter-spacing:.03em;padding:8px 12px}.sp-tbl tr.lg a{color:#fff;text-decoration:none}
.sp-tip{display:inline-flex;flex-direction:column;min-width:46px;border-radius:12px;overflow:hidden;text-align:center;font:800 14px/1.15 var(--body);background:var(--pend);color:var(--pend-ink)}
.sp-tip b{padding:5px 10px 3px;font-weight:800}.sp-tip i{font-style:normal;font-size:11px;padding:3px 8px 4px;background:#ffffff59}
.sp-tip.won{background:var(--won);color:#04220f}.sp-tip.lost{background:#8b90a3;color:#fff}
.sp-conf{display:inline-block;padding:4px 10px;border-radius:999px;font:700 13px var(--body);background:#e8f7ee;color:#14532d}
.sp-conf.mid{background:#fff6cf;color:#6b4e00}.sp-conf.lo{background:#e5e7eb;color:#374151}
.sp-res{display:inline-block;padding:3px 10px;border-radius:999px;font:700 12px var(--body)}.sp-res.won{background:var(--won);color:#04220f}.sp-res.lost{background:#8b90a3;color:#fff}
.sp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:10px 0}
.sp-grid .sp-card b{display:block;font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:4px}
.sp-links{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:8px 0}
.sp-links a{display:inline-block;padding:6px 12px;border:1px solid var(--line);border-radius:999px;text-decoration:none;font-size:14px;background:var(--panel)}
.sp-faq details{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:12px 14px;margin:8px 0}.sp-faq summary{cursor:pointer;font-weight:700}
.sp-note{font-size:12.5px;color:var(--muted);margin-top:26px;max-width:80ch}
.sp-foot{border-top:1px solid var(--line);background:#07051a;padding:22px 0;color:var(--muted);font-size:13.5px}.sp-foot a{color:var(--muted)}
/* ---- prediction tables: same look as the site tables (white rows, black league bars), fixed layout, never scrolls sideways ---- */
.sp-tbl{overflow:hidden;background:#fff;border:1px solid #e1e4ea;border-radius:10px;color:#1b2433}
.sp-tbl table{width:100%;min-width:0;table-layout:fixed;border-collapse:collapse;font-size:14px}
.sp-tbl .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sp-tbl td{padding:12px 4px;text-align:center;border-top:1px solid #eef0f4;vertical-align:middle;font-size:1em;color:#1b2433;background:#fff;overflow-wrap:break-word}
.sp-tbl td.m{text-align:left;min-width:0;padding-left:12px}
.sp-tbl td.m a{color:#1b2433;font-weight:700;text-decoration:none;display:block;line-height:1.25}.sp-tbl td.m a:hover{color:#552583}
.sp-tbl td.m .t{display:block;font-weight:700;color:#5b6577;font-size:.86em;margin-bottom:3px}
.sp-tbl td.m small{display:block;margin:3px 0 0;color:#6b7488;font-weight:600}
.sp-tbl tr.lg td{background:#0b0b0f;color:#fff;border-top:2px solid #fff;padding:9px 4px;font:700 11px var(--body);letter-spacing:.03em;text-transform:uppercase;text-align:center;overflow-wrap:normal}
.sp-tbl tr.lg td.n{text-align:left;padding:9px 12px;font:800 13px var(--body);letter-spacing:.04em;overflow-wrap:break-word}
.sp-tbl tr.lgl td{background:#2a2d38;color:#d6d9e2;border-top:0;padding:6px 1px;font:700 10.5px var(--body);letter-spacing:.03em;text-transform:uppercase;overflow-wrap:normal}
.sp-tbl tr.lg a{color:#fff;text-decoration:none}
.sp-tbl .sp-tip{min-width:0;max-width:100%;border-radius:10px}
.sp-tbl .sp-tip b{padding:5px 8px 3px;overflow-wrap:anywhere}.sp-tbl .sp-tip i{padding:3px 6px 4px}
.sp-tbl .sp-tip{background:#f9a01b;color:#2a1a00}.sp-tbl .sp-tip.won{background:#16a34a;color:#fff}.sp-tbl .sp-tip.lost{background:#8b90a3;color:#fff}
.sp-tbl .cfm{display:none;margin-top:5px}
.sp-tbl small.o{color:#6b7488;font-weight:600}
.sp-tbl.w-f col:nth-child(1){width:24%}.sp-tbl.w-f col:nth-child(2),.sp-tbl.w-f col:nth-child(3),.sp-tbl.w-f col:nth-child(4){width:7%}.sp-tbl.w-f col:nth-child(5){width:15%}.sp-tbl.w-f col:nth-child(6){width:18%}.sp-tbl.w-f col:nth-child(7){width:12%}.sp-tbl.w-f col:nth-child(8){width:10%}
.sp-tw.w-f col:nth-child(1){width:24%}.sp-tw.w-f col:nth-child(2),.sp-tw.w-f col:nth-child(3),.sp-tw.w-f col:nth-child(4){width:7%}.sp-tw.w-f col:nth-child(5){width:15%}.sp-tw.w-f col:nth-child(6){width:18%}.sp-tw.w-f col:nth-child(7){width:12%}.sp-tw.w-f col:nth-child(8){width:10%}
.sp-tbl.w-b col:nth-child(1){width:38%}.sp-tbl.w-b col:nth-child(2),.sp-tbl.w-b col:nth-child(3){width:10%}.sp-tbl.w-b col:nth-child(4){width:22%}.sp-tbl.w-b col:nth-child(5){width:20%}
.sp-tw.w-b col:nth-child(1){width:38%}.sp-tw.w-b col:nth-child(2),.sp-tw.w-b col:nth-child(3){width:10%}.sp-tw.w-b col:nth-child(4){width:22%}.sp-tw.w-b col:nth-child(5){width:20%}
.sp-tbl.w-s col:nth-child(1){width:62%}.sp-tbl.w-s col:nth-child(2){width:38%}
.sp-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sp-tw .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sp-tw table{table-layout:fixed;width:100%;min-width:0}.sp-tw{margin:0 0 6px}
a.dmi{color:inherit;text-decoration:none}a.dmi:hover .tn b{color:var(--purple)}
.sp-tw .sp-sub{display:block;margin:.5em 0 0 4em;font-size:.82em;color:#6b7488;font-weight:600;line-height:1.2}
.sp-tw tr.lgb td.n a{color:inherit;text-decoration:none}
.sp-pl b{display:block}.sp-pl small{display:block;color:#6b7488;font-weight:600}
.sp-tw.w-s col:nth-child(1){width:62%}.sp-tw.w-s col:nth-child(2){width:38%}
.sp-tbl.w-p col:nth-child(1){width:30%}.sp-tbl.w-p col:nth-child(2){width:28%}.sp-tbl.w-p col:nth-child(3){width:12%}.sp-tbl.w-p col:nth-child(4){width:16%}.sp-tbl.w-p col:nth-child(5){width:14%}
.sp-tw.w-p col:nth-child(1){width:30%}.sp-tw.w-p col:nth-child(2){width:28%}.sp-tw.w-p col:nth-child(3){width:12%}.sp-tw.w-p col:nth-child(4){width:16%}.sp-tw.w-p col:nth-child(5){width:14%}
@media(max-width:700px){
  .sp-tbl table{font-size:clamp(10px,2.8vw,12.5px)}
  .sp-tbl td{padding:10px 2px}
  .sp-tbl td.m{padding-left:8px}
  .sp-tbl tr.lgl td{font-size:.72em;padding:5px 1px}.sp-tbl tr.lg td.n{font-size:1.05em;padding:8px}
  .sp-tbl.w-f col:nth-child(1){width:34%}.sp-tbl.w-f col:nth-child(2),.sp-tbl.w-f col:nth-child(3),.sp-tbl.w-f col:nth-child(4){width:7.5%}.sp-tbl.w-f col:nth-child(5){width:16%}.sp-tbl.w-f col:nth-child(6){width:11%}.sp-tbl.w-f col:nth-child(7){width:9%}.sp-tbl.w-f col:nth-child(8){width:7.5%}
  .sp-tw.w-f col:nth-child(1){width:34%}.sp-tw.w-f col:nth-child(2),.sp-tw.w-f col:nth-child(3),.sp-tw.w-f col:nth-child(4){width:7.5%}.sp-tw.w-f col:nth-child(5){width:16%}.sp-tw.w-f col:nth-child(6){width:11%}.sp-tw.w-f col:nth-child(7){width:9%}.sp-tw.w-f col:nth-child(8){width:7.5%}
  .sp-tbl.w-b col:nth-child(1){width:37%}.sp-tbl.w-b col:nth-child(2),.sp-tbl.w-b col:nth-child(3){width:11%}.sp-tbl.w-b col:nth-child(4){width:22%}.sp-tbl.w-b col:nth-child(5){width:19%}
  .sp-tw.w-b col:nth-child(1){width:37%}.sp-tw.w-b col:nth-child(2),.sp-tw.w-b col:nth-child(3){width:11%}.sp-tw.w-b col:nth-child(4){width:22%}.sp-tw.w-b col:nth-child(5){width:19%}
  .sp-tbl .sp-tip b{padding:4px 3px 2px;font-size:1em}.sp-tbl .sp-tip i{font-size:.85em;padding:2px 3px 3px}
  .sp-tbl .sp-conf{padding:3px 5px;font-size:.95em}
}
.sp-head{background:#552583;border-bottom:0}.sp-head .sp-brand,.sp-head .sp-nav a{color:#fff}.sp-head .sp-brand b{color:#f9a01b}.sp-head .sp-nav a:hover{color:#f9a01b}

`;
const NAV = [['/', 'Home'], ['/predictions.html', 'Predictions'], ['/football-predictions.html', 'Football'], ['/basketball-predictions.html', 'Basketball'], ['/expert-tips.html', 'Banker Bet of the Day'], ['/blog.html', 'Blog'], ['/premium.html', 'VIP']];
const POPULAR = [
  ['/over-2-5-goals-predictions-today', 'Over 2.5 goals prediction today'], ['/btts-predictions-today', 'BTTS prediction today'], ['/correct-score-predictions-today', 'Correct score tips for today'],
  ['/double-chance-predictions-today', 'Double chance'], ['/sure-predictions-today', 'Sure prediction for today'], ['/nba-predictions-today', 'NBA picks and predictions'],
  ['/wnba-predictions-today', 'WNBA predictions'], ['/nba-player-props-today', 'NBA player props today'], ['/2-odds-predictions-today', '2 odds today'], ['/5-odds-predictions-today', '5 odds today'], ['/basketball-spread-predictions-today', 'NBA picks against the spread'], ['/football-predictions-tomorrow', 'Tomorrow']
];

function shell({ title, desc, canonical, body, schema = [], noindex = false }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(SITE + canonical)}">
<meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<meta property="og:type" content="website"><meta property="og:site_name" content="PicksBible"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(SITE + canonical)}"><meta property="og:image" content="${SITE}/img/pb-logo.png">
<meta name="twitter:card" content="summary"><meta name="theme-color" content="#0b0820"><link rel="icon" href="/img/pb-logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800&family=Saira+Condensed:wght@600;700&display=swap">
<link rel="stylesheet" href="/style.css"><style>${CSS}</style>
${schema.map(ld).join('\n')}
</head><body>
<header class="sp-head"><div class="wrap"><a class="sp-brand" href="/"><img src="/img/pb-logo.png" alt="PicksBible logo" width="55" height="40"><span>Picks<b>Bible</b></span></a><nav class="sp-nav" aria-label="Main">${NAV.map(n => `<a href="${n[0]}">${n[1]}</a>`).join('')}</nav></div></header>
<main class="sp wrap">${body}</main>
<footer class="sp-foot"><div class="wrap"><ul class="sp-links">${POPULAR.map(p => `<li><a href="${p[0]}">${p[1]}</a></li>`).join('')}</ul>
<p>PicksBible tips are based on statistical analysis of past events, current form and team news available when each prediction was made. No prediction is guaranteed. 18+ only, please gamble responsibly.</p>
<p>&copy; PicksBible &middot; <a href="/about.html">About</a> &middot; <a href="/contact.html">Contact</a> &middot; <a href="/legal.html">Legal</a></p></div></footer>
<script src="/ads.js" defer></script>
</body></html>`;
}

const crumbs = items => `<nav class="sp-crumbs" aria-label="Breadcrumb">${items.map((c, i) => i < items.length - 1 ? `<a href="${c[0]}">${esc(c[1])}</a> &rsaquo; ` : esc(c[1])).join('')}</nav>`;
const crumbSchema = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[1], item: SITE + c[0] })) });
const faqSchema = faqs => faqs.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) } : null;
const faqHtml = faqs => faqs.length ? `<h2>Frequently asked questions</h2><div class="sp-faq">${faqs.map(f => `<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div>` : '';

const tipPill = m => `<span class="sp-tip ${m.st}"${m.st ? ` title="${m.st}"` : ''}><b>${esc(m.tipFull)}</b>${m.tipOdds ? `<i>${esc(m.tipOdds)}</i>` : ''}</span>`;
const confPill = m => m.conf ? `<span class="sp-conf ${confClass(m.conf)}">${esc(m.conf)}%</span>` : '-';
const withOdds = (label, odds) => label ? esc(label) + (odds ? ` <small class="o">(${esc(odds)})</small>` : '') : '-';

const confPillM = m => m.conf ? `<span class="cfm"><span class="sp-conf ${confClass(m.conf)}">${esc(m.conf)}%</span></span>` : '';
const barRow = (label, href, cols, keep) => `<tr class="lg"><td class="n" colspan="${cols.length + 1}">${href ? `<a href="${href}">${esc(label)}</a>` : esc(label)}</td></tr><tr class="lgl"><td></td>${cols.map(c => `<td${!keep && /Conf/.test(c) ? ' class="cfc"' : ''}>${c}</td>`).join('')}</tr>`;
const colg = n => `<colgroup>${'<col>'.repeat(n)}</colgroup>`;
const srHead = cols => `<thead class="sr"><tr>${cols.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;

/* Tables use the same markup and classes as the site's prediction tables (style.css styles them), so they look identical.
   The match link text keeps "Home vs Away" (the "vs" is visually hidden) and the league bars keep their links. */
const sbox = (v, lose) => `<span class="s"><i class="bx${v !== '' && v != null ? ' f' : ''}${lose ? ' l' : ''}">${v == null ? '' : esc(v)}</i></span>`;
const lgb = (label, href, country, labels) => `<tr class="lgb"><td class="n"><span class="fl" data-fc="${esc(country || '')}"></span>${href ? `<a href="${href}">${esc(label)}</a>` : esc(label)}</td>${labels.map(l => `<td>${l}</td>`).join('')}</tr>`;
const dmCell = (m, t, sub) => {
  /* a player prop has one result box (the player's stat, e.g. 18), not a home and an away score */
  if (m.prop) return `<td class="l dm"><a class="dmi one"${m.url ? ` href="${m.url}"` : ''}><span class="t">${t}</span><span class="tn"><b>${esc(m.home)}</b></span><span class="sp-vh"> vs </span><span class="tn"><b>${esc(m.away)}</b></span><span class="s1"><i class="bx${m.score ? ' f' : ''} ${m.st || ''}">${esc(m.score || '')}</i></span></a>${sub ? `<span class="sp-sub">${esc(sub)}</span>` : ''}</td>`;
  const g = goals(m.score);
  return `<td class="l dm"><a class="dmi"${m.url ? ` href="${m.url}"` : ''}><span class="t">${t}</span><span class="tn"><b>${esc(m.home)}</b>${sbox(g ? g[0] : '', g && g[0] < g[1])}</span><span class="sp-vh"> vs </span><span class="tn"><b>${esc(m.away)}</b>${sbox(g ? g[1] : '', g && g[1] < g[0])}</span></a>${sub ? `<span class="sp-sub">${esc(sub)}</span>` : ''}</td>`;
};
const oddTd = (v, pk) => `<td class="od"><span class="odd${pk ? ' pk' : ''}">${esc(v || '-')}</span></td>`;
const tipTd = m => `<td class="kv"><span class="tip${m.tipOdds ? ' tp2' : ''} ${m.st || ''}"${m.st ? ` title="${m.st}"` : ''}>${m.tipOdds ? `<b>${esc(m.tipFull)}</b><i>${esc(m.tipOdds)}</i>` : esc(m.tipFull)}</span></td>`;
const xpTd = (label, odds) => label ? `<td class="kv"><span class="xp"><b>${esc(label)}</b>${odds ? `<i>(${esc(odds)})</i>` : ''}</span></td>` : '<td class="kv na">-</td>';
const tblWrap = (cls, cols, labels, rows) => `<div class="sp-tw tscroll bwwrap${cls.split(' ').filter(c => /^w-/.test(c)).map(c => ' ' + c).join('')}"><table class="pt bw lgbars${cls.split(' ').filter(c => c && !/^w-/.test(c)).map(c => ' ' + c).join('')}">${colg(cols)}${srHead(labels)}<tbody>${rows}</tbody></table></div>`;

function matchTable(list, sport, { showDate = false } = {}) {
  if (!list.length) return '';
  const fb = sport === 'football';
  const labels = fb ? ['1', 'X', '2', 'Tip', 'O/U 2.5', 'BTTS', 'CS'] : ['1', '2', 'Tip', 'Point Total'];
  let last = '', rows = '';
  list.forEach(m => {
    if (m.league.slug !== last) { last = m.league.slug; rows += lgb(m.league.label, '/leagues/' + m.league.slug, m.league.country, labels); }
    const t = (showDate ? fmtDay(m.date) + ' ' : '') + esc(m.time), pk = String(m.tip || '');
    rows += `<tr>${dmCell(m, t)}` +
      (fb ? oddTd(m.o[0], pk === '1') + oddTd(m.o[1], pk === 'X') + oddTd(m.o[2], pk === '2') : oddTd(m.o[0], pk === '1') + oddTd(m.o[1], pk === '2')) +
      tipTd(m) +
      (fb ? xpTd(m.ou ? m.ou + ' 2.5' : '', m.ouOdds) + xpTd(m.btts, m.bttsOdds) + `<td class="cs kv${m.cs ? '' : ' na'}">${esc(m.cs || '-')}</td>`
          : xpTd(m.totalSide ? m.totalSide + ' ' + m.totalLine : '', '')) + '</tr>';
  });
  return tblWrap(fb ? ' w-f' : ' bk w-b', labels.length + 1, ['Time and match'].concat(labels), rows);
}

const moreLinks = (arr, label) => `<h2>${esc(label)}</h2><ul class="sp-links">${arr.map(a => `<li><a href="${a[0]}">${esc(a[1])}</a></li>`).join('')}</ul>`;
const updatedLine = d => `<p class="sp-meta">Updated ${esc(new Date(d.updated).toUTCString().replace(' GMT', ' UTC'))}. Odds were taken at the time of upload and can change. Kick-off times are shown in West Africa Time (WAT, UTC+1).</p>`;

/* ───────────── page: match ───────────── */
function matchPage(m, D) {
  const fb = m.sport === 'football';
  const L = m.league;
  const title = `${m.home} vs ${m.away} Prediction & Tips - ${fmtShort(m.date)} | PicksBible`;
  const g = goals(m.score);
  const pick = tipText(m);
  const odds = m.tipOdds ? ` at odds of ${m.tipOdds}` : '';
  const confS = m.conf ? ` with a confidence rating of ${m.conf}%` : '';
  const desc = `${m.home} vs ${m.away} prediction (${L.label}, ${fmtShort(m.date)}): our tip is ${pick}${odds}${confS}. Odds, markets and result.`.slice(0, 300);

  const faqs = [];
  faqs.push([`What is the prediction for ${m.home} vs ${m.away}?`, `Our prediction for ${m.home} vs ${m.away} on ${fmtLong(m.date)} is ${pick}${odds}${confS}.`]);
  if (fb && (m.o[0] || m.o[1] || m.o[2])) faqs.push([`What are the odds for ${m.home} vs ${m.away}?`, `At the time of our prediction the 1X2 odds were ${m.home} ${m.o[0] || '-'}, draw ${m.o[1] || '-'}, ${m.away} ${m.o[2] || '-'}.`]);
  if (!fb && (m.o[0] || m.o[1])) faqs.push([`What are the odds for ${m.home} vs ${m.away}?`, `At the time of our prediction the moneyline odds were ${m.home} ${m.o[0] || '-'} and ${m.away} ${m.o[1] || '-'}.`]);
  if (fb && m.btts) faqs.push([`Will both teams score in ${m.home} vs ${m.away}?`, `${bttsText(m)}${m.bttsOdds ? ' at odds of ' + m.bttsOdds : ''}.`]);
  if (fb && m.ou) faqs.push([`Will there be over 2.5 goals in ${m.home} vs ${m.away}?`, `Our pick is ${ouText(m)}${m.ouOdds ? ' at odds of ' + m.ouOdds : ''}.`]);
  if (fb && m.cs) faqs.push([`What is the correct score prediction for ${m.home} vs ${m.away}?`, `Our correct score tip is ${m.cs}. Correct score is a high-risk market, so treat it as a fun extra rather than a banker.`]);
  if (!fb && m.totalSide) faqs.push([`What is the total points pick for ${m.home} vs ${m.away}?`, `Our total points pick is ${m.totalSide} ${m.totalLine}.`]);
  if (!fb && m.spread) faqs.push([`What does the tip "${m.tipFull}" mean?`, `It is a point-spread tip: ${pick}.`]);
  if (fb && ['1X', 'X2', '12'].includes(m.tip)) faqs.push([`What does the tip "${m.tip}" mean?`, `${m.tip} is a double chance bet covering two of the three results: ${pick}.`]);

  const same = D.matches.filter(x => x.league.slug === L.slug && x.date === m.date && x.slug !== m.slug).slice(0, 8);
  const resultBlock = g
    ? `<div class="sp-card"><b>Result</b><p style="margin:6px 0 0"><strong>${esc(m.home)} ${g[0]}-${g[1]} ${esc(m.away)}</strong> &middot; our tip <span class="sp-res ${m.st || ''}">${m.st === 'won' ? 'WON' : m.st === 'lost' ? 'LOST' : 'settled'}</span></p></div>` : '';

  const cards = [`<div class="sp-card"><b>Our tip</b>${tipPill(m)}</div>`];
  if (m.conf) cards.push(`<div class="sp-card"><b>Confidence</b>${confPill(m)}</div>`);
  if (fb) {
    cards.push(`<div class="sp-card"><b>1X2 odds</b>${esc(m.home)} ${esc(m.o[0] || '-')} &middot; Draw ${esc(m.o[1] || '-')} &middot; ${esc(m.away)} ${esc(m.o[2] || '-')}</div>`);
    if (m.ou) cards.push(`<div class="sp-card"><b>Over / Under</b>${withOdds(ouText(m), m.ouOdds)}</div>`);
    if (m.btts) cards.push(`<div class="sp-card"><b>Both teams to score</b>${withOdds(m.btts, m.bttsOdds)}</div>`);
    if (m.cs) cards.push(`<div class="sp-card"><b>Correct score tip</b>${esc(m.cs)}</div>`);
  } else {
    cards.push(`<div class="sp-card"><b>Moneyline odds</b>${esc(m.home)} ${esc(m.o[0] || '-')} &middot; ${esc(m.away)} ${esc(m.o[1] || '-')}</div>`);
    if (m.totalSide) cards.push(`<div class="sp-card"><b>Total points</b>${esc(m.totalSide + ' ' + m.totalLine)}</div>`);
  }

  const cr = [['/', 'Home'], [fb ? '/football-predictions.html' : '/basketball-predictions.html', fb ? 'Football predictions' : 'Basketball predictions'], ['/leagues/' + L.slug, L.name], [m.url, `${m.home} vs ${m.away}`]];
  const body = crumbs(cr) +
    `<h1>${esc(m.home)} vs ${esc(m.away)} Prediction &amp; Tips</h1>` +
    `<p class="sp-meta">${esc(L.label)} &middot; ${esc(fmtLong(m.date))} &middot; ${esc(m.time)} WAT</p>` +
    `<p>Our pick for <strong>${esc(m.home)} vs ${esc(m.away)}</strong> in the ${esc(L.label)} on ${esc(fmtLong(m.date))} is <strong>${esc(pick)}</strong>${esc(odds)}${esc(confS)}.</p>` +
    resultBlock + `<div class="sp-grid">${cards.join('')}</div>` +
    `<h2>${esc(m.home)} vs ${esc(m.away)} betting tips explained</h2>` +
    `<p>${esc(m.tipFull)} means ${esc(pick)}.${fb && m.tipOdds ? ' The price shown is the bookmaker odds when we posted the tip, so always check the live price before you bet.' : ''}${!fb && m.spread ? ' A spread tip is not the same as backing the team to win: it only needs the team to beat the handicap.' : ''}</p>` +
    (same.length ? `<h2>More ${esc(L.name)} predictions for ${esc(fmtShort(m.date))}</h2>${matchTable([m, ...same], m.sport)}` : '') +
    faqHtml(faqs) +
    moreLinks([['/leagues/' + L.slug, `${L.name} predictions`], [`/${sportWord(m.sport)}-predictions/${m.date}`, `All ${sportWord(m.sport)} predictions for ${fmtShort(m.date)}`], ...(fb ? [['/btts-predictions-today', 'BTTS tips today'], ['/over-2-5-goals-predictions-today', 'Over 2.5 goals tips']] : [['/nba-predictions-today', 'NBA predictions today'], ['/basketball-spread-predictions-today', 'Basketball spread picks']])], 'Keep exploring') +
    updatedLine(D) + '<p class="sp-note">Betting involves risk. Only stake what you can afford to lose. 18+.</p>';

  const start = `${m.date}T${m.time}:00+01:00`;
  const schema = [
    crumbSchema(cr),
    { '@context': 'https://schema.org', '@type': 'SportsEvent', name: `${m.home} vs ${m.away}`, sport: fb ? 'Soccer' : 'Basketball', startDate: start, eventStatus: 'https://schema.org/EventScheduled', description: `${L.label}: ${m.home} vs ${m.away}`, homeTeam: { '@type': 'SportsTeam', name: m.home }, awayTeam: { '@type': 'SportsTeam', name: m.away }, url: SITE + m.url, location: { '@type': 'Place', name: L.label } },
    faqSchema(faqs)
  ].filter(Boolean);
  return shell({ title, desc, canonical: m.url, body, schema });
}

/* ───────────── page: league hub ───────────── */
function leaguePage(L, D) {
  const mine = D.matches.filter(m => m.league.slug === L.slug);
  const today = watYmd(0);
  const upcoming = mine.filter(m => m.date >= today);
  const past = mine.filter(m => m.date < today).reverse().slice(0, 20).reverse();
  const sport = L.sport || (mine[0] && mine[0].sport) || 'football';
  const rec = record(mine.filter(m => m.date < today), 'tip');
  const epl = L.slug === 'england-premier-league';
  const title = epl ? 'EPL Predictions Today - Premier League Tips | PicksBible' : `${L.name} Predictions Today & Tips${isContinental(L.country) || !L.country ? '' : ' (' + L.country + ')'} | PicksBible`;
  const desc = epl ? 'EPL predictions today: free Premier League tips with odds and confidence ratings, plus recent results. Updated daily by PicksBible.' : `${L.label} predictions and betting tips: today's picks with odds and confidence ratings, plus recent results. Updated daily by PicksBible.`;
  const faqs = [[`Who is predicted to win in the ${L.name} today?`, upcoming.length ? upcoming.slice(0, 5).map(m => `${m.home} vs ${m.away}: ${tipText(m)}`).join('. ') + '.' : `We have not posted ${L.name} picks yet. New predictions are added before each matchday.`],
    [`How accurate are PicksBible ${L.name} predictions?`, rec.total >= 3 ? `In the last ${DAYS_BACK} days our ${L.name} tips landed ${rec.won} of ${rec.total} (${rec.pct}%). We publish every result.` : `We publish every result, wins and losses, so you can judge the record yourself.`]];
  const cr = [['/', 'Home'], [sport === 'basketball' ? '/basketball-predictions.html' : '/football-predictions.html', sport === 'basketball' ? 'Basketball predictions' : 'Football predictions'], ['/leagues/' + L.slug, L.name]];
  const body = crumbs(cr) + `<h1>${epl ? 'EPL Predictions Today' : esc(L.name) + ' Predictions Today'}</h1><p class="sp-meta">${esc(L.label)}</p>` +
    `<p>Free ${esc(L.label)} predictions from PicksBible: every pick shows the tip, the bookmaker odds at the time we posted it and our confidence rating. ${esc(recordLine(rec, L.name + ' tips'))}</p>` +
    (upcoming.length ? `<h2>${esc(L.name)} predictions: today and upcoming</h2>${matchTable(upcoming, sport, { showDate: true })}` : `<p class="sp-card">No ${esc(L.name)} predictions are posted right now. New picks are added before each matchday, so check back soon or browse <a href="${sport === 'basketball' ? '/basketball-predictions.html' : '/football-predictions.html'}">all ${sportWord(sport)} predictions</a>.</p>`) +
    (past.length ? `<h2>Recent ${esc(L.name)} results</h2>${matchTable(past, sport, { showDate: true })}` : '') +
    faqHtml(faqs) + moreLinks(POPULAR.map(p => [p[0], p[1]]), 'More prediction pages') + updatedLine(D);
  return shell({ title, desc, canonical: '/leagues/' + L.slug, body, schema: [crumbSchema(cr), faqSchema(faqs)].filter(Boolean), noindex: !mine.length });
}

/* ───────────── page: date archive ───────────── */
function datePage(sport, date, D) {
  const list = D.matches.filter(m => m.sport === sport && m.date === date);
  if (!list.length) return null;
  const word = sportWord(sport), Word = word[0].toUpperCase() + word.slice(1);
  const title = `${Word} Predictions for ${fmtLong(date)} | PicksBible`;
  const desc = `All ${word} predictions and betting tips for ${fmtLong(date)}: ${list.length} matches with tips, odds and confidence ratings.`;
  const dates = [...new Set(D.matches.filter(m => m.sport === sport).map(m => m.date))].sort();
  const i = dates.indexOf(date), prev = dates[i - 1], next = dates[i + 1];
  const rec = record(list, 'tip');
  const cr = [['/', 'Home'], [`/${word}-predictions.html`, `${Word} predictions`], [`/${word}-predictions/${date}`, fmtShort(date)]];
  const body = crumbs(cr) + `<h1>${Word} Predictions for ${esc(fmtLong(date))}</h1>` +
    `<p>${list.length} ${word} predictions for ${esc(fmtLong(date))}, with tips, odds and confidence ratings. ${rec.total ? `Our tips on this day went ${rec.won} for ${rec.total}.` : ''}</p>` +
    matchTable(list, sport) +
    `<ul class="sp-links">${prev ? `<li><a href="/${word}-predictions/${prev}">&larr; ${esc(fmtDay(prev))}</a></li>` : ''}${next ? `<li><a href="/${word}-predictions/${next}">${esc(fmtDay(next))} &rarr;</a></li>` : ''}</ul>` +
    moreLinks(POPULAR.map(p => [p[0], p[1]]), 'More prediction pages') + updatedLine(D);
  return shell({ title, desc, canonical: `/${word}-predictions/${date}`, body, schema: [crumbSchema(cr)] });
}

/* ───────────── market hubs ───────────── */
const HUBS = {
  'over-2-5-goals-predictions-today': {
    sport: 'football', market: 'ou', filter: m => m.ou === 'Over', label: 'over 2.5 goals picks',
    title: 'Over 2.5 Goals Prediction Today - Free Over 2.5 Tips', h1: 'Over 2.5 Goals Prediction Today',
    intro: 'Over 2.5 goals prediction today: matches where we expect three or more goals, with bookmaker odds and a confidence rating for each pick.',
    explain: ['Over 2.5 goals wins when the match finishes with three or more goals in total (for example 2-1, 3-0 or 2-2). It is one of the most popular football markets because it does not depend on who wins.', 'We look at how often each team scores and concedes, recent form, head-to-head scorelines and team news. Matches between attackers with leaky defences get our highest confidence.'],
    faq: [['What does over 2.5 goals mean?', 'It means the match must have at least three goals in total for the bet to win. A 2-0 win loses the bet, a 2-1 win wins it.'], ['Are over 2.5 goals tips safe?', 'No tip is guaranteed. Check the confidence rating and the odds, and never stake more than you can afford to lose.']]
  },
  'under-2-5-goals-predictions-today': {
    sport: 'football', market: 'ou', filter: m => m.ou === 'Under', label: 'under 2.5 goals picks',
    title: 'Under 2.5 Goals Predictions Today - Free Tips', h1: 'Under 2.5 Goals Predictions Today',
    intro: 'Today\'s under 2.5 goals predictions: tight, low-scoring games where we expect two goals or fewer.',
    explain: ['Under 2.5 goals wins when the match ends with two goals or fewer in total (0-0, 1-0, 1-1, 2-0). It suits cagey fixtures between solid defences or teams with little to play for.'],
    faq: [['What does under 2.5 goals mean?', 'The bet wins if the match has zero, one or two goals in total, and loses at three or more.']]
  },
  'btts-predictions-today': {
    sport: 'football', market: 'btts', filter: m => !!m.btts, label: 'BTTS picks',
    title: 'BTTS Prediction Today - Both Teams To Score Tips', h1: 'BTTS Prediction Today',
    intro: 'BTTS prediction today and BTTS and win predictions today (both teams to score): GG picks where we expect each side to find the net, and NG picks where one team is likely to be kept out.',
    explain: ['BTTS, also called GG (goal-goal), wins if both teams score at least once, whatever the final result. NG (no goal) wins if at least one team fails to score.', 'We rate each side on goals scored and conceded, clean-sheet rate and injuries to key attackers or defenders before choosing GG or NG.'],
    faq: [['What does GG mean in football betting?', 'GG means both teams to score. NG means at least one team does not score.'], ['Does BTTS depend on who wins?', 'No. A 1-1 draw, a 3-2 win or a 2-1 loss all count as both teams scoring.']]
  },
  'correct-score-predictions-today': {
    sport: 'football', market: 'cs', filter: m => !!m.cs, label: 'correct score tips',
    title: 'Correct Score Prediction Today - Free Correct Score Tips', h1: 'Correct Score Prediction Today',
    intro: 'Correct score tips for today from PicksBible: today\'s correct score prediction for every featured match. Correct score is a high-risk, high-reward market, so we publish our record openly.',
    explain: ['A correct score bet wins only if you predict the exact final score. Because there are so many possible scorelines, odds are high and the hit rate is low.', 'Treat correct score tips as small, fun stakes rather than the core of your betting.'],
    faq: [['How accurate are correct score predictions?', 'Even the best correct score tipsters hit a minority of picks. Check our published record above and stake small.']]
  },
  'double-chance-predictions-today': {
    sport: 'football', market: 'tip', filter: m => ['1X', 'X2', '12'].includes(m.tip), label: 'double chance tips',
    title: 'Double Chance Predictions Today - 1X, X2, 12 Tips', h1: 'Double Chance Predictions Today',
    intro: 'Today\'s double chance predictions: 1X, X2 and 12 tips that cover two of the three possible results.',
    explain: ['Double chance covers two outcomes in one bet. 1X means the home team wins or draws, X2 means the away team wins or draws, and 12 means either team wins (no draw).', 'Because two results are covered, odds are shorter than a straight win bet, which makes double chance a popular lower-risk choice for accumulators.'],
    faq: [['What is the difference between 1X, X2 and 12?', '1X = home win or draw. X2 = draw or away win. 12 = home win or away win.']]
  },
  'sure-predictions-today': {
    sport: 'football', market: 'tip', filter: m => m.sure, label: 'sure predictions',
    title: 'Sure Prediction for Today - Banker Bet of the Day', h1: 'Sure Prediction for Today',
    intro: 'Sure prediction for today and the banker bet of the day: the matches our analysts rate as the strongest on the card, with no fixed games and no guarantees.',
    explain: ['Sure predictions are the handful of picks our analysts rate highest each day. No result is ever guaranteed, so we show our results openly.'],
    faq: [['Are sure predictions guaranteed to win?', 'No. Nothing in sport is guaranteed. "Sure" means the tip our analysts rate as strongest, not a certainty.']]
  },
  'football-predictions-tomorrow': {
    sport: 'football', market: 'tip', filter: () => true, dayOffset: 1, label: 'football tips',
    title: 'Football Predictions Tomorrow - Free Soccer Tips', h1: 'Football Predictions Tomorrow',
    intro: 'Tomorrow\'s football predictions: tips, odds and confidence ratings for the next matchday.',
    explain: ['Predictions for tomorrow are posted as soon as our analysts finish their research. Odds can move, so check the live price before betting.'],
    faq: [['When are tomorrow\'s football predictions posted?', 'Usually the evening before. Check back if the list below is empty.']]
  },
  'basketball-predictions-tomorrow': {
    sport: 'basketball', market: 'tip', filter: () => true, dayOffset: 1, label: 'basketball tips',
    title: 'Basketball Predictions Tomorrow - NBA & More', h1: 'Basketball Predictions Tomorrow',
    intro: 'Tomorrow\'s basketball predictions: moneyline, spread and totals picks with odds and confidence ratings.',
    explain: ['Basketball tips include straight wins and point-spread picks. A tip like "2 +9.5" means the away team can lose by up to nine points and the bet still wins.'],
    faq: [['What does a tip like "1 -6.5" mean?', 'It means the home team must win by more than 6.5 points (seven or more) for the bet to win.']]
  },
  'nba-predictions-today': {
    sport: 'basketball', market: 'tip', filter: m => m.league.name === 'NBA', label: 'NBA picks',
    title: 'NBA Predictions Today - NBA Picks and Predictions', h1: 'NBA Predictions Today',
    intro: 'NBA picks and predictions today, including our NBA computer picks today: point-spread and moneyline picks with odds and confidence ratings.',
    explain: ['Our NBA tips cover straight wins and spread bets. A spread tip such as "1 -6.5" needs the home team to win by seven or more; "2 +9.5" lets the away team lose by up to nine and still cash.', 'We weigh rest days, injuries, home/away splits and recent scoring trends before every pick.'],
    faq: [['How do NBA spread picks work?', 'A negative spread means the team must win by more than that number. A positive spread means the team can lose by less than that number, or win.']]
  },
  'wnba-predictions-today': {
    sport: 'basketball', market: 'tip', filter: m => m.league.name === 'WNBA', label: 'WNBA picks',
    title: 'WNBA Predictions Today - Picks Against the Spread', h1: 'WNBA Predictions Today',
    intro: 'WNBA predictions today and WNBA best bets today: spread and moneyline picks with odds and confidence ratings.',
    explain: ['WNBA games are often decided by a handful of possessions, so the spread is a key market. We publish both straight-win and spread tips with the odds at posting time.'],
    faq: [['Where can I find WNBA predictions today?', 'Right here. Picks are posted before tip-off with odds and a confidence rating.']]
  },
  'basketball-spread-predictions-today': {
    sport: 'basketball', market: 'tip', filter: m => !!m.spread, label: 'spread picks',
    title: 'NBA Picks Against the Spread - Basketball Spread Predictions', h1: 'Basketball Spread Predictions Today',
    intro: 'NBA picks against the spread and NBA spread predictions today, plus every other basketball point-spread pick. A spread pick is not about who wins, it is about covering the handicap.',
    explain: ['With a negative spread (for example -6.5) the team must win by more than that margin. With a positive spread (+9.5) the team can lose by fewer than 9.5 points, or win, and the bet still wins.', 'That is how a heavy underdog can still be a winning tip, and how a big favourite can lose the bet while winning the game.'],
    faq: [['Can a spread bet win if my team loses?', 'Yes. With a positive spread, losing by fewer points than the spread still wins the bet.']]
  },
  'basketball-over-under-predictions-today': {
    sport: 'basketball', market: 'tip', filter: m => !!m.totalSide, label: 'total points picks',
    title: 'NBA Over Under Picks - Basketball Totals Predictions Today', h1: 'Basketball Over/Under Predictions Today',
    intro: 'NBA over under picks and NBA over under predictions today: basketball totals predictions, over/under picks on the combined points in each game.',
    explain: ['A totals bet is on the combined score of both teams. Over wins if the total points exceed the line, under wins if they fall short. Pace, defence and injuries drive our totals picks.'],
    faq: [['What does over 222.5 points mean?', 'The two teams must score 223 or more points combined for the over to win.']]
  }
};

function pickDate(list, today, forced) {  // list items only need a .date
  if (forced) return forced;
  if (list.some(m => m.date === today)) return today;
  const fut = list.filter(m => m.date > today).map(m => m.date).sort()[0];
  if (fut) return fut;
  const past = list.map(m => m.date).sort().pop();
  return past || today;
}

function hubPage(key, D) {
  const H = HUBS[key]; if (!H) return null;
  const today = watYmd(0);
  const pool = D.matches.filter(m => m.sport === H.sport && H.filter(m));
  const date = pickDate(pool, today, H.dayOffset ? watYmd(H.dayOffset) : null);
  const list = pool.filter(m => m.date === date);
  const rec = record(pool.filter(m => m.date < today), H.market);
  const stale = date !== today && !H.dayOffset;
  const desc = H.intro.slice(0, 200) + (list.length ? ` ${list.length} picks for ${fmtShort(date)}.` : '');
  const cr = [['/', 'Home'], ['/' + key, H.h1]];
  const body = crumbs(cr) + `<h1>${esc(H.h1)}</h1>` +
    `<p>${esc(H.intro)}</p>` +
    (list.length
      ? (stale ? `<p class="sp-card">We have no ${esc(H.label)} for today yet, so this is the latest list: <strong>${esc(fmtLong(date))}</strong>.</p>` : `<p class="sp-meta">${esc(fmtLong(date))}</p>`) + matchTable(list, H.sport)
      : `<p class="sp-card">No ${esc(H.label)} are posted yet. Picks are added before each matchday, so check back soon or browse <a href="/${sportWord(H.sport)}-predictions.html">all ${sportWord(H.sport)} predictions</a>.</p>`) +
    (recordLine(rec, H.label) ? `<p>${esc(recordLine(rec, H.label))}</p>` : '') +
    `<h2>How ${esc(H.label)} work</h2>${H.explain.map(p => `<p>${esc(p)}</p>`).join('')}` +
    faqHtml(H.faq) + moreLinks(POPULAR.filter(p => p[0] !== '/' + key), 'More prediction pages') + updatedLine(D);
  return shell({ title: H.title + ' | PicksBible', desc, canonical: '/' + key, body, schema: [crumbSchema(cr), faqSchema(H.faq)].filter(Boolean), noindex: !pool.length });
}

/* ───────────── "N odds" slips, built automatically from the day's tips ───────────── */
const SLIPS = { '2-odds-predictions-today': 2, '3-odds-predictions-today': 3, '5-odds-predictions-today': 5, '10-odds-predictions-today': 10 };
function buildSlip(list, target) {
  const c = list.filter(m => m.sport === 'football' && parseFloat(m.tipOdds) > 1)
    .sort((a, b) => (parseFloat(b.conf) || 0) - (parseFloat(a.conf) || 0) || parseFloat(a.tipOdds) - parseFloat(b.tipOdds));
  const legs = []; let prod = 1;
  for (const m of c) {
    const o = parseFloat(m.tipOdds);
    if (prod * o > target * 1.4) continue;
    legs.push(m); prod *= o;
    if (prod >= target * 0.95 || legs.length >= 8) break;
  }
  if (legs.length < 2 || prod < target * 0.9) return null;
  const st = legs.every(l => l.st === 'won') ? 'won' : legs.some(l => l.st === 'lost') ? 'lost' : '';
  return { legs, total: prod, st };
}
/* Slips picked by hand in the admin (public/slips). A slip only counts if every leg still resolves to a loaded match. */
/* settleLeg: works out won / lost for ANY market from the final score. Returns "" when it cannot be sure (corners, cards, players, halves, quarter lines, pushes, combos): those stay pending until the admin sets them. */
const oneBoxOf = l => { if (l.prop === true) return true; if (l.prop === false || l.auto) return false; const mk = String(l.market || "").toLowerCase(); if (!mk.trim() || /main tip/.test(mk)) return false; if (/corner|card|booking|shot|offside|foul|tackle|save|throw|player|\bprops?\b|scorer|anytime|assist|rebound|steal|block|yard|strikeout|minute|penalt|possession/.test(mk)) return true; if (/1x2|match result|full.?time|moneyline|money line|\bml\b|handicap|spread|draw no bet|\bdnb\b|double chance|correct score|both teams|btts|\bgg\b|goals|total points|team total|home team|away team|over\/under|over under|win to nil|half/.test(mk)) return false; return true; };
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

function manualSlips(target, D) {
  return (D.slips || []).filter(x => +x.target === target).map(x => {
    let legs;
    if (Array.isArray(x.legs) && x.legs.length >= 2) {
      /* legs typed in the admin: any market, any odds. A leg on the match's main tip follows that match's result; the others carry the result the admin set. */
      legs = x.legs.map(l => {
        const m = D.matches.find(mm => mm.id === l.id) || (D.fx && D.fx[l.id]) || null, odds = parseFloat(l.odds);
        const prop = oneBoxOf(l);
        const scoreV = prop ? String(l.sc || '').trim() : (String(l.sc || '').trim() || (m ? m.score : ''));
        if (!(odds > 1) || !String(l.pick || '').trim()) return null;
        /* result: an admin override wins; otherwise a main-tip leg follows the match result, and any other market is worked out from the final score */
        const ovr = l.ovr === 'won' || l.ovr === 'lost' || l.ovr === 'pending' ? l.ovr : (l.st === 'won' || l.st === 'lost' ? l.st : '');
        const st = ovr === 'pending' ? '' : ovr ? ovr : l.auto ? (m ? (m.st || settleLeg({ market: '', pick: l.pick, home: l.home || m.home, away: l.away || m.away, score: m.score })) : '') : (m ? settleLeg({ market: l.market, pick: l.pick, home: l.home || m.home, away: l.away || m.away, score: scoreV, prop }) : '');
        return { home: String(l.home || (m && m.home) || ''), away: String(l.away || (m && m.away) || ''), time: String(l.time || (m && m.time) || ''),
          league: { name: String(l.league || (m && m.league && m.league.name) || '') }, url: (m && m.url) || '', market: l.auto ? '' : String(l.market || ''),
          tipFull: String(l.pick), tipOdds: String(odds), odds, st, score: scoreV, lock: !!l.lock, prop };
      });
      if (legs.some(l => !l)) return null;
    } else if (Array.isArray(x.ids) && x.ids.length >= 2) {
      legs = x.ids.map(id => D.matches.find(m => m.id === id)).filter(Boolean);
      if (legs.length !== x.ids.length || legs.some(m => !(parseFloat(m.tipOdds) > 1))) return null;
      legs = legs.map(m => Object.assign({}, m, { odds: parseFloat(m.tipOdds), market: '' }));
    } else return null;
    const st = legs.some(l => l.st === 'lost') ? 'lost' : legs.every(l => l.st === 'won') ? 'won' : '';
    return { date: String(x.date), legs, total: legs.reduce((p, l) => p * l.odds, 1), st, manual: true };
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}
function slipData(target, D, want) {
  const today = watYmd(0), tomorrow = watYmd(1), manual = manualSlips(target, D);
  /* the calendar starts on the day the first hand-made slip for this page went out: earlier days cannot be opened */
  const first = manual.length ? manual[0].date : today, lo = first > tomorrow ? tomorrow : first;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(want || '')) && want >= lo && want <= tomorrow ? want : today;
  const slip = manual.find(x => x.date === date) || null;
  /* the record starts on the day the analysts took over: only hand-made slips count, over the days since the first one (at most DAYS_BACK) */
  const settled = manual.filter(x => x.date <= today && x.st);
  const days = Math.min(DAYS_BACK, Math.max(1, Math.round((Date.parse(today) - Date.parse(first)) / 864e5) + 1));
  return { slip, date, today, tomorrow, first: lo, w: settled.filter(x => x.st === 'won').length, n: settled.length, minN: 1, days };
}

const WA_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.1-1.3A9.9 9.9 0 1 0 12.04 2zm5.8 14c-.25.7-1.45 1.3-2 1.35-.5.05-1.15.07-1.85-.12-.43-.13-.98-.3-1.7-.6-3-1.3-4.95-4.3-5.1-4.5-.15-.2-1.2-1.6-1.2-3s.75-2.1 1-2.4c.25-.3.55-.35.75-.35h.55c.18 0 .42-.07.65.5l.85 2.1c.07.15.1.3 0 .5l-.3.45-.45.5c-.15.15-.3.3-.13.6.17.3.75 1.25 1.6 2 1.1 1 2 1.3 2.3 1.45.3.15.45.12.63-.07.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15l2 .95c.27.13.45.2.5.3.07.1.07.6-.18 1.3z"/></svg>';
const slipCta = (target, locked) => `<div class="sp-cta" data-slipcta><h3>Get the full ${target} odds slip</h3><p>${locked ? 'All results are posted at full time.' : 'Get tomorrow\'s slip before kick-off.'}</p><div class="sp-cta-b"><a class="g" href="/premium.html">Get Premium ${target} odds</a><a class="wa" href="https://api.whatsapp.com/send/?phone=2349129823308&amp;text=${encodeURIComponent('Hi PicksBible, I\'m interested in the Premium ' + target + ' odds tips.')}" rel="nofollow noopener" target="_blank">${WA_ICON}<span>Chat now</span></a></div></div>`;

function slipPage(key, D, want) {
  const target = SLIPS[key], { slip, date, today, tomorrow, first, w, n, minN, days } = slipData(SLIPS[key], D, want);
  const faqs = [[`What are ${target} odds predictions?`, `A ${target} odds prediction is a short accumulator: several tips whose odds multiply to about ${target}. Every leg must win for the slip to win.`],
    [`Are ${target} odds predictions guaranteed?`, 'No. Each extra leg adds risk. We publish whether every slip won or lost.']];
  const cr = [['/', 'Home'], ['/' + key, `${target} odds predictions`]];
  const yest = addDays(today, -1), isToday = date === today;
  const dayLink = (ymd, label) => {
    if (ymd < first) return `<span class="off" aria-disabled="true">${label}</span>`;
    return `<a href="/${key}${ymd === today ? '' : '?d=' + ymd}"${ymd === date ? ' aria-current="page"' : ''}>${label}</a>`;
  };
  const dayRow = `<div class="sp-days"><div class="tabs" role="group" aria-label="Day">${dayLink(yest, 'Yesterday')}${dayLink(today, 'Today')}${dayLink(tomorrow, 'Tomorrow')}</div>` +
    `<label class="hcal vcal" title="Pick a date"><span class="ic" aria-hidden="true"><svg class="cal17" viewBox="0 0 34 34" width="22" height="22" aria-hidden="true"><rect x="3" y="6" width="28" height="25" rx="5" fill="#fff"/><path d="M3 11a5 5 0 015-5h18a5 5 0 015 5v3H3z" fill="#ef4444"/><rect x="9" y="2" width="3" height="7" rx="1.5" fill="#cbd5e1"/><rect x="22" y="2" width="3" height="7" rx="1.5" fill="#cbd5e1"/><text x="17" y="27" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="13" fill="#1f2937">${+date.slice(8)}</text></svg></span><input type="date" data-slipcal data-today="${today}" min="${first}" max="${tomorrow}" value="${date}" aria-label="Pick a date"></label></div>`;
  const when = isToday ? 'Today' : date === tomorrow ? 'Tomorrow' : date === yest ? 'Yesterday' : 'Archive';
  const body = crumbs(cr) + `<h1>${target} Odds Predictions ${when}</h1>` +
    (isToday ? `<p>Today's ${target} odds. Carefully selected by PicksBible HQ.</p>` : `<p>The ${target} odds for ${esc(fmtLong(date))}. Carefully selected by PicksBible HQ.</p>`) + '<div data-slipview>' + dayRow +
    (slip
      ? `<p class="sp-meta">${esc(fmtLong(date))}</p>${tblWrap(' w-s', 2, ['Match', 'Tip'], lgb('Selections', '', '', ['Tip']) + slip.legs.map(m => { const lk = m.lock && !m.st; /* a locked tip shows a padlock until the match is settled, and nothing about it (tip, odds, market) is in the page */ return `<tr>${dmCell(m, esc(m.time), m.league.name + (m.market && !lk ? ' · ' + m.market : ''))}${lk ? '<td class="kv"><a class="tip lock" href="/premium.html" rel="nofollow" aria-label="Locked tip, unlock with Premium">&#128274;</a></td>' : tipTd(m)}</tr>`; }).join('') + `<tr><td class="l dm"><b>Total odds</b></td><td class="kv"><b>${slip.total.toFixed(2)}</b>${slip.st ? ` <span class="sp-res ${slip.st}">${slip.st === 'won' ? 'WON' : 'LOST'}</span>` : ''}</td></tr>`)}${slipCta(target, slip.legs.some(m => m.lock && !m.st))}<p class="sp-meta">A stake of 100 at these odds would return about ${Math.round(slip.total * 100)} if every leg wins.</p>`
      : (date < today ? `<p class="sp-card"><b>No ${target} odds slip was posted on this day.</b> See <a href="/${key}">today's slip</a> or browse <a href="/football-predictions.html">all football predictions</a>.</p>` : `<p class="sp-card"><b>${target} odds selection incoming.</b> Our analysts post it here before kick-off. Check back soon, or browse <a href="/football-predictions.html">all football predictions</a>.</p>`)) +
    (n >= minN ? `<p>In the last ${days} ${days === 1 ? 'day' : 'days'} our ${target} odds ${n === 1 ? 'slip' : 'slips'} won ${w} of ${n}.</p>` : '') + '</div>' +
    '<h2>How the slip is built</h2><p>Our analysts pick the legs by hand from the day\'s tips with bookmaker odds, aiming for combined odds close to the target.</p>' +
    faqHtml(faqs) + moreLinks(POPULAR.filter(p => p[0] !== '/' + key), 'More prediction pages') + updatedLine(D);
  return shell({ title: `${target} Odds Predictions Today - Free Accumulator Tips | PicksBible`, desc: `Today's ${target} odds football predictions: an accumulator picked by our analysts, with every leg, odds and result.`, canonical: '/' + key, body, schema: [crumbSchema(cr), faqSchema(faqs)].filter(Boolean), noindex: !slip || !isToday });
}

/* ───────────── NBA / basketball player props hub ───────────── */
function propsPage(D) {
  const today = watYmd(0), key = 'nba-player-props-today';
  const date = pickDate(D.props, today);
  const list = D.props.filter(x => x.date === date);
  const settled = D.props.filter(x => x.date < today && x.st);
  const won = settled.filter(x => x.st === 'won').length;
  const faqs = [['What are player props?', 'Player props are bets on one player\'s statistics in a game, such as points, rebounds or assists, instead of on the final result. If the player does not play, most bookmakers void the bet.'],
    ['What does Over 24.5 points mean?', 'The player must score 25 or more points for the over to win. Under wins if he scores 24 or fewer.']];
  let rows = '', last = '';
  list.forEach(x => {
    if (x.market !== last) { last = x.market; rows += lgb(x.market, '', '', ['Match', 'Line', 'Pick', 'Result']); }
    rows += `<tr><td class="l dm"><span class="sp-pl"><b>${esc(x.player)}</b>${x.team && x.team !== x.player ? `<small>${esc(x.team)}</small>` : ''}</span></td><td class="kv">${esc(x.home && x.away ? x.home + ' vs ' + x.away : '-')}</td><td class="kv">${esc(x.line || '-')}</td><td class="kv"><span class="tip${x.odds ? ' tp2' : ''} ${x.st || ''}"><b>${esc(x.side || '-')}</b>${x.odds ? `<i>${esc(x.odds)}</i>` : ''}</span></td><td class="kv">${x.st ? `<span class="sp-res ${x.st}">${x.st === 'won' ? 'WON' : 'LOST'}</span>` : '-'}</td></tr>`;
  });
  const stale = date !== today;
  const cr = [['/', 'Home'], ['/' + key, 'NBA player props today']];
  const body = crumbs(cr) + '<h1>NBA Player Props Today</h1>' +
    '<p>NBA player props today and NBA player props predictions today: our best basketball player prop bets of the day, with player point totals, rebounds, assists and more, each with the line, the pick and the bookmaker odds when we posted it.</p>' +
    (list.length
      ? (stale ? `<p class="sp-card">No props are posted for today yet, so this is the latest list: <strong>${esc(fmtLong(date))}</strong>.</p>` : `<p class="sp-meta">${esc(fmtLong(date))}</p>`) +
        tblWrap(' w-p', 5, ['Player', 'Match', 'Line', 'Pick', 'Result'], rows)
      : '<p class="sp-card">No player props are posted yet. Props are added before tip-off, so check back soon.</p>') +
    (settled.length >= 3 ? `<p>In the last ${DAYS_BACK} days our player props landed ${won} of ${settled.length} (${Math.round(won * 100 / settled.length)}%). Every result is published.</p>` : '') +
    '<h2>How player props work</h2><p>A player prop is a bet on a single player\'s stat line. You pick over or under a number set by the bookmaker, for example over 24.5 points. We look at minutes, usage, matchup, pace and injuries before posting a prop.</p>' +
    faqHtml(faqs) + moreLinks(POPULAR.filter(p => p[0] !== '/' + key), 'More prediction pages') + updatedLine(D);
  return shell({ title: 'NBA Player Props Today - Best Player Prop Bets | PicksBible', desc: 'NBA player props today and NBA player point totals today: points, rebounds and assists picks with lines and odds, plus our published results.', canonical: '/' + key, body, schema: [crumbSchema(cr), faqSchema(faqs)].filter(Boolean), noindex: !D.props.length });
}

/* ───────────── blog ───────────── */
function blogPage(id) {
  const p = statics().posts.find(x => x.id === id); if (!p) return null;
  const iso = (() => { const d = new Date(p.date + ' 12:00 UTC'); return isNaN(d) ? undefined : d.toISOString(); })();
  const cat = String(p.cat || '').toLowerCase();
  const rel = cat === 'basketball' ? [['/nba-predictions-today', 'NBA predictions today'], ['/basketball-spread-predictions-today', 'Basketball spread picks'], ['/basketball-predictions.html', 'All basketball predictions']] : [['/btts-predictions-today', 'BTTS tips today'], ['/over-2-5-goals-predictions-today', 'Over 2.5 goals tips'], ['/football-predictions.html', 'All football predictions']];
  const cr = [['/', 'Home'], ['/blog.html', 'Blog'], ['/blog/' + p.id, p.title]];
  const body = crumbs(cr) + `<h1>${esc(p.title)}</h1><p class="sp-meta">${esc(p.cat || '')} &middot; ${esc(p.date || '')}</p>` +
    (p.body || []).map(t => `<p>${esc(t)}</p>`).join('') + moreLinks(rel, 'Put it into practice') + '<p class="sp-note">Betting involves risk. 18+.</p>';
  return shell({
    title: `${p.title} | PicksBible`, desc: String(p.excerpt || (p.body || [])[0] || '').slice(0, 300), canonical: '/blog/' + p.id, body,
    schema: [crumbSchema(cr), { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, datePublished: iso, dateModified: iso, author: { '@type': 'Organization', name: 'PicksBible' }, publisher: { '@type': 'Organization', name: 'PicksBible', logo: { '@type': 'ImageObject', url: SITE + '/img/pb-logo.png' } }, mainEntityOfPage: SITE + '/blog/' + p.id }]
  });
}

/* ───────────── sitemap ───────────── */
function sitemap(D) {
  const today = watYmd(0), urls = [];
  const add = (loc, lastmod, pr) => urls.push(`<url><loc>${SITE}${esc(loc)}</loc><lastmod>${lastmod}</lastmod>${pr ? `<priority>${pr}</priority>` : ''}</url>`);
  Object.keys(HUBS).forEach(k => { if (D.matches.some(m => m.sport === HUBS[k].sport && HUBS[k].filter(m))) add('/' + k, today, '0.9'); });
  if (D.props.length) add('/nba-player-props-today', today, '0.9');
  Object.keys(SLIPS).forEach(k => { if (slipData(SLIPS[k], D).slip) add('/' + k, today, '0.9'); });
  const bySlug = {};
  D.matches.forEach(m => { (bySlug[m.league.slug] = bySlug[m.league.slug] || []).push(m.date); });
  Object.keys(bySlug).forEach(s => add('/leagues/' + s, bySlug[s].sort().pop(), '0.8'));
  const seen = {};
  D.matches.forEach(m => { const k = m.sport + m.date; if (!seen[k]) { seen[k] = 1; add(`/${sportWord(m.sport)}-predictions/${m.date}`, m.date, '0.6'); } });
  D.matches.forEach(m => add(m.url, m.date, '0.7'));
  statics().posts.forEach(p => add('/blog/' + p.id, (() => { const d = new Date(p.date + ' 12:00 UTC'); return isNaN(d) ? today : d.toISOString().slice(0, 10); })(), '0.6'));
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`;
}

/* ───────────── 404 ───────────── */
const notFound = () => shell({
  title: 'Page not found | PicksBible', desc: 'This prediction page is no longer available.', canonical: '/', noindex: true,
  body: `<h1>Page not found</h1><p>That prediction page is no longer available. Try today's picks:</p>${moreLinks([['/football-predictions.html', 'Football predictions'], ['/basketball-predictions.html', 'Basketball predictions'], ...POPULAR], 'Popular pages')}`
});

/* ───────────── router ───────────── */

/* Real site shell (header, theme toggle, footer, scripts) from /slip-shell.html, so generated pages look like the rest of the site.
   Falls back to the built-in shell if that file cannot be fetched. Head tags, schema and body markup are kept exactly as built above. */
let SHELL = null;
async function siteShell() {
  if (SHELL && Date.now() - SHELL.t < 600000) return SHELL.h;
  try {
    const r = await fetch('https://www.picksbible.com/slip-shell.html');
    if (!r.ok) throw new Error('shell ' + r.status);
    const h = await r.text();
    if (h.indexOf('<!--SEOHEAD-->') < 0 || h.indexOf('<!--SEOBODY-->') < 0) throw new Error('bad shell');
    SHELL = { t: Date.now(), h };
    return h;
  } catch (e) { return SHELL ? SHELL.h : null; }
}
const VIP_BOX = "<section class=\"sec\" aria-label=\"VIP results\" data-vipbox data-tier=\"bronze\"> <div class=\"vipbox\"> <div class=\"viphead\"><div class=\"vh-l\"><img src=\"/img/pb-logo.png\" alt=\"\" width=\"40\" height=\"29\"><div><h3><span class=\"crown\" aria-hidden=\"true\">&#128081;</span> VIP <b>Results</b> <em class=\"vtier bronze\">&#129351; Gold</em></h3><span class=\"vsub\" data-vipmonth></span></div></div><a class=\"vchat\" href=\"https://wa.me/2349129823308\" target=\"_blank\" rel=\"noopener\"><svg viewBox=\"0 0 24 24\" width=\"15\" height=\"15\" aria-hidden=\"true\" fill=\"currentColor\"><path d=\"M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.2 13.9c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.8-.1 1.4z\"/></svg>Chat now</a><div class=\"vh-r\"><span class=\"vstat\" data-vipstat></span><label class=\"hcal vcal\" title=\"Pick a date\"><span class=\"ic\" aria-hidden=\"true\"><svg class=\"cal17\" viewBox=\"0 0 34 34\" width=\"22\" height=\"22\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"28\" height=\"25\" rx=\"5\" fill=\"#fff\"/><path d=\"M3 11a5 5 0 015-5h18a5 5 0 015 5v3H3z\" fill=\"#ef4444\"/><rect x=\"9\" y=\"2\" width=\"3\" height=\"7\" rx=\"1.5\" fill=\"#cbd5e1\"/><rect x=\"22\" y=\"2\" width=\"3\" height=\"7\" rx=\"1.5\" fill=\"#cbd5e1\"/><text x=\"17\" y=\"27\" text-anchor=\"middle\" font-family=\"Arial,sans-serif\" font-weight=\"800\" font-size=\"13\" fill=\"#1f2937\">17</text></svg></span><input type=\"date\" data-vipcal aria-label=\"Pick a date for VIP results\"></label></div></div> <div class=\"vipscroll\" data-vipdays tabindex=\"0\" aria-label=\"VIP results by day\"></div> <div class=\"swipe\">&#128073; Tap to view settled VIP packages</div> </div> </section>";
/* the footer / hub pages wear the same frame as the site's prediction pages: an accent word in the heading, the VIP results strip,
   and a purple title bar on the table. Wording, title, meta, schema and the table itself are not changed. */
function dress(body) {
  body = body.replace(/<h1>([^<]*?)<\/h1>/, (all, t) => { const i = t.lastIndexOf(' '); return i < 0 ? all : `<h1>${t.slice(0, i)} <span>${t.slice(i + 1)}</span></h1>`; });
  const plain = ((body.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]+>/g, '');
  body = body.replace(/(<\/h1>\s*<p>[\s\S]*?<\/p>)/, all => all + VIP_BOX);
  const dm = body.match(/<p class="sp-meta">((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,[^<]*)<\/p>/);
  body = body.replace(/<div class="sp-tw/, `<div class="bar sp-bar"><span>${plain}${dm ? ' &mdash; ' + dm[1] : ''}</span></div><div class="sp-tw dressed`);
  return body;
}
const DRESS_CSS = '<style>.sp h1 span{color:var(--cyan)}.sp .sp-bar{margin-top:18px}.sp .sp-tw.dressed{margin-top:0}.sp .sec{margin-block:18px}</style>';
async function skin(html, wear) {
  try {
    const tpl = await siteShell(); if (!tpl) return html;
    const a = html.indexOf('<title>'), b = html.indexOf('<link rel="icon"');
    const st = html.match(/<style>[\s\S]*?<\/style>/), ld = html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || [];
    const mn = html.match(/<main class="sp wrap">([\s\S]*)<\/main>/);
    if (a < 0 || b < 0 || !st || !mn) return html;
    const head = html.slice(a, b).replace(/<link rel="preconnect"[^>]*>/g, '');
    return tpl.replace('<meta name="robots" content="noindex,nofollow">', '').replace('<!--SEOHEAD-->', () => head).replace('<!--SEOEXTRA-->', () => st[0] + (wear ? DRESS_CSS : '') + ld.join('\n')).replace('<!--SEOBODY-->', () => wear ? dress(mn[1]) : mn[1]);
  } catch (e) { return html; }
}

module.exports = async function handler(req, res) {
  const q = req.query || {};
  const send = (status, type, text, cache) => {
    res.statusCode = status; res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', cache || 'public, s-maxage=900, stale-while-revalidate=43200');
    res.end(text);
  };
  try {
    const t = q.t;
    if (t === 'blog') { const h = blogPage(String(q.slug || '')); return h ? send(200, 'text/html; charset=utf-8', h) : send(404, 'text/html; charset=utf-8', notFound(), 'public, s-maxage=300'); }
    const D = await loadAll();
    if (t === 'sitemap') return send(200, 'application/xml; charset=utf-8', sitemap(D), 'public, s-maxage=1800, stale-while-revalidate=43200');
    let html = null;
    if (t === 'match') { const m = D.matches.find(x => x.slug === String(q.slug || '')); html = m && matchPage(m, D); }
    else if (t === 'league') { const L = D.leagues[String(q.slug || '')]; html = L && leaguePage(L, D); }
    else if (t === 'date') { const d = String(q.date || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(d) && (q.sport === 'football' || q.sport === 'basketball')) html = datePage(q.sport, d, D); }
    else if (t === 'hub' && SLIPS[String(q.slug)]) {
      /* hand-made slips go live within about a minute of Save: re-read only the small slips doc (1 read, at most every 10 min) and keep the CDN copy short */
      /* scores and results come from the same live document the homepage uses (a shared 2 minute copy), merged in at most once a minute */
      if (!D._lt || Date.now() - D._lt > 60000) { try { const lv = await getDoc('live'); if (lv && Array.isArray(lv.fixtures)) { const fresh = {}; D.fx = D.fx || {}; lv.fixtures.forEach(f => { const n = normalise(f); if (n) fresh[n.slug] = n; const l = fxLite(f); if (l) D.fx[l.id] = l; }); const have = {}; D.matches = D.matches.map(x => { have[x.slug] = 1; return fresh[x.slug] || x; }); Object.keys(fresh).forEach(k => { if (!have[k]) D.matches.push(fresh[k]); }); D.matches.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); } D._lt = Date.now(); } catch (e) {} }
      if (!D._st || Date.now() - D._st > 60000) { try { const sd = await getDoc('slips'); if (sd) { D.slips = sd.items || []; D.autoOff = (sd.autoOff || []).map(Number); } D._st = Date.now(); } catch (e) {} }
      html = slipPage(String(q.slug), D, String(q.d || ''));
      if (html) return send(200, 'text/html; charset=utf-8', await skin(html, true), 'public, s-maxage=30, stale-while-revalidate=30');
    }
    else if (t === 'hub') html = String(q.slug) === 'nba-player-props-today' ? propsPage(D) : hubPage(String(q.slug || ''), D);
    return html ? send(200, 'text/html; charset=utf-8', await skin(html, t === 'hub')) : send(404, 'text/html; charset=utf-8', notFound(), 'public, s-maxage=300');
  } catch (e) {
    // never cache an error: crawlers must not see an empty page
    console.error('seo error', e && e.message);
    return send(503, 'text/html; charset=utf-8', '<!doctype html><title>Temporarily unavailable</title><p>Please try again in a minute.</p>', 'no-store');
  }
};
module.exports._test = { slipPage, SLIPS, buildSlip, slug, normalise, leagueInfo, marketResult, record, tipText, HUBS, slipData, matchPage, leaguePage, datePage, hubPage, sitemap };
