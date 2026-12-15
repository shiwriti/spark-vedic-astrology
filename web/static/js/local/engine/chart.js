// Assemble a complete, deterministic chart from birth data + settings (port of app/engine/chart.py).
import * as A from "./analysis.js";
import * as D from "./dasha.js";
import * as E from "./ephemeris.js";
import { GLYPH, PLANETS, SIGN_LORDS, SIGNS, fmt_deg, house_from, sign_of } from "./constants.js";
import { panchanga } from "./panchanga.js";
import { resolve_local_time } from "./timeutil.js";
import { ROADMAP_VARGAS, VARGA_DIVISIONS, VARGAS, chalit_houses, varga_sign, d9_signs, equal_chalit_cusps,
  nakshatra_of, navamsa_lon } from "./vargas.js";
import { badInput, dtMs, fmtDate, fmtDateTime, nowUtcMs, pyMod, pyRound } from "../util.js";

const UNKNOWN_TIME_REFERENCE = { h: 12, mi: 0 };

// date = {y, m, d}; time = {h, mi} | null
export class BirthData {
  constructor({ date, time, time_accuracy, uncertainty_minutes, lat, lon, tz_name, manual_offset = null }) {
    Object.assign(this, { date, time, time_accuracy, uncertainty_minutes, lat, lon, tz_name, manual_offset });
  }
  validate() {
    if (!["exact", "approximate", "unknown"].includes(this.time_accuracy))
      throw badInput("time_accuracy must be exact, approximate or unknown");
    if (this.time_accuracy !== "unknown" && this.time === null) throw badInput("Birth time is required unless it is marked unknown");
    if (!(this.lat >= -90 && this.lat <= 90 && this.lon >= -180 && this.lon <= 180)) throw badInput("Coordinates out of range");
    if (!(this.date.y >= 1800 && this.date.y <= 2399))
      throw badInput("Dates between 1800 and 2399 are supported by the installed ephemeris");
    if (this.time_accuracy === "approximate" && !(this.uncertainty_minutes >= 1 && this.uncertainty_minutes <= 720))
      throw badInput("Uncertainty must be between 1 and 720 minutes");
  }
}

export const calc_time = (b) => (b.time_accuracy !== "unknown" ? b.time : UNKNOWN_TIME_REFERENCE);

