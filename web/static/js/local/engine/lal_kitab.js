// Lal Kitab reading: a separate school from Parashari Jyotish. Deterministic rules only.
// The Lal Kitab chart keeps each planet's whole-sign house from the D1 lagna, but every house is given a
// fixed sign (house 1 = Aries ... house 12 = Pisces), so a planet's "Lal Kitab sign" is just its house number.
// Rules are the standard ones of the system, written in our own words. No book text is reproduced.
import { PLANETS, SIGNS } from "./constants.js";
import { LK_NOTES } from "./lal_kitab_notes.js";

// Permanent (pucca) houses: where each planet is considered at home in Lal Kitab.
export const PUCCA = { Sun: [1], Moon: [4], Mars: [3, 8], Mercury: [6, 7], Jupiter: [2, 5, 9, 11, 12],
  Venus: [7], Saturn: [8, 10], Rahu: [12], Ketu: [6] };
// Exaltation / debilitation by house (= fixed sign). Convention: Rahu exalted in 3 (Gemini), Ketu in 9 (Sagittarius).
export const EXALT = { Sun: 1, Moon: 2, Mars: 10, Mercury: 6, Jupiter: 4, Venus: 12, Saturn: 7, Rahu: 3, Ketu: 9 };
export const DEBIL = Object.fromEntries(Object.entries(EXALT).map(([p, h]) => [p, ((h + 5) % 12) + 1]));
// Lord of each fixed house (lord of its fixed sign).
const HOUSE_LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];

// Lal Kitab friendships (differ from Parashari natural friendships).
export const REL = {
  Sun: { f: ["Moon", "Mars", "Jupiter"], e: ["Venus", "Saturn", "Rahu"] },
  Moon: { f: ["Sun", "Mercury"], e: ["Ketu"] },
  Mars: { f: ["Sun", "Moon", "Jupiter"], e: ["Mercury", "Ketu"] },
  Mercury: { f: ["Sun", "Venus", "Rahu"], e: ["Moon"] },
  Jupiter: { f: ["Sun", "Moon", "Mars"], e: ["Venus", "Mercury"] },
  Venus: { f: ["Mercury", "Saturn", "Ketu"], e: ["Sun", "Moon", "Rahu"] },
  Saturn: { f: ["Mercury", "Venus", "Rahu"], e: ["Sun", "Moon", "Mars"] },
  Rahu: { f: ["Mercury", "Saturn", "Ketu"], e: ["Sun", "Mars", "Venus"] },
  Ketu: { f: ["Venus", "Rahu"], e: ["Moon", "Mars"] },
};
export const relation = (a, b) => REL[a].f.includes(b) ? "friend" : REL[a].e.includes(b) ? "enemy" : "neutral";
const hostile = (a, b) => relation(a, b) === "enemy" || relation(b, a) === "enemy";

// House-to-house aspects. Only an earlier house looks at a later one (plus the 8 -> 2 exception).
export const ASPECTS = [[1, 7, 100], [4, 10, 100], [8, 2, 100], [3, 9, 50], [3, 11, 50], [5, 9, 50], [2, 6, 25], [6, 12, 25], [8, 12, 25]];
const SPECIAL_ASPECTS = { Mercury: { 12: [[6, 100]], 9: [[3, 100]] }, Saturn: { 6: [[2, 100]] } };

// Planet that "wakes" an empty, unaspected house. House 9 uses Jupiter (the book's text) rather than Saturn (one table).
export const WAKER = { 1: "Mars", 2: "Moon", 3: "Mercury", 4: "Moon", 5: "Sun", 6: "Rahu", 7: "Venus", 8: "Moon",
  9: "Jupiter", 10: "Saturn", 11: "Jupiter", 12: "Ketu" };

// 35-year cycle of ruling planets (ages are the running year of life).
export const AGE_CYCLE = [["Saturn", 1, 6], ["Rahu", 7, 12], ["Ketu", 13, 15], ["Jupiter", 16, 21], ["Sun", 22, 23],
  ["Moon", 24, 24], ["Venus", 25, 27], ["Mars", 28, 33], ["Mercury", 34, 35]];

export const HOUSE_AREA = { 1: "self, health and how you start things", 2: "family, savings and speech", 3: "siblings, courage and effort",
  4: "home, mother and peace of mind", 5: "children, learning and creativity", 6: "daily work, rivals and relatives on the mother's side",
  7: "marriage and partnerships", 8: "sudden changes and hidden matters", 9: "luck, elders, faith and long journeys",
  10: "career and public standing", 11: "income, friends and gains", 12: "spending, rest, sleep and far-off places" };

