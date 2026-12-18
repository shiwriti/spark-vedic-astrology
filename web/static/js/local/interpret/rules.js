// Explainable, rule-based interpretation engine (port of app/interpret/rules.py).
// kind: "fact" (calculated), "rule" (named traditional rule), "synthesis" (deterministic template, NOT AI).
import * as T from "../engine/transits.js";
import { DEBILITATION, DUSTHANAS, EXALTATION, KENDRAS, NATURAL_BENEFICS, NATURAL_MALEFICS, PLANETS, SIGN_LORDS, SIGNS,
  TRIKONAS, UPACHAYAS, house_from, ordinal } from "../engine/constants.js";
import { Settings } from "../engine/ephemeris.js";
import { aspected_signs } from "../engine/analysis.js";
import * as kb from "./kb.js";
import * as I from "./insight.js";
import { fmtDate, MS_DAY, imod, pyFloatStr, truthy } from "../util.js";


// Turns an engine dignity label into a readable clause, e.g. "friend's sign" -> ", in a friendly sign".
function dignityPhrase(label) {
  if (!label || label === "-") return "";
  if (label === "own sign") return ", in its own sign";
  if (label === "moolatrikona") return ", in its moolatrikona sign";
  const rel = { "friend's sign": "a friendly sign", "neutral's sign": "a neutral sign", "enemy's sign": "an enemy's sign" }[label];
  return rel ? `, in ${rel}` : `, ${label}`;
}

export const THEMES = {
  personality: { title: "Personality & temperament", houses: [1], karakas: ["Moon", "Sun"], varga: "D9",
    yoga_categories: ["Pancha Mahapurusha", "Moon-based"] },
  education: { title: "Education & learning", houses: [4, 5], karakas: ["Mercury", "Jupiter"], varga: "D24",
    yoga_categories: [] },
  career: { title: "Career & public life", houses: [10, 6], karakas: ["Sun", "Saturn", "Mercury"],
    yoga_categories: ["Raja yoga", "Pancha Mahapurusha"], varga: "D10" },
  relationships: { title: "Relationships & partnership", houses: [7], karakas: ["Venus"], yoga_categories: [], varga: "D9",
    convention: "Some traditions also use Jupiter as a significator of the husband in " +
      "a woman's chart. This app uses Venus for everyone unless you add that " +
      "convention in your own study." },
  finances: { title: "Finances & resources", houses: [2, 11], karakas: ["Jupiter"], varga: "D2",
    varga_note: "Parashari Hora (D2) only places planets in Leo (Sun's hora) or Cancer (Moon's hora). " +
      "It is read for the overall flavour of resources, not house by house.",
    yoga_categories: ["Dhana yoga"] },
  growth: { title: "Personal & spiritual growth", houses: [9, 12], karakas: ["Jupiter", "Ketu"], varga: "D20",
    yoga_categories: ["Viparita"] },
};

const PARASHARI = "Parashari principle (BPHS tradition)";
const VARGA_RULE = "Parashari varga reading (BPHS)";
const NODES = ["Rahu", "Ketu"];
const ANGLE_TRINE = [1, 4, 5, 7, 9, 10];
const SIX_EIGHT_TWELVE = [6, 8, 12];
const range12 = () => Array.from({ length: 12 }, (_, i) => i + 1);
const sortedNums = (it) => [...new Set(it)].sort((a, b) => a - b);
const intersects = (a, b) => a.some((x) => b.includes(x));

const _f = (kind, polarity, text, basis = "", highlight = null, convention = null) =>
  ({ kind, polarity, text, basis, highlight: highlight || [], convention });

