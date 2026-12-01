/* Spark Vedic Astrology — storage + auth API (Cloudflare Pages Functions, D1/SQLite).
 *
 * All astrology calculations run in the browser (web/static/js/local). This API only stores
 * profiles, journal, learning progress and flashcard state for a single owner, behind a password.
 *
 * Security:
 *  - Password: scrypt (N=2^15, r=8, p=1, 16-byte salt) is computed in the browser (the free Workers
 *    plan allows only 10 ms CPU per request). The server stores only SHA-256 of the scrypt output, so a
 *    leaked database still requires a full scrypt per guess. Failed sign-ins are throttled per client.
 *  - Sessions: random 256-bit token in a __Host- cookie (HttpOnly, Secure, SameSite=Strict); the DB keeps
 *    only its SHA-256. Changing the password rotates a credential version that signs out other sessions.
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
const PROFILE_FIELDS = ["name", "birth_date", "birth_time", "time_accuracy", "uncertainty_minutes", "place",
  "lat", "lon", "tz_name", "manual_offset", "settings", "notes"];

const profileRow = r => (r ? { ...r, settings: JSON.parse(r.settings) } : null);
const getAuth = async (db, key) => (await db.prepare("SELECT value FROM auth WHERE key = ?").bind(key).first("value")) ?? null;
const setAuthStmt = (db, key, value) =>
  db.prepare("INSERT INTO auth (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, value);

async function listProfiles(db) {
  const { results } = await db.prepare("SELECT * FROM profiles ORDER BY name COLLATE NOCASE").all();
  return results.map(profileRow);
}
async function getProfile(db, pid) {
  const p = profileRow(await db.prepare("SELECT * FROM profiles WHERE id = ?").bind(pid).first());
  if (!p) throw new HttpError(404, "Not found");
  return p;
}
const profileVals = p => PROFILE_FIELDS.map(f => (f === "settings" ? JSON.stringify(p.settings) : p[f]));
const insertProfileStmt = (db, p, created = nowIso()) =>
  db.prepare(`INSERT INTO profiles (${PROFILE_FIELDS.join(", ")}, created_at, updated_at) VALUES (${PROFILE_FIELDS.map(() => "?").join(", ")}, ?, ?)`)
    .bind(...profileVals(p), created, nowIso());
const insertEntryStmt = (db, pid, e, created = nowIso()) =>
  db.prepare("INSERT INTO journal (profile_id, created_at, title, prediction, basis, source, window_start, window_end, chart_snapshot) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(pid, created, e.title, e.prediction, e.basis, e.source, e.window_start, e.window_end, JSON.stringify(e.chart_snapshot));
const insertOutcomeStmt = (db, jid, verdict, note, created = nowIso()) =>
  db.prepare("INSERT INTO outcomes (journal_id, created_at, verdict, note) VALUES (?,?,?,?)").bind(jid, created, verdict, note);
const progressStmt = (db, lid, score, total, at = nowIso()) =>
  db.prepare("INSERT INTO progress (lesson_id, completed_at, quiz_score, quiz_total) VALUES (?,?,?,?) ON CONFLICT(lesson_id) DO UPDATE SET " +
    "completed_at = excluded.completed_at, quiz_score = COALESCE(excluded.quiz_score, quiz_score), quiz_total = COALESCE(excluded.quiz_total, quiz_total)")
    .bind(lid, at, score, total);
const cardStmt = (db, cid, box, due) =>
  db.prepare("INSERT INTO cards (card_id, box, due) VALUES (?,?,?) ON CONFLICT(card_id) DO UPDATE SET box = excluded.box, due = excluded.due").bind(cid, box, due);

async function listEntries(db, pid) {
  const { results } = await db.prepare("SELECT * FROM journal WHERE profile_id = ? ORDER BY created_at DESC, id DESC").bind(pid).all();
  if (!results.length) return [];
  const { results: outs } = await db.prepare(
    "SELECT o.* FROM outcomes o JOIN journal j ON j.id = o.journal_id WHERE j.profile_id = ? ORDER BY o.id").bind(pid).all();
  return results.map(r => ({ ...r, chart_snapshot: JSON.parse(r.chart_snapshot), outcomes: outs.filter(o => o.journal_id === r.id) }));
}
async function progressMap(db) {
  const { results } = await db.prepare("SELECT * FROM progress").all();
  return Object.fromEntries(results.map(r => [r.lesson_id, r]));
}
async function cardsMap(db) {
  const { results } = await db.prepare("SELECT * FROM cards").all();
  return Object.fromEntries(results.map(r => [r.card_id, r]));
}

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
  const s = await db.prepare("SELECT * FROM sessions WHERE token_hash = ?").bind(hex(await sha256(token))).first();
  if (!s || s.expires_at < nowS()) return null;
  const version = await getAuth(db, "version");
  return version && s.version === version ? s : null;
}

async function startSession(db, persistent) {
  const token = randomB64url(32), csrf = randomB64url(32);
  const version = await getAuth(db, "version");
  const ttl = persistent ? PERSIST_S : SHORT_S;
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(nowS()),
    db.prepare("INSERT INTO sessions (token_hash, csrf, version, persistent, expires_at) VALUES (?,?,?,?,?)")
      .bind(hex(await sha256(token)), csrf, version, persistent ? 1 : 0, nowS() + ttl),
  ]);
  return { csrf, cookie: setCookie(token, persistent ? ttl : null) };
}

// ------------------------------------------------------------------- auth --
function parseStored(stored) {
  const parts = (stored || "").split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt-c") return null;
  return { N: +parts[1], r: +parts[2], p: +parts[3], salt: parts[4], verifier: unb64(parts[5]) };
}

async function checkProof(db, proofB64) {
  const st = parseStored(await getAuth(db, "password"));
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
async function importAll(db, data) {
  if (!data || data.format !== "vedic-jyotish-app/1" || !Array.isArray(data.profiles)) throw bad("Not a Spark Vedic Astrology export file");
  if (data.profiles.length > 500) throw bad("Too many profiles in file");
  let profiles = 0, entries = 0;
  for (const raw of data.profiles) {
    const p = validateProfile(raw);
    const created = typeof raw.created_at === "string" && /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(raw.created_at) ? raw.created_at : nowIso();
    const res = await insertProfileStmt(db, p, created).run();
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
    if (LESSONS.has(lid) && r && typeof r === "object") stmts.push(progressStmt(db, lid, optInt(r.quiz_score), optInt(r.quiz_total)));
  }
  for (const [cid, r] of Object.entries(data.cards || {})) {
    if (CARDS.has(cid) && r && Number.isInteger(r.box) && r.box >= 1 && r.box <= 5) {
      let due; try { due = isoDate(r.due); } catch { due = utcToday(); }
      stmts.push(cardStmt(db, cid, r.box, due));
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
      const hasPw = !!(await getAuth(db, "password"));
      return json({ authenticated: !!s, setup_needed: !hasPw, setup_allowed: false, csrf: s ? s.csrf : null });
    }
    if (method === "GET" && action === "params") {
      const st = parseStored(await getAuth(db, "password"));
      if (!st) throw new HttpError(409, "No password has been set yet.");
      return json({ algo: "scrypt", N: st.N, r: st.r, p: st.p, salt: st.salt });
    }
    if (method === "POST" && action === "login") {
      const client = req.headers.get("CF-Connecting-IP") || "local";
      if (await throttled(db, client)) return json({ error: "Too many failed attempts. Try again in 15 minutes." }, 429);
      const d = await readJson(req);
      if (!(await checkProof(db, d.proof))) {
        await recordFail(db, client);
        console.warn("failed sign-in attempt");
        return json({ error: "Incorrect password." }, 401);
      }
      await db.prepare("DELETE FROM login_fails WHERE client = ?").bind(client).run();
      const { csrf, cookie } = await startSession(db, d.remember === true);
      return json({ ok: true, csrf }, 200, { "Set-Cookie": cookie });
    }
    if (method === "POST" && action === "logout") {
      const token = cookieValue(req, COOKIE);
      if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hex(await sha256(token))).run();
      return json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
    }
    if (action === "setup") throw new HttpError(403, "Set the password with: npm run set-password:remote");
  }

  // ---- everything below requires a session (+ CSRF for writes)
  const session = await loadSession(req, db);
  if (!session) return json({ error: "Please sign in." }, 401);
  if (method !== "GET" && method !== "HEAD") {
    const tok = enc.encode(req.headers.get("X-CSRF-Token") || "");
    if (!sameBytes(tok, enc.encode(session.csrf))) throw new HttpError(403, "Forbidden");
  }

  if (seg[0] === "auth" && seg[1] === "password" && method === "POST") {
    const d = await readJson(req);
    if (!(await checkProof(db, d.current_proof))) throw bad("Current password is incorrect.");
    const c = newCredential(d.new);
    const stored = `scrypt-c$${KDF.N}$${KDF.r}$${KDF.p}$${c.salt}$${b64(await sha256(c.proof))}`;
    await db.batch([setAuthStmt(db, "password", stored), setAuthStmt(db, "version", randomB64url(16)),
      db.prepare("DELETE FROM sessions")]);
    const { csrf, cookie } = await startSession(db, session.persistent === 1);
    return json({ ok: true, csrf }, 200, { "Set-Cookie": cookie });
  }

  if (seg[0] === "profiles") {
    if (seg.length === 1) {
      if (method === "GET") return json({ profiles: await listProfiles(db) });
      if (method === "POST") {
        const p = validateProfile(await readJson(req));
        const r = await insertProfileStmt(db, p).run();
        return json({ id: r.meta.last_row_id }, 201);
      }
    }
    const pid = idParam(seg[1] || "");
    if (seg.length === 2) {
      if (method === "GET") return json(await getProfile(db, pid));
      if (method === "PUT") {
        await getProfile(db, pid);
        const p = validateProfile(await readJson(req));
        await db.prepare(`UPDATE profiles SET ${PROFILE_FIELDS.map(f => `${f} = ?`).join(", ")}, updated_at = ? WHERE id = ?`)
          .bind(...profileVals(p), nowIso(), pid).run();
        return json({ id: pid });
      }
      if (method === "DELETE") {
        await getProfile(db, pid);
        await db.prepare("DELETE FROM profiles WHERE id = ?").bind(pid).run();
        return json({ ok: true });
      }
    }
    if (seg.length === 3 && seg[2] === "journal") {
      await getProfile(db, pid);
      if (method === "GET") return json({ entries: await listEntries(db, pid) });
      if (method === "POST") {
        const r = await insertEntryStmt(db, pid, validateEntry(await readJson(req))).run();
        return json({ id: r.meta.last_row_id }, 201);
      }
    }
  }

  if (seg[0] === "journal" && seg.length >= 2) {
    const jid = idParam(seg[1]);
    const exists = await db.prepare("SELECT id FROM journal WHERE id = ?").bind(jid).first();
    if (!exists) throw new HttpError(404, "Not found");
    if (seg.length === 3 && seg[2] === "outcomes" && method === "POST") {
      const d = await readJson(req);
      if (!VERDICTS.has(d.verdict)) throw bad("Unknown verdict");
      const r = await insertOutcomeStmt(db, jid, d.verdict, text(d.note, 4000, "Note", false)).run();
      return json({ id: r.meta.last_row_id }, 201);
    }
    if (seg.length === 2 && method === "DELETE") {
      await db.prepare("DELETE FROM journal WHERE id = ?").bind(jid).run();
      return json({ ok: true });
    }
  }

  if (seg[0] === "progress" && seg.length === 1) {
    if (method === "GET") return json({ progress: await progressMap(db) });
    if (method === "POST") {
      const d = await readJson(req);
      if (!LESSONS.has(d.lesson_id)) throw bad("Unknown lesson");
      await progressStmt(db, d.lesson_id, optInt(d.score), optInt(d.total)).run();
      return json({ ok: true });
    }
  }

  if (seg[0] === "cards" && seg.length === 1 && method === "GET") return json({ cards: await cardsMap(db) });

  if (seg[0] === "flashcards" && seg[1] === "review" && method === "POST") {
    const d = await readJson(req);
    if (!CARDS.has(d.card_id)) throw bad("Unknown card");
    // Leitner boxes 1-5; intervals 1, 2, 4, 8, 16 days. The client's local date is accepted within ±1 day of UTC.
    let today = utcToday();
    if (typeof d.today === "string") {
      const t = isoDate(d.today);
      if (t >= addDays(today, -1) && t <= addDays(today, 1)) today = t;
    }
    const r = await db.prepare("SELECT box FROM cards WHERE card_id = ?").bind(d.card_id).first();
    const box = d.correct === true ? Math.min(5, (r ? r.box : 1) + 1) : 1;
    const due = addDays(today, 2 ** (box - 1));
    await cardStmt(db, d.card_id, box, due).run();
    return json({ box, due });
  }

  if (seg[0] === "export" && method === "GET") {
    const profiles = await listProfiles(db);
    const journal = {};
    for (const p of profiles) journal[p.id] = await listEntries(db, p.id);
    return json({ exported_at: nowIso(), format: "vedic-jyotish-app/1", profiles, journal,
      progress: await progressMap(db), cards: await cardsMap(db), settings: {} }, 200,
      { "Content-Disposition": "attachment; filename=spark-vedic-export.json" });
  }

  if (seg[0] === "import" && method === "POST") return json(await importAll(db, await readJson(req, MAX_IMPORT)), 201);

  if (seg[0] === "delete-all" && method === "POST") {
    const d = await readJson(req);
    if (d.confirm !== "DELETE") throw bad("Type DELETE to confirm");
    await db.batch(["outcomes", "journal", "profiles", "progress", "cards"].map(t => db.prepare(`DELETE FROM ${t}`)));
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
