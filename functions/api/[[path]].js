/* Spark Vedic Astrology — storage + auth API (Cloudflare Pages Functions, D1/SQLite).
 *
 * All astrology calculations run in the browser (web/static/js/local). This API only stores
 * profiles, journal, learning progress and flashcard state. Several accounts can sign in; every query is
 * scoped to the signed-in user, so one account never sees another's data. Only admins can create, reset
 * or delete accounts (the first admin is created with: npm run set-password:remote). Admins can also
 * open a read-only "view as" of another account (X-View-As header, GET on profiles (incl. their journal), progress and cards only).
 *
 * Security:
 *  - Password: scrypt (N=2^15, r=8, p=1, 16-byte salt) is computed in the browser (the free Workers
 *    plan allows only 10 ms CPU per request). The server stores only SHA-256 of the scrypt output, so a
 *    leaked database still requires a full scrypt per guess. Failed sign-ins are throttled per client.
 *  - Unknown usernames get a stable fake salt (HMAC of the name), so the sign-in form does not reveal
 *    which accounts exist.
 *  - Sessions: random 256-bit token in a __Host- cookie (HttpOnly, Secure, SameSite=Strict); the DB keeps
 *    only its SHA-256. Changing a password rotates that user's credential version, signing out their sessions.
 *  - State-changing requests need a same-origin Origin header, JSON content type and (when signed in)
 *    the session-bound CSRF token.
 *  - Every SQL statement is parameterized; inputs are validated against allowlists and ranges.
 *  - Clients get generic error messages; nothing containing birth data is logged.
 */
import ids from "../../shared/ids.json";
import settingsSpec from "../../shared/settings.json";

const COOKIE = "__Host-session";
const DAY = 86400;
const PERSIST_S = 14 * DAY, SHORT_S = 12 * 3600;
const MAX_FAILS = 5, WINDOW_S = 15 * 60;
const MAX_BODY = 256 * 1024, MAX_IMPORT = 4 * 1024 * 1024;
const KDF = { N: 2 ** 15, r: 8, p: 1 };
const LESSONS = new Set(ids.lessons), CARDS = new Set(ids.cards);
const VERDICTS = new Set(["match", "partial", "miss", "ambiguous", "too-early"]);
const SOURCES = new Set(["me", "app-rules", "ai"]);
const SNAPSHOT_KEYS = new Set(["engine", "settings", "dasha_current", "as_of"]);

const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = msg => new HttpError(400, msg);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", ...SECURITY_HEADERS, ...headers },
  });
}

// ------------------------------------------------------------------ crypto --
const enc = new TextEncoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
function unb64(s) {
  if (typeof s !== "string" || s.length > 200 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; }
}
const randomB64url = n => b64(crypto.getRandomValues(new Uint8Array(n))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sha256(data) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", typeof data === "string" ? enc.encode(data) : data));
}
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, "0")).join("");
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