export function compute_chart(b, s, nowUtc = null) {
  b.validate();
  const ct = calc_time(b);
  const rt = resolve_local_time(b.date, ct, b.tz_name, b.manual_offset);
  const utc = rt.utc;
  const jd = E.julday(utc);
  const pos = E.planet_positions(jd, s);
  const asc = E.ascendant(jd, b.lat, b.lon, s);
  const lagna = sign_of(asc);
  const lons = Object.fromEntries(PLANETS.map((p) => [p, pos[p].lon]));
  const signs = Object.fromEntries(PLANETS.map((p) => [p, sign_of(lons[p])]));
  const lagnaReliable = b.time_accuracy !== "unknown";

  const comb = {}, dign = {}, planets = [];
  const d9 = d9_signs(lons);
  for (const p of PLANETS) {
    comb[p] = A.combustion(p, lons[p], lons.Sun, pos[p].speed < 0);
    dign[p] = A.dignity(p, lons[p], signs, s);
  }
  for (const p of PLANETS) {
    const nk = nakshatra_of(lons[p]);
    planets.push({
      name: p, glyph: GLYPH[p], lon: pyRound(lons[p], 4), sign: signs[p], sign_name: SIGNS[signs[p]],
      deg: pyRound(pyMod(lons[p], 30), 4), deg_fmt: fmt_deg(pyMod(lons[p], 30)),
      nakshatra: nk.name, pada: nk.pada, nak_lord: nk.lord,
      house: house_from(signs[p], lagna), house_from_moon: house_from(signs[p], signs.Moon),
      retro: pos[p].speed < 0,
      node_motion: (p === "Rahu" || p === "Ketu") && s.node_type === "mean" ? "mean nodes always move backward" : null,
      speed: pyRound(pos[p].speed, 4), combustion: comb[p], dignity: dign[p],
      aspects_houses: A.aspected_signs(p, signs[p], s).map((x) => house_from(x, lagna)),
      owns_houses: A.houses_owned(p, lagna),
      d9_sign: d9[p], d9_sign_name: SIGNS[d9[p]], vargottama: d9[p] === signs[p],
    });
  }
  const aspectsOn = {};
  for (let h = 1; h <= 12; h++) aspectsOn[h] = [];
  for (const pl of planets) for (const h of pl.aspects_houses) aspectsOn[h].push(pl.name);
  const houses = A.lordships(lagna).map((row) => ({ ...row, sign_name: SIGNS[row.sign],
    lord_house: house_from(signs[row.lord], lagna), lord_sign: SIGNS[signs[row.lord]],
    occupants: PLANETS.filter((p) => house_from(signs[p], lagna) === row.house), aspected_by: aspectsOn[row.house] }));

  const cusps = s.chalit === "sripati" ? E.sripati_cusps(jd, b.lat, b.lon, s) : equal_chalit_cusps(asc);
  const ch = chalit_houses(lons, cusps);
  const chalit = {
    cusps: cusps.map((c, i) => ({ house: i + 1, start: pyRound(c, 3), sign_name: SIGNS[sign_of(c)], deg_fmt: fmt_deg(pyMod(c, 30)) })),
    placements: Object.fromEntries(PLANETS.map((p) => [p, ch[p]])),
    shifted: PLANETS.filter((p) => ch[p] !== house_from(signs[p], lagna))
      .map((p) => ({ planet: p, rashi_house: house_from(signs[p], lagna), bhava: ch[p] })),
  };

  const vim = D.vimshottari(lons.Moon, utc, Number(s.dasha_year_days));
  const now = nowUtc ?? nowUtcMs();
  const cur = D.current(vim, now);
  const ascNk = nakshatra_of(asc);
  const bodies = () => Object.fromEntries(PLANETS.map((p) => [p, signs[p]]));
  const charts = {
    D1: { lagna_sign: lagna, bodies: bodies() },
    D9: { lagna_sign: sign_of(navamsa_lon(asc)), bodies: d9 },
    MOON: { lagna_sign: signs.Moon, bodies: bodies() },
    SUN: { lagna_sign: signs.Sun, bodies: bodies() },
    CHALIT: { lagna_sign: lagna, bhava: Object.fromEntries(PLANETS.map((p) => [p, ch[p]])) },
  };
  for (const n of VARGA_DIVISIONS) {
    if (n !== 9) charts[`D${n}`] = { lagna_sign: varga_sign(asc, n),
      bodies: Object.fromEntries(PLANETS.map((p) => [p, varga_sign(lons[p], n)])) };
  }
  return {
    engine: { version: E.ENGINE_VERSION, ephemeris: E.ephemeris_source(),
      ayanamsa_value: pyRound(E.ayanamsa_value(jd, s), 6), julian_day_ut: pyRound(jd, 6) },
    settings: s.to_dict(), settings_described: s.describe(),
    time: { ...rt.as_dict(), local_used: fmtDateTime(dtMs(b.date.y, b.date.m, b.date.d, ct.h, ct.mi)),
      accuracy: b.time_accuracy,
      basis: lagnaReliable ? "recorded birth time"
        : "birth time UNKNOWN. 12:00 local is only a reference for planetary positions, so the " +
          "ascendant, houses and time-sensitive results are not valid" },
    lagna: { lon: pyRound(asc, 4), sign: lagna, sign_name: SIGNS[lagna], deg_fmt: fmt_deg(pyMod(asc, 30)),
      nakshatra: ascNk.name, pada: ascNk.pada, lord: SIGN_LORDS[lagna],
      d9_sign: sign_of(navamsa_lon(asc)), d9_sign_name: SIGNS[sign_of(navamsa_lon(asc))], reliable: lagnaReliable },
    planets, houses, chalit, charts,
    vargas: VARGAS, roadmap_vargas: ROADMAP_VARGAS,
    yogas: A.detect_yogas(signs, lons, lagna, dign, comb, d9, s),
    panchanga: panchanga(utc, b.lat, b.lon, rt.offset_hours, s),
    dasha: { system: "Vimshottari", first_lord: vim.first_lord, balance_years: pyRound(vim.balance_years, 4),
      birth_nakshatra: nakshatra_of(lons.Moon).name,
      mahadashas: vim.mahadashas.map((m) => D.serialize(m, 3)),
      current: Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, { lord: v.lord, start: fmtDate(v.start), end: fmtDate(v.end) }])),
      as_of: fmtDate(now),
      method: "Moon's nakshatra lord starts the sequence. Balance = unelapsed fraction of the " +
        `nakshatra × that lord's years. Year = ${s.dasha_year_days} days.` },
  };
}
