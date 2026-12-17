// Chart state and synthesis: score every planet once (functional role, strength, houses it activates),
// then resolve each life area into one net signal before any text is written. Deterministic rules only.
import { DEBILITATION, DUSTHANAS, EXALTATION, KENDRAS, NATURAL_BENEFICS, PLANETS, SIGN_LORDS, SIGNS, TRIKONAS,
  UPACHAYAS, house_from } from "./constants.js";
import { aspected_signs } from "./analysis.js";
import * as T from "./transits.js";
import * as AV from "./ashtakavarga.js";
import { Settings } from "./ephemeris.js";
import { fmtDate } from "../util.js";

const NODES = ["Rahu", "Ketu"];
const r1 = (x) => Math.round(x * 100) / 100;

// Parashari functional nature from house lordship (BPHS ch. 34, as usually summarised).
// Trikona lords (1, 5, 9) good; 3, 6, 11 lords bad; 8th lord bad unless it also rules the 1st
// (Sun and Moon are exempt); natural benefics ruling kendras lose their benefic nature
// (kendradhipati dosha) and natural malefics ruling kendras lose their malefic nature, so kendra lordship scores 0;
// 2nd and 12th lords are neutral. A planet ruling a kendra (4, 7, 10) and a trikona (5, 9) is a yogakaraka.
const HOUSE_PTS = { 1: 1.5, 5: 2, 9: 2, 3: -1.5, 6: -1.5, 11: -1.5, 8: -2, 2: 0, 12: 0 };

export function functional_role(planet, refSign) {
  if (NODES.includes(planet)) return null;
  const owns = [];
  for (let h = 1; h <= 12; h++) if (SIGN_LORDS[(refSign + h - 1) % 12] === planet) owns.push(h);
  const benefic = NATURAL_BENEFICS.has(planet);
  let score = 0;
  const why = [];
  for (const h of owns) {
    let pts;
    if ([4, 7, 10].includes(h)) pts = 0;
    else if (h === 8 && (owns.includes(1) || planet === "Sun" || planet === "Moon")) pts = 0;
    else pts = HOUSE_PTS[h];
    score += pts;
  }
  const kendra = owns.some((h) => [4, 7, 10].includes(h)), trikona = owns.some((h) => [5, 9].includes(h));
  let role;
  if (kendra && trikona) role = "yogakaraka";
  else if (score >= 1.5) role = "benefic";
  else if (score <= -1) role = "malefic";
  else if (owns.some((h) => [1, 5, 9].includes(h)) && owns.some((h) => [3, 6, 8, 11].includes(h))) role = "mixed";
  else role = "neutral";
  if (role === "yogakaraka") why.push(`rules a kendra and a trikona (H${owns.join(" & H")})`);
  else if (owns.length) why.push(`rules H${owns.join(" & H")}`);
  if (benefic && kendra && role !== "yogakaraka") why.push("kendradhipati: a natural benefic ruling an angle turns neutral");
  return { role, owns, score: r1(score), why: why.join(", ") };
}

const DIG = { Sun: 10, Mars: 10, Jupiter: 1, Mercury: 1, Moon: 4, Venus: 4, Saturn: 7 };

