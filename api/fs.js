/* Cached copy of the public Firestore documents the pages read (live, aff, blog-index, day-YYYY-MM-DD).
   Vercel keeps each answer for a while and shows it to every visitor, so the database is read about once a minute
   instead of once per visitor. If the database refuses (quota), the last good copy is served instead of an error. */
const BASE = "https://firestore.googleapis.com/v1/projects/picksbible-7fa7f/databases/(default)/documents/public/";
const KEY = "AIzaSyBBnSFHx_z1YWwOXz6sdKOSzelTIuvusa8";
const last = Object.create(null);
module.exports = async function handler(req, res) {
  const d = String((req.query && req.query.d) || "");
  if (!/^(live|aff|blog-index|day-\d{4}-\d{2}-\d{2})$/.test(d)) { res.statusCode = 404; return res.end("{}"); }
  const ttl = d === "live" ? 60 : /^day-/.test(d) ? 300 : 600;
  const ok = body => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=" + ttl + ", stale-while-revalidate=86400, stale-if-error=86400");
    res.status(200).end(body);
  };
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch(BASE + d + "?key=" + KEY, { signal: ctl.signal });
    clearTimeout(t);
    if (r.ok) { const body = await r.text(); last[d] = body; return ok(body); }
    if (r.status === 404) return ok("{}");
  } catch (_) {}
  if (last[d]) return ok(last[d]);
  res.setHeader("Cache-Control", "no-store");
  res.status(503).end("{}");
};
