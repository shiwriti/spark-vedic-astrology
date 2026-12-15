// Daily panchang for a civil date and place (port of app/engine/daily.py).
import * as E from "./ephemeris.js";
import { NAK_SPAN, NAKSHATRAS, NITYA_YOGAS, SIGNS, WEEKDAY_LORDS, WEEKDAYS } from "./constants.js";
import { _karana_name, _next_boundary, _sun_moon, _tithi_name } from "./panchanga.js";
import { wall_to_utc, utc_to_wall } from "./timeutil.js";
import { badInput, dtMs, dtParts, fmtDateTime, isoDate, pyMod, pyFloorDiv, pyRound, MS_DAY } from "../util.js";

const RAHU_KAAL = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA = [5, 4, 3, 2, 1, 7, 6];
const GULIKA = [7, 6, 5, 4, 3, 2, 1];
const CHOGHADIYA = [["Udveg", "Sun", "inauspicious"], ["Char", "Venus", "neutral"], ["Labh", "Mercury", "auspicious"],
  ["Amrit", "Moon", "auspicious"], ["Kaal", "Saturn", "inauspicious"], ["Shubh", "Jupiter", "auspicious"],
  ["Rog", "Mars", "inauspicious"]];
const CHOG_DAY_START = [0, 3, 6, 2, 5, 1, 4];
const CHALDEAN = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];

export const METHOD = {
  Day: "The Vedic day runs from local sunrise to the next sunrise. Sunrise/sunset: Sun's upper limb, standard refraction, sea level.",
  Limbs: "Tithi = (Moon − Sun)/12°, karana = 6°, nitya yoga = (Sun + Moon)/13°20′, nakshatra = Moon/13°20′ " +
    "(sidereal, profile-independent Lahiri). Each limb is listed with its end time until the next sunrise.",
  "Rahu Kaal, Yamaganda, Gulika": "Daytime split into 8 equal parts. The weekday decides which part (common North/South Indian table).",
  Abhijit: "8th of 15 equal daytime muhurtas. Many traditions do not use it on Wednesdays.",
  "Brahma muhurta": "14th of 15 equal night muhurtas (previous sunset → sunrise), i.e. two muhurtas before sunrise ending one muhurta before it.",
  Choghadiya: "Day and night each split into 8 parts. The sequence starts from the weekday lord's choghadiya (Gujarati/North Indian usage).",
  Hora: "Day and night each split into 12 unequal hours. The first day hora belongs to the weekday lord, then the Chaldean order.",
};
export const NOT_INCLUDED = ["Lunar month (amanta/purnimanta) and samvat", "Durmuhurta and Varjyam",
  "Tarabala/Chandrabala for a person", "Muhurta selection for specific activities"];

function riseSet(jdStart, lat, lon, body = "SE_SUN") {
  const swe = E.getSwe();
  const geo = [lon, lat, 0.0];
  const r = swe.rise_trans(jdStart, swe[body], null, swe.SEFLG_SWIEPH, swe.SE_CALC_RISE, geo, 1013.25, 15.0);
  const s = swe.rise_trans(jdStart, swe[body], null, swe.SEFLG_SWIEPH, swe.SE_CALC_SET, geo, 1013.25, 15.0);
  return [r ? r[0] : null, s ? s[0] : null];
}

