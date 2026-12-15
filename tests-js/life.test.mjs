// Life River: deterministic whole-life windows for the golden Hyderabad profile. Run: node --test tests-js/
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import api from "../web/static/js/local/index.js";

const state = JSON.parse(fs.readFileSync(new URL("./golden/state.json", import.meta.url), "utf8"));
const byId = new Map(state.profiles.map((p) => [p.id, p]));
const ctx = { getProfile: async (id) => byId.get(id) ?? null, getProgress: async () => state.progress,
  getCards: async () => state.cards };

test("life river: dashas, Sade Sati and returns", async () => {
  await api.handle("GET", "/api/meta", null, ctx);
  const r = await api.handle("GET", "/api/profiles/1/life", null, ctx);
  const L = r.body ?? r;
  assert.equal(L.birth, "1983-04-24");
  assert.equal(L.mahadashas[0].lord, "Venus");
  assert.ok(L.mahadashas[0].partial);
  for (let i = 1; i < L.mahadashas.length; i++) assert.equal(L.mahadashas[i].start, L.mahadashas[i - 1].end);
  const ym = (d) => d.slice(0, 7);
  assert.deepEqual(L.saturn.sade_sati.map((w) => [ym(w.start), ym(w.end)]),
    [["2004-09", "2012-08"], ["2034-07", "2041-09"], ["2063-08", "2070-11"]]);
  assert.deepEqual(L.saturn.returns.map((x) => x.date.slice(0, 4)), ["2011", "2041", "2070"]);
  assert.ok(L.jupiter.returns.every((x, i, a) => i === 0 || Math.abs(x.age - a[i - 1].age - 11.86) < 1));
  for (const a of L.areas) assert.ok(L.readings.by_lord.Jupiter.some((x) => x.area === a.id));
});