export function frame(chart, ref = "lagna") {
  const P = Object.fromEntries(chart.planets.map((p) => [p.name, p]));
  const refSign = ref === "lagna" ? chart.lagna.sign : P.Moon.sign;
  const settings = Settings.from_dict(chart.settings);
  const houseOf = Object.fromEntries(PLANETS.map((p) => [p, house_from(P[p].sign, refSign)]));
  const asp = Object.fromEntries(range12().map((h) => [h, []]));
  for (const p of PLANETS) for (const s of aspected_signs(p, P[p].sign, settings)) asp[house_from(s, refSign)].push(p);
  const houses = {};
  for (const h of range12()) {
    const sign = (refSign + h - 1) % 12;
    const lord = SIGN_LORDS[sign];
    houses[h] = { sign, sign_name: SIGNS[sign], lord, lord_house: houseOf[lord],
      occupants: PLANETS.filter((p) => houseOf[p] === h), aspected_by: asp[h] };
  }
  const owns = Object.fromEntries(PLANETS.map((p) => [p, range12().filter((h) => houses[h].lord === p)]));
  return { ref, ref_sign: refSign, P, house_of: houseOf, houses, owns,
    label: ref === "lagna" ? "Lagna" : "Moon (Chandra lagna)" };
}

function _dignity_rule(p, pl, role, hl) {
  const d = pl.dignity.label;
  const compound = pl.dignity.compound;
  if (["exalted", "moolatrikona", "own sign"].includes(d))
    return _f("rule", "supportive", `${role} ${p} is ${d} in ${pl.sign_name}.`,
      "A planet in exaltation, moolatrikona or its own sign is traditionally considered strong.", hl, PARASHARI);
  if (d === "debilitated")
    return _f("rule", "challenging", `${role} ${p} is debilitated in ${pl.sign_name}.`,
      "A debilitated planet is traditionally considered weak. Check Neecha Bhanga conditions.", hl, PARASHARI);
  if (compound === "great enemy" || compound === "enemy")
    return _f("rule", "challenging", `${role} ${p} is in the sign of a ${compound} (${pl.sign_name}).`,
      "Placement in an inimical sign (compound relationship) is traditionally considered uncomfortable.",
      hl, "Panchadha maitri (compound relationship), BPHS");
  if (compound === "great friend" || compound === "friend")
    return _f("rule", "supportive", `${role} ${p} is in the sign of a ${compound} (${pl.sign_name}).`,
      "Placement in a friendly sign (compound relationship) is traditionally considered comfortable.",
      hl, "Panchadha maitri (compound relationship), BPHS");
  return null;
}

const plural = (xs) => (xs.length === 1 ? "s" : "");

