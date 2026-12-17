// In-browser implementation of the compute endpoints of app/server.py. handle() returns the same JSON-able
// object Flask would, or undefined when the route is served by the backend (storage, auth).
import { BirthData, compute_chart } from "./engine/chart.js";
import * as E from "./engine/ephemeris.js";
import { PLANETS, SIGNS } from "./engine/constants.js";
import { daily_panchang } from "./engine/daily.js";
import { analyse } from "./engine/sensitivity.js";
import { loadTz, utc_to_wall, valid_tz } from "./engine/timeutil.js";
import * as T from "./engine/transits.js";
import * as AV from "./engine/ashtakavarga.js";
import { lalKitab, lalKitabYear, PRINCIPLES } from "./engine/lal_kitab.js";
import { VARSH_MAX, yearOfLife } from "./engine/lal_kitab_varsh.js";
import { AREAS, life_river } from "./engine/life.js";
import * as CS from "./engine/chart_state.js";
import { matchCharts } from "./engine/matching.js";
import * as geo from "./geo.js";
import * as kb from "./interpret/kb.js";
import * as rules from "./interpret/rules.js";
import * as tutor from "./interpret/tutor.js";
import * as LE from "./learn/engine.js";
import { ApiError, LRU, badInput, dtMs, dtParts, fmtDate, isoDate, isoformat, notFound, nowUtcMs, parseIsoDate,
  pyFloat, pyIntArg, pySlice, pyStr, pyStrip, pyLen, sortKeysDeep, truthy } from "./util.js";

export { ApiError };

// ---- validation helpers (server.py _date/_time/_float/_text)
function _date(s, field = "date") {
  const d = parseIsoDate(pyStr(s));
  if (!d) throw badInput(`Invalid ${field}`);
  return d;
}

function _time(s) {
  const t = pyStr(truthy(s) ? s : "");
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)) throw badInput("Birth time must be HH:MM (24-hour)");
  return { h: +t.slice(0, 2), mi: +t.slice(3, 5) };
}

function _float(v, lo, hi, field) {
  const f = pyFloat(v);
  if (f === undefined) throw badInput(`Invalid ${field}`);
  if (!(lo <= f && f <= hi)) throw badInput(`${field} out of range`);
  return f;
}

function _text(v, maxlen, field, required = true) {
  v = typeof v === "string" ? pyStrip(v) : "";
  if (required && !v) throw badInput(`${field} is required`);
  if (pyLen(v) > maxlen) throw badInput(`${field} is too long`);
  return v;
}

const isDict = (d) => d !== null && typeof d === "object" && !Array.isArray(d);
const pyError = () => new ApiError(500, "Something went wrong. Please try again.");
const hhmm = (t) => `${String(t.h).padStart(2, "0")}:${String(t.mi).padStart(2, "0")}`;

function settingsFrom(d) {
  if (truthy(d) && !isDict(d)) throw pyError();
  try {
    return E.Settings.from_dict(d || {});
  } catch (e) {
    if (e.pyValueError) throw badInput(e.message);
    throw e;
  }
}

export function validateProfile(d) {
  if (!isDict(d)) throw badInput("Invalid body");
  const get = (k) => (Object.hasOwn(d, k) ? d[k] : null);
  const acc = get("time_accuracy");
  if (!["exact", "approximate", "unknown"].includes(acc)) throw badInput("time_accuracy must be exact, approximate or unknown");
  const tz = get("tz_name");
  if (typeof tz !== "string" || !valid_tz(tz)) throw badInput("Unknown time zone");
  const mo = get("manual_offset");
  const out = {
    name: _text(get("name"), 80, "Name"),
    birth_date: isoDate(_date(get("birth_date"), "birth date")),
    birth_time: acc === "unknown" ? null : hhmm(_time(get("birth_time"))),
    time_accuracy: acc,
    uncertainty_minutes: acc === "approximate"
      ? Math.trunc(_float(truthy(get("uncertainty_minutes")) ? get("uncertainty_minutes") : 0, 0, 720, "uncertainty")) : 0,
    place: _text(get("place"), 160, "Birthplace"),
    lat: _float(get("lat"), -90, 90, "latitude"), lon: _float(get("lon"), -180, 180, "longitude"),
    tz_name: tz,
    manual_offset: mo === null || mo === "" ? null : _float(mo, -14, 14, "UTC offset"),
    notes: _text(get("notes"), 2000, "Notes", false),
  };
  out.settings = settingsFrom(get("settings")).to_dict();
  if (acc === "approximate" && out.uncertainty_minutes < 1)
    throw badInput("Give an uncertainty window (minutes) for an approximate time");
  _birth(out).validate();
  return out;
}

