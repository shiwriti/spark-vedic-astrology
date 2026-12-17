// Lal Kitab engine: fixed-sign chart, aspects, sleeping houses, debts and the 35-year cycle. Run: node --test tests-js/
import assert from "node:assert/strict";
import test from "node:test";
import { ageCycle, lalKitab, lalKitabYear } from "../web/static/js/local/engine/lal_kitab.js";
import { VARSHPHAL, yearOfLife } from "../web/static/js/local/engine/lal_kitab_varsh.js";
import { evalCond } from "../web/static/js/local/engine/lal_kitab_cond.js";
import { LK_VARSH_RULES, VARSH_PRINCIPLES } from "../web/static/js/local/engine/lal_kitab_varsh_rules.js";
import { LK_SIGN_RULES } from "../web/static/js/local/engine/lal_kitab_sign_rules.js";
import { LK_GENDER_RULES } from "../web/static/js/local/engine/lal_kitab_gender_rules.js";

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

const LK_PL = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
const ZODIAC = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const isHouse = (h) => Number.isInteger(h) && h >= 1 && h <= 12;
// Structural check of a DSL condition (evalCond short-circuits, so it alone would not reach every branch).
function checkCond(c) {
  const k = Object.keys(c);
  assert.equal(k.length, 1, JSON.stringify(c));
  if (c.all || c.any) return (c.all || c.any).forEach(checkCond);
  if (c.not) return checkCond(c.not);
  if (c.in) { assert.ok(LK_PL.includes(c.in[0])); return [c.in[1]].flat().forEach((h) => assert.ok(isHouse(h), JSON.stringify(c))); }
  if (c.with) return c.with.forEach((p) => assert.ok(LK_PL.includes(p)));
  assert.ok(isHouse(c.empty ?? c.occupied), JSON.stringify(c));
}
const sampleH = [Object.fromEntries(LK_PL.map((p, i) => [p, i + 1])), Object.fromEntries(LK_PL.map((p) => [p, 7])),
  { Sun: 7, Moon: 1, Mars: 8, Mercury: 5, Jupiter: 2, Venus: 12, Saturn: 6, Rahu: 3, Ketu: 9 }];

test("lal kitab: varshphal, sign and gender rule data is valid", () => {
  const all = [...LK_VARSH_RULES, ...LK_SIGN_RULES, ...LK_GENDER_RULES];
  const ids = all.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, "rule ids are unique");
  for (const r of all) {
    for (const c of [r.when, r.natal, r.cond].filter(Boolean)) {
      checkCond(c);
      for (const H of sampleH) assert.equal(typeof evalCond(c, H), "boolean");
    }
    assert.ok(["good", "watch", "neutral"].includes(r.tone), r.id);
    for (const t of [r.text, r.remedy].filter(Boolean)) assert.ok(!/[\u2014\u2013;]/.test(t), `no dashes or semicolons: ${r.id}`);
  }
  for (const r of [...LK_VARSH_RULES, ...LK_GENDER_RULES]) assert.ok(r.when, r.id);
  for (const r of LK_SIGN_RULES) {
    assert.ok(LK_PL.includes(r.planet), r.id);
    [r.sign].flat().filter(Boolean).forEach((s) => assert.ok(ZODIAC.includes(s), `${r.id}: ${s}`));
    if (r.house) assert.ok(isHouse(r.house), r.id);
  }
  for (const r of LK_GENDER_RULES) assert.ok(["female", "male"].includes(r.gender), r.id);
  for (const t of VARSH_PRINCIPLES) assert.ok(!/[\u2014\u2013;]/.test(t));
});

test("lal kitab: varshphal rule compares birth and annual charts", () => {
  const r = LK_VARSH_RULES.find((x) => x.id === "varsh-saturn6-good-houses");
  const natal = { Sun: 1, Moon: 2, Mars: 3, Mercury: 4, Jupiter: 5, Venus: 7, Saturn: 6, Rahu: 8, Ketu: 2 };
  const hits = (n, a) => evalCond(r.natal, n) && evalCond(r.when, a);
  assert.ok(hits(natal, { ...natal, Saturn: 9 }));
  assert.ok(!hits(natal, { ...natal, Saturn: 6 }));
  assert.ok(!hits({ ...natal, Saturn: 5 }, { ...natal, Saturn: 9 }));
});

test("varshphal table: permutations, 12-year blocks and the book's age-33 example", () => {
  assert.equal(VARSHPHAL.length, 100);
  for (const row of VARSHPHAL) assert.deepEqual([...row].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (let s = 0; s + 12 <= 96; s += 12) for (let c = 0; c < 12; c++)
    assert.equal(new Set(VARSHPHAL.slice(s, s + 12).map((r) => r[c])).size, 12, `block ${s + 1} column ${c + 1}`);
  assert.deepEqual(VARSHPHAL[32], [12, 2, 6, 10, 8, 3, 9, 1, 5, 7, 4, 11]);
});

test("varshphal year: running year, moved planets, sign and gender rules stay natal", () => {
  assert.equal(yearOfLife(Date.UTC(1962, 8, 5), Date.UTC(1997, 8, 14)), 36);
  assert.equal(yearOfLife(birth, Date.UTC(1985, 10, 18)), 1);
  const ch = mk({ Sun: 1, Moon: 4, Mars: 7, Mercury: 12, Jupiter: 9, Venus: 10, Saturn: 6, Rahu: 3, Ketu: 9 });
  const Y = lalKitabYear(ch, birth, 33, { gender: "female" });
  const M = Object.fromEntries(Y.moves.map((m) => [m.name, m]));
  assert.equal(M.Sun.house, 12);
  assert.equal(M.Moon.house, 10);
  assert.equal(Y.from, "2016-11-19");
  assert.ok(Y.planets.every((p) => p.rules.every((r) => !/^(sign|gender)-/.test(r.id))));
  assert.throws(() => lalKitabYear(ch, birth, 101), RangeError);
});