function strength(pl, chart, av, nbOk, digOk) {
  const tags = [], plus = [], minus = [];
  const add = (w, txt, arr) => { arr.push({ w, text: txt }); tags.push(txt); };
  const d = pl.dignity?.label, cmp = pl.dignity?.compound;
  if (d === "exalted") add(2, "exalted", plus);
  else if (d === "moolatrikona") add(1.5, "moolatrikona", plus);
  else if (d === "own sign") add(1.5, "own sign", plus);
  else if (d === "debilitated") {
    if (nbOk) { add(0.5, "debilitated with neecha bhanga (cancellation)", minus); }
    else add(2, "debilitated", minus);
  } else if (cmp === "great friend") add(0.75, "in a great friend's sign", plus);
  else if (cmp === "friend") add(0.5, "in a friend's sign", plus);
  else if (cmp === "enemy") add(0.5, "in an enemy's sign", minus);
  else if (cmp === "great enemy") add(0.75, "in a great enemy's sign", minus);
  if (pl.combustion?.combust) add(1, "combust", minus);
  if (pl.vargottama) add(1, "vargottama", plus);
  if (Object.hasOwn(EXALTATION, pl.name)) {
    if (pl.d9_sign === EXALTATION[pl.name][0]) add(1, "exalted in D9", plus);
    else if (pl.d9_sign === DEBILITATION[pl.name][0]) add(1, "debilitated in D9", minus);
  }
  if (digOk && DIG[pl.name] === pl.house) add(1, "dig bala (directional strength)", plus);
  if (av && !NODES.includes(pl.name)) {
    const b = av.bav[pl.name][pl.sign];
    if (b >= 5) add(0.5, `${b} bindus in its sign`, plus);
    else if (b <= 2) add(0.5, `only ${b} bindus in its sign`, minus);
  }
  if (pl.retro && !NODES.includes(pl.name)) tags.push("retrograde (read differently by different schools, not scored)");
  const s = plus.reduce((a, x) => a + x.w, 0) - minus.reduce((a, x) => a + x.w, 0);
  const label = s >= 2 ? "strong" : s >= 0.5 ? "fair" : s <= -1 ? "weak" : "average";
  return { score: r1(s), label, tags, plus, minus };
}

export function chart_state(chart) {
  const reliable = chart.lagna.reliable;
  const P = Object.fromEntries(chart.planets.map((p) => [p.name, p]));
  const ref = reliable ? chart.lagna.sign : P.Moon.sign;
  const settings = Settings.from_dict(chart.settings);
  const av = AV.forChart(chart);
  const nb = new Set(chart.yogas.filter((y) => y.id.startsWith("neecha-bhanga-") && y.present)
    .map((y) => y.id.slice(14)));
  const planets = {};
  for (const p of PLANETS) {
    const pl = { ...P[p], house: house_from(P[p].sign, ref) };
    const fr = NODES.includes(p) ? null : functional_role(p, ref);
    const disp = SIGN_LORDS[pl.sign];
    const role = fr ? fr.role : functional_role(disp, ref).role;
    const st = strength(pl, chart, av, nb.has(p.toLowerCase()), reliable);
    const owns = fr ? fr.owns : [];
    const aspects = aspected_signs(p, pl.sign, settings).map((s) => house_from(s, ref));
    planets[p] = { role, role_why: fr ? fr.why : `a node acts like its dispositor ${disp}`, owns, house: pl.house, aspects,
      strength: st, activates: [...new Set([...owns, pl.house, ...aspects])].sort((a, b) => a - b) };
  }
  return { ref: reliable ? "lagna" : "moon", ref_sign: ref, planets, av };
}

// role + strength -> how well a planet delivers what it touches
function quality(ps) {
  const roleW = { yogakaraka: 2, benefic: 1, mixed: 0, neutral: 0, malefic: -1 }[ps.role];
  return roleW + Math.max(-2, Math.min(2, ps.strength.score)) / 2;
}
const scored = (ps) => [...ps.strength.plus, ...ps.strength.minus].map((x) => x.text);
const fmtQ = (name, ps) => `${name} (${ps.role}, ${ps.strength.label}${scored(ps).length ? ": " + scored(ps).slice(0, 3).join(", ") : ""})`;

const AREA_VARGA = { career: "D10", love: "D9" };
const VARGA_PLAIN = { D10: "career chart", D9: "marriage chart" };

// Everyday words for each house, used by the plain-language (Simple) readings.
export const HOUSE_PLAIN = { 1: "you, your body and energy", 2: "family, speech and savings", 3: "courage and skills",
  4: "home and peace of mind", 5: "studies, creativity and children", 6: "health habits, daily work and rivals",
  7: "your partner and marriage", 8: "sudden changes and shared money", 9: "luck, teachers and beliefs",
  10: "career and reputation", 11: "income, gains and friends", 12: "expenses, rest and travel abroad" };

