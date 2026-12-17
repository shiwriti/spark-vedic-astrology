// Kundali matching: fixed tables and hand-checked Ashtakoota totals. Run: node --test tests-js/
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import api from "../web/static/js/local/index.js";
import { YONI_PTS, ashtakoota } from "../web/static/js/local/engine/matching.js";

const state = JSON.parse(fs.readFileSync(new URL("./golden/state.json", import.meta.url), "utf8"));
const GENDER = { 1: "female", 3: "female", 4: "male" };
const byId = new Map(state.profiles.map((p) => [p.id, { ...p, gender: GENDER[p.id] ?? null }]));
const ctx = { getProfile: async (id) => byId.get(id) ?? null, getProgress: async () => state.progress,
  getCards: async () => state.cards };

const moonAt = (lon) => ({ planets: [{ name: "Moon", lon, sign: Math.floor(lon / 30), pada: Math.floor((lon % (360 / 27)) / (360 / 108)) + 1, speed: 13 }] });
const scores = (r) => Object.fromEntries(r.rows.map((x) => [x.id, x.score]));

test("yoni table is symmetric", () => {
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) assert.equal(YONI_PTS[i][j], YONI_PTS[j][i]);
});

test("ashtakoota: hand-checked pairs", () => {
  // Bride Ashwini, groom Bharani (both Aries)
  let r = ashtakoota(moonAt(5), moonAt(18));
  assert.deepEqual(scores(r), { varna: 1, vashya: 2, tara: 3, yoni: 2, maitri: 5, gana: 5, bhakoot: 7, nadi: 8 });
  assert.equal(r.total, 33);
  // Bride Rohini (Taurus), groom Jyeshtha (Scorpio)
  r = ashtakoota(moonAt(45), moonAt(230));
  assert.deepEqual(scores(r), { varna: 1, vashya: 1, tara: 1.5, yoni: 2, maitri: 3, gana: 0, bhakoot: 7, nadi: 8 });
  assert.equal(r.total, 23.5);
  // Same nakshatra, different pada: Nadi dosha with a cancellation note, score unchanged
  r = ashtakoota(moonAt(1), moonAt(12));
  assert.equal(scores(r).nadi, 0);
  assert.ok(r.notes.some((n) => n.koota === "nadi"));
});

test("match route on golden profiles", async () => {
  await api.handle("GET", "/api/meta", null, ctx);
  const r = await api.handle("GET", "/api/match?a=1&b=4", null, ctx);
  const M = r.body ?? r;
  assert.equal(M.ashtakoota.rows.length, 8);
  assert.equal(M.ashtakoota.total, M.ashtakoota.rows.reduce((s, x) => s + x.score, 0));
  assert.ok(M.ashtakoota.total >= 0 && M.ashtakoota.total <= 36);
  assert.equal(M.certainty.bride.nakshatra_may_change, false);
  const u = await api.handle("GET", "/api/match?a=3&b=4", null, ctx);
  assert.equal((u.body ?? u).certainty.bride.hours, 12);
  assert.equal((u.body ?? u).mangal.bride.lagna_used, false);
  await assert.rejects(api.handle("GET", "/api/match?a=1&b=1", null, ctx), /different/);
  await assert.rejects(api.handle("GET", "/api/match?a=3&b=1", null, ctx), /female profile as bride/);
  await assert.rejects(api.handle("GET", "/api/match?a=4&b=1", null, ctx), /female profile as bride/);
  await assert.rejects(api.handle("GET", "/api/match?a=2&b=4", null, ctx), /female profile as bride/);
});
