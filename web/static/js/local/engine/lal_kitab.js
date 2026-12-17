// Lal Kitab reading: a separate school from Parashari Jyotish. Deterministic rules only.
// The Lal Kitab chart keeps each planet's whole-sign house from the D1 lagna, but every house is given a
// fixed sign (house 1 = Aries ... house 12 = Pisces), so a planet's "Lal Kitab sign" is just its house number.
// Rules are the standard ones of the system, written in our own words. No book text is reproduced.
import { PLANETS, SIGNS } from "./constants.js";
import { LK_NOTES } from "./lal_kitab_notes.js";
import { evalCond, describeCond } from "./lal_kitab_cond.js";
import { LK_SIGN_RULES } from "./lal_kitab_sign_rules.js";
import { LK_GENDER_RULES } from "./lal_kitab_gender_rules.js";
import { LK_VARSH_RULES, VARSH_PRINCIPLES } from "./lal_kitab_varsh_rules.js";
import { VARSH_MAX, annualChart } from "./lal_kitab_varsh.js";
import { combosFor } from "./lal_kitab_combos.js";
import { RELATIVES, SYMBOLIC_SIGNS, MASNUI, SACRIFICE, BIRTH_DAY, BIRTH_TIME, PHAL_HOUSE, ALL_GRAHPHAL, AGE_MARKS, HOUSE_STAGES,
  TENDER_YEARS, RELIGIOUS, INFLUENCES, LONE_GOOD, PITRU_RULES, PRINCIPLES } from "./lal_kitab_rules.js";
import { HOUSE_REMEDIES, WEAK_PLANET_REMEDIES, GENERAL_PRECAUTIONS, DISPLACEMENT } from "./lal_kitab_remedies.js";
export { RELATIVES, SYMBOLIC_SIGNS, PRINCIPLES, HOUSE_REMEDIES, WEAK_PLANET_REMEDIES, GENERAL_PRECAUTIONS, DISPLACEMENT };

// Permanent (pucca) houses: where each planet is considered at home in Lal Kitab.
export const PUCCA = { Sun: [1], Moon: [4], Mars: [3, 8], Mercury: [6, 7], Jupiter: [2, 5, 9, 11, 12],
  Venus: [7], Saturn: [8, 10], Rahu: [12], Ketu: [6] };
// Exaltation / debilitation by house (= fixed sign). Rahu exalted in 3 (Gemini), Ketu in 9 (Sagittarius): the book gives both this and Taurus/Scorpio.
export const EXALT = { Sun: 1, Moon: 2, Mars: 10, Mercury: 6, Jupiter: 4, Venus: 12, Saturn: 7, Rahu: 3, Ketu: 9 };
export const DEBIL = Object.fromEntries(Object.entries(EXALT).map(([p, h]) => [p, ((h + 5) % 12) + 1]));
// Lord of each fixed house (lord of its fixed sign).
const HOUSE_LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
// Houses a planet counts as its own for exchanges: fixed-sign lordship, exaltation and pucca houses.
const homes = (p) => new Set([...HOUSE_LORD.flatMap((l, i) => l === p ? [i + 1] : []), EXALT[p], ...PUCCA[p]]);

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