export function house_factors(fr, h, yogas) {
  const out = [];
  const H = fr.houses[h];
  const lord = H.lord, lh = H.lord_house;
  const pl = fr.P[lord];
  const sig = kb.house_significations(h);
  out.push(_f("fact", "neutral",
    `${ordinal(h)} house (${sig.slice(0, 4).join(", ")}) from the ${fr.label}: ${H.sign_name}, ruled by ${lord}. ` +
    `${lord} sits in the ${ordinal(lh)} house (${pl.sign_name}).`,
    "Calculated: whole-sign houses.", [`house:${h}`, `lord:${h}`]));
  if (KENDRAS.includes(lh) || TRIKONAS.includes(lh)) {
    out.push(_f("rule", "supportive", `The ${ordinal(h)} lord is in a ${KENDRAS.includes(lh) ? "kendra" : "trikona"} (${ordinal(lh)}).`,
      "Lords placed in kendras (1, 4, 7, 10) or trikonas (1, 5, 9) are traditionally considered well placed.",
      [`lord:${h}`], PARASHARI));
  } else if (DUSTHANAS.includes(lh)) {
    if (DUSTHANAS.includes(h)) {
      out.push(_f("rule", "mixed", `The ${ordinal(h)} lord (a dusthana lord) is itself in a dusthana (${ordinal(lh)}).`,
        "Viparita principle: a dusthana lord in a dusthana can reduce that house's difficulties, " +
        "though authors differ on the conditions.", [`lord:${h}`], "Viparita Raja yoga (B. V. Raman)"));
    } else {
      out.push(_f("rule", "challenging", `The ${ordinal(h)} lord is in a dusthana (${ordinal(lh)}).`,
        "Lords in the 6th, 8th or 12th are traditionally said to make their house's matters work " +
        "through effort, obstacles, service or distance.", [`lord:${h}`], PARASHARI));
    }
  }
  const link = kb.house_significations(lh);
  out.push(_f("synthesis", "neutral",
    `Link: the ${ordinal(h)} lord in the ${ordinal(lh)} connects ${sig[0]} with ${link.slice(0, 3).join(", ")}.`,
    "Template: a house lord carries its house's matters into the house it occupies.", [`lord:${h}`, `house:${lh}`]));
  const r = _dignity_rule(lord, pl, `The ${ordinal(h)} lord`, [`lord:${h}`]);
  if (r) out.push(r);
  if (truthy(pl.combustion) && truthy(pl.combustion.combust))
    out.push(_f("rule", "challenging", `The ${ordinal(h)} lord ${lord} is combust (${pl.combustion.distance}° from the Sun).`,
      "Combust planets are traditionally said to give their results less visibly or less freely.",
      [`lord:${h}`, "planet:Sun"], "Surya Siddhanta orbs"));
  if (pl.retro && !NODES.includes(lord))
    out.push(_f("rule", "mixed", `The ${ordinal(h)} lord ${lord} is retrograde.`,
      "Interpretations differ: some read retrograde planets as strong (cheshta bala), others as " +
      "delayed or internalised results.", [`lord:${h}`], "Conventions differ"));
  if (truthy(pl.vargottama))
    out.push(_f("rule", "supportive", `The ${ordinal(h)} lord ${lord} is vargottama (same sign in D1 and D9).`,
      "Vargottama planets are traditionally considered steady and reliable.", [`lord:${h}`, "d9"], PARASHARI));
  const d9 = pl.d9_sign;
  if (Object.hasOwn(EXALTATION, lord)) {
    if (d9 === EXALTATION[lord][0])
      out.push(_f("rule", "supportive", `In the Navamsa, the ${ordinal(h)} lord ${lord} is in its exaltation sign (${SIGNS[d9]}).`,
        "Divisional-chart factor: Navamsa strength is traditionally said to support the planet's delivery.", ["d9"], PARASHARI));
    else if (d9 === DEBILITATION[lord][0])
      out.push(_f("rule", "challenging", `In the Navamsa, the ${ordinal(h)} lord ${lord} is in its debilitation sign (${SIGNS[d9]}).`,
        "Divisional-chart factor: Navamsa weakness is traditionally said to reduce the planet's delivery.", ["d9"], PARASHARI));
  }
  for (const p of H.occupants) {
    if (NATURAL_BENEFICS.has(p)) {
      out.push(_f("rule", "supportive", `Natural benefic ${p} occupies the ${ordinal(h)}.`,
        "Natural benefics in a house are traditionally said to protect and nourish it.", [`planet:${p}`], PARASHARI));
    } else if (NATURAL_MALEFICS.has(p)) {
      if (UPACHAYAS.includes(h))
        out.push(_f("rule", "supportive", `Natural malefic ${p} occupies the ${ordinal(h)}, an upachaya house.`,
          "Malefics in upachaya houses (3, 6, 10, 11) are traditionally said to improve with time and effort.",
          [`planet:${p}`], PARASHARI));
      else
        out.push(_f("rule", "challenging", `Natural malefic ${p} occupies the ${ordinal(h)}.`,
          "Natural malefics in a non-upachaya house are traditionally said to add pressure to it.",
          [`planet:${p}`], PARASHARI));
    }
  }
  const aspB = H.aspected_by.filter((p) => !H.occupants.includes(p));
  const ben = aspB.filter((p) => p === "Jupiter" || p === "Venus");
  const mal = aspB.filter((p) => p === "Saturn" || p === "Mars");
  if (ben.length)
    out.push(_f("rule", "supportive", `${ben.join(" and ")} aspect${plural(ben)} the ${ordinal(h)}.`,
      "Aspects (drishti) of Jupiter and Venus are traditionally considered protective.", ben.map((p) => `aspects:${p}`), PARASHARI));
  if (mal.length)
    out.push(_f("rule", UPACHAYAS.includes(h) ? "supportive" : "challenging",
      `${mal.join(" and ")} aspect${plural(mal)} the ${ordinal(h)}.`,
      "Aspects of Saturn and Mars add discipline or pressure. In upachaya houses this is often read as helpful.",
      mal.map((p) => `aspects:${p}`), PARASHARI));
  return out;
}