export function area_promise(chart, S, area) {
  const plus = [], minus = [];
  const put = (v, w, text, plain) => (v > 0 ? plus : minus).push({ w: r1(Math.abs(w)), text, plain });
  const HP = (h) => HOUSE_PLAIN[h];
  const ref = S.ref_sign;
  for (const h of area.houses) {
    const lord = SIGN_LORDS[(ref + h - 1) % 12];
    const ps = S.planets[lord];
    const q = quality(ps);
    if (Math.abs(q) >= 0.25) put(q, Math.min(2, Math.abs(q)), `H${h} lord ${fmtQ(lord, ps)}`,
      q > 0 ? `${lord}, the planet in charge of ${HP(h)}, is in good shape in your chart.`
        : `${lord}, the planet in charge of ${HP(h)}, is under some strain in your chart.`);
    if (KENDRAS.includes(ps.house) || TRIKONAS.includes(ps.house)) put(1, 1, `H${h} lord ${lord} sits in H${ps.house}, an angle or trine`,
      `${lord}, which looks after ${HP(h)}, sits in one of the strongest spots in your chart.`);
    else if (DUSTHANAS.includes(ps.house) && !DUSTHANAS.includes(h)) put(-1, 1, `H${h} lord ${lord} sits in H${ps.house}, a dusthana`,
      `${lord}, which looks after ${HP(h)}, sits in a harder spot, so results here can take more work.`);
    for (const [p, o] of Object.entries(S.planets)) {
      if (p === lord) continue;
      const sits = o.house === h, asp = o.aspects.includes(h);
      if (!sits && !asp) continue;
      const how = sits ? "occupies" : "aspects";
      if (o.role === "yogakaraka" || o.role === "benefic") put(1, sits ? 1 : 0.75, `functional ${o.role} ${p} ${how} H${h}`,
        `${p}, a helpful planet for you, ${sits ? "sits in" : "looks at"} the part of your chart for ${HP(h)}.`);
      else if (o.role === "malefic") {
        if (UPACHAYAS.includes(h)) put(1, 0.5, `functional malefic ${p} ${how} H${h}, an upachaya where effort pays off`,
          `${p} adds some pressure to ${HP(h)}, but this is an area where hard work tends to pay off.`);
        else put(-1, sits ? 1 : 0.75, `functional malefic ${p} ${how} H${h}`,
          `${p} puts some pressure on ${HP(h)}.`);
      }
    }
    const sav = S.av.sav[(ref + h - 1) % 12];
    if (sav >= 30) put(1, 0.75, `H${h} has ${sav} SAV bindus`, `Overall, the planets give good backing to ${HP(h)}.`);
    else if (sav <= 24) put(-1, 0.75, `H${h} has only ${sav} SAV bindus`, `Overall, the planets give less backing to ${HP(h)}.`);
  }
  for (const k of area.karakas) {
    const ps = S.planets[k];
    if (ps.strength.score >= 1) put(1, 0.75, `significator ${k} is ${ps.strength.label} (${scored(ps).slice(0, 2).join(", ")})`,
      `${k}, the natural planet for this part of life, is in decent strength.`);
    else if (ps.strength.score <= -1) put(-1, 0.75, `significator ${k} is weak (${scored(ps).slice(0, 2).join(", ")})`,
      `${k}, the natural planet for this part of life, is on the weaker side.`);
  }
  const vk = AREA_VARGA[area.id];
  if (vk && chart.charts[vk]) {
    const lord = SIGN_LORDS[(ref + area.houses[0] - 1) % 12];
    const s = chart.charts[vk].bodies[lord];
    if (Object.hasOwn(EXALTATION, lord) && s === EXALTATION[lord][0]) put(1, 1, `H${area.houses[0]} lord ${lord} is exalted in ${vk}`, `${lord} is at its best in your ${VARGA_PLAIN[vk]}.`);
    else if (Object.hasOwn(EXALTATION, lord) && s === DEBILITATION[lord][0]) put(-1, 1, `H${area.houses[0]} lord ${lord} is debilitated in ${vk}`, `${lord} is at its weakest in your ${VARGA_PLAIN[vk]}.`);
    else if (SIGN_LORDS[s] === lord) put(1, 0.75, `H${area.houses[0]} lord ${lord} is in its own sign in ${vk}`, `${lord} is comfortable in your ${VARGA_PLAIN[vk]}.`);
  }
  const s = plus.reduce((a, x) => a + x.w, 0), c = minus.reduce((a, x) => a + x.w, 0);
  return { s: r1(s), c: r1(c), signal: promise_signal(s, c), plus: plus.sort((a, b) => b.w - a.w), minus: minus.sort((a, b) => b.w - a.w) };
}