// chart: the app's D1 chart object. birthUtc / whenUtc: epoch ms. opts: { weekday 0=Sun..6, localHour 0-23.99 } for birth planets.
export function lalKitab(chart, birthUtc, whenUtc, opts = {}) {
  const H = Object.fromEntries(chart.planets.map((p) => [p.name, p.house]));
  const SN = Object.fromEntries(chart.planets.map((p) => [p.name, p.sign_name]));
  const asList = (x) => (Array.isArray(x) ? x : [x]);
  // Sign rules use the real sidereal sign. Gender rules need the profile's gender. Neither applies to the annual chart.
  const extraRules = (p, h) => opts.annual ? [] : [
    ...LK_SIGN_RULES.filter((r) => r.planet === p && (!r.sign || asList(r.sign).includes(SN[p])) && (!r.house || r.house === h) && evalCond(r.cond, H))
      .map((r) => ({ id: r.id, tone: r.tone, text: r.text, remedy: r.remedy, ages: r.ages, combo: true,
        why: [`${p} in ${SN[p]} (real sign)`, r.house ? `house ${r.house}` : "", r.cond ? describeCond(r.cond) : ""].filter(Boolean).join(" and ") })),
    ...LK_GENDER_RULES.filter((r) => r.planet === p && r.gender === opts.gender && evalCond(r.when, H))
      .map((r) => ({ id: r.id, tone: r.tone, text: r.text, remedy: r.remedy, ages: r.ages, combo: true,
        why: `${r.gender === "female" ? "a woman's" : "a man's"} chart with ${describeCond(r.when)}` }))];
  const occ = Array.from({ length: 13 }, () => []);
  for (const p of PLANETS) occ[H[p]].push(p);

  const aspects = [];
  for (const p of PLANETS) for (const a of aspectsFrom(p, H[p])) {
    for (const q of occ[a.to]) if (q !== p) aspects.push({ from: p, to: q, from_house: H[p], to_house: a.to, pct: a.pct, special: !!a.special });
  }
  const aspectedHouses = new Set(PLANETS.flatMap((p) => aspectsFrom(p, H[p]).map((a) => a.to)));
  const together = (a, b) => H[a] === H[b];
  const enemyWith = (p) => occ[H[p]].filter((q) => q !== p && hostile(p, q));
  const enemyLooks = (p) => aspects.filter((a) => a.to === p && hostile(a.from, p)).map((a) => a.from);
  // With no planet in houses 1-6, planets in 7-12 lie dormant, and the other way round.
  const former = [1, 2, 3, 4, 5, 6].some((n) => occ[n].length), latter = [7, 8, 9, 10, 11, 12].some((n) => occ[n].length);
  const dormant = (h) => (h > 6 && !former) || (h <= 6 && !latter);

  // Pairs by house distance. A planet harms the one in the 8th house from it (6/8 collision). 5/9 apart support each other.
  const pairs = [];
  for (let i = 0; i < PLANETS.length; i++) for (let j = i + 1; j < PLANETS.length; j++) {
    let [a, b] = [PLANETS[i], PLANETS[j]];
    if (H[a] > H[b]) [a, b] = [b, a];
    const d = H[b] - H[a];
    if (d === 7) pairs.push({ kind: "colliding", from: a, to: b, houses: [H[a], H[b]] });
    else if (d === 5) pairs.push({ kind: "colliding", from: b, to: a, houses: [H[b], H[a]] });
    else if (d === 4 || d === 8) pairs.push({ kind: "foundational", from: a, to: b, houses: [H[a], H[b]] });
    if (d && homes(b).has(H[a]) && homes(a).has(H[b])) pairs.push({ kind: "exchange", from: a, to: b, houses: [H[a], H[b]] });
  }
  const exchanged = (p) => pairs.some((x) => x.kind === "exchange" && (x.from === p || x.to === p));

  const planets = PLANETS.map((p) => {
    const h = H[p], lord = HOUSE_LORD[h - 1];
    const pucca = PUCCA[p].includes(h), exalted = EXALT[p] === h, debilitated = DEBIL[p] === h;
    const rel = lord === p ? "own" : relation(p, lord);
    const asleep = dormant(h) || (!pucca && !aspects.some((a) => a.from === p));
    const exalt_blocked = exalted && occ[(h + 5) % 12 + 1].some((q) => hostile(p, q));
    let state = exalted ? "exalted" : debilitated ? "debilitated" : pucca ? "pucca" : rel === "own" ? "own" : rel === "friend" ? "friendly" : rel === "enemy" ? "unfriendly" : "neutral";
    const strength = exalt_blocked ? "average" : ["exalted", "pucca", "own", "friendly"].includes(state) ? "strong" : state === "debilitated" || state === "unfriendly" ? "weak" : "average";
    const note = (LK_NOTES[p] || {})[h] || null;
    const ph = PHAL_HOUSE[h] || {};
    const phal = ALL_GRAHPHAL.includes(h) || (ph.g || []).includes(p) ? "grahphal" : (ph.r || []).includes(p) ? "rashiphal"
      : exalted || debilitated || exchanged(p) || !pucca ? "rashiphal" : "grahphal";
    const lone = occ[h].length === 1 && !aspects.some((a) => a.to === p) ? (LONE_GOOD[p].includes(h) ? "helpful" : "challenging") : null;
    return { name: p, house: h, lk_sign: SIGNS[h - 1], house_lord: lord, pucca, exalted, debilitated, exalt_blocked, relation_to_lord: rel,
      state, strength, asleep, with: occ[h].filter((q) => q !== p), note, phal, lone, relatives: RELATIVES[p],
      signs: strength === "weak" ? SYMBOLIC_SIGNS[p] : [], rules: [...combosFor(p, h, H), ...extraRules(p, h)] };
  });
  const P = Object.fromEntries(planets.map((x) => [x.name, x]));

  const houses = Array.from({ length: 12 }, (_, i) => {
    const n = i + 1, asleep = !occ[n].length && !aspectedHouses.has(n);
    return { house: n, sign: SIGNS[i], lord: HOUSE_LORD[i], occupants: occ[n], asleep, waker: asleep ? WAKER[n] : null, area: HOUSE_AREA[n] };
  });

  const special = [];
  if (together("Jupiter", "Saturn")) special.push({ id: "dharmi", name: "Dharmi teva (religious chart)", why: [`Jupiter and Saturn sit together in house ${H.Jupiter}`],
    plain: "Lal Kitab treats this as a protective chart. Help tends to arrive when things look stuck, especially when you keep a decent, honest routine." });
  const religious = [];
  for (const r of RELIGIOUS) if (evalCond(r.cond, H)) {
    const hit = religious.find((x) => x.planet === r.planet);
    if (hit) hit.why.push(r.why); else religious.push({ planet: r.planet, why: [r.why], plain: `${r.planet} turns mild here and is said to hold back its harsh side.` });
  }
  const t10 = occ[10];
  if (t10.length >= 2 && t10.some((a, i) => t10.slice(i + 1).some((b) => hostile(a, b))))
    special.push({ id: "blind", name: "Blind chart", why: [`${t10.join(", ")} share house 10 and some of them are hostile to each other`],
      plain: "Career choices can feel like walking without a torch. Slow down on big work decisions and take advice from people you trust." });
  if (H.Sun === 4 && H.Saturn === 7) special.push({ id: "night_blind", name: "Half-blind chart (ratandh)", why: ["Sun in house 4 and Saturn in house 7"], planets: ["Sun", "Saturn"],
    plain: "Some things are seen clearly and others are missed. Double-check agreements and partnerships." });
  const kendraOcc = [1, 4, 7, 10].flatMap((n) => occ[n]);
  if (!kendraOcc.length || kendraOcc.every((p) => ["Saturn", "Rahu", "Ketu"].includes(p)) || kendraOcc.every((p) => p === "Mercury"))
    special.push({ id: "tender", name: "Tender chart (nabalig teva)", why: [kendraOcc.length ? `houses 1, 4, 7 and 10 hold only ${kendraOcc.join(", ")}` : "houses 1, 4, 7 and 10 are empty"],
      plain: "Lal Kitab says results in early life depend a lot on family and surroundings. Steady effort tends to matter more than luck.",
      years: TENDER_YEARS.map((h, i) => ({ age: i + 1, house: h, planets: occ[h] })) });

  const debts = [];
  const any = (ps, hs) => ps.filter((p) => hs.includes(H[p]));
  const addDebt = (id, name, hits, plain, remedy) => { if (hits.length) debts.push({ id, name, why: hits, plain, remedy }); };
  const pitru = [];
  for (const r of PITRU_RULES) for (const q of r.p) {
    if (!r.h.includes(H[q]) || !(r.with || []).every(([w, hs]) => hs.includes(H[w])) || (r.unless && r.unless[1].includes(H[r.unless[0]]))) continue;
    const txt = [`${q} in house ${H[q]}`, ...(r.with || []).map(([w]) => `${w} in house ${H[w]}`)].join(" and ")
      + (r.unless ? ` while ${r.unless[0]} is not in house ${r.unless[1].join(" or ")}` : "");
    if (!pitru.includes(txt)) pitru.push(txt);
  }
  const pitruFull = pitru.length > 0 && [2, 5, 7, 12].some((n) => occ[n].some((q) => P[q].strength === "weak"));
  addDebt("father", "Father's debt (pitru rin)", pitru,
    "Old family patterns may weigh on luck, studies or savings, and the same strain can show up across relatives. Lal Kitab ties this to Jupiter and to honouring elders and ancestors."
      + (pitruFull ? " Houses 2, 5, 7 or 12 also hold a strained planet, so the book counts it as a full debt." : ""),
    "Collect a small equal sum from each family member and give it at a nearby temple, or serve there. Care for a peepal tree and keep a turmeric or saffron mark on the forehead.");
  if (pitru.length) debts[debts.length - 1].complete = pitruFull;
  addDebt("self", "Self debt (sva rin)", any(["Venus", "Saturn", "Rahu", "Ketu"], [5]).map((p) => `${p} in house 5, which strains the Sun`),
    "Gains may rise fast and then swing back. Lal Kitab links this to the Sun and to keeping up family customs and faith.",
    "Before starting any task, eat something sweet and drink a little water. Join family members, each sharing the cost equally, in a simple prayer to the Sun.");
  addDebt("mother", "Mother's debt (matri rin)", H.Ketu === 4 ? ["Ketu in house 4, which strains the Moon"] : [],
    "A reminder to stay close to your mother or mother figures and look after the home.", "On one day, gather a small silver item from each family member and release them together into running water. Take the blessings of elders.");
  addDebt("wife", "Partner's debt (stri rin)", any(["Sun", "Moon", "Rahu"], [2, 7]).map((p) => `${p} in house ${H[p]}, which strains Venus`),
    "Partnerships ask for respect and fairness from your side.", "With family members, feed cows on a single day. Keep your clothes clean and neat.");
  addDebt("sister", "Sister or daughter debt (bhagini rin)", H.Moon === 3 || H.Moon === 6 ? [`Moon in house ${H.Moon}, which strains Mercury`] : [],
    "Be generous and kind with sisters, daughters and young girls around you.", "Keep your teeth clean and give small sweets or gifts to young girls on a festive day.");
  addDebt("cruelty", "Debt of harshness (nirdayi rin)", any(["Sun", "Moon", "Mars"], [10, 11]).map((p) => `${p} in house ${H[p]}, which strains Saturn`),
    "A nudge to stay gentle with people and animals, especially those who depend on you.", "Pool a little money with the family and feed labourers on one day. Feed crows a piece of bread for 43 days.");
  addDebt("unknown", "Hidden debt (ajanma rin)", any(["Sun", "Moon", "Mars"], [12]).map((p) => `${p} in house 12, which strains Rahu`),
    "Look after old family ties and help distant relatives when you can.", "Have each family member give one coconut and release them together into running water. Keep warm ties with your in-laws.");
  addDebt("divine", "Divine debt (daivik rin)", H.Moon === 6 && H.Mars === 6 ? ["Moon and Mars together in house 6, which strains Ketu"] : [],
    "Keep a simple spiritual habit and show kindness to animals.", "Pool money with the family to feed dogs on one day, and help widows in your area when you can.");
  addDebt("relatives", "Relatives' debt", any(["Mercury", "Ketu"], [1, 7]).length === 2 && together("Mercury", "Ketu") ? [`Mercury and Ketu together in house ${H.Mercury}, which strains Mars`] : [],
    "Stay on good terms with relatives and help them when you reasonably can.", "Pool money with relatives and give it to a doctor who treats poor patients.");

  const influences = INFLUENCES.filter((r) => evalCond(r.cond, H)).map(({ on, good, plain }) => ({ on, good, plain }));
  const masnui = [];
  for (const m of MASNUI) if (together(...m.by)) masnui.push({ forms: m.forms, by: m.by, house: H[m.by[0]], plain: m.plain });
  const kayam = planets.filter((x) => (x.house_lord === x.name || x.pucca) && !enemyWith(x.name).length && !enemyLooks(x.name).length)
    .map((x) => ({ planet: x.name, why: `${x.name} sits in its ${x.pucca ? "permanent" : "own"} house ${x.house} with no enemy beside it or looking at it`,
      plain: `${x.name} is fully established. Its results, good or hard, tend to hold firm and run their course.` }));
  const troubled = (p) => enemyWith(p).length > 0 || enemyLooks(p).length > 0 || pairs.some((x) => x.kind === "colliding" && x.to === p && hostile(x.from, p));
  const sacrificial = [];
  for (const [p, goats] of Object.entries(SACRIFICE)) if (troubled(p)) for (const g of goats)
    sacrificial.push({ planet: g, for: p, why: `${p} is under strain and passes it to ${g}`,
      plain: `${g} may carry the strain meant for ${p}, so matters of ${RELATIVES[g].join(", ")} may need a little extra care.` });
  if (together("Sun", "Saturn") || pairs.some((x) => x.kind === "colliding" && [x.from, x.to].sort().join() === "Saturn,Sun")
    || aspects.some((a) => [a.from, a.to].sort().join() === "Saturn,Sun"))
    sacrificial.push({ planet: "Venus", for: "Sun and Saturn", why: "the Sun and Saturn clash and Venus takes the strain",
      plain: "Venus may carry the friction between the Sun and Saturn, so give your partner extra warmth and patience." });

  const wd = opts.weekday, hr = opts.localHour;
  const okDay = Number.isInteger(wd) && wd >= 0 && wd <= 6, okHr = Number.isFinite(hr) && hr >= 0 && hr < 24;
  const timeP = okHr ? BIRTH_TIME.find(([a, b]) => hr >= a && hr < b)[2] : null;
  const dayP = okDay ? (wd === 4 && timeP === "Rahu" ? "Rahu" : wd === 0 && timeP === "Ketu" ? "Ketu" : BIRTH_DAY[wd]) : null;
  const birth_planets = { day: dayP, time: timeP, same: !!dayP && dayP === timeP,
    plain: dayP && timeP ? (dayP === timeP ? `${dayP} rules both your birth day and birth hour. Lal Kitab treats it as a planet that stays on your side.`
      : `${dayP} rules your birth day and ${timeP} your birth hour. Both carry extra weight in your chart.`)
      : dayP ? `${dayP} rules your birth day.` : timeP ? `${timeP} rules your birth hour.` : null };

  const age_marks = [...AGE_MARKS.map(([planet, age, plain]) => ({ planet, age, plain })),
    ...HOUSE_STAGES.map(([hs, age, what]) => ({ houses: hs, age, plain: `Houses ${hs.join(", ")} speak most for ages ${age}, ${what}.` }))];

  const weakP = planets.filter((x) => x.strength === "weak" || x.debilitated);
  const weakHouses = [...new Set(weakP.map((x) => x.house))].sort((a, b) => a - b);
  const remedies = { weak: weakP.map((x) => ({ planet: x.name, items: WEAK_PLANET_REMEDIES[x.name] })),
    houses: weakHouses.map((h) => ({ house: h, items: HOUSE_REMEDIES[h] })),
    precautions: GENERAL_PRECAUTIONS.filter((x) => !x.when || (x.when.weak ? P[x.when.weak].strength === "weak" : evalCond(x.when, H))).map((x) => x.text),
    displacement: DISPLACEMENT.summary };

  const birth = new Date(birthUtc), now = new Date(whenUtc);
  let completed = now.getUTCFullYear() - birth.getUTCFullYear();
  if (now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate())) completed--;
  const age = ageCycle(Math.max(1, completed + 1));
  const agePlanet = planets.find((p) => p.name === age.planet);

  const gender_rules = opts.annual ? [] : LK_GENDER_RULES.filter((r) => !r.planet && r.gender === opts.gender && evalCond(r.when, H))
    .map((r) => ({ id: r.id, tone: r.tone, text: r.text, remedy: r.remedy, why: describeCond(r.when) }));

  return {
    school: "Lal Kitab",
    gender_rules,
    reliable: !!chart.lagna.reliable,
    planets, houses, aspects, pairs, special, religious, debts, influences, masnui, kayam, sacrificial, birth_planets, age_marks, remedies,
    age: { ...age, house: agePlanet.house, strength: agePlanet.strength },
    conventions: {
      chart: "Whole-sign houses from the D1 lagna, each house given a fixed sign (1 = Aries ... 12 = Pisces).",
      exaltation: "Rahu exalted in house 3 (Gemini), Ketu in house 9 (Sagittarius). The book itself also gives Taurus and Scorpio in another table.",
      waker_9: "House 9 is woken by Jupiter. One table in the tradition lists Saturn.",
      aspects: "1>7 and 4>10 and 8>2 full, 3>9, 3>11 and 5>9 half, 2>6, 6>12 and 8>12 quarter. Mercury in 12 also looks at 6, in 9 at 3. Saturn in 6 also looks at 2.",
      collision: "Of two planets 6 and 8 houses apart, the one that has the other in its 8th house is the one that harms.",
      sleep: "Pucca-house planets count as awake (the book's waking list drops Jupiter in 11 and adds Saturn in 11, we follow the pucca table). With no planet in houses 1-6, planets in 7-12 lie dormant, and vice versa.",
      religious: "Dharmi teva needs Jupiter and Saturn together. Rahu or Ketu in 4 or with the Moon, and Saturn in 11, are listed as mild (religious) planets. One passage says any planet beside Jupiter turns mild, we use Saturn only.",
      kayam: "Kayam means own or pucca house with no hostile planet in the same house or looking at it.",
      phal: "Grahphal or rashiphal uses the book's per-house lists first, then: exalted, debilitated, exchanged or away from a pucca house means rashiphal.",
      pitru_rin: "Jupiter is strained by Mercury, Venus or Rahu in houses 2, 5, 9 or 12 (Jupiter's own houses, the text once prints 7 for 9). Mercury, Venus or Saturn in 4 counts only when the Moon is not in 4. Full debt when houses 2, 5, 7 or 12 also hold a weak planet.",
      relatives_debt: "Mercury and Ketu must share house 1 or 7.",
      birth_time: "Birth hour assumes sunrise near 6 and sunset near 18. Night hours default to Saturn because the moonlit (Moon) and dark (Venus) night variants need the lunar phase. Rahu rules a Thursday evening birth, Ketu a Sunday dawn birth.",
      longevity: "The book's chapter on lifespan is intentionally excluded. This app never estimates length of life.",
      age: "35-year cycle by running year of life: Saturn 1-6, Rahu 7-12, Ketu 13-15, Jupiter 16-21, Sun 22-23, Moon 24, Venus 25-27, Mars 28-33, Mercury 34-35.",
    },
  };
}

