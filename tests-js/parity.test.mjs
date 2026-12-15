// Parity of the browser compute API (web/static/js/local) with the Flask reference, using goldens from
// scripts/make_golden.py. Run: node --test tests-js/
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import api from "../web/static/js/local/index.js";

const G = (n) => JSON.parse(fs.readFileSync(new URL(`./golden/${n}.json`, import.meta.url), "utf8"));
const state = G("state");
const byId = new Map(state.profiles.map((p) => [p.id, p]));
const ctx = { getProfile: async (id) => byId.get(id) ?? null, getProgress: async () => state.progress,
  getCards: async () => state.cards };
const TOL = 1e-6;

// Documented, intentional difference: the ephemeris label names the WASM build and the actual DE441 data files
// (ephe/*.se1 headers say DE441; the Python label still says DE431).
const EXCEPTIONS = [
  { key: /(^|\.)engine\.ephemeris$/, expect: (py, js) =>
    py === "Swiss Ephemeris data files (DE431-based, 1800–2399 CE)" &&
    js === "Swiss Ephemeris 2.10.03 data files (WASM build, DE441-based, 1800–2399 CE)" },
];

function diff(a, b, path, out, ex) {
  if (out.length > 20) return;
  const e = ex.find((x) => x.key.test(path));
  if (e) { if (!e.expect(a, b)) out.push(`${path}: exception check failed py=${JSON.stringify(a)} js=${JSON.stringify(b)}`); return; }
  if (typeof a === "number" && typeof b === "number") {
    if (!(Math.abs(a - b) <= TOL)) out.push(`${path}: py=${a} js=${b}`);
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push(`${path}: length py=${a.length} js=${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${path}[${i}]`, out, ex);
    return;
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    for (const k of ka) if (!(k in b)) out.push(`${path}.${k}: missing in js`);
    for (const k of kb) if (!(k in a)) out.push(`${path}.${k}: extra in js`);
    for (const k of ka) if (k in b) diff(a[k], b[k], path ? `${path}.${k}` : k, out, ex);
    return;
  }
  if (a !== b) out.push(`${path}: py=${JSON.stringify(a)?.slice(0, 300)} js=${JSON.stringify(b)?.slice(0, 300)}`);
}

async function run(c) {
  try {
    return { status: 200, resp: await api.handle(c.m, c.path, c.body ?? null, ctx) };
  } catch (e) {
    if (!(e instanceof api.ApiError)) throw e;
    return { status: e.status, resp: { error: e.message } };
  }
}

function stripToday(r) {
  const today = r.today;
  return { ...r, today: "<today>", cards: r.cards.map((c) => (c.due === today ? { ...c, due: "<today>" } : c)) };
}

for (const group of ["charts", "interpret", "timeline", "practice", "lessons", "misc"]) {
  test(`parity: ${group}`, async () => {
    const fails = [];
    let n = 0;
    for (const c of G(group)) {
      n++;
      let { status, resp } = await run(c);
      let want = c.resp;
      if (c.path.startsWith("/api/flashcards") && status === 200) { resp = stripToday(resp); want = stripToday(want); }
      // Clock-dependent: now_local is the wall time at golden generation; check format only.
      if (c.path.startsWith("/api/panchang") && status === 200 && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(resp.now_local)) {
        resp = { ...resp, now_local: "<now>" }; want = { ...want, now_local: "<now>" };
      }
      // Non-integer seed => Python random.Random(None) (OS entropy): compare shape only.
      if (/\/practice\?/.test(c.path) && c.m === "GET" && status === 200 && !/[?&]seed=-?\d+(&|$)/.test(c.path)) {
        const ok = resp.house >= 1 && resp.house <= 12 && resp.id === `house-lord-${resp.house}`;
        resp = { keys: Object.keys(resp), ok }; want = { keys: Object.keys(want), ok: true };
      }
      // row.insight is a JS-only enrichment (interpret/insight.js) with no Python counterpart.
      if (c.path.includes("/timeline") && status === 200 && Array.isArray(resp.rows))
        resp = { ...resp, rows: resp.rows.map(({ insight, ...x }) => x) };
      const out = [];
      if (status !== c.status) out.push(`status py=${c.status} js=${status}`);
      if (c.status !== 201 && (c.status === 200 || status === c.status)) {
        diff(want, resp, "", out, EXCEPTIONS);
      }
      if (out.length) fails.push(`${c.m} ${c.path} ${c.body ? JSON.stringify(c.body).slice(0, 80) : ""}\n    ${out.slice(0, 8).join("\n    ")}`);
    }
    if (fails.length) console.log(`[${group}] ${fails.length}/${n} mismatching\n` + fails.slice(0, 40).join("\n"));
    assert.equal(fails.length, 0, `${fails.length} of ${n} ${group} cases differ`);
  });
}

test("parity: validateProfile", () => {
  const fails = [];
  for (const v of G("validate")) {
    let got;
    try { got = { ok: api.validateProfile(v.body) }; } catch (e) {
      if (!(e instanceof api.ApiError)) throw e;
      got = e.status === 500 ? { error500: true } : { error: e.message };
    }
    const want = v.error500 ? { error500: true } : (v.ok ? { ok: v.ok } : { error: v.error });
    const out = [];
    diff(want, got, "", out, EXCEPTIONS);
    if (out.length) fails.push(`${JSON.stringify(v.body).slice(0, 120)}: ${out.join("; ")}`);
  }
  if (fails.length) console.log(fails.join("\n"));
  assert.equal(fails.length, 0);
});

test("parity: chartSnapshot", async () => {
  const fails = [];
  for (const s of G("snapshots")) {
    const out = [];
    diff(s.snapshot, await api.chartSnapshot(s.profile, s.date), "", out, EXCEPTIONS);
    if (out.length) fails.push(`${s.profile.name} ${s.date}: ${out.slice(0, 5).join("; ")}`);
  }
  if (fails.length) console.log(fails.join("\n"));
  assert.equal(fails.length, 0);
});
