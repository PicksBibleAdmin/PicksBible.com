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
  if (!/^(live|aff|slips|blog-index|day-\d{4}-\d{2}-\d{2})$/.test(d)) { res.statusCode = 404; return res.end("{}"); }
  const plain = String((req.query && req.query.f) || "") === "plain", key = d + (plain ? ":p" : "");
  const fast = d === "live" || /^day-/.test(d) || d === "slips", ttl = d === "live" ? 20 : (/^day-/.test(d) || d === "slips") ? 60 : 600;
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