// Annual chart (Varshphal) for a year of life. The birth chart's planets move house by the Varshphal table, and the
// year is read with the same Lal Kitab rules plus the annual-only rules.
export function lalKitabYear(chart, birthUtc, year, opts = {}) {
  if (!Number.isInteger(year) || year < 1 || year > VARSH_MAX) throw new RangeError(`year must be 1-${VARSH_MAX}`);
  const ann = annualChart(chart, year);
  const b = new Date(birthUtc), start = Date.UTC(b.getUTCFullYear() + year - 1, b.getUTCMonth(), b.getUTCDate());
  const end = Date.UTC(b.getUTCFullYear() + year, b.getUTCMonth(), b.getUTCDate());
  const LKy = lalKitab(ann, birthUtc, start + 86400e3, { ...opts, annual: true });
  const natalH = Object.fromEntries(chart.planets.map((p) => [p.name, p.house]));
  const H = Object.fromEntries(ann.planets.map((p) => [p.name, p.house]));
  const rules = LK_VARSH_RULES.filter((r) => evalCond(r.when, H) && (!r.natal || evalCond(r.natal, natalH)) && (!r.ages || r.ages.includes(year)))
    .map((r) => ({ id: r.id, tone: r.tone, text: r.text, remedy: r.remedy,
      why: [r.natal ? "at birth " + describeCond(r.natal) : "", "this year " + describeCond(r.when)].filter(Boolean).join(", ") }));
  return {
    year, max: VARSH_MAX, from: new Date(start).toISOString().slice(0, 10), to: new Date(end).toISOString().slice(0, 10),
    age_from: year - 1, age_to: year,
    moves: ann.planets.map((p) => ({ name: p.name, natal_house: p.natal_house, house: p.house })),
    planets: LKy.planets, houses: LKy.houses, aspects: LKy.aspects, pairs: LKy.pairs, special: LKy.special, age: LKy.age,
    rules, principles: VARSH_PRINCIPLES,
  };
}
