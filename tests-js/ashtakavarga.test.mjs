import test from "node:test";
import assert from "node:assert/strict";
import { ashtakavarga } from "../web/static/js/local/engine/ashtakavarga.js";

const TOTALS = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };

test("ashtakavarga: fixed BAV totals and SAV 337 for any placement", () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = {};
    ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Lagna"].forEach((p, i) => (s[p] = (seed * (i + 3) + i * 5) % 12));
    const { bav, sav } = ashtakavarga(s);
    for (const [p, n] of Object.entries(TOTALS)) assert.equal(bav[p].reduce((a, b) => a + b, 0), n, p);
    assert.equal(sav.reduce((a, b) => a + b, 0), 337);
    for (const p of Object.keys(bav)) assert.ok(bav[p].every((v) => v >= 0 && v <= 8));
  }
});

test("ashtakavarga: all bodies in Aries gives Sun's BAV in Aries from each contributor's house-1 rule", () => {
  const s = Object.fromEntries(["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Lagna"].map((p) => [p, 0]));
  const { bav } = ashtakavarga(s);
  // House 1 appears in Sun's table for Sun, Mars and Saturn only.
  assert.equal(bav.Sun[0], 3);
  // House 11 appears for every contributor of the Sun table except Venus.
  assert.equal(bav.Sun[10], 7);
});