export function karaka_factors(fr, karakas) {
  const out = [];
  for (const k of karakas) {
    const pl = fr.P[k];
    const h = fr.house_of[k];
    out.push(_f("fact", "neutral", `Significator (karaka) ${k} (${kb.planet_karakas(k).slice(0, 3).join(", ")}) is in ` +
      `${pl.sign_name}, the ${ordinal(h)} house from the ${fr.label}.`, "Calculated.", [`planet:${k}`]));
    const r = _dignity_rule(k, pl, "Significator", [`planet:${k}`]);
    if (r) out.push(r);
    if (DUSTHANAS.includes(h) && k !== "Ketu")
      out.push(_f("rule", "mixed", `Significator ${k} is in a dusthana (${ordinal(h)}).`,
        "Traditionally read as results arriving through effort, service or inner work.", [`planet:${k}`], PARASHARI));
    if (truthy(pl.combustion) && truthy(pl.combustion.combust))
      out.push(_f("rule", "challenging", `Significator ${k} is combust.`,
        "Combustion is traditionally said to reduce a planet's independent expression.", [`planet:${k}`], "Surya Siddhanta orbs"));
  }
  return out;
}

function _lean(factors) {
  const s = factors.filter((f) => f.polarity === "supportive").length;
  const c = factors.filter((f) => f.polarity === "challenging").length;
  let lean;
  if (s >= c * 2 && s) lean = "mostly supportive";
  else if (c >= s * 2 && c) lean = "more challenging than supportive";
  else lean = "mixed";
  return [lean, s, c];
}

function _varga_dignity(planet, sign) {
  if (Object.hasOwn(EXALTATION, planet) && EXALTATION[planet][0] === sign) return "exalted";
  if (Object.hasOwn(DEBILITATION, planet) && DEBILITATION[planet][0] === sign) return "debilitated";
  if (!NODES.includes(planet) && SIGN_LORDS[sign] === planet) return "own sign";
  return null;
}

export function varga_place(chart, vk, planet) {
  const v = chart.charts[vk];
  const sign = v.bodies[planet];
  return { sign, sign_name: SIGNS[sign], house: house_from(sign, v.lagna_sign), dignity: _varga_dignity(planet, sign) };
}

