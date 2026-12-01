import * as E from "./ephemeris.js";
import { MOVABLE_KARANAS, NAK_SPAN, NAKSHATRAS, NITYA_YOGAS, TITHIS, WEEKDAY_LORDS, WEEKDAYS } from "./constants.js";
import { pyMod, pyFloorDiv, pyRound, tdHours, dtMs, dtParts, fmtDateTime, imod } from "../util.js";

export function _tithi_name(i) {
  if (i < 14) return ["Shukla", `Shukla ${TITHIS[i]}`];
  if (i === 14) return ["Shukla", "Purnima (full Moon)"];
  if (i < 29) return ["Krishna", `Krishna ${TITHIS[i - 15]}`];
  return ["Krishna", "Amavasya (new Moon)"];
}

export function _karana_name(k) {
  if (k === 0) return "Kimstughna";
  if (k >= 57) return ["Shakuni", "Chatushpada", "Naga"][k - 57];
  return MOVABLE_KARANAS[(k - 1) % 7];
}

export function _sun_moon(jd, settings) {
  return [E.body_position(jd, settings, "Sun").lon, E.body_position(jd, settings, "Moon").lon];
}

export function _next_boundary(jd, settings, fn, step) {
  let [s, m] = _sun_moon(jd, settings);
  const v0 = fn(s, m);
  const target = (pyFloorDiv(v0, step) + 1) * step;
  let lo = jd, hi = jd + 1.5;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    [s, m] = _sun_moon(mid, settings);
    let v = fn(s, m);
    if (v < v0 - 180) v += 360;
    if (v >= target) hi = mid; else lo = mid;
  }
  return hi;
}

export function panchanga(utc, lat, lon, tzOffsetHours, settings) {
  const jd = E.julday(utc);
  const [sun, moon] = _sun_moon(jd, settings);
  const elong = pyMod(moon - sun, 360);
  const tIdx = pyFloorDiv(elong, 12);
  const [paksha, tithi] = _tithi_name(tIdx);
  const kIdx = pyFloorDiv(elong, 6);
  const yIdx = pyFloorDiv(pyMod(sun + moon, 360), NAK_SPAN);
  const nIdx = pyFloorDiv(moon, NAK_SPAN);
  const off = tdHours(tzOffsetHours);
  const local = dtParts(utc + off);
  const localMidnightUtc = dtMs(local.year, local.month, local.day) - off;
  const [rise, sset] = E.sunrise_sunset(E.julday(localMidnightUtc), lat, lon);
  const weekday = (local.weekday + 1) % 7;
  const beforeSunrise = rise !== null && jd < rise;
  const varaIdx = beforeSunrise ? imod(weekday - 1, 7) : weekday;
  const toLocal = (j) => (j === null ? null : fmtDateTime(E.jd_to_datetime(j) + off));
  const tithiEnd = _next_boundary(jd, settings, (s, m) => pyMod(m - s, 360), 12);
  const nakEnd = _next_boundary(jd, settings, (s, m) => pyMod(m, 360), NAK_SPAN);
  return {
    tithi: { index: tIdx + 1, name: tithi, paksha, elapsed: pyRound(pyMod(elong, 12) / 12, 3), ends_local: toLocal(tithiEnd) },
    vara: { name: WEEKDAYS[varaIdx], lord: WEEKDAY_LORDS[varaIdx],
      note: "Vedic day runs sunrise to sunrise" + (beforeSunrise
        ? "; this moment is before local sunrise, so the previous weekday applies." : ".") },
    nakshatra: { name: NAKSHATRAS[nIdx], index: nIdx + 1, ends_local: toLocal(nakEnd) },
    yoga: { name: NITYA_YOGAS[yIdx], index: yIdx + 1 },
    karana: { name: _karana_name(kIdx), index: kIdx + 1 },
    sunrise_local: toLocal(rise), sunset_local: toLocal(sset),
    method: "Tithi = (Moon − Sun)/12°, karana = half-tithi (6°), nitya yoga = (Sun + Moon)/13°20′, " +
      "nakshatra = Moon/13°20′. Sunrise: upper limb with standard refraction.",
  };
}