// -------------------------------------------------------------- validation --
function text(v, maxlen, field, required = true) {
  v = typeof v === "string" ? v.trim() : "";
  if (required && !v) throw bad(`${field} is required`);
  if (v.length > maxlen) throw bad(`${field} is too long`);
  return v;
}
function isoDate(s, field = "date") {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ""));
  if (!m) throw bad(`Invalid ${field}`);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw bad(`Invalid ${field}`);
  return m[0];
}
function num(v, lo, hi, field) {
  const f = typeof v === "number" ? v : (typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
  if (!Number.isFinite(f)) throw bad(`Invalid ${field}`);
  if (f < lo || f > hi) throw bad(`${field} out of range`);
  return f;
}
function validTz(tz) {
  if (typeof tz !== "string" || tz.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;
function username(v) {
  const u = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (!USERNAME_RE.test(u)) throw bad("Username must be 3 to 32 letters, digits, dots, dashes or underscores");
  return u;
}
async function hmac(keyB64, msg) {
  const key = await crypto.subtle.importKey("raw", unb64(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const allowed = (opt, v) => (Array.isArray(opt) ? opt : Object.keys(opt)).includes(v);
function normSettings(s) {
  if (s != null && (typeof s !== "object" || Array.isArray(s))) throw bad("Invalid settings");
  s = s || {};
  const out = {};
  for (const [k, def] of Object.entries(settingsSpec.defaults)) {
    if (!settingsSpec.options[k]) { out[k] = def; continue; } // fixed conventions, not user-selectable
    let v = s[k] ?? def;
    if (k === "dasha_year_days") v = String(v);
    if (!allowed(settingsSpec.options[k], v)) throw bad(`Unsupported ${k}`);
    out[k] = v;
  }
  return out;
}

function gender(g) {
  if (g == null || g === "") return null;
  if (g !== "female" && g !== "male") throw bad("Gender must be female or male");
  return g;
}

function validateProfile(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) throw bad("Invalid body");
  const acc = d.time_accuracy;
  if (!["exact", "approximate", "unknown"].includes(acc)) throw bad("time_accuracy must be exact, approximate or unknown");
  if (!validTz(d.tz_name)) throw bad("Unknown time zone");
  let time = null;
  if (acc !== "unknown") {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.birth_time ?? ""))) throw bad("Birth time must be HH:MM (24-hour)");
    time = d.birth_time;
  }
  const out = {
    name: text(d.name, 80, "Name"),
    gender: gender(d.gender),
    birth_date: isoDate(d.birth_date, "birth date"),
    birth_time: time,
    time_accuracy: acc,
    uncertainty_minutes: acc === "approximate" ? Math.trunc(num(d.uncertainty_minutes || 0, 0, 720, "uncertainty")) : 0,
    place: text(d.place, 160, "Birthplace"),
    lat: num(d.lat, -90, 90, "latitude"), lon: num(d.lon, -180, 180, "longitude"),
    tz_name: d.tz_name,
    manual_offset: d.manual_offset == null || d.manual_offset === "" ? null : num(d.manual_offset, -14, 14, "UTC offset"),
    notes: text(d.notes, 2000, "Notes", false),
    settings: normSettings(d.settings),
  };
  if (acc === "approximate" && out.uncertainty_minutes < 1) throw bad("Give an uncertainty window (minutes) for an approximate time");
  const y = +out.birth_date.slice(0, 4);
  if (y < 1800 || y > 2399) throw bad("Dates between 1800 and 2399 are supported by the installed ephemeris");
  return out;
}

function validateSnapshot(s) {
  if (s == null) return {};
  if (typeof s !== "object" || Array.isArray(s) || Object.keys(s).some(k => !SNAPSHOT_KEYS.has(k))) throw bad("Invalid chart snapshot");
  if (JSON.stringify(s).length > 4000) throw bad("Invalid chart snapshot");
  return s;
}

function validateEntry(d) {
  return {
    title: text(d.title, 160, "Title"),
    prediction: text(d.prediction, 8000, "Prediction"),
    basis: text(d.basis, 4000, "Basis", false),
    source: SOURCES.has(d.source) ? d.source : "me",
    window_start: d.window_start ? isoDate(d.window_start) : null,
    window_end: d.window_end ? isoDate(d.window_end) : null,
    chart_snapshot: validateSnapshot(d.chart_snapshot),
  };
}

const optInt = v => (Number.isInteger(v) && v >= 0 && v <= 1000 ? v : null);
const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
const nowS = () => Math.floor(Date.now() / 1000);
const utcToday = () => new Date().toISOString().slice(0, 10);
function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function idParam(s) {
  if (!/^\d{1,12}$/.test(s)) throw new HttpError(404, "Not found");
  return Number(s);
}

// ------------------------------------------------------------------- DB --
const PROFILE_FIELDS = ["name", "gender", "birth_date", "birth_time", "time_accuracy", "uncertainty_minutes", "place",
  "lat", "lon", "tz_name", "manual_offset", "settings", "notes"];

const profileRow = r => (r ? { ...r, settings: JSON.parse(r.settings) } : null);
const getAuth = async (db, key) => (await db.prepare("SELECT value FROM auth WHERE key = ?").bind(key).first("value")) ?? null;

const publicProfile = ({ user_id, ...p }) => p;
async function listProfiles(db, uid) {
  const { results } = await db.prepare("SELECT * FROM profiles WHERE user_id = ? ORDER BY name COLLATE NOCASE").bind(uid).all();
  return results.map(r => publicProfile(profileRow(r)));
}
async function getProfile(db, uid, pid) {
  const p = profileRow(await db.prepare("SELECT * FROM profiles WHERE id = ? AND user_id = ?").bind(pid, uid).first());
  if (!p) throw new HttpError(404, "Not found");
  return publicProfile(p);
}
const profileVals = p => PROFILE_FIELDS.map(f => (f === "settings" ? JSON.stringify(p.settings) : p[f]));
const insertProfileStmt = (db, uid, p, created = nowIso()) =>
  db.prepare(`INSERT INTO profiles (${PROFILE_FIELDS.join(", ")}, user_id, created_at, updated_at) VALUES (${PROFILE_FIELDS.map(() => "?").join(", ")}, ?, ?, ?)`)
    .bind(...profileVals(p), uid, created, nowIso());
const insertEntryStmt = (db, pid, e, created = nowIso()) =>
  db.prepare("INSERT INTO journal (profile_id, created_at, title, prediction, basis, source, window_start, window_end, chart_snapshot) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(pid, created, e.title, e.prediction, e.basis, e.source, e.window_start, e.window_end, JSON.stringify(e.chart_snapshot));
const insertOutcomeStmt = (db, jid, verdict, note, created = nowIso()) =>
  db.prepare("INSERT INTO outcomes (journal_id, created_at, verdict, note) VALUES (?,?,?,?)").bind(jid, created, verdict, note);
const progressStmt = (db, uid, lid, score, total, at = nowIso()) =>
  db.prepare("INSERT INTO progress (user_id, lesson_id, completed_at, quiz_score, quiz_total) VALUES (?,?,?,?,?) ON CONFLICT(user_id, lesson_id) DO UPDATE SET " +
    "completed_at = excluded.completed_at, quiz_score = COALESCE(excluded.quiz_score, quiz_score), quiz_total = COALESCE(excluded.quiz_total, quiz_total)")
    .bind(uid, lid, at, score, total);
const cardStmt = (db, uid, cid, box, due) =>
  db.prepare("INSERT INTO cards (user_id, card_id, box, due) VALUES (?,?,?,?) ON CONFLICT(user_id, card_id) DO UPDATE SET box = excluded.box, due = excluded.due")
    .bind(uid, cid, box, due);

async function listEntries(db, pid) {
  const { results } = await db.prepare("SELECT * FROM journal WHERE profile_id = ? ORDER BY created_at DESC, id DESC").bind(pid).all();
  if (!results.length) return [];
  const { results: outs } = await db.prepare(
    "SELECT o.* FROM outcomes o JOIN journal j ON j.id = o.journal_id WHERE j.profile_id = ? ORDER BY o.id").bind(pid).all();
  return results.map(r => ({ ...r, chart_snapshot: JSON.parse(r.chart_snapshot), outcomes: outs.filter(o => o.journal_id === r.id) }));
}
async function progressMap(db, uid) {
  const { results } = await db.prepare("SELECT lesson_id, completed_at, quiz_score, quiz_total FROM progress WHERE user_id = ?").bind(uid).all();
  return Object.fromEntries(results.map(r => [r.lesson_id, r]));
}
async function cardsMap(db, uid) {
  const { results } = await db.prepare("SELECT card_id, box, due FROM cards WHERE user_id = ?").bind(uid).all();
  return Object.fromEntries(results.map(r => [r.card_id, r]));
}
// Removes everything a user owns. Outcomes and journal go first so this works with or without FK cascades.
const OWNED = "SELECT id FROM profiles WHERE user_id = ?";
const userDataDeletes = (db, uid) => [
  db.prepare(`DELETE FROM outcomes WHERE journal_id IN (SELECT id FROM journal WHERE profile_id IN (${OWNED}))`).bind(uid),
  db.prepare(`DELETE FROM journal WHERE profile_id IN (${OWNED})`).bind(uid),
  db.prepare("DELETE FROM profiles WHERE user_id = ?").bind(uid),
  db.prepare("DELETE FROM progress WHERE user_id = ?").bind(uid),
  db.prepare("DELETE FROM cards WHERE user_id = ?").bind(uid),
];

// --------------------------------------------------------------- sessions --
function cookieValue(req, name) {
  for (const part of (req.headers.get("Cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
const setCookie = (token, maxAge) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict${maxAge != null ? `; Max-Age=${maxAge}` : ""}`;
const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

async function loadSession(req, db) {
  const token = cookieValue(req, COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const s = await db.prepare("SELECT s.*, u.username, u.is_admin FROM sessions s JOIN users u ON u.id = s.user_id " +
    "WHERE s.token_hash = ? AND s.version = u.version").bind(hex(await sha256(token))).first();
  return !s || s.expires_at < nowS() ? null : s;
}

async function startSession(db, user, persistent) {
  const token = randomB64url(32), csrf = randomB64url(32);
  const ttl = persistent ? PERSIST_S : SHORT_S;
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(nowS()),
    db.prepare("INSERT INTO sessions (token_hash, user_id, csrf, version, persistent, expires_at) VALUES (?,?,?,?,?,?)")
      .bind(hex(await sha256(token)), user.id, csrf, user.version, persistent ? 1 : 0, nowS() + ttl),
  ]);
  return { csrf, cookie: setCookie(token, persistent ? ttl : null) };
}

// ------------------------------------------------------------------- auth --
function parseStored(stored) {
  const parts = (stored || "").split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt-c") return null;
  return { N: +parts[1], r: +parts[2], p: +parts[3], salt: parts[4], verifier: unb64(parts[5]) };
}

const getUser = (db, name) => db.prepare("SELECT * FROM users WHERE username = ?").bind(name).first();
const getUserById = (db, id) => db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
const storedCred = async c => `scrypt-c$${KDF.N}$${KDF.r}$${KDF.p}$${c.salt}$${b64(await sha256(c.proof))}`;

// A stable per-name salt for unknown usernames, keyed by a random server secret created on first use.
async function fakeSalt(db, name) {
  await db.prepare("INSERT OR IGNORE INTO auth (key, value) VALUES ('pepper', ?)").bind(b64(crypto.getRandomValues(new Uint8Array(32)))).run();
  return b64((await hmac(await getAuth(db, "pepper"), "salt:" + name)).slice(0, 16));
}

async function checkProof(user, proofB64) {
  const st = parseStored(user && user.password);
  const proof = unb64(proofB64);
  if (!st || !st.verifier || !proof || proof.length !== 32) return false;
  return sameBytes(await sha256(proof), st.verifier);
}

function newCredential(d) {
  if (!d || typeof d !== "object") throw bad("Invalid password data");
  const salt = unb64(d.salt), proof = unb64(d.proof);
  if (!salt || salt.length !== 16 || !proof || proof.length !== 32 ||
      d.N !== KDF.N || d.r !== KDF.r || d.p !== KDF.p) throw bad("Invalid password data");
  return { salt: d.salt, proof };
}

async function throttled(db, client) {
  const r = await db.prepare("SELECT fails, window_start FROM login_fails WHERE client = ?").bind(client).first();
  return !!r && r.window_start > nowS() - WINDOW_S && r.fails >= MAX_FAILS;
}
async function recordFail(db, client) {
  const t = nowS();
  await db.prepare("INSERT INTO login_fails (client, fails, window_start) VALUES (?, 1, ?) ON CONFLICT(client) DO UPDATE SET " +
    "fails = CASE WHEN window_start > ? THEN fails + 1 ELSE 1 END, window_start = CASE WHEN window_start > ? THEN window_start ELSE ? END")
    .bind(client, t, t - WINDOW_S, t - WINDOW_S, t).run();
}

// ----------------------------------------------------------------- import --
async function importAll(db, uid, data) {
  if (!data || data.format !== "vedic-jyotish-app/1" || !Array.isArray(data.profiles)) throw bad("Not a Spark Vedic Astrology export file");
  if (data.profiles.length > 500) throw bad("Too many profiles in file");
  let profiles = 0, entries = 0;
  for (const raw of data.profiles) {
    const p = validateProfile(raw);
    const created = typeof raw.created_at === "string" && /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(raw.created_at) ? raw.created_at : nowIso();
    const res = await insertProfileStmt(db, uid, p, created).run();
    const pid = res.meta.last_row_id;
    profiles++;
    const list = (data.journal && data.journal[String(raw.id)]) || [];
    if (!Array.isArray(list) || list.length > 2000) throw bad("Invalid journal in file");
    for (const re of list.slice().reverse()) {
      const e = validateEntry(re || {});
      const at = typeof re.created_at === "string" && /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(re.created_at) ? re.created_at : nowIso();
      const jr = await insertEntryStmt(db, pid, e, at).run();
      entries++;
      const outs = Array.isArray(re.outcomes) ? re.outcomes.slice(0, 200) : [];
      const stmts = outs.filter(o => o && VERDICTS.has(o.verdict)).map(o =>
        insertOutcomeStmt(db, jr.meta.last_row_id, o.verdict, text(o.note, 4000, "Note", false),
          typeof o.created_at === "string" && /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(o.created_at) ? o.created_at : nowIso()));
      if (stmts.length) await db.batch(stmts);
    }
  }
  const stmts = [];
  for (const [lid, r] of Object.entries(data.progress || {})) {
    if (LESSONS.has(lid) && r && typeof r === "object") stmts.push(progressStmt(db, uid, lid, optInt(r.quiz_score), optInt(r.quiz_total)));
  }
  for (const [cid, r] of Object.entries(data.cards || {})) {
    if (CARDS.has(cid) && r && Number.isInteger(r.box) && r.box >= 1 && r.box <= 5) {
      let due; try { due = isoDate(r.due); } catch { due = utcToday(); }
      stmts.push(cardStmt(db, uid, cid, r.box, due));
    }
  }
  if (stmts.length) await db.batch(stmts);
  return { profiles, journal_entries: entries };
}

// ----------------------------------------------------------------- router --
async function readJson(req, limit = MAX_BODY) {
  const ct = req.headers.get("Content-Type") || "";
  if (!ct.startsWith("application/json")) throw bad("Expected JSON");
  const len = Number(req.headers.get("Content-Length") || 0);
  if (len > limit) throw new HttpError(413, "Request too large");
  const body = await req.text();
  if (body.length > limit) throw new HttpError(413, "Request too large");
  try { return JSON.parse(body || "{}"); } catch { throw bad("Invalid JSON"); }
}

async function route(req, env) {
  const db = env.DB;
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = req.method;
  const seg = path.split("/").slice(2); // after "/api"

  if (method !== "GET" && method !== "HEAD") {
    const origin = req.headers.get("Origin");
    if (!origin || origin !== url.origin) throw new HttpError(403, "Forbidden");
  }

  // ---- open endpoints
  if (seg[0] === "auth") {
    const action = seg[1];
    if (method === "GET" && action === "status") {
      const s = await loadSession(req, db);
      const hasUsers = !!(await db.prepare("SELECT 1 AS x FROM users LIMIT 1").first());
      return json({ authenticated: !!s, setup_needed: !hasUsers, setup_allowed: false, csrf: s ? s.csrf : null,
        user: s ? { username: s.username, is_admin: s.is_admin === 1 } : null });
    }
    if (method === "GET" && action === "params") {
      let name = "";
      try { name = username(url.searchParams.get("u")); } catch { /* invalid names get a fake salt too */ name = "-"; }
      const st = parseStored(name !== "-" ? (await getUser(db, name))?.password : null);
      if (st) return json({ algo: "scrypt", N: st.N, r: st.r, p: st.p, salt: st.salt });
      return json({ algo: "scrypt", ...KDF, salt: await fakeSalt(db, name) });
    }
    if (method === "POST" && action === "login") {
      const client = req.headers.get("CF-Connecting-IP") || "local";
      if (await throttled(db, client)) return json({ error: "Too many failed attempts. Try again in 15 minutes." }, 429);
      const d = await readJson(req);
      let user = null;
      try { user = await getUser(db, username(d.username)); } catch { user = null; }
      if (!(await checkProof(user, d.proof))) {
        await recordFail(db, client);
        console.warn("failed sign-in attempt");
        return json({ error: "Incorrect username or password." }, 401);
      }
      await db.prepare("DELETE FROM login_fails WHERE client = ?").bind(client).run();
      const { csrf, cookie } = await startSession(db, user, d.remember === true);
      return json({ ok: true, csrf, user: { username: user.username, is_admin: user.is_admin === 1 } }, 200, { "Set-Cookie": cookie });
    }
    if (method === "POST" && action === "logout") {
      const token = cookieValue(req, COOKIE);
      if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hex(await sha256(token))).run();
      return json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
    }
    if (action === "setup") throw new HttpError(403, "Create the first account with: npm run set-password:remote");
  }

  // ---- everything below requires a session (+ CSRF for writes)
  const session = await loadSession(req, db);
  if (!session) return json({ error: "Please sign in." }, 401);
  if (method !== "GET" && method !== "HEAD") {
    const tok = enc.encode(req.headers.get("X-CSRF-Token") || "");
    if (!sameBytes(tok, enc.encode(session.csrf))) throw new HttpError(403, "Forbidden");
  }
  let uid = session.user_id;

  // Admin "view as": read-only access to another account's profiles, journal, lessons and flashcards.
  const viewAs = req.headers.get("X-View-As");
  if (viewAs !== null) {
    if (session.is_admin !== 1) throw new HttpError(403, "Only an admin can view another account.");
    if (method !== "GET" || !["profiles", "progress", "cards"].includes(seg[0]))
      throw new HttpError(403, "This is a read-only view. Exit it to make changes.");
    const target = await getUserById(db, idParam(viewAs));
    if (!target) throw new HttpError(404, "That account no longer exists.");
    uid = target.id;
  }

  if (seg[0] === "auth" && seg[1] === "password" && method === "POST") {
    const d = await readJson(req);
    const me = await getUserById(db, uid);
    if (!(await checkProof(me, d.current_proof))) throw bad("Current password is incorrect.");
    const version = randomB64url(16);
    await db.batch([
      db.prepare("UPDATE users SET password = ?, version = ? WHERE id = ?").bind(await storedCred(newCredential(d.new)), version, uid),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid)]);
    const { csrf, cookie } = await startSession(db, { id: uid, version }, session.persistent === 1);
    return json({ ok: true, csrf }, 200, { "Set-Cookie": cookie });
  }

  // ---- account management (admins only)
  if (seg[0] === "users") {
    if (session.is_admin !== 1) throw new HttpError(403, "Only an admin can manage accounts.");
    if (seg.length === 1 && method === "GET") {
      const { results } = await db.prepare("SELECT u.id, u.username, u.is_admin, u.created_at, " +
        "(SELECT COUNT(*) FROM profiles p WHERE p.user_id = u.id) AS profiles FROM users u ORDER BY u.username").all();
      return json({ users: results.map(r => ({ ...r, is_admin: r.is_admin === 1, me: r.id === uid })) });
    }
    if (seg.length === 1 && method === "POST") {
      const d = await readJson(req);
      const name = username(d.username);
      if (await getUser(db, name)) throw new HttpError(409, "That username is already taken.");
      const r = await db.prepare("INSERT INTO users (username, password, version, is_admin, created_at) VALUES (?,?,?,?,?)")
        .bind(name, await storedCred(newCredential(d.new)), randomB64url(16), d.is_admin === true ? 1 : 0, nowIso()).run();
      return json({ id: r.meta.last_row_id, username: name }, 201);
    }
    const target = await getUserById(db, idParam(seg[1] || ""));
    if (!target) throw new HttpError(404, "Not found");
    if (seg.length === 3 && seg[2] === "password" && method === "POST") {
      if (target.id === uid) throw bad("Change your own password from Privacy & password.");
      const d = await readJson(req);
      await db.batch([
        db.prepare("UPDATE users SET password = ?, version = ? WHERE id = ?").bind(await storedCred(newCredential(d.new)), randomB64url(16), target.id),
        db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id)]);
      return json({ ok: true });
    }
    if (seg.length === 2 && method === "DELETE") {
      if (target.id === uid) throw bad("You can't delete the account you are signed in with.");
      await db.batch([...userDataDeletes(db, target.id),
        db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(target.id),
        db.prepare("DELETE FROM users WHERE id = ?").bind(target.id)]);
      return json({ ok: true });
    }
  }

  if (seg[0] === "profiles") {
    if (seg.length === 1) {
      if (method === "GET") return json({ profiles: await listProfiles(db, uid) });
      if (method === "POST") {
        const p = validateProfile(await readJson(req));
        const r = await insertProfileStmt(db, uid, p).run();
        return json({ id: r.meta.last_row_id }, 201);
      }
    }
    const pid = idParam(seg[1] || "");
    if (seg.length === 2) {
      if (method === "GET") return json(await getProfile(db, uid, pid));
      if (method === "PUT") {
        await getProfile(db, uid, pid);
        const p = validateProfile(await readJson(req));
        await db.prepare(`UPDATE profiles SET ${PROFILE_FIELDS.map(f => `${f} = ?`).join(", ")}, updated_at = ? WHERE id = ? AND user_id = ?`)
          .bind(...profileVals(p), nowIso(), pid, uid).run();
        return json({ id: pid });
      }
      if (method === "DELETE") {
        await getProfile(db, uid, pid);
        await db.batch([
          db.prepare("DELETE FROM outcomes WHERE journal_id IN (SELECT id FROM journal WHERE profile_id = ?)").bind(pid),
          db.prepare("DELETE FROM journal WHERE profile_id = ?").bind(pid),
          db.prepare("DELETE FROM profiles WHERE id = ? AND user_id = ?").bind(pid, uid)]);
        return json({ ok: true });
      }
    }
    if (seg.length === 3 && seg[2] === "journal") {
      await getProfile(db, uid, pid);
      if (method === "GET") return json({ entries: await listEntries(db, pid) });
      if (method === "POST") {
        const r = await insertEntryStmt(db, pid, validateEntry(await readJson(req))).run();
        return json({ id: r.meta.last_row_id }, 201);
      }
    }
  }

  if (seg[0] === "journal" && seg.length >= 2) {
    const jid = idParam(seg[1]);
    const exists = await db.prepare("SELECT j.id FROM journal j JOIN profiles p ON p.id = j.profile_id WHERE j.id = ? AND p.user_id = ?").bind(jid, uid).first();
    if (!exists) throw new HttpError(404, "Not found");
    if (seg.length === 3 && seg[2] === "outcomes" && method === "POST") {
      const d = await readJson(req);
      if (!VERDICTS.has(d.verdict)) throw bad("Unknown verdict");
      const r = await insertOutcomeStmt(db, jid, d.verdict, text(d.note, 4000, "Note", false)).run();
      return json({ id: r.meta.last_row_id }, 201);
    }
    if (seg.length === 2 && method === "DELETE") {
      await db.batch([db.prepare("DELETE FROM outcomes WHERE journal_id = ?").bind(jid), db.prepare("DELETE FROM journal WHERE id = ?").bind(jid)]);
      return json({ ok: true });
    }
  }

  if (seg[0] === "progress" && seg.length === 1) {
    if (method === "GET") return json({ progress: await progressMap(db, uid) });
    if (method === "POST") {
      const d = await readJson(req);
      if (!LESSONS.has(d.lesson_id)) throw bad("Unknown lesson");
      await progressStmt(db, uid, d.lesson_id, optInt(d.score), optInt(d.total)).run();
      return json({ ok: true });
    }
  }

  if (seg[0] === "cards" && seg.length === 1 && method === "GET") return json({ cards: await cardsMap(db, uid) });

  if (seg[0] === "flashcards" && seg[1] === "review" && method === "POST") {
    const d = await readJson(req);
    if (!CARDS.has(d.card_id)) throw bad("Unknown card");
    // Leitner boxes 1-5; intervals 1, 2, 4, 8, 16 days. The client's local date is accepted within ±1 day of UTC.
    let today = utcToday();
    if (typeof d.today === "string") {
      const t = isoDate(d.today);
      if (t >= addDays(today, -1) && t <= addDays(today, 1)) today = t;
    }
    const r = await db.prepare("SELECT box FROM cards WHERE user_id = ? AND card_id = ?").bind(uid, d.card_id).first();
    const box = d.correct === true ? Math.min(5, (r ? r.box : 1) + 1) : 1;
    const due = addDays(today, 2 ** (box - 1));
    await cardStmt(db, uid, d.card_id, box, due).run();
    return json({ box, due });
  }

  if (seg[0] === "export" && method === "GET") {
    const profiles = await listProfiles(db, uid);
    const journal = {};
    for (const p of profiles) journal[p.id] = await listEntries(db, p.id);
    return json({ exported_at: nowIso(), format: "vedic-jyotish-app/1", profiles, journal,
      progress: await progressMap(db, uid), cards: await cardsMap(db, uid), settings: {} }, 200,
      { "Content-Disposition": "attachment; filename=spark-vedic-export.json" });
  }

  if (seg[0] === "import" && method === "POST") return json(await importAll(db, uid, await readJson(req, MAX_IMPORT)), 201);

  if (seg[0] === "delete-all" && method === "POST") {
    const d = await readJson(req);
    if (d.confirm !== "DELETE") throw bad("Type DELETE to confirm");
    await db.batch(userDataDeletes(db, uid));
    return json({ ok: true });
  }

  throw new HttpError(404, "Not found");
}

export async function onRequest({ request, env }) {
  try {
    return await route(request, env);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("unhandled API error", e && e.name);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