export function varga_factors(chart, theme) {
  const vk = theme.varga;
  if (!vk) return [];
  const info = chart.vargas[vk];
  const v = chart.charts[vk];
  const vl = v.lagna_sign;
  const tag = `${vk} ${info.name}`;
  const out = [];
  if (theme.varga_note) {
    out.push(_f("rule", "neutral", theme.varga_note, info.method, [`varga:${vk}`], VARGA_RULE));
  } else {
    const lord = SIGN_LORDS[vl];
    const lp = varga_place(chart, vk, lord);
    out.push(_f("fact", "neutral", `${tag}: the ascendant is ${SIGNS[vl]} (lord ${lord}). ${lord} sits in ` +
      `${lp.sign_name}, the ${ordinal(lp.house)} of the ${vk}.`,
      `Calculated: ${info.method}`, [`varga:${vk}`, "vhouse:1", `vplanet:${lord}`]));
    for (const h of theme.houses) {
      const sg = (vl + h - 1) % 12;
      const hl = SIGN_LORDS[sg];
      const hp = varga_place(chart, vk, hl);
      const occ = PLANETS.filter((p) => v.bodies[p] === sg);
      out.push(_f("fact", "neutral", `${vk} house ${h} is ${SIGNS[sg]}, lord ${hl} (in the ${ordinal(hp.house)} of the ${vk})` +
        (occ.length ? `, occupied by ${occ.join(", ")}.` : ", with no occupants."),
        "Calculated.", [`varga:${vk}`, `vhouse:${h}`, `vplanet:${hl}`, ...occ.map((o) => `vplanet:${o}`)]));
      if (SIX_EIGHT_TWELVE.includes(hp.house))
        out.push(_f("rule", "mixed", `In the ${vk}, the ${ordinal(h)} lord ${hl} falls in a dusthana (${ordinal(hp.house)}).`,
          "Traditionally read as results that come through effort or obstacles in this area.",
          [`varga:${vk}`, `vplanet:${hl}`], VARGA_RULE));
      else if (ANGLE_TRINE.includes(hp.house))
        out.push(_f("rule", "supportive", `In the ${vk}, the ${ordinal(h)} lord ${hl} is in a kendra/trikona (${ordinal(hp.house)}).`,
          "Lords in angles or trines of a varga are traditionally read as strengthening that varga's theme.",
          [`varga:${vk}`, `vplanet:${hl}`], VARGA_RULE));
    }
  }
  for (const k of theme.karakas) {
    const kp = varga_place(chart, vk, k);
    const same = kp.sign === chart.charts.D1.bodies[k];
    out.push(_f("fact", "neutral", `Significator ${k} is in ${kp.sign_name} in the ${vk}` +
      (theme.varga_note ? "" : `, the ${ordinal(kp.house)} from the ${vk} ascendant`) +
      (same ? ", the same sign as in D1." : "."), "Calculated.", [`varga:${vk}`, `vplanet:${k}`]));
    if (kp.dignity === "exalted" || kp.dignity === "own sign")
      out.push(_f("rule", "supportive", `${k} is ${kp.dignity} in the ${vk}.`,
        "A significator dignified in the relevant varga is traditionally read as strengthening the theme.",
        [`varga:${vk}`, `vplanet:${k}`], VARGA_RULE));
    else if (kp.dignity === "debilitated")
      out.push(_f("rule", "challenging", `${k} is debilitated in the ${vk}.`,
        "Traditionally read as this significator needing more effort to deliver in this area. " +
        "Check for cancellation factors in D1.", [`varga:${vk}`, `vplanet:${k}`], VARGA_RULE));
  }
  return out;
}

export function dasha_factors(chart, fr, theme) {
  const out = [];
  const cur = chart.dasha.current;
  const vk = theme.varga;
  for (const [level, label] of [["md", "Mahadasha"], ["ad", "Antardasha"], ["pd", "Pratyantardasha"]]) {
    if (!Object.hasOwn(cur, level)) continue;
    const lord = cur[level].lord;
    const owns = fr.owns[lord];
    const sits = fr.house_of[lord];
    const links = sortedNums([...owns, sits]).filter((x) => theme.houses.includes(x));
    const isKaraka = theme.karakas.includes(lord);
    const aspects = theme.houses.filter((h) => fr.houses[h].aspected_by.includes(lord));
    const period = `${label} of ${lord} (${cur[level].start} → ${cur[level].end})`;
    const base = `${period}: ${lord} rules house(s) ${owns.join(", ") || "none (node)"} and sits in the ` +
      `${ordinal(sits)} from the ${fr.label}.`;
    out.push(_f("fact", "neutral", base, "Calculated: Vimshottari.", ["dasha", `planet:${lord}`]));
    if (vk && !theme.varga_note) {
      const vp = varga_place(chart, vk, lord);
      const vpol = ANGLE_TRINE.includes(vp.house) || vp.dignity === "exalted" || vp.dignity === "own sign" ? "supportive"
        : vp.dignity === "debilitated" ? "challenging" : SIX_EIGHT_TWELVE.includes(vp.house) ? "mixed" : "neutral";
      out.push(_f("fact", vpol, `In the ${vk} (${chart.vargas[vk].name}), ${label.toLowerCase()} lord ${lord} is in ` +
        `${vp.sign_name}, the ${ordinal(vp.house)} house` + (vp.dignity ? `, ${vp.dignity}` : "") + ".",
        "Calculated. Kendra/trikona placement or dignity in the theme's varga is traditionally read as " +
        "the period delivering more fully in this area.", [`varga:${vk}`, `vplanet:${lord}`], VARGA_RULE));
    }
    if (links.length || isKaraka || aspects.length) {
      const why = [];
      if (links.length) why.push(`connected to house(s) ${links.join(", ")} by ownership or placement`);
      if (aspects.length) why.push(`aspects house(s) ${aspects.join(", ")}`);
      if (isKaraka) why.push("is a significator of this theme");
      const pol = _lean([_dignity_rule(lord, fr.P[lord], "", [])].filter(Boolean))[0];
      out.push(_f("rule", pol === "mostly supportive" ? "supportive" : pol.startsWith("more") ? "challenging" : "mixed",
        `This theme is activated during the ${label.toLowerCase()} because ${lord} ${why.join(", and ")}.`,
        "A dasha lord is traditionally said to bring forward the houses it rules, occupies and aspects, " +
        "coloured by its own strength.", ["dasha"], "Vimshottari (BPHS)"));
    } else {
      out.push(_f("rule", "neutral", `${lord} has no direct link to this theme's houses or significators.`,
        "Indirect links (nakshatra lord, conjunctions) may still matter but are not evaluated here.", ["dasha"], "Vimshottari (BPHS)"));
    }
  }
  return out;
}

