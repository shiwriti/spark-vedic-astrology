// Lal Kitab engine: fixed-sign chart, aspects, sleeping houses, debts and the 35-year cycle. Run: node --test tests-js/
import assert from "node:assert/strict";
import test from "node:test";
import { ageCycle, lalKitab } from "../web/static/js/local/engine/lal_kitab.js";

const mk = (houses) => ({ lagna: { reliable: true }, planets: Object.entries(houses).map(([name, house]) => ({ name, house })) });
const birth = Date.UTC(1984, 10, 19), at = (y, m, d) => Date.UTC(y, m - 1, d, 12);

test("lal kitab: houses, aspects, sleep and pairs", () => {
  const L = lalKitab(mk({ Sun: 1, Moon: 4, Mars: 7, Mercury: 12, Jupiter: 9, Venus: 10, Saturn: 6, Rahu: 3, Ketu: 9 }), birth, at(2026, 1, 1));
  const P = Object.fromEntries(L.planets.map((p) => [p.name, p]));
  assert.equal(P.Sun.lk_sign, "Aries");
  assert.equal(P.Sun.state, "exalted");
  assert.equal(P.Moon.state, "pucca");
  assert.equal(P.Jupiter.state, "pucca");
  assert.ok(L.aspects.some((a) => a.from === "Sun" && a.to === "Mars" && a.pct === 100));
  assert.ok(L.aspects.some((a) => a.from === "Moon" && a.to === "Venus" && a.pct === 100));
  assert.ok(L.aspects.some((a) => a.from === "Rahu" && a.to === "Jupiter" && a.pct === 50));
  assert.ok(!L.aspects.some((a) => a.from === "Mars" && a.to === "Sun"), "later houses do not look back");
  // Mercury in 12 also looks at 6 (Saturn), and Saturn in 6 also looks at 2 (empty).
  assert.ok(L.aspects.some((a) => a.from === "Mercury" && a.to === "Saturn" && a.special));
  assert.equal(P.Venus.asleep, true);
  assert.equal(P.Sun.asleep, false);
  const asleep = L.houses.filter((x) => x.asleep).map((x) => x.house);
  assert.deepEqual(asleep, [5, 8]);
  assert.equal(L.houses[4].waker, "Sun");
  assert.ok(L.pairs.some((x) => x.kind === "colliding" && x.from === "Saturn" && x.to === "Sun"), "Saturn has the Sun in its 8th");
  assert.deepEqual(L.kayam.map((k) => k.planet), ["Sun", "Moon", "Jupiter"]);
  assert.deepEqual(L.birth_planets, { day: null, time: null, same: false, plain: null });
  assert.ok(L.pairs.some((x) => x.kind === "foundational" && x.from === "Sun" && x.to === "Jupiter"));
  assert.ok(L.special.some((s) => s.id === "blind") === false);
});

test("lal kitab: special charts and debts", () => {
  const L = lalKitab(mk({ Sun: 4, Moon: 6, Mars: 6, Mercury: 1, Jupiter: 10, Venus: 10, Saturn: 7, Rahu: 2, Ketu: 4 }), birth, at(2026, 1, 1));
  const ids = (xs) => xs.map((x) => x.id).sort();
  assert.deepEqual(ids(L.special), ["blind", "night_blind"], "dharmi needs Jupiter with Saturn");
  assert.ok(L.religious.some((r) => r.planet === "Ketu"));
  assert.deepEqual(ids(L.debts), ["divine", "father", "mother", "sister", "wife"]);
  const F = L.debts.find((d) => d.id === "father");
  assert.ok(F.why.includes("Rahu in house 2") && F.complete);
  assert.deepEqual(L.masnui.map((m) => [m.by, m.house]), [[["Venus", "Jupiter"], 10]]);
  assert.deepEqual(L.remedies.weak.map((w) => w.planet), ["Mars", "Jupiter", "Rahu", "Ketu"]);
  assert.deepEqual(L.remedies.houses.map((h) => h.house), [2, 4, 6, 10]);
  assert.ok(L.remedies.weak.every((w) => w.items.length) && L.planets.find((p) => p.name === "Mars").signs.length);
  const T = lalKitab(mk({ Sun: 2, Moon: 3, Mars: 5, Mercury: 6, Jupiter: 9, Venus: 11, Saturn: 1, Rahu: 4, Ketu: 10 }), birth, at(2026, 1, 1));
  assert.ok(T.special.some((s) => s.id === "tender"));
});

test("lal kitab: self debt and birth planets", () => {
  const L = lalKitab(mk({ Sun: 1, Moon: 4, Mars: 3, Mercury: 2, Jupiter: 2, Venus: 11, Saturn: 5, Rahu: 6, Ketu: 12 }), birth, at(2026, 1, 1), { weekday: 4, localHour: 20 });
  assert.ok(L.debts.some((d) => d.id === "self"));
  assert.deepEqual([L.birth_planets.day, L.birth_planets.time, L.birth_planets.same], ["Rahu", "Rahu", true]);
  const M = lalKitab(mk({ Sun: 1, Moon: 4, Mars: 3, Mercury: 2, Jupiter: 2, Venus: 11, Saturn: 5, Rahu: 6, Ketu: 12 }), birth, at(2026, 1, 1), { weekday: 1, localHour: 9 });
  assert.deepEqual([M.birth_planets.day, M.birth_planets.time, M.birth_planets.same], ["Moon", "Sun", false]);
});

test("lal kitab: 35-year cycle", () => {
  assert.deepEqual(ageCycle(1), { planet: "Saturn", running_year: 1, cycle_year: 1, from_age: 1, to_age: 6 });
  assert.equal(ageCycle(24).planet, "Moon");
  assert.equal(ageCycle(35).planet, "Mercury");
  assert.deepEqual(ageCycle(42), { planet: "Rahu", running_year: 42, cycle_year: 7, from_age: 42, to_age: 47 });
  // Born 19 Nov 1984: on 1 Jan 2026 she has completed 41 years, so she is in year 42.
  assert.equal(lalKitab(mk({ Sun: 1, Moon: 1, Mars: 1, Mercury: 1, Jupiter: 1, Venus: 1, Saturn: 1, Rahu: 1, Ketu: 7 }), birth, at(2026, 1, 1)).age.running_year, 42);
});