export function ageCycle(runningYear) {
  const y = ((runningYear - 1) % 35) + 1;
  const [planet, from, to] = AGE_CYCLE.find(([, a, b]) => y >= a && y <= b);
  const cycleStart = runningYear - (y - from);
  return { planet, running_year: runningYear, cycle_year: y, from_age: cycleStart, to_age: cycleStart + (to - from) };
}

function aspectsFrom(planet, house) {
  const out = ASPECTS.filter(([a]) => a === house).map(([, b, pct]) => ({ to: b, pct }));
  for (const [b, pct] of (SPECIAL_ASPECTS[planet] || {})[house] || []) out.push({ to: b, pct, special: true });
  return out;
}

// chart: the app's D1 chart object. birthUtc / whenUtc: epoch ms.
export function lalKitab(chart, birthUtc, whenUtc) {
  const H = Object.fromEntries(chart.planets.map((p) => [p.name, p.house]));
  const occ = Array.from({ length: 13 }, () => []);
  for (const p of PLANETS) occ[H[p]].push(p);

  const aspects = [];
  for (const p of PLANETS) for (const a of aspectsFrom(p, H[p])) {
    for (const q of occ[a.to]) if (q !== p) aspects.push({ from: p, to: q, from_house: H[p], to_house: a.to, pct: a.pct, special: !!a.special });
  }
  const aspectedHouses = new Set(PLANETS.flatMap((p) => aspectsFrom(p, H[p]).map((a) => a.to)));

  const planets = PLANETS.map((p) => {
    const h = H[p], lord = HOUSE_LORD[h - 1];
    const pucca = PUCCA[p].includes(h), exalted = EXALT[p] === h, debilitated = DEBIL[p] === h;
    const rel = lord === p ? "own" : relation(p, lord);
    const asleep = !pucca && !aspects.some((a) => a.from === p);
    let state = exalted ? "exalted" : debilitated ? "debilitated" : pucca ? "pucca" : rel === "own" ? "own" : rel === "friend" ? "friendly" : rel === "enemy" ? "unfriendly" : "neutral";
    const strength = ["exalted", "pucca", "own", "friendly"].includes(state) ? "strong" : state === "debilitated" || state === "unfriendly" ? "weak" : "average";
    const note = (LK_NOTES[p] || {})[h] || null;
    return { name: p, house: h, lk_sign: SIGNS[h - 1], house_lord: lord, pucca, exalted, debilitated, relation_to_lord: rel,
      state, strength, asleep, with: occ[h].filter((q) => q !== p), note };
  });

  const houses = Array.from({ length: 12 }, (_, i) => {
    const n = i + 1, asleep = !occ[n].length && !aspectedHouses.has(n);
    return { house: n, sign: SIGNS[i], lord: HOUSE_LORD[i], occupants: occ[n], asleep, waker: asleep ? WAKER[n] : null, area: HOUSE_AREA[n] };
  });

  // Pairs by house distance: 6/8 apart collide (earlier house harms later), 5/9 apart support each other.
  const pairs = [];
  for (let i = 0; i < PLANETS.length; i++) for (let j = i + 1; j < PLANETS.length; j++) {
    let [a, b] = [PLANETS[i], PLANETS[j]];
    if (H[a] > H[b]) [a, b] = [b, a];
    const d = H[b] - H[a];
    if (d === 5 || d === 7) pairs.push({ kind: "colliding", from: a, to: b, houses: [H[a], H[b]] });
    else if (d === 4 || d === 8) pairs.push({ kind: "foundational", from: a, to: b, houses: [H[a], H[b]] });
  }

  const together = (a, b) => H[a] === H[b];
  const nodes = ["Rahu", "Ketu"];
  const special = [];
  const dharmiWhy = [];
  if (together("Jupiter", "Saturn")) dharmiWhy.push("Jupiter and Saturn sit together");
  if (nodes.some((n) => H[n] === 4)) dharmiWhy.push(`${nodes.find((n) => H[n] === 4)} is in house 4`);
  if (nodes.some((n) => together(n, "Moon"))) dharmiWhy.push(`${nodes.find((n) => together(n, "Moon"))} sits with the Moon`);
  if (H.Saturn === 11) dharmiWhy.push("Saturn is in house 11");
  if (dharmiWhy.length) special.push({ id: "dharmi", name: "Dharmi teva (religious chart)", why: dharmiWhy,
    plain: "Lal Kitab treats this as a protective chart. Harsh planets are said to soften their results, especially when you keep a decent, honest routine." });
  const t10 = occ[10];
  if (t10.length >= 2 && t10.some((a, i) => t10.slice(i + 1).some((b) => hostile(a, b))))
    special.push({ id: "blind", name: "Blind chart", why: [`${t10.join(", ")} share house 10 and some of them are hostile to each other`],
      plain: "Career choices can feel like walking without a torch. Slow down on big work decisions and take advice from people you trust." });
  if (H.Sun === 4 && H.Saturn === 7) special.push({ id: "night_blind", name: "Half-blind chart", why: ["Sun in house 4 and Saturn in house 7"],
    plain: "Some things are seen clearly and others are missed. Double-check agreements and partnerships." });
  const kendraOcc = [1, 4, 7, 10].flatMap((n) => occ[n]);
  if (!kendraOcc.length || kendraOcc.every((p) => ["Saturn", "Rahu", "Ketu"].includes(p)) || kendraOcc.every((p) => p === "Mercury"))
    special.push({ id: "tender", name: "Tender chart (nabalig teva)", why: [kendraOcc.length ? `houses 1, 4, 7 and 10 hold only ${kendraOcc.join(", ")}` : "houses 1, 4, 7 and 10 are empty"],
      plain: "Lal Kitab says results in early life depend a lot on family and surroundings. Steady effort tends to matter more than luck." });

  const debts = [];
  const any = (ps, hs) => ps.filter((p) => hs.includes(H[p]));
  const addDebt = (id, name, hits, plain, remedy) => { if (hits.length) debts.push({ id, name, why: hits, plain, remedy }); };
  addDebt("mother", "Mother's debt (matri rin)", H.Ketu === 4 ? ["Ketu in house 4"] : [],
    "A reminder to stay close to your mother or mother figures and look after the home.", "Spend time with your mother or an elder woman, and serve her in small ways.");
  addDebt("wife", "Partner's debt (stri rin)", any(["Sun", "Moon", "Rahu"], [2, 7]).map((p) => `${p} in house ${H[p]}`),
    "Partnerships ask for respect and fairness from your side.", "Feed a few cows or animals together with family members on one day.");
  addDebt("sister", "Sister or daughter debt (bhagini rin)", H.Moon === 3 || H.Moon === 6 ? [`Moon in house ${H.Moon}`] : [],
    "Be generous and kind with sisters, daughters and young girls around you.", "Give small sweets or gifts to young girls on a festive day.");
  addDebt("cruelty", "Debt of harshness (nirdayi rin)", any(["Sun", "Moon", "Mars"], [10, 11]).map((p) => `${p} in house ${H[p]}`),
    "A nudge to stay gentle with people and animals, especially those who depend on you.", "Feed labourers or people in need on any one day.");
  addDebt("unknown", "Hidden debt (ajanma rin)", any(["Sun", "Moon", "Mars"], [12]).map((p) => `${p} in house 12`),
    "Look after old family ties and help distant relatives when you can.", "Contribute a small amount with family members towards a shared good cause.");
  addDebt("divine", "Divine debt (daivik rin)", H.Moon === 6 && H.Mars === 6 ? ["Moon and Mars together in house 6"] : [],
    "Keep a simple spiritual habit and show kindness to animals.", "Feed dogs or other animals on one day each week.");
  addDebt("relatives", "Relatives' debt", any(["Mercury", "Ketu"], [1, 7]).length === 2 && together("Mercury", "Ketu") ? [`Mercury and Ketu together in house ${H.Mercury}`] : [],
    "Stay on good terms with relatives and help them when you reasonably can.", "Join relatives in a small shared act of charity.");

  const birth = new Date(birthUtc), now = new Date(whenUtc);
  let completed = now.getUTCFullYear() - birth.getUTCFullYear();
  if (now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate())) completed--;
  const age = ageCycle(Math.max(1, completed + 1));
  const agePlanet = planets.find((p) => p.name === age.planet);

  return {
    school: "Lal Kitab",
    reliable: !!chart.lagna.reliable,
    planets, houses, aspects, pairs, special, debts,
    age: { ...age, house: agePlanet.house, strength: agePlanet.strength },
    conventions: {
      chart: "Whole-sign houses from the D1 lagna, each house given a fixed sign (1 = Aries ... 12 = Pisces).",
      exaltation: "Rahu exalted in house 3 (Gemini), Ketu in house 9 (Sagittarius). Some tables use Taurus and Scorpio instead.",
      waker_9: "House 9 is woken by Jupiter. One table in the tradition lists Saturn.",
      aspects: "1>7 and 4>10 and 8>2 full, 3>9, 3>11 and 5>9 half, 2>6, 6>12 and 8>12 quarter. Mercury in 12 also looks at 6, in 9 at 3. Saturn in 6 also looks at 2.",
      age: "35-year cycle by running year of life: Saturn 1-6, Rahu 7-12, Ketu 13-15, Jupiter 16-21, Sun 22-23, Moon 24, Venus 25-27, Mars 28-33, Mercury 34-35.",
    },
  };
}