const TRANSIT_NOTES = {
  Jupiter: ["supportive", "Jupiter's transit is traditionally read as expansion, guidance and support."],
  Saturn: ["mixed", "Saturn's transit is traditionally read as a period asking for patience, structure and steady effort."],
  Rahu: ["mixed", "Rahu's transit is traditionally read as intensity, ambition or unconventional developments."],
  Ketu: ["mixed", "Ketu's transit is traditionally read as detachment, review or inner focus."],
};

// when = naive UTC ms
export function transit_factors(chart, fr, theme, when, tp = null) {
  const settings = Settings.from_dict(chart.settings);
  tp = tp || T.transit_positions(when, settings);
  const out = [];
  for (const p of ["Jupiter", "Saturn", "Rahu", "Ketu"]) {
    const s = tp[p].sign;
    const h = house_from(s, fr.ref_sign);
    const asp = aspected_signs(p, s, settings).map((x) => house_from(x, fr.ref_sign));
    const touched = theme.houses.filter((x) => x === h || asp.includes(x));
    if (touched.length) {
      const [pol, rule] = TRANSIT_NOTES[p];
      const how = touched.includes(h) ? "transits" : "aspects";
      out.push(_f("fact", "neutral", `On ${fmtDate(when)}, ${p} is in ${SIGNS[s]} (the ${ordinal(h)} from your ${fr.label}) and ${how} ` +
        `house(s) ${touched.join(", ")}.`, "Calculated: current sidereal positions.", ["transit"]));
      out.push(_f("rule", pol, `${p} in transit over/aspecting this theme's houses.`, rule, ["transit"], "Gochara"));
    }
  }
  return out;
}