// date = {y, m, d}; nowUtc = naive UTC ms or null
export function daily_panchang(date, lat, lon, tzName, settings = null, nowUtc = null) {
  settings = settings || new E.Settings();
  const loc = (jd) => (jd === null ? null : fmtDateTime(utc_to_wall(tzName, E.jd_to_datetime(jd))));
  const day0 = dtMs(date.y, date.m, date.d);
  const midnight = (ms) => E.julday(wall_to_utc(tzName, ms));
  const m0 = midnight(day0), m1 = midnight(day0 + MS_DAY);
  const [rise, sset] = riseSet(m0, lat, lon);
  const [nextRise] = riseSet(m1, lat, lon);
  const [, prevSet] = riseSet(midnight(day0 - MS_DAY), lat, lon);
  if ([rise, sset, nextRise, prevSet].includes(null) || !(m0 <= rise && rise < sset && sset < m1) || prevSet > rise)
    throw badInput("The Sun does not rise and set normally on this date at this latitude, " +
      "so sunrise-based panchang divisions are undefined here.");
  const weekday = (dtParts(day0).weekday + 1) % 7;
  const dayLen = sset - rise, nightLen = nextRise - sset;

  const limb = (fn, step, namer) => {
    const out = [];
    let jd = rise;
    while (jd < nextRise && out.length < 4) {
      const [s, m] = _sun_moon(jd + 1e-6, settings);
      const idx = pyFloorDiv(fn(s, m), step);
      const end = _next_boundary(jd + 1e-6, settings, fn, step);
      out.push({ name: namer(idx), start: loc(jd), end: loc(end), after_next_sunrise: end >= nextRise });
      jd = end;
    }
    return out;
  };
  const tithiFn = (s, m) => pyMod(m - s, 360), nakFn = (s, m) => pyMod(m, 360), yogaFn = (s, m) => pyMod(s + m, 360);
  const limbs = {
    tithi: limb(tithiFn, 12, (i) => _tithi_name(i)[1]),
    nakshatra: limb(nakFn, NAK_SPAN, (i) => NAKSHATRAS[i]),
    yoga: limb(yogaFn, NAK_SPAN, (i) => NITYA_YOGAS[i]),
    karana: limb(tithiFn, 6, _karana_name),
    moon_sign: limb(nakFn, 30, (i) => SIGNS[i]),
  };
  const [s0] = _sun_moon(rise, settings);

  const seg = (start, length, parts, k) => {
    const a = start + length * (k - 1) / parts;
    return { start: loc(a), end: loc(a + length / parts), _a: a, _b: a + length / parts };
  };
  const periods = [
    { name: "Rahu Kaal", quality: "avoid", ...seg(rise, dayLen, 8, RAHU_KAAL[weekday]),
      note: "Traditionally avoided for starting new ventures." },
    { name: "Yamaganda", quality: "avoid", ...seg(rise, dayLen, 8, YAMAGANDA[weekday]),
      note: "Traditionally avoided for auspicious beginnings." },
    { name: "Gulika Kaal", quality: "mixed", ...seg(rise, dayLen, 8, GULIKA[weekday]),
      note: "Said to make actions repeat, so it is avoided for funerary matters, sometimes favoured for recurring good acts." },
    { name: "Abhijit muhurta", quality: "good", ...seg(rise, dayLen, 15, 8),
      note: "Midday muhurta, " + (weekday === 3 ? "though many traditions skip it on Wednesdays." : "widely considered auspicious.") },
    { name: "Brahma muhurta", quality: "good", ...seg(prevSet, rise - prevSet, 15, 14),
      note: "Pre-dawn period traditionally recommended for study and meditation." },
  ];
  const chog = [];
  [[rise, dayLen, CHOG_DAY_START[weekday], 1], [sset, nightLen, (CHOG_DAY_START[weekday] + 5) % 7, 5]]
    .forEach(([start, length, first, stepk], part) => {
      for (let k = 0; k < 8; k++) {
        const [name, lord, quality] = CHOGHADIYA[(first + stepk * k) % 7];
        chog.push({ name, lord, quality, night: part === 1, ...seg(start, length, 8, k + 1) });
      }
    });
  const horaStart = CHALDEAN.indexOf(WEEKDAY_LORDS[weekday]);
  const horas = [];
  for (let k = 0; k < 24; k++) {
    const night = k >= 12;
    horas.push({ lord: CHALDEAN[(horaStart + k) % 7], night,
      ...seg(night ? sset : rise, night ? nightLen : dayLen, 12, (k % 12) + 1) });
  }
  const nowJd = nowUtc !== null && nowUtc !== undefined ? E.julday(nowUtc) : null;
  for (const lst of [periods, chog, horas]) {
    for (const x of lst) {
      x.current = nowJd !== null && x._a <= nowJd && nowJd < x._b;
      delete x._a; delete x._b;
    }
  }
  const [moonrise, moonset] = riseSet(m0, lat, lon, "SE_MOON");
  return {
    date: isoDate(date), tz_name: tzName, lat, lon,
    vara: { name: WEEKDAYS[weekday], lord: WEEKDAY_LORDS[weekday] },
    sunrise: loc(rise), sunset: loc(sset), next_sunrise: loc(nextRise),
    moonrise: moonrise && moonrise < m1 ? loc(moonrise) : null,
    moonset: moonset && moonset < m1 ? loc(moonset) : null,
    day_length_min: pyRound(dayLen * 1440), night_length_min: pyRound(nightLen * 1440),
    sun_sign: SIGNS[pyFloorDiv(s0, 30)],
    limbs, periods, choghadiya: chog, hora: horas,
    now_local: nowJd ? loc(nowJd) : null,
    is_today: Boolean(nowJd && rise <= nowJd && nowJd < nextRise),
    ayanamsa: E.AYANAMSAS[settings.ayanamsa],
    method: METHOD, not_included: NOT_INCLUDED,
  };
}