// One net label per area. No contradictory sentences are produced from it.
export function promise_signal(s, c) {
  if (s >= 2 * c && s - c >= 4.5) return "strong";
  if (s > c && c >= 1.5) return "strong with effort";
  if (c >= 2 * s && c >= 2) return "slow to build";
  return "mixed";
}
export const SIGNAL_LABEL = { strong: "Strong promise", "strong with effort": "Strong with effort", mixed: "Mixed",
  "slow to build": "Slower, builds with effort" };

function dasha_link(S, lord, area) {
  const ps = S.planets[lord];
  const via = [];
  const own = ps.owns.filter((h) => area.houses.includes(h));
  if (own.length) via.push(`rules H${own.join(" & H")}`);
  if (area.houses.includes(ps.house)) via.push(`sits in H${ps.house}`);
  const asp = ps.aspects.filter((h) => area.houses.includes(h) && h !== ps.house);
  if (asp.length) via.push(`aspects H${asp.join(" & H")}`);
  if (area.karakas.includes(lord)) via.push("is its significator");
  if (NODES.includes(lord)) {
    const d = SIGN_LORDS[(S.ref_sign + ps.house - 1) % 12];
    const dl = S.planets[d];
    if (dl.owns.some((h) => area.houses.includes(h)) || area.houses.includes(dl.house)) via.push(`through its dispositor ${d}`);
  }
  return via;
}

function transit_hits(tp, refSign, area, settings) {
  const hits = [];
  for (const p of ["Jupiter", "Saturn"]) {
    const s = tp[p].sign;
    const h = house_from(s, refSign);
    const asp = aspected_signs(p, s, settings).map((x) => house_from(x, refSign));
    const t = area.houses.filter((x) => x === h || asp.includes(x));
    if (t.length) hits.push({ planet: p, sign: s, houses: t, how: t.includes(h) ? "transits" : "aspects" });
  }
  return hits;
}