export function interpret(chart, themeId, ref, when, sensitivity = null) {
  const theme = THEMES[themeId];
  const fr = frame(chart, ref);
  let natal = [];
  for (const h of theme.houses) natal = natal.concat(house_factors(fr, h, chart.yogas));
  natal = natal.concat(karaka_factors(fr, theme.karakas));
  for (const y of chart.yogas) {
    if (truthy(y.present) && theme.yoga_categories.includes(y.category))
      natal.push(_f("rule", !y.id.startsWith("kemadruma") ? "supportive" : "mixed",
        `${y.name}: ${y.facts.slice(0, 2).join(" ")}`, y.notes, [], y.convention));
  }
  const [lean, s, c] = _lean(natal);
  const vfac = varga_factors(chart, theme);
  const dashas = dasha_factors(chart, fr, theme);
  const settings = Settings.from_dict(chart.settings);
  const tp = T.transit_positions(when, settings);
  const trans = transit_factors(chart, fr, theme, when, tp);
  const dlean = _lean(dashas)[0];
  const active = dashas.some((f) => f.kind === "rule" && f.text.includes("activated"));
  const tlean = trans.length ? _lean(trans)[0] : null;

  const sig = kb.house_significations(theme.houses[0]);
  const combined = [`Natal indications for ${theme.title.toLowerCase()} look ${lean} ` +
    `(${s} supportive and ${c} challenging factors listed, but counting factors is a teaching aid, not a probability).`];
  if (active) combined.push("The current dasha period links to this theme, so tradition would say these natal indications are " +
    `'switched on' now (${dlean}).`);
  else combined.push("The current dasha period has no direct link to this theme, so tradition would treat it as a " +
    "background theme for now.");
  const cur = chart.dasha.current;
  const levels = ["md", "ad", "pd"].filter((k) => Object.hasOwn(cur, k));
  if (truthy(cur.ad)) {
    const chain = levels.map((k) => cur[k].lord).join(" › ");
    const nxt = (Object.hasOwn(cur, "pd") ? cur.pd : cur.ad).end;
    combined.splice(1, 0, `On ${fmtDate(when)} the running period is ${chain} (this sub-period ends ${nxt}).`);
  }
  const vk = theme.varga;
  if (vk && !theme.varga_note && truthy(cur.ad)) {
    const places = levels.map((k) => `${cur[k].lord} in the ${ordinal(varga_place(chart, vk, cur[k].lord).house)}`);
    combined.push(`In the ${vk} (${chart.vargas[vk].name}), the divisional chart for this theme, the period ` +
      `lords sit as follows: ${places.join(", ")}.`);
  }
  if (trans.length) combined.push(`Slow transits currently touch this theme's houses (${tlean}). Transits are read as timing that ` +
    "operates within what the natal chart and dasha allow.");
  else combined.push("No slow transit (Jupiter, Saturn, Rahu, Ketu) is touching these houses at the moment.");
  const conflicts = natal.filter((f) => f.polarity === "challenging").map((f) => f.text);
  if (s && c) combined.push("Supporting and challenging indications coexist. A typical traditional reading is that " +
    `${sig[0]} develops through effort around the challenging points listed below.`);
  const warnings = [];
  if (ref === "moon") warnings.push("Houses are counted from the Moon (Chandra lagna) because the birth time is unknown or the " +
    "Moon frame was selected.");
  if (truthy(sensitivity)) {
    const lag = sensitivity.items.find((i) => i.key === "lagna");
    if (lag && !lag.stable && ref === "lagna")
      warnings.push("Your ascendant changes within the birth-time uncertainty window " +
        `(${lag.values.join(" / ")}), so house-based factors here may not apply.`);
  }
  if (vk && chart.time.accuracy !== "exact")
    warnings.push(`The ${vk} ascendant changes roughly every ${pyFloatStr(chart.vargas[vk].lagna_part_minutes_approx)} minutes of ` +
      "birth time. With an approximate or unknown time, the varga houses here may not apply.");
  if (theme.missing) warnings.push(theme.missing);
  if (theme.convention) warnings.push(theme.convention);
  const sky = ["Jupiter", "Saturn", "Rahu", "Ketu", "Mars", "Sun"].map((p) => ({ planet: p, sign: SIGNS[tp[p].sign],
    house: house_from(tp[p].sign, fr.ref_sign), retro: tp[p].retro }));
  const period = Object.fromEntries(levels.map((k) => [k, cur[k]]));
  return { theme: themeId, title: theme.title, frame: fr.label, natal, dasha: dashas,
    varga: vk, varga_info: vk ? (chart.vargas[vk] ?? null) : null, varga_factors: vfac,
    period, sky, transit: trans, combined: { kind: "synthesis", text: combined, challenging_points: conflicts },
    warnings, as_of: fmtDate(when),
    disclaimer: "Guidance for reflection, not prediction. Your choices shape your path." };
}

