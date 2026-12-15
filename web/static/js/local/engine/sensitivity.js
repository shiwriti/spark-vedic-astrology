import { first_md_end } from "./dasha.js";
import * as E from "./ephemeris.js";
import { PLANETS, SIGNS, sign_of } from "./constants.js";
import { resolve_local_time } from "./timeutil.js";
import { nakshatra_of, navamsa_lon } from "./vargas.js";
import { dtMs, dtParts, fmtDateTime, pyFixed, pyFloorDiv, totalSeconds, tdMinutes } from "../util.js";

function window_(b) {
  if (b.time_accuracy === "unknown") {
    const d = dtMs(b.date.y, b.date.m, b.date.d);
    return [d, dtMs(b.date.y, b.date.m, b.date.d, 23, 59), 10];
  }
  const base = dtMs(b.date.y, b.date.m, b.date.d, b.time.h, b.time.mi);
  const m = b.time_accuracy === "approximate" ? b.uncertainty_minutes : 2;
  return [base - tdMinutes(m), base + tdMinutes(m), Math.max(1, Math.min(5, pyFloorDiv(m, 10) || 1))];
}

const LABELS = { lagna: "Ascendant (Lagna) sign and all house placements", d9_lagna: "Navamsa (D9) ascendant",
  moon_sign: "Moon sign", moon_nakshatra: "Moon nakshatra", moon_pada: "Moon nakshatra pada",
  dasha_at_birth: "Dasha running at birth", planet_signs: "Planet signs (D1)", planet_d9: "Planet Navamsa signs" };

export function analyse(b, s) {
  const [start, end, step] = window_(b);
  const seen = Object.fromEntries(Object.keys(LABELS).map((k) => [k, []]));
  const mdEnds = [];
  const yearDays = Number(s.dasha_year_days);
  for (let t = start; t <= end; t += tdMinutes(step)) {
    const p = dtParts(t);
    const rt = resolve_local_time({ y: p.year, m: p.month, d: p.day }, { h: p.hour, mi: p.minute }, b.tz_name, b.manual_offset);
    const jd = E.julday(rt.utc);
    const pos = E.planet_positions(jd, s);
    const asc = E.ascendant(jd, b.lat, b.lon, s);
    const moon = pos.Moon.lon;
    const nk = nakshatra_of(moon);
    const vals = {
      lagna: SIGNS[sign_of(asc)], d9_lagna: SIGNS[sign_of(navamsa_lon(asc))],
      moon_sign: SIGNS[sign_of(moon)], moon_nakshatra: nk.name,
      moon_pada: `${nk.name} pada ${nk.pada}`, dasha_at_birth: nk.lord,
      planet_signs: PLANETS.map((q) => `${q} ${SIGNS[sign_of(pos[q].lon)]}`).join(", "),
      planet_d9: PLANETS.map((q) => `${q} ${SIGNS[sign_of(navamsa_lon(pos[q].lon))]}`).join(", "),
    };
    for (const [k, v] of Object.entries(vals)) if (!seen[k].includes(v)) seen[k].push(v);
    mdEnds.push(first_md_end(moon, rt.utc, yearDays));
  }
  const items = [];
  for (const [k, vs] of Object.entries(seen)) {
    items.push({ item: LABELS[k], key: k, stable: vs.length === 1,
      values: !["planet_signs", "planet_d9"].includes(k) || vs.length === 1 ? vs : [`${vs.length} different combinations`] });
  }
  const spreadDays = totalSeconds(Math.max(...mdEnds), Math.min(...mdEnds)) / 86400;
  items.push({ item: "Vimshottari period dates", key: "dasha_dates", stable: spreadDays < 31,
    values: [`Dasha dates shift by up to ${pyFixed(spreadDays, 0)} days across the window`] });
  const always = b.time_accuracy !== "exact"
    ? ["House-based readings, house lordships and the Bhava Chalit depend on the ascendant.",
      "Sensitive divisional charts (e.g. the D9 ascendant, and D10 or D60 when added) change within minutes."] : [];
  return { window_local: [fmtDateTime(start), fmtDateTime(end)], step_minutes: step, accuracy: b.time_accuracy,
    items, notes: always,
    method: "The chart is recomputed across the birth-time window and each result is checked for change." };
}