function _birth(p) {
  const [y, m, d] = p.birth_date.split("-").map(Number);
  return new BirthData({ date: { y, m, d }, time: p.birth_time ? _time(p.birth_time) : null,
    time_accuracy: p.time_accuracy, uncertainty_minutes: p.uncertainty_minutes || 0, lat: p.lat, lon: p.lon,
    tz_name: p.tz_name, manual_offset: p.manual_offset });
}

function _when(args) {
  const d = args.get("date");
  if (!d) return nowUtcMs();
  const x = _date(d);
  return dtMs(x.y, x.m, x.d, 12, 0);
}

// Label for the transit date. With no explicit date, use the viewer's local calendar day, not UTC.
function _label(args, when) {
  if (args.get("date")) return fmtDate(when);
  const d = new Date(when), z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

// ---- caches (lru_cache(64) for charts, (32) for sensitivity)
const CORE = ["birth_date", "birth_time", "lat", "lon", "manual_offset", "time_accuracy", "tz_name", "uncertainty_minutes"];
const _key = (p) => JSON.stringify([p.id, CORE.map((k) => [k, p[k]]),
  Object.keys(p.settings).sort().map((k) => [k, p.settings[k]])]);
const chartCache = new LRU(64), sensCache = new LRU(32), lifeCache = new LRU(8);

function chart_for(p, when) {
  const k = `${_key(p)}|${isoformat(when)}`;
  let c = chartCache.get(k);
  if (c === undefined) {
    c = compute_chart(_birth(p), settingsFrom(p.settings), when);
    chartCache.set(k, c);
  }
  return c;
}

function sens_for(p) {
  const k = _key(p);
  let s = sensCache.get(k);
  if (s === undefined) {
    s = analyse(_birth(p), settingsFrom(p.settings));
    sensCache.set(k, s);
  }
  return s;
}

function transit_rows(chart, when) {
  const s = E.Settings.from_dict(chart.settings);
  const tp = T.transit_positions(when, s);
  const moon = chart.planets.find((x) => x.name === "Moon");
  const rows = T.overlay(tp, chart.lagna.sign, moon.sign, Object.fromEntries(chart.planets.map((x) => [x.name, x.lon])), s,
    chart.lagna.reliable);
  return [rows, T.sade_sati(tp.Saturn.sign, moon.sign), tp];
}

function default_ref(chart, args) {
  const r = args.get("ref");
  if (r === "lagna" || r === "moon") return r === "moon" || chart.lagna.reliable ? r : "moon";
  return chart.lagna.reliable ? "lagna" : "moon";
}

async function profile_or_404(ctx, pid) {
  const p = await ctx.getProfile(pid);
  if (!p) throw notFound();
  return p;
}

export async function chartSnapshot(profile, dateStr) {
  await ready();
  const c = chart_for(profile, _when(new URLSearchParams(dateStr ? { date: dateStr } : {})));
  return { engine: c.engine, settings: c.settings, dasha_current: c.dasha.current, as_of: c.dasha.as_of };
}

let readyP = null;
const ready = () => (readyP = readyP || Promise.all([kb.load(), loadTz(), LE.lessons()]).catch((e) => {
  readyP = null;
  throw e;
}));

const localToday = () => {
  const t = new Date();
  return isoDate({ y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() });
};

// ---- routes
const PROFILE_GET = { chart: 1, sensitivity: 1, transits: 1, interpret: 1, timeline: 1, practice: 1, life: 1, ashtakavarga: 1, synthesis: 1, lalkitab: 1 };

async function profileRoute(sub, pid, method, args, body, ctx) {
  if (method === "POST" && sub === "tutor") {
    const d = isDict(body) ? body : {};
    const question = _text(d.question, 500, "Question");
    const mode = d.mode === "advanced" ? "advanced" : "beginner";
    const p = await profile_or_404(ctx, pid);
    const when = nowUtcMs();
    const c = chart_for(p, when);
    const [rows, sade] = transit_rows(c, when);
    let prog = {};
    try { prog = (await ctx.getProgress()) || {}; } catch { prog = {}; }
    const nextLessons = (await LE.lessons()).filter((l) => !(prog[l.id] && prog[l.id].completed_at));
    return tutor.answer({ question, chart: c, mode, ref: default_ref(c, new URLSearchParams()), when, rows, sade,
      sens: p.time_accuracy !== "exact" ? sens_for(p) : null, nextLessons });
  }
  if (method === "POST") {
    const d = truthy(body) ? body : {};
    if (!isDict(d)) throw pyError();
    const house = Math.trunc(_float(Object.hasOwn(d, "house") ? d.house : null, 1, 12, "house"));
    const p = await profile_or_404(ctx, pid);
    const c = chart_for(p, _when(args));
    return LE.practice_feedback(c, house, _text(Object.hasOwn(d, "answer") ? d.answer : null, 4000, "Answer"));
  }
  if (sub === "chart") {
    const when = _when(args);
    const c = chart_for(await profile_or_404(ctx, pid), when);
    const [rows, sade] = transit_rows(c, when);
    return { chart: c, transits: { date: _label(args, when), rows, sade_sati: sade } };
  }
  if (sub === "sensitivity") return sens_for(await profile_or_404(ctx, pid));
  if (sub === "ashtakavarga") return AV.forChart(chart_for(await profile_or_404(ctx, pid), _when(args)));
  if (sub === "transits") {
    const when = _when(args);
    const c = chart_for(await profile_or_404(ctx, pid), when);
    const [rows, sade, tp] = transit_rows(c, when);
    return { date: _label(args, when), rows, sade_sati: sade,
      bodies: Object.fromEntries(Object.entries(tp).map(([p, v]) => [p, v.sign])),
      method: "Sidereal positions at 12:00 UTC on the selected date (current time if no date). " +
        "Classical gochara table counted from the natal Moon. Vedha is not applied." };
  }
  if (sub === "interpret") {
    const theme = args.has("theme") ? args.get("theme") : "personality";
    if (!Object.hasOwn(rules.THEMES, theme)) throw badInput("Unknown theme");
    const when = _when(args);
    const p = await profile_or_404(ctx, pid);
    const c = chart_for(p, when);
    const sens = p.time_accuracy !== "exact" ? sens_for(p) : null;
    return rules.interpret(c, theme, default_ref(c, args), when, sens);
  }
  if (sub === "timeline") {
    const months = Math.trunc(_float(args.has("months") ? args.get("months") : 36, 1, 240, "months"));
    const when = _when(args);
    const c = chart_for(await profile_or_404(ctx, pid), when);
    const theme = args.get("theme");
    if (theme !== null && !Object.hasOwn(rules.THEMES, theme)) throw badInput("Unknown theme");
    const ref = default_ref(c, args);
    return { rows: rules.timeline(c, ref, when, months, theme, args.get("pd") === "1"), ref,
      note: "Dates are calculated. Theme tags are traditional associations, not forecasts of events." };
  }
  if (sub === "synthesis") {
    const when = _when(args);
    const lord = (k) => { const v = args.get(k); if (v !== null && !PLANETS.includes(v)) throw badInput(`Unknown ${k}`); return v; };
    const c = chart_for(await profile_or_404(ctx, pid), when);
    const cur = c.dasha.current;
    return CS.synthesis(c, AREAS, lord("md") || (cur.md ? cur.md.lord : null), lord("ad") || (cur.ad ? cur.ad.lord : null), when);
  }
  if (sub === "lalkitab") {
    const when = _when(args);
    const prof = await profile_or_404(ctx, pid);
    const c = chart_for(prof, when);
    const bu = Date.parse(c.time.utc.replace(" UTC", "Z").replace(" ", "T")), loc = new Date(bu + c.time.offset_hours * 3600e3);
    const opts = { weekday: loc.getUTCDay(), localHour: c.lagna.reliable ? loc.getUTCHours() + loc.getUTCMinutes() / 60 : undefined,
      gender: ["female", "male"].includes(prof.gender) ? prof.gender : undefined };
    if (args.has("year")) {
      const y = pyIntArg(args.get("year"));
      if (!(y >= 1 && y <= VARSH_MAX)) throw badInput(`year must be 1-${VARSH_MAX}`);
      return lalKitabYear(c, bu, Number(y), opts);
    }
    return { ...lalKitab(c, bu, when, opts), principles: PRINCIPLES, gender: opts.gender || null, varsh: { max: VARSH_MAX, current: Math.min(VARSH_MAX, yearOfLife(bu, when)) } };
  }
  if (sub === "life") {
    const p = await profile_or_404(ctx, pid);
    const now = nowUtcMs();
    const k = `${_key(p)}|${fmtDate(now)}`;
    let out = lifeCache.get(k);
    if (out === undefined) {
      const c = chart_for(p, now);
      const birthUtc = Date.parse(c.time.utc.replace(" UTC", "Z").replace(" ", "T"));
      out = life_river(c, settingsFrom(p.settings), birthUtc, now);
      lifeCache.set(k, out);
    }
    return out;
  }
  // practice (GET): Python evaluates profile_or_404 before _when here
  const p = await profile_or_404(ctx, pid);
  const c = chart_for(p, _when(args));
  const seed = args.has("seed") ? pyIntArg(args.get("seed")) : null;
  return LE.practice_prompt(c, seed);
}

async function route(method, pathname, args, body, ctx) {
  let m = /^\/api\/profiles\/(\d+)\/([a-z]+)$/.exec(pathname);
  if (m && ((method === "GET" && PROFILE_GET[m[2]]) || (method === "POST" && (m[2] === "practice" || m[2] === "tutor"))))
    return profileRoute(m[2], Number(m[1]), method, args, body, ctx);
  if (method !== "GET") return undefined;
  if (pathname === "/api/meta") {
    return { options: E.OPTIONS, defaults: new E.Settings().to_dict(),
      engine: { version: E.ENGINE_VERSION, ephemeris: E.ephemeris_source() },
      themes: Object.fromEntries(Object.entries(rules.THEMES).map(([k, v]) => [k, v.title])), planets: PLANETS, signs: SIGNS,
      ai: { available: false, model: null, base_url: null, consent: false },
      references: Object.values(kb.references()) };
  }
  if (pathname === "/api/match") {
    const a = Number(args.get("a")), g = Number(args.get("b"));
    if (!Number.isInteger(a) || !Number.isInteger(g) || a <= 0 || g <= 0) throw badInput("Pick two profiles");
    if (a === g) throw badInput("Pick two different profiles");
    const pa = await profile_or_404(ctx, a), pb = await profile_or_404(ctx, g);
    if (pa.gender !== "female" || pb.gender !== "male") throw badInput("Matching needs a female profile as bride and a male profile as groom");
    const when = _when(new URLSearchParams());
    const res = matchCharts(chart_for(pa, when), chart_for(pb, when), pa, pb);
    return { bride: { id: pa.id, name: pa.name, time_accuracy: pa.time_accuracy },
      groom: { id: pb.id, name: pb.name, time_accuracy: pb.time_accuracy }, ...res };
  }
  if (pathname === "/api/geo") return { results: await geo.search(_text(args.get("q"), 100, "query")) };
  if (pathname === "/api/tz") {
    const lat = _float(args.get("lat"), -90, 90, "latitude");
    const lon = _float(args.get("lon"), -180, 180, "longitude");
    return { tz: geo.timezone_at(lat, lon) };
  }
  if (pathname === "/api/panchang") {
    const tz = args.has("tz") ? args.get("tz") : "";
    if (!valid_tz(tz)) throw badInput("Unknown time zone");
    const lat = _float(args.get("lat"), -66, 66, "latitude");
    const lon = _float(args.get("lon"), -180, 180, "longitude");
    const d = args.get("date");
    let day;
    if (d) day = _date(d);
    else {
      const p = dtParts(utc_to_wall(tz, Date.now()));
      day = { y: p.year, m: p.month, d: p.day };
    }
    const iso = isoDate(day);
    if (!(iso >= "1800-01-02" && iso <= "2399-12-30")) throw badInput("date out of range");
    return daily_panchang(day, lat, lon, tz, null, nowUtcMs());
  }
  if (pathname === "/api/sky") {
    // Current sidereal positions (default settings: Lahiri, mean node) for the dashboard sky wheel.
    const utc = nowUtcMs();
    const tp = T.transit_positions(utc, new E.Settings());
    return { utc: new Date(utc).toISOString(), settings: "Lahiri ayanamsha · mean nodes · Swiss Ephemeris",
      planets: PLANETS.map((p) => ({ name: p, lon: tp[p].lon, sign: tp[p].sign, sign_name: tp[p].sign_name, deg: tp[p].deg,
        nakshatra: tp[p].nakshatra, pada: tp[p].pada, retro: tp[p].retro })) };
  }
  if (pathname === "/api/lessons") {
    const prog = (await ctx.getProgress()) || {};
    return { lessons: (await LE.lessons()).map((l) => ({ id: l.id, level: l.level, module: l.module, title: l.title,
      minutes: l.minutes, progress: Object.hasOwn(prog, l.id) ? prog[l.id] : null })) };
  }
  m = /^\/api\/lessons\/([^/]+)$/.exec(pathname);
  if (m) {
    let id;
    try { id = decodeURIComponent(m[1]); } catch { throw notFound(); }
    const l = (await LE.lessons()).find((x) => x.id === id);
    if (!l) throw notFound();
    const pidArg = args.has("profile") ? pyIntArg(args.get("profile")) : null;
    let c = null, cx = null;
    if (pidArg !== null && pidArg !== 0n) {
      const when = _when(args);
      c = chart_for(await profile_or_404(ctx, Number(pidArg)), when);
      const [rows, sade] = transit_rows(c, when);
      cx = LE.build_context(c, rows, sade);
    }
    return LE.render_lesson(l, c, cx);
  }
  if (pathname === "/api/glossary") return { results: kb.search_glossary(pySlice(args.get("q") ?? "", 80), 500) };
  if (pathname === "/api/explain") {
    const kind = args.get("kind") ?? "";
    const key = pySlice(args.get("key") ?? "", 60);
    if (!["planet", "sign", "house", "nakshatra", "term"].includes(kind)) throw badInput("Unknown kind");
    const r = kb.explain(kind, key);
    if (!r) throw notFound();
    return r;
  }
  if (pathname === "/api/flashcards") {
    const state = (await ctx.getCards()) || {};
    const today = localToday();
    let cards = kb.flashcards().map((c) => {
      const st = Object.hasOwn(state, c.id) ? state[c.id] : {};
      return { ...c, box: Object.hasOwn(st, "box") ? st.box : 1, due: Object.hasOwn(st, "due") ? st.due : today };
    });
    const deck = args.get("deck");
    if (deck) cards = cards.filter((c) => c.deck === deck);
    return { cards, decks: [...new Set(kb.flashcards().map((c) => c.deck))].sort(), today };
  }
  return undefined;
}

export async function handle(method, path, body, ctx) {
  const u = new URL(path, "http://local");
  if (!u.pathname.startsWith("/api/")) return undefined;
  method = String(method || "GET").toUpperCase();
  try {
    await ready();
    const out = await route(method, u.pathname, u.searchParams, body, ctx);
    return out === undefined ? undefined : sortKeysDeep(out);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e && e.pyValueError) throw badInput(String(e.message).length < 200 ? e.message : "Invalid input");
    console.error("local api error", e);
    throw pyError();
  }
}
