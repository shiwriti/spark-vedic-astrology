// Chart-aware learning: template context, lesson rendering, chart quizzes and practice (port of app/learn/engine.py).
import { NAKSHATRAS, PLANETS, SIGNS, ordinal } from "../engine/constants.js";
import * as kb from "../interpret/kb.js";
import { frame, house_factors } from "../interpret/rules.js";
import { loadJSON } from "../data.js";
import { truthy } from "../util.js";
import { Random } from "./pyrandom.js";

const KEY = /\{([a-z0-9_]+)\}/g;
const _join = (xs) => (xs.length ? xs.map(String).join(", ") : "none");
const ands = (xs) => xs.map(String).join(" and ") || "no houses";

let LESSONS = null;
export async function lessons() { LESSONS = LESSONS || await loadJSON("lessons.json"); return LESSONS; }

export function build_context(chart, transitRows = null, sade = null) {
  const P = Object.fromEntries(chart.planets.map((p) => [p.name, p]));
  const L = chart.lagna;
  const ll = L.lord;
  const pc = chart.panchanga;
  const c = {
    lagna_sign: L.sign_name, lagna_degree: L.deg_fmt, lagna_nakshatra: L.nakshatra,
    lagna_lord: ll, lagna_lord_house: String(P[ll].house), lagna_lord_sign: P[ll].sign_name,
    lagna_lord_dignity: P[ll].dignity.label,
    moon_sign: P.Moon.sign_name, moon_house: String(P.Moon.house),
    moon_nakshatra: P.Moon.nakshatra, moon_pada: String(P.Moon.pada),
    moon_nakshatra_lord: P.Moon.nak_lord, sun_sign: P.Sun.sign_name, sun_house: String(P.Sun.house),
    d9_lagna_sign: L.d9_sign_name,
    vargottama_planets: _join(PLANETS.filter((p) => truthy(P[p].vargottama))),
    yogas_present: _join(chart.yogas.filter((y) => truthy(y.present)).map((y) => y.name)),
    birth_time_accuracy: chart.time.accuracy,
    tithi: pc.tithi.name, vara: pc.vara.name, birth_nakshatra: pc.nakshatra.name, nitya_yoga: pc.yoga.name,
    karana: pc.karana.name,
  };
  for (const h of chart.houses) {
    const n = h.house;
    c[`h${n}_sign`] = h.sign_name;
    c[`h${n}_lord`] = h.lord;
    c[`h${n}_lord_house`] = String(h.lord_house);
    c[`h${n}_lord_sign`] = h.lord_sign;
    c[`h${n}_occupants`] = _join(h.occupants);
  }
  for (const p of PLANETS) {
    const k = p.toLowerCase();
    c[`${k}_sign`] = P[p].sign_name;
    c[`${k}_house`] = String(P[p].house);
    c[`${k}_degree`] = P[p].deg_fmt;
    c[`${k}_nakshatra`] = P[p].nakshatra;
    c[`${k}_dignity`] = P[p].dignity.label;
    c[`${k}_retro`] = P[p].retro ? "retrograde" : "direct";
    c[`${k}_aspects_houses`] = _join(P[p].aspects_houses);
    c[`${k}_owns`] = ands(P[p].owns_houses);
    c[`d9_${k}_sign`] = P[p].d9_sign_name;
  }
  const cur = chart.dasha.current;
  for (const lvl of ["md", "ad"]) {
    if (Object.hasOwn(cur, lvl)) {
      const lord = cur[lvl].lord;
      c[`${lvl}_lord`] = lord;
      c[`${lvl}_end`] = cur[lvl].end;
      c[`${lvl}_lord_owns`] = ands(P[lord].owns_houses);
      c[`${lvl}_lord_house`] = String(P[lord].house);
    }
  }
  if (Object.hasOwn(cur, "md")) c.md_start = cur.md.start;
  if (transitRows && transitRows.length) {
    const tr = Object.fromEntries(transitRows.map((r) => [r.planet, r]));
    c.transit_date = chart.dasha.as_of;
    for (const p of ["saturn", "jupiter", "rahu"]) {
      const r = tr[p[0].toUpperCase() + p.slice(1)];
      c[`t_${p}_sign`] = r.sign;
      c[`t_${p}_house_from_lagna`] = r.house_from_lagna ? String(r.house_from_lagna) : "unknown";
      c[`t_${p}_house_from_moon`] = String(r.house_from_moon);
    }
  }
  if (truthy(sade)) c.sade_sati = sade.status;
  return c;
}

export const fill = (text, ctx) => text.replace(KEY, (_, k) => (Object.hasOwn(ctx, k) ? ctx[k] : "(not available)"));