// Resolve every area for one dasha window and date: natal promise x period activation x slow transits.
export function synthesis(chart, areas, mdLord, adLord, when) {
  const S = chart_state(chart);
  const settings = Settings.from_dict(chart.settings);
  const tp = T.transit_positions(when, settings);
  const moon = chart.planets.find((p) => p.name === "Moon").sign;
  const refs = chart.lagna.reliable ? [["Lagna", chart.lagna.sign], ["Moon", moon]] : [["Moon", moon]];
  const out = areas.map((area) => {
    const promise = area_promise(chart, S, area);
    const lords = [["md", mdLord], ["ad", adLord && adLord !== mdLord ? adLord : null]].filter(([, l]) => l);
    const dasha = lords.map(([lvl, l]) => ({ level: lvl, lord: l, via: dasha_link(S, l, area), q: r1(quality(S.planets[l])),
      role: S.planets[l].role, strength: S.planets[l].strength.label }));
    const dActive = dasha.some((d) => d.via.length);
    const trans = [];
    for (const [nm, rs] of refs) for (const t of transit_hits(tp, rs, area, settings)) {
      const bav = S.av.bav[t.planet][t.sign];
      trans.push({ ...t, from: nm, sign_name: SIGNS[t.sign], bav });
    }
    // Double transit: Jupiter and Saturn must both touch the same area house from the same reference.
    const dbl = [];
    for (const [nm] of refs) {
      const j = trans.find((t) => t.from === nm && t.planet === "Jupiter");
      const sa = trans.find((t) => t.from === nm && t.planet === "Saturn");
      if (j && sa) for (const h of j.houses) if (sa.houses.includes(h) && !dbl.includes(h)) dbl.push(h);
    }
    const tActive = dbl.length > 0;
    // period score: linked lords only, by role and strength. Transit score: Jupiter helps, Saturn helps in upachayas.
    const pScore = dasha.filter((d) => d.via.length).reduce((a, d) => a + d.q * (d.level === "md" ? 1 : 0.75), 0);
    let tScore = 0;
    const seen = new Set();
    for (const t of trans) {
      if (seen.has(t.planet)) continue;
      seen.add(t.planet);
      const bavW = t.bav >= 5 ? 0.5 : t.bav <= 2 ? -0.5 : 0;
      tScore += (t.planet === "Jupiter" ? 0.75 : t.houses.some((h) => UPACHAYAS.includes(h)) ? 0.25 : -0.5) + bavW;
    }
    const pv = promise.signal === "strong" ? 1.5 : promise.signal === "strong with effort" ? 0.75
      : promise.signal === "slow to build" ? -1 : 0;
    const net = r1(pv + (dActive ? pScore : 0) + (dActive ? tScore : 0));
    const state = dActive && tActive ? "in focus" : dActive ? "building" : tActive ? "stirring" : "quiet";
    const tone = state === "quiet" || state === "stirring" ? "background"
      : net >= 1.5 ? "supported" : net <= -1 ? "effort" : "mixed";
    return { id: area.id, title: area.title, words: area.words, note: area.note || null, promise, dasha, transits: trans,
      double_transit: dbl, state, tone, net, text: area_text(area, promise, dasha, trans, state, tone, dbl),
      simple: area_simple(area, promise, state, tone) };
  });
  return { as_of: fmtDate(when), ref: S.ref, md: mdLord, ad: adLord || null, areas: out, summary: summary(out), simple_summary: simple_summary(out),
    planets: S.planets, method: METHOD };
}

const STATE_WORD = { "in focus": "In focus", building: "Building", stirring: "Stirring", quiet: "Quiet" };
const TONE_WORD = { supported: "well supported", mixed: "mixed", effort: "asks for patience and effort", background: "" };

function area_text(area, promise, dasha, trans, state, tone, dbl) {
  const lk = dasha.filter((d) => d.via.length);
  const pp = SIGNAL_LABEL[promise.signal].toLowerCase();
  const who = lk.map((d) => `${d.lord} ${d.via[0]}`).join(" and ");
  if (state === "in focus")
    return `Natal promise: ${pp}. The period is switched on (${who}) and Jupiter and Saturn both touch H${dbl.join("/")} (double transit), so this is a live theme now, ${TONE_WORD[tone]}.`;
  if (state === "building")
    return `Natal promise: ${pp}. The period links to it (${who}) but Jupiter and Saturn do not yet meet on these houses, so it builds quietly.`;
  if (state === "stirring")
    return `Natal promise: ${pp}. Jupiter and Saturn both touch it (double transit) but the running period does not, so tradition reads this as passing activity rather than a main theme.`;
  return `Natal promise: ${pp}. Neither the period nor slow transits activate it right now.`;
}

// Plain-language versions for readers who don't know the jargon. Same signals, everyday words.
export const STATE_PLAIN = { "in focus": "big theme now", building: "slowly growing", stirring: "brief activity", quiet: "quiet" };
export const TONE_PLAIN = { supported: "looks good", mixed: "ups and downs", effort: "needs patience" };
export const PROMISE_PLAIN = { strong: "strong base", "strong with effort": "good base, needs effort", mixed: "mixed base",
  "slow to build": "builds slowly" };
const PROMISE_SENT = { strong: "Your birth chart gives this part of life a strong base.",
  "strong with effort": "Your birth chart gives this a good base, though it asks for effort.",
  mixed: "Your birth chart shows both strengths and weak spots here.",
  "slow to build": "Your birth chart suggests results here come slowly and with steady effort." };
