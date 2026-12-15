// Chart state: functional roles per Lagna and the dasha + double-transit synthesis. Run: node --test tests-js/
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import api from "../web/static/js/local/index.js";
import { functional_role } from "../web/static/js/local/engine/chart_state.js";

const state = JSON.parse(fs.readFileSync(new URL("./golden/state.json", import.meta.url), "utf8"));
const byId = new Map(state.profiles.map((p) => [p.id, p]));
const ctx = { getProfile: async (id) => byId.get(id) ?? null, getProgress: async () => state.progress,
  getCards: async () => state.cards };

test("functional roles follow the standard Parashari lagna tables", () => {
  const role = (p, sign) => functional_role(p, sign).role;
  assert.equal(role("Mars", 3), "yogakaraka"); // Cancer
  assert.equal(role("Mars", 4), "yogakaraka"); // Leo
  assert.equal(role("Saturn", 1), "yogakaraka"); // Taurus
  assert.equal(role("Saturn", 6), "yogakaraka"); // Libra
  assert.equal(role("Venus", 9), "yogakaraka"); // Capricorn
  assert.equal(role("Venus", 10), "yogakaraka"); // Aquarius
  assert.equal(role("Saturn", 0), "malefic"); // Aries: 10th and 11th
  assert.equal(role("Jupiter", 2), "neutral"); // Gemini: kendradhipati
  assert.equal(role("Jupiter", 0), "benefic"); // Aries: 9th and 12th
  assert.equal(functional_role("Rahu", 0), null);
});

test("synthesis gives one resolved state and tone per area", async () => {
  await api.handle("GET", "/api/meta", null, ctx);
  for (const p of state.profiles) {
    const r = await api.handle("GET", `/api/profiles/${p.id}/synthesis?date=2026-11-28`, null, ctx);
    const S = r.body ?? r;
    assert.ok(S.areas.length >= 5);
    for (const a of S.areas) {
      assert.ok(["in focus", "building", "stirring", "quiet"].includes(a.state));
      assert.ok(["supported", "mixed", "effort", "background"].includes(a.tone));
      assert.ok(["strong", "strong with effort", "mixed", "slow to build"].includes(a.promise.signal));
      const dLinked = a.dasha.some((d) => d.via.length > 0);
      assert.equal(a.state === "in focus" || a.state === "building", dLinked);
      assert.equal(a.state === "in focus" || a.state === "stirring", a.double_transit.length > 0);
      assert.ok(a.text.length > 20);
    }
  }
});