export function resolve_highlight(tok, chart) {
  if (tok === "dasha" && Object.hasOwn(chart.dasha.current, "md")) return `planet:${chart.dasha.current.md.lord}`;
  return tok;
}

export function render_lesson(lesson, chart, ctx) {
  const out = {};
  for (const [k, v] of Object.entries(lesson)) if (k !== "chart_steps" && k !== "chart_quiz") out[k] = v;
  const g = kb.glossary(), refs = kb.references();
  out.glossary = (lesson.key_terms || []).filter((t) => Object.hasOwn(g, t)).map((t) => ({ id: t, ...g[t] }));
  out.references_full = (lesson.references || []).filter((r) => Object.hasOwn(refs, r)).map((r) => refs[r]);
  if (chart === null) {
    out.chart_steps = [];
    out.chart_quiz = [];
    return out;
  }
  const lagnaOk = chart.lagna.reliable;
  out.chart_steps = (lesson.chart_steps || []).map((st) => {
    const usesLagna = [...st.text.matchAll(KEY)].map((m) => m[1]).some((k) =>
      k.startsWith("lagna") || k.startsWith("h") || k.startsWith("d9_lagna") || k.endsWith("_house") || k.endsWith("_owns"));
    return { text: fill(st.text, ctx), highlight: (st.highlight || []).map((t) => resolve_highlight(t, chart)),
      uncertain: usesLagna && !lagnaOk };
  });
  out.chart_quiz = (lesson.chart_quiz || []).map((q) => chart_quiz(q, ctx));
  return out;
}

const POOLS = { signs: SIGNS, planets: PLANETS, houses: Array.from({ length: 12 }, (_, i) => String(i + 1)), nakshatras: NAKSHATRAS };

export function chart_quiz(q, ctx) {
  const answer = Object.hasOwn(ctx, q.answer_key) ? ctx[q.answer_key] : "";
  const pool = POOLS[q.options_from].filter((x) => x !== answer);
  const rng = new Random(`${q.q}|${answer}`);
  const opts = [...rng.sample(pool, 3), answer];
  rng.shuffle(opts);
  return { q: fill(q.q, ctx), options: opts, answer: opts.indexOf(answer), explain: fill(q.explain, ctx) };
}

export function practice_prompt(chart, seed = null) {
  const rng = new Random(seed);
  const h = rng.choice([1, 2, 4, 5, 7, 9, 10, 11]);
  const H = chart.houses.find((x) => x.house === h);
  return { id: `house-lord-${h}`, house: h,
    prompt: `Your ${ordinal(h)} house is ${H.sign_name}, and its lord ${H.lord} sits in the ` +
      `${ordinal(H.lord_house)} house (${H.lord_sign}). How would you interpret this for ` +
      `${kb.house_significations(h).slice(0, 3).join(", ")}?`,
    highlight: [`house:${h}`, `lord:${h}`, `house:${H.lord_house}`] };
}

export function practice_feedback(chart, house, answer) {
  const fr = frame(chart, chart.lagna.reliable ? "lagna" : "moon");
  const factors = house_factors(fr, house, chart.yogas);
  const text = (answer || "").toLowerCase();
  const H = fr.houses[house];
  const lp = fr.P[H.lord];
  const checks = [
    ["mentioned the lord's placement house", [String(H.lord_house), ordinal(H.lord_house).toLowerCase(),
      ...kb.house_significations(H.lord_house).slice(0, 4).map((s) => s.toLowerCase())]],
    ["considered the lord's dignity/sign", [lp.dignity.label.split("'")[0], H.lord.toLowerCase(),
      lp.sign_name.toLowerCase(), "dignity", "exalt", "debilit", "own"]],
    ["considered occupants or aspects", ["aspect", "drishti", "occup", "conjunct",
      ...[...H.occupants, ...H.aspected_by].map((p) => p.toLowerCase())]],
    ["used the house's own significations", kb.house_significations(house).slice(0, 5).map((s) => s.toLowerCase())],
    ["acknowledged nuance or mixed indications", ["but", "however", "mixed", "although", "depends", "may", "might"]],
  ];
  const covered = [], missed = [];
  for (const [label, words] of checks) (words.some((w) => w && text.includes(w)) ? covered : missed).push(label);
  return { covered, missed, factors,
    alternatives: [
      "Some astrologers weigh the lord's nakshatra lord and its condition, which this exercise does not score.",
      "Results also depend on dasha timing. A placement is described as most noticeable during its lord's periods.",
      "Different schools (e.g. KP, Jaimini) would approach the same question with different techniques."],
    uncertainty: chart.lagna.reliable ? null : "Birth time is unknown, so houses are counted from the Moon for this exercise.",
    note: "Feedback is keyword-based and meant to prompt reflection, not to grade correctness." };
}