const TONE_SENT = { supported: "Right now things here look well supported, so it is a good time to put energy into it.",
  mixed: "Expect a mix of easy and harder moments.",
  effort: "It may feel slow for now. Patience and steady effort help more than pushing hard.", background: "" };

function area_simple(area, promise, state, tone) {
  const nm = area.title.split(" & ")[0].split(" ")[0];
  const lead = state === "in focus" ? `${nm} is one of the big themes in your life right now. Your current planetary period and the slow-moving planets Jupiter and Saturn all point here.`
    : state === "building" ? `Your current planetary period is slowly bringing ${nm.toLowerCase()} forward. It may not feel big yet.`
      : state === "stirring" ? `Jupiter and Saturn are passing over this part of your chart, so you may notice short bursts of activity around ${nm.toLowerCase()}, but it isn't a main theme of this period.`
        : `Not much is being triggered around ${nm.toLowerCase()} right now.`;
  return [lead, PROMISE_SENT[promise.signal], TONE_SENT[tone]].filter(Boolean).join(" ");
}

function simple_summary(rows) {
  const nm = (r) => r.title.split(" ")[0].replace("&", "").toLowerCase();
  const and = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const focus = rows.filter((r) => r.state === "in focus"), build = rows.filter((r) => r.state === "building");
  const parts = [];
  if (focus.length) parts.push(`Your main themes right now: ${and(focus.map((r) => `${nm(r)} (${TONE_PLAIN[r.tone]})`))}.`);
  if (build.length) parts.push(`Slowly growing in the background: ${and(build.map(nm))}.`);
  if (!focus.length && !build.length) parts.push("This is a quieter chapter. No part of life is being strongly pushed forward right now.");
  return parts.join(" ");
}

function summary(rows) {
  const nm = (r) => r.title.split(" ")[0].replace("&", "").toLowerCase();
  const and = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const focus = rows.filter((r) => r.state === "in focus");
  const build = rows.filter((r) => r.state === "building");
  const parts = [];
  if (focus.length) parts.push(`In focus (period and transits agree): ${and(focus.map((r) => `${nm(r)}, ${TONE_WORD[r.tone]}`))}.`);
  if (build.length) parts.push(`Building through the period: ${and(build.map(nm))}.`);
  if (!focus.length && !build.length) parts.push("The running period has few direct links to the six life areas, so this is a quieter chapter.");
  return parts.join(" ");
}

export const METHOD = [
  "1. Chart state: each planet gets a functional role from the houses it rules counted from the Lagna (Moon if birth time is unknown). " +
    "Trikona lords are benefic, 3/6/11 lords malefic, the 8th lord malefic unless it also rules the 1st (Sun and Moon exempt), " +
    "natural benefics ruling angles turn neutral (kendradhipati), and a planet ruling both an angle and a trine is a yogakaraka.",
  "Strength adds dignity (with neecha bhanga softening a debilitation), combustion, vargottama, Navamsa dignity, dig bala and " +
    "the planet's own Ashtakavarga bindus. Retrograde is shown but not scored because schools disagree.",
  "2. Natal promise per area: house lords' role and strength and placement, functional benefics or malefics occupying or aspecting " +
    "the houses, SAV bindus, significator strength and the area's divisional chart (D10 career, D9 love). One label results: " +
    "strong (supports at least double the drags and clearly ahead), strong with effort, mixed, or slower.",
  "3. Timing: an area is 'in focus' only when a period lord (mahadasha or antardasha) rules, occupies or aspects its houses AND " +
    "Jupiter and Saturn both transit or aspect the same area house from the Lagna or from the Moon (the double transit rule). " +
    "Period link without the double transit = building. Double transit without the period = stirring (passing).",
  "4. The final tone combines the promise, the linked period lords' quality and the transits (with their Ashtakavarga bindus), " +
    "so each area gets one resolved sentence instead of separate rules that could contradict each other.",
];