// start = naive UTC ms
export function timeline(chart, ref, start, months = 36, themeId = null, includePd = false) {
  const fr = frame(chart, ref);
  const end = start + Math.trunc(months * 30.44) * MS_DAY;
  const theme = themeId ? (THEMES[themeId] ?? null) : null;
  const vk = theme ? theme.varga : undefined;
  const settings = Settings.from_dict(chart.settings);
  const rows = [];
  const themeList = Object.values(THEMES);
  const ings = T.find_ingresses(start, end, settings, ["Saturn", "Jupiter", "Rahu"]);
  const ictx = I.context(chart, fr, settings, start, ings, varga_place);

  const dashaRow = (kind, chain, lord, a0, a1, parents) => {
    const houses = sortedNums([...fr.owns[lord], fr.house_of[lord]]);
    const aspected = range12().filter((h) => fr.houses[h].aspected_by.includes(lord));
    const themes = themeList.filter((t) => intersects(t.houses, houses) || t.karakas.includes(lord)).map((t) => t.title);
    const row = { type: kind, start: a0, end: a1, lord, title: `${chain} period`,
      basis: `${lord} rules ${fr.owns[lord].join(", ") || "no houses"} and sits in the ` +
        `${ordinal(fr.house_of[lord])} from the ${fr.label}${dignityPhrase(fr.P[lord].dignity.label)}.`, themes };
    let vp = null;
    if (theme) {
      row.relevant = intersects(theme.houses, [...houses, ...aspected]) || theme.karakas.includes(lord);
      if (vk && !theme.varga_note) {
        vp = varga_place(chart, vk, lord);
        row.varga = `${vk}: ${lord} in ${vp.sign_name}, ${ordinal(vp.house)} house` + (vp.dignity ? ` (${vp.dignity})` : "");
        row.varga_house = vp.house;
      }
    }
    row.insight = { ...I.dashaInsight(ictx, lord, parents, a0, a1), plain: I.dashaPlain(fr, lord, vp && vk, vp) };
    rows.push(row);
  };

  const s0 = fmtDate(start), s1 = fmtDate(end);
  for (const md of chart.dasha.mahadashas) {
    for (const ad of md.sub) {
      if (ad.end < s0 || ad.start > s1) continue;
      dashaRow("dasha", `${md.lord} – ${ad.lord}`, ad.lord, ad.start, ad.end, [md.lord]);
      if (includePd) {
        for (const pd of ad.sub || []) {
          if (pd.end < s0 || pd.start > s1) continue;
          dashaRow("sub-period", `${md.lord} – ${ad.lord} – ${pd.lord}`, pd.lord, pd.start, pd.end, [md.lord, ad.lord]);
        }
      }
    }
  }

  const dashaAt = (d) => {
    const md = chart.dasha.mahadashas.find((x) => x.start <= d && d < x.end);
    const ad = md?.sub.find((x) => x.start <= d && d < x.end);
    const pd = ad?.sub?.find((x) => x.start <= d && d < x.end);
    return { md: md?.lord, ad: ad?.lord, pd: pd?.lord };
  };
  const nxt = {};
  for (const ing of [...ings].sort((a, b) => b.utc - a.utc)) {
    ing.until = nxt[ing.planet] ?? null;
    nxt[ing.planet] = fmtDate(ing.utc);
  }
  for (const ing of ings) {
    const to = SIGNS.indexOf(ing.to);
    const h = house_from(to, fr.ref_sign);
    const asp = aspected_signs(ing.planet, to, settings).map((x) => house_from(x, fr.ref_sign));
    let title = `${ing.planet} enters ${ing.to}`;
    const touched = new Set([h, ...asp]);
    if (ing.planet === "Rahu") {
      const k = (to + 6) % 12;
      title += ` (Ketu enters ${SIGNS[k]})`;
      touched.add(house_from(k, fr.ref_sign));
    }
    const themes = themeList.filter((t) => t.houses.some((x) => touched.has(x))).map((t) => t.title);
    let extra = "";
    if (ing.planet === "Saturn") {
      const ss = T.sade_sati(to, fr.P.Moon.sign);
      if (ss.active) extra = ` ${ss.status}.`;
    }
    const row = { type: "transit", start: fmtDate(ing.utc), end: ing.until, lord: ing.planet, title,
      basis: `${ordinal(h)} house from the ${fr.label}, and it aspects the ${asp.map(ordinal).join(", ")}. ` +
        `It is ${ordinal(house_from(to, fr.P.Moon.sign))} from the Moon.${extra}`, themes };
    if (theme) row.relevant = theme.houses.some((x) => touched.has(x));
    row.insight = I.transitInsight(ictx, ing, dashaAt);
    rows.push(row);
  }
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  rows.sort((a, b) => cmp(a.start, b.start) || (a.type !== "dasha") - (b.type !== "dasha"));
  return rows;
}
