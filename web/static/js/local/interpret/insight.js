// Deterministic enrichment for timeline rows: plain-language focus, supportive/challenging factors,
// period-lord interplay, Jupiter–Saturn double transit and dasha × transit overlap.
// Everything is computed from calculated positions with named traditional rules; nothing is AI-generated.
// JS-only addition (row.insight); the Python reference engine does not produce it.
import * as T from "../engine/transits.js";
import { DUSTHANAS, KENDRAS, SIGN_LORDS, SIGNS, TRIKONAS, house_from, ordinal } from "../engine/constants.js";
import { aspected_signs, natural_relation } from "../engine/analysis.js";
import { fmtDate } from "../util.js";
import * as AV from "../engine/ashtakavarga.js";
import { chart_state, functional_role } from "../engine/chart_state.js";

export const HOUSE_AREAS = {
  1: "self, health & life direction", 2: "family, speech & savings", 3: "courage, skills & initiative",
  4: "home, mother & inner peace", 5: "learning, creativity & children", 6: "daily work, service & competition",
  7: "partnership & marriage", 8: "change, research & shared resources", 9: "fortune, teachers & beliefs",
  10: "career & public role", 11: "gains, friends & networks", 12: "expenses, rest & distant places",
};
const TRANSIT_VERB = { Jupiter: "supports", Saturn: "tests and structures", Rahu: "amplifies", Ketu: "detaches from" };
const NODES = ["Rahu", "Ketu"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mon = (d) => (d ? `${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : "onward");
const span = (a, b) => (b ? `${mon(a)} – ${mon(b)}` : `from ${mon(a)}`);
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const DIG = { exalted: "exalted", moolatrikona: "in its moolatrikona sign", "own sign": "in its own sign", debilitated: "debilitated" };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ords = (hs) => list(hs.map(ordinal));

// Sign-occupancy segments for the slow planets across the window (start positions + ingresses).
export function context(chart, fr, settings, startUtc, ings, vargaPlace) {
  const pos = T.transit_positions(startUtc, settings);
  const segs = {};
  for (const p of ["Jupiter", "Saturn", "Rahu"]) {
    const out = [];
    let from = fmtDate(startUtc), sign = pos[p].sign;
    for (const ing of ings.filter((x) => x.planet === p)) {
      const d = fmtDate(ing.utc);
      if (d > from) out.push({ from, to: d, sign });
      from = d; sign = SIGNS.indexOf(ing.to);
    }
    out.push({ from, to: null, sign });
    segs[p] = out;
  }
  segs.Ketu = segs.Rahu.map((s) => ({ ...s, sign: (s.sign + 6) % 12 }));
  return { chart, fr, settings, segs, vargaPlace, av: AV.forChart(chart), S: chart_state(chart) };
}

const overlaps = (s, a, b) => s.from < (b ?? "9999") && (s.to ?? "9999") > a;
const clip = (s, a, b) => [s.from > a ? s.from : a, !s.to ? b : !b ? s.to : s.to < b ? s.to : b];
const touches = (ctx, p, sign, target) => sign === target || aspected_signs(p, sign, ctx.settings).includes(target);
const houseSign = (fr, h) => (fr.ref_sign + h - 1) % 12;

// Each factor carries a traditional-strength weight (dignity and yogakaraka 2, vargottama 1.5, most placements and
// lordships 1, mild relationships 0.75). Tone compares the weighted sums, so one strong factor outweighs two weak ones.
// Weights are an ordering of importance, not probabilities.
function factors() {
  const F = { plus: [], minus: [], pw: [], mw: [], s: 0, c: 0 };
  F.add = (arr, w, text) => {
    arr.push(text);
    if (arr === F.plus) { F.pw.push(w); F.s += w; } else { F.mw.push(w); F.c += w; }
  };
  return F;
}
const avNote = (ctx) => (ctx.av.reliable ? "" : " (approximate, birth time unknown)");
const avW = (ctx, w) => (ctx.av.reliable ? w : w / 2);

function lordFactors(ctx, lord) {
  const { fr, chart } = ctx;
  const P = fr.P[lord], h = fr.house_of[lord], owns = fr.owns[lord];
  const F = factors(), { plus, minus } = F, add = F.add;
  const d = P.dignity || {}, cs = ctx.S.planets[lord];
  if (["exalted", "moolatrikona", "own sign"].includes(d.label)) add(plus, 2, `${lord} is ${DIG[d.label]}, strong enough to deliver what it promises.`);
  else if (d.label === "debilitated") {
    if (cs.strength.tags.some((t) => t.includes("neecha bhanga"))) add(minus, 0.5, `${lord} is debilitated, but neecha bhanga (cancellation) applies, so the weakness is largely repaired and can turn to strength with effort.`);
    else add(minus, 2, `${lord} is debilitated, so its results usually need more effort or come later.`);
  }
  else if (["great friend", "friend"].includes(d.compound)) add(plus, (d.compound === "great friend" ? 1 : 0.75), `${lord} sits in a ${d.compound}'s sign (compound relationship) and is at ease there.`);
  else if (["great enemy", "enemy"].includes(d.compound)) add(minus, (d.compound === "great enemy" ? 1 : 0.75), `${lord} sits in an ${d.compound === "enemy" ? "enemy" : "great enemy"}'s sign (compound relationship) and is less at ease.`);

  if (NODES.includes(lord)) {
    if ([3, 6, 11].includes(h)) add(plus, 1, `Nodes traditionally do well in the 3rd, 6th and 11th, and ${lord} is in the ${ordinal(h)}.`);
    else if (DUSTHANAS.includes(h)) add(minus, 1, `${lord} in the ${ordinal(h)} (a dusthana). Expect intensity or upheaval around ${HOUSE_AREAS[h]}.`);
  } else if (KENDRAS.includes(h) || TRIKONAS.includes(h)) {
    add(plus, 1, `Placed in the ${ordinal(h)}, ${TRIKONAS.includes(h) ? "a trine (trikona)" : "an angle (kendra)"}. That is a visible, productive position.`);
  } else if ([3, 11].includes(h)) {
    add(plus, 0.75, `Placed in the ${ordinal(h)}, an upachaya (growth) house, where results improve with time and effort.`);
  } else if (DUSTHANAS.includes(h)) {
    if (owns.some((x) => DUSTHANAS.includes(x))) add(plus, 1, `Rules a dusthana and sits in one (${ordinal(h)}). This is a Viparita pattern, where setbacks can turn into gains.`);
    else add(minus, 1, `Placed in the ${ordinal(h)}, a dusthana. Results come through effort, change or letting go.`);
  }

  // Functional role for this frame (chart_state.js): what the lord's house rulership makes it for this Lagna or Moon.
  const disp = SIGN_LORDS[P.sign], node = NODES.includes(lord);
  const role = functional_role(node ? disp : lord, fr.ref_sign);
  const who = node ? `${lord} acts for its sign lord ${disp}, which` : lord;
  if (role.role === "yogakaraka") add(plus, 2, `${who} rules both an angle and a trine (${ords(role.owns)}), so it is a yogakaraka for this ${fr.label}, traditionally the most helpful lord.`);
  else if (role.role === "benefic") add(plus, 1.5, `${who} is a functional benefic for this ${fr.label}: it rules the ${ords(role.owns)}.`);
  else if (role.role === "malefic") add(minus, 1.5, `${who} is a functional malefic for this ${fr.label}: it rules the ${ords(role.owns)}, so the period carries the effort side of those houses.`);
  else if (role.role === "mixed") add(plus, 0.5, `${who} has a mixed functional role: it rules a trine and a harder house (${ords(role.owns)}), so results come with some effort.`);
  if (cs.strength.tags.some((t) => t.startsWith("dig bala"))) add(plus, 1, `${lord} has dig bala (directional strength) in the ${ordinal(cs.house)} from the Lagna, which strengthens its results.`);

  if (P.combustion?.combust) add(minus, 1, `${lord} is combust (within ${P.combustion.orb}° of the Sun), so its significations can feel overshadowed.`);

  const d9 = ctx.vargaPlace(chart, "D9", lord);
  if (d9.sign === P.sign) add(plus, 1.5, `${lord} is vargottama (same sign in D1 and D9), so the promise holds steady.`);
  if (d9.dignity === "debilitated") add(minus, 1.5, `${lord} is debilitated in the Navamsa (D9). The outer promise may lack inner backing.`);
  else if (d9.dignity) add(plus, 1, `${lord} is ${DIG[d9.dignity]} in the Navamsa (D9), so inner strength backs the results.`);
  if (!NODES.includes(lord)) {
    const b = ctx.av.bav[lord][P.sign];
    if (b >= 5) add(plus, b >= 6 ? 1.5 : 1, `${lord} has ${b} of 8 Ashtakavarga bindus in its own natal sign, a sign of inner strength${avNote(ctx)}.`);
    else if (b <= 2) add(minus, 1, `${lord} has only ${b} of 8 Ashtakavarga bindus in its natal sign, so it works with less support${avNote(ctx)}.`);
  }
  return F;
}

function pairFactor(fr, a, b) {
  if (a === b) return { polarity: "neutral", text: `${b} within its own period, where its themes are most concentrated.` };
  const pos = house_from(fr.P[b].sign, fr.P[a].sign);
  const rel = natural_relation(b, a), relBack = natural_relation(a, b);
  const nat = rel === relBack ? `${a} and ${b} are natural ${rel === "neutral" ? "neutrals" : rel + "s"}` : `${b} treats ${a} as ${rel}, ${a} treats ${b} as ${relBack}`;
  const cls = [6, 8].includes(pos) ? ["challenging", "a 6/8 (shadashtaka) relationship in which the two agendas tend to pull apart"]
    : [2, 12].includes(pos) ? ["challenging", "a 2/12 relationship in which support flows unevenly between them"]
      : ["supportive", `a ${[1, 7].includes(pos) ? "1/7" : [4, 10].includes(pos) ? "4/10" : [5, 9].includes(pos) ? "5/9" : "3/11"} relationship in which they cooperate`];
  const friendly = rel !== "enemy" && relBack !== "enemy";
  const polarity = cls[0] === "supportive" && friendly ? "supportive" : cls[0] === "challenging" && !friendly ? "challenging" : "mixed";
  const where = pos === 1 ? `${b} is conjunct ${a} (same sign)` : `${b} sits ${ordinal(pos)} from ${a}`;
  return { polarity, text: `${where}: ${cls[1]}. ${nat}.` };
}

function doubleTransit(ctx, houses, a, b) {
  const out = {};
  for (const j of ctx.segs.Jupiter.filter((s) => overlaps(s, a, b))) {
    for (const s of ctx.segs.Saturn.filter((x) => overlaps(x, a, b) && overlaps(x, j.from, j.to))) {
      for (const h of houses) {
        const hs = houseSign(ctx.fr, h);
        if (!touches(ctx, "Jupiter", j.sign, hs) || !touches(ctx, "Saturn", s.sign, hs)) continue;
        const [f0, f1] = clip(j, a, b), [g0, g1] = clip(s, f0, f1);
        const cur = out[h];
        out[h] = cur ? [cur[0] < g0 ? cur[0] : g0, !cur[1] || !g1 ? null : cur[1] > g1 ? cur[1] : g1] : [g0, g1];
      }
    }
  }
  return Object.entries(out).map(([h, [x, y]]) => ({ house: +h, from: x, to: y }));
}

const DT_RULE = "Double transit: Jupiter and Saturn both reaching a house (by occupation or aspect) is a widely used modern Parashari timing check for when a house's promise is triggered.";

// Everyday-language versions of the dasha and transit lines, used by the app's Simple reading style.
const AREA = (h) => HOUSE_AREAS[h].replace(" & ", " and ");
const nm = (p) => (p === "Sun" || p === "Moon" ? `the ${p}` : p);
const DIG_PLAIN = { exalted: "at its very strongest", moolatrikona: "in one of its strongest signs", "own sign": "in its own sign, where it feels at home",
  "friend's sign": "in a friendly sign", "enemy's sign": "in a sign where it feels uneasy", debilitated: "at its weakest" };
const VDIG_PLAIN = { exalted: "at its strongest", "own sign": "in its own sign", debilitated: "at its weakest" };
const VARGA_PLAIN = { D2: "wealth chart (D2)", D9: "marriage chart (D9)", D10: "career chart (D10)", D24: "learning chart (D24)" };
const spot = (h) => (KENDRAS.includes(h) ? "a strong spot" : TRIKONAS.includes(h) ? "a lucky spot" : DUSTHANAS.includes(h) ? "a tougher spot" : null);
const MOVE_PLAIN = {
  Jupiter: "Jupiter usually brings growth, help and good advice to the areas it touches.",
  Saturn: "Saturn usually asks for patience, steady work and responsibility in the areas it touches.",
  Rahu: "Rahu brings hunger for more and some restlessness. Ketu brings a wish to step back and let go.",
};

export function dashaPlain(fr, lord, vk = null, vp = null) {
  const occ = fr.house_of[lord], owns = fr.owns[lord], Who = cap(nm(lord));
  let why;
  const ruled = owns.filter((x) => x !== occ).map(AREA);
  const join = (xs) => (xs.length === 2 ? `${xs[0]}, as well as ${xs[1]}` : list(xs));
  const head = `Your attention turns to ${AREA(occ)}.`;
  if (NODES.includes(lord)) {
    const disp = SIGN_LORDS[fr.P[lord].sign];
    why = `${Who} has no sign of its own, so it works for ${nm(disp)}, the owner of the sign it sits in. `
      + `That brings ${join(fr.owns[disp].map(AREA))} into the story too.`;
  } else {
    const dig = DIG_PLAIN[fr.P[lord].dignity.label];
    why = (owns.includes(occ) ? `${Who} looks after this part of your life and sits right in it` : `${Who}, the planet running this period, sits here`)
      + (dig ? `, ${dig}.` : ".") + (ruled.length ? ` It also looks after ${join(ruled)}, so those come up too.` : "");
  }
  let varga = null;
  if (vk && vp) {
    const d = VDIG_PLAIN[vp.dignity], sp = spot(vp.house);
    const mixed = d && sp && (vp.dignity === "debilitated") !== (sp === "a tougher spot");
    const desc = d && sp ? `${d}${mixed ? ", though" : " and"} in ${sp}` : d || (sp ? `in ${sp}` : `in the ${ordinal(vp.house)} house`);
    varga = `In your ${VARGA_PLAIN[vk] || `${vk} chart`}, ${nm(lord)} is ${desc}.`;
  }
  return { head, why, varga };
}

export function dashaInsight(ctx, lord, parents, a0, a1) {
  const { fr } = ctx;
  const occ = fr.house_of[lord], owns = fr.owns[lord];
  let headline;
  if (NODES.includes(lord)) {
    const disp = SIGN_LORDS[fr.P[lord].sign];
    headline = `${cap(HOUSE_AREAS[occ])} come to the fore. ${lord} also acts for its sign lord ${disp} (rules ${ords(fr.owns[disp]) || "no houses"}).`;
  } else {
    const ruled = owns.filter((x) => x !== occ).map((x) => HOUSE_AREAS[x]);
    headline = `${cap(HOUSE_AREAS[occ])}, ${ruled.length ? `fuelled by ${list(ruled)}` : "where this lord is at home"}.`;
  }
  const F = lordFactors(ctx, lord), { plus, minus } = F;
  const pairs = [];
  if (parents.length) {
    const p = pairFactor(fr, parents[parents.length - 1], lord);
    pairs.push(p);
    if (parents.length > 1 && parents[0] !== parents[1]) pairs.push(pairFactor(fr, parents[0], lord));
  }
  const keyHouses = [...new Set([occ, ...owns])].sort((x, y) => x - y);
  const dt = doubleTransit(ctx, keyHouses, a0, a1).map((x) =>
    ({ ...x, text: `Jupiter and Saturn both reach your ${ordinal(x.house)} (${HOUSE_AREAS[x.house]}), ${span(x.from, x.to)}.` }));

  const overlap = [];
  for (const p of ["Jupiter", "Saturn", "Rahu", "Ketu"]) {
    for (const s of ctx.segs[p].filter((x) => overlaps(x, a0, a1))) {
      const [f, t] = clip(s, a0, a1);
      const how = s.sign === fr.P[lord].sign ? `conjoins natal ${lord}`
        : touches(ctx, p, s.sign, fr.P[lord].sign) ? `aspects natal ${lord}` : null;
      const h = house_from(s.sign, fr.ref_sign);
      const ruled = owns.includes(h) ? `moves through your ${ordinal(h)}, a house ${lord} rules` : null;
      if (how || ruled) overlap.push({ planet: p, from: f, to: t, reinforce: p === "Jupiter",
        text: `${p} in ${SIGNS[s.sign]} ${[how, ruled].filter(Boolean).join(" and ")}, so it ${TRANSIT_VERB[p]} this period (${span(f, t)}).` });
    }
  }
  if (!overlap.length) overlap.push({ planet: null, text: `No slow-planet transit touches natal ${lord} or its houses during this period. The natal promise and the dasha carry it.` });
  const s = F.s + pairs.filter((x) => x.polarity === "supportive").length + (dt.length ? 1 : 0);
  const c = F.c + pairs.filter((x) => x.polarity === "challenging").length;
  return { headline, tone: tone(s, c), plus, minus, pw: F.pw, mw: F.mw, pairs, double: dt, overlap, rule_dt: DT_RULE };
}

export function transitInsight(ctx, ing, dashaAt) {
  const { fr, settings } = ctx;
  const p = ing.planet, to = SIGNS.indexOf(ing.to), d = fmtDate(ing.utc);
  const h = house_from(to, fr.ref_sign);
  const aspH = aspected_signs(p, to, settings).map((x) => house_from(x, fr.ref_sign));
  let headline = `Spotlight on your ${ordinal(h)}: ${HOUSE_AREAS[h]}` + (aspH.length ? `. It also aspects ${list(aspH.map((x) => HOUSE_AREAS[x]))}.` : ".");
  const F = factors(), { plus, minus, add } = F;
  const moonH = house_from(to, fr.P.Moon.sign);
  const gGood = T.GOCHARA_GOOD[p].includes(moonH);
  add(gGood ? plus : minus, 1, `${ordinal(moonH)} from the natal Moon, traditionally ${gGood ? "favourable" : "challenging"} for ${p} (classical gochara, vedha not checked).`);
  let kSign = null;
  if (p === "Rahu") {
    kSign = (to + 6) % 12;
    const kh = house_from(kSign, fr.ref_sign);
    headline = `Rahu amplifies your ${ordinal(h)} (${HOUSE_AREAS[h]}), while Ketu loosens your ${ordinal(kh)} (${HOUSE_AREAS[kh]}).`;
  }
  const natal = [];
  for (const q of Object.keys(fr.P)) {
    if (q === p || (NODES.includes(q) && NODES.includes(p))) continue;
    const qs = fr.P[q].sign;
    if (qs === to) natal.push(`conjoins natal ${q}`);
    else if (kSign !== null && qs === kSign) natal.push(`Ketu conjoins natal ${q}`);
    else if (touches(ctx, p, to, qs)) natal.push(`aspects natal ${q}`);
  }
  if (p === "Saturn") {
    const ss = T.sade_sati(to, fr.P.Moon.sign);
    if (ss.active) add(minus, 1.5, `${ss.status}. Tradition reads this as a period of pressure, responsibility and maturing.`);
  }
  avTransit(ctx, p, to, F);
  if (kSign !== null) avTransit(ctx, "Ketu", kSign, F);
  const dt = [];
  if (p === "Jupiter" || p === "Saturn") {
    const other = p === "Jupiter" ? "Saturn" : "Jupiter";
    const os = ctx.segs[other].find((x) => x.from <= d && (!x.to || x.to > d));
    if (os) {
      const jS = p === "Jupiter" ? to : os.sign, sS = p === "Saturn" ? to : os.sign;
      for (let x = 1; x <= 12; x++) {
        const hs = houseSign(fr, x);
        if (touches(ctx, "Jupiter", jS, hs) && touches(ctx, "Saturn", sS, hs)) dt.push(x);
      }
    }
  }
  const run = dashaAt(d);
  const overlap = [];
  for (const L of [run.ad, run.pd].filter(Boolean)) {
    const hits = [];
    if (fr.P[L].sign === to) hits.push(`conjoins natal ${L}`);
    else if (touches(ctx, p, to, fr.P[L].sign)) hits.push(`aspects natal ${L}`);
    const hH = [h, ...aspH].filter((x) => fr.owns[L].includes(x));
    if (hH.length) hits.push(`activates the ${ords([...new Set(hH)])}, which ${L} rules`);
    overlap.push(hits.length
      ? { planet: L, reinforce: true, text: `Links to your running ${L} ${L === run.ad ? "antardasha" : "pratyantar"}: ${list(hits)}. This transit is more likely to be felt.` }
      : { planet: L, reinforce: false, text: `Does not touch the running ${L} ${L === run.ad ? "antardasha" : "pratyantar"} lord or its houses, so it is more of a background influence.` });
  }
  const dtInfo = dt.length ? [{ text: `With this move, Jupiter and Saturn together reach your ${ords(dt)} (${list(dt.map((x) => HOUSE_AREAS[x]))}).`, houses: dt }] : [];
  const ss = p === "Saturn" ? T.sade_sati(to, fr.P.Moon.sign) : null;
  const plain = {
    head: kSign !== null ? `Rahu stirs up ${AREA(h)}, while Ketu loosens your hold on ${AREA(house_from(kSign, fr.ref_sign))}.`
      : `${p} moves into your ${AREA(h)} area.` + (aspH.length ? ` It also touches ${list(aspH.map((x) => AREA(x).split(",")[0]))}.` : ""),
    why: `${MOVE_PLAIN[p] || ""} Counted from your Moon sign, ${gGood ? "this is traditionally a helpful spot" : "this spot is traditionally seen as testing, so results may be mixed"}.`
      + (ss && ss.active ? ` It is also a heavier Saturn phase (${ss.status.split(" (")[0]}), a time for patience rather than worry.` : ""),
  };
  return { headline, plain, tone: tone(F.s, F.c), plus, minus, pw: F.pw, mw: F.mw, natal, double: dtInfo, overlap, rule_dt: DT_RULE };
}

// Ashtakavarga check for a transit: the moving planet's own BAV bindus in the sign it enters, plus that sign's SAV.
// Rahu and Ketu have no BAV, so only SAV is read for them.
function avTransit(ctx, p, sign, F) {
  const { av } = ctx, sn = SIGNS[sign], sav = av.sav[sign], note = avNote(ctx);
  if (!NODES.includes(p)) {
    const b = av.bav[p][sign];
    if (b >= 5) F.add(F.plus, avW(ctx, b >= 6 ? 2 : 1.5), `${p} has ${b} of 8 bindus in ${sn} in its own Ashtakavarga, so this transit is traditionally well supported${note}.`);
    else if (b === 4) F.add(F.plus, avW(ctx, 0.5), `${p} has 4 of 8 bindus in ${sn} in its own Ashtakavarga, an average score${note}.`);
    else F.add(F.minus, avW(ctx, b <= 1 ? 2 : 1.5), `${p} has only ${b} of 8 bindus in ${sn} in its own Ashtakavarga, so results of this transit tend to be thin or need more effort${note}.`);
  }
  if (sav >= 30) F.add(F.plus, avW(ctx, 1), `${sn} holds ${sav} Sarvashtakavarga points (average is 28), a well-resourced sign for ${p} to move through${note}.`);
  else if (sav <= 25) F.add(F.minus, avW(ctx, 1), `${sn} holds only ${sav} Sarvashtakavarga points (average is 28), a less resourced sign for ${p}${note}.`);
}

function tone(s, c) {
  if (s + c < 0.5) return "neutral";
  if (s + c <= 1.25) return s >= c ? "lean-supportive" : "lean-challenging";
  if (s >= c * 2) return "supportive";
  if (c >= s * 2) return "challenging";
  if (s >= c * 1.4) return "lean-supportive";
  if (c >= s * 1.4) return "lean-challenging";
  return "mixed";
}
