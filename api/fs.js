/* Cached copy of the public Firestore documents the pages read (live, aff, blog-index, day-YYYY-MM-DD).
   Vercel keeps each answer for a while and shows it to every visitor, so the database is read about every 20 seconds (live) / 60 seconds (day pages)
   instead of once per visitor. If the database refuses (quota), the last good copy is served instead of an error. */
const BASE = "https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/";
const KEY = "AIzaSyBBnSFHx_z1YWwOXz6sdKOSzelTIuvusa8";
const last = Object.create(null);
/* Firestore wraps every value ({"stringValue":"x"}); for the big live document we send plain JSON instead (about a third of the size).
   Same conversion the page used to do itself, so the data is identical. */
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

module.exports = async function handler(req, res) {
  const d = String((req.query && req.query.d) || "");
  if (!/^(live|aff|slips|bankerstats|blog-index|day-\d{4}-\d{2}-\d{2})$/.test(d)) { res.statusCode = 404; return res.end("{}"); }
  const plain = String((req.query && req.query.f) || "") === "plain", key = d + (plain ? ":p" : "");
  /* Read budget: about 3 to 5% of the free 50,000 reads a day. Each answer is kept by the CDN, so Firestore is read once per window, not once per visitor.
     live 2 min, slips 10 min, today and yesterday 15 min, 2-3 days old 1 h, older 6 h, partners and blog list 1 h. */
  const age = /^day-\d{4}/.test(d) ? Date.now() - Date.parse(d.slice(4) + "T00:00:00Z") : 0, D1 = 864e5;
  const fast = d === "live" || d === "slips" || (/^day-/.test(d) && age < 2 * D1);
  const ttl = d === "live" ? 120 : d === "slips" ? 120 : /^day-/.test(d) ? (age < 2 * D1 ? 900 : age < 4 * D1 ? 3600 : 21600) : 3600;
  const ok = body => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=" + ttl + (fast ? "" : ", stale-while-revalidate=86400") + ", stale-if-error=86400");
    res.status(200).end(body);
  };
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(BASE + d + "?key=" + KEY, { signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) {
      let body = await r.text();
      if (plain) { try { const j = JSON.parse(body); body = JSON.stringify({ p: j && j.fields ? fsMap(j.fields) : null }); } catch (_) { throw new Error("parse"); } }
      last[key] = body; return ok(body);
    }
    if (r.status === 404) return ok(plain ? '{"p":null}' : "{}");
  } catch (_) {}
  if (last[key]) return ok(last[key]);
  res.setHeader("Cache-Control", "no-store");
  res.status(503).end("{}");
};
