import * as E from "./ephemeris.js";
import { PLANETS, SIGNS, house_from, ordinal, sign_of } from "./constants.js";
import { nakshatra_of } from "./vargas.js";
import { pyMod, pyRound } from "../util.js";

export const GOCHARA_GOOD = { Sun: [3, 6, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11], Jupiter: [2, 5, 7, 9, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn: [3, 6, 11], Rahu: [3, 6, 11], Ketu: [3, 6, 11] };

export function sade_sati(satSign, moonSign) {
  const h = house_from(satSign, moonSign);
  const phases = { 12: "Sade Sati — first phase (Saturn in the 12th from the Moon)",
    1: "Sade Sati — peak phase (Saturn over the natal Moon sign)",
    2: "Sade Sati — final phase (Saturn in the 2nd from the Moon)",
    8: "Ashtama Shani (Saturn in the 8th from the Moon)",
    4: "Kantaka/Ardhashtama Shani (Saturn in the 4th from the Moon)" };
  return { house_from_moon: h, status: phases[h] || "Not active", active: h in phases };
}

export function transit_positions(whenUtc, settings) {
  const pos = E.planet_positions(E.julday(whenUtc), settings);
  const out = {};
  for (const p of PLANETS) {
    const lon = pos[p].lon;
    const nk = nakshatra_of(lon);
    out[p] = { lon, sign: sign_of(lon), sign_name: SIGNS[sign_of(lon)], deg: pyMod(lon, 30), nakshatra: nk.name,
      pada: nk.pada, retro: pos[p].speed < 0 && p !== "Rahu" && p !== "Ketu" };
  }
  return out;
}

export function overlay(transits, natalLagna, natalMoon, natalLons, settings, lagnaReliable = true) {
  const rows = [];
  for (const [p, t] of Object.entries(transits)) {
    const hm = house_from(t.sign, natalMoon);
    const row = { planet: p, sign: t.sign_name, deg: pyRound(t.deg, 2), nakshatra: t.nakshatra, retro: t.retro,
      house_from_moon: hm, house_from_lagna: lagnaReliable ? house_from(t.sign, natalLagna) : null,
      gochara: GOCHARA_GOOD[p].includes(hm) ? "traditionally favourable" : "traditionally challenging",
      conjunct_natal: [] };
    for (const [q, nl] of Object.entries(natalLons)) {
      if (sign_of(nl) === t.sign) {
        const gap = Math.abs(pyMod(nl - t.lon + 180, 360) - 180);
        row.conjunct_natal.push({ planet: q, orb: pyRound(gap, 1) });
      }
    }
    rows.push(row);
  }
  return rows;
}

export function find_ingresses(startUtc, endUtc, settings, bodies = ["Saturn", "Jupiter", "Rahu", "Mars"]) {
  const out = [];
  const step = 1.0;
  const jd0 = E.julday(startUtc), jd1 = E.julday(endUtc);
  const signAt = (jd, body) => sign_of(E.body_position(jd, settings, body).lon);
  for (const body of bodies) {
    let prevJd = jd0;
    let prev = signAt(prevJd, body);
    let j = jd0 + step;
    while (j <= jd1) {
      const cur = signAt(j, body);
      if (cur !== prev) {
        let lo = prevJd, hi = j;
        for (let i = 0; i < 20; i++) {
          const mid = (lo + hi) / 2;
          if (signAt(mid, body) === prev) lo = mid; else hi = mid;
        }
        out.push({ planet: body, utc: E.jd_to_datetime(hi), from: SIGNS[prev], to: SIGNS[cur] });
        prev = cur;
      }
      prevJd = j;
      j += step;
    }
  }
  return out.sort((a, b) => a.utc - b.utc);
}

export function describe_ingress(row, natalLagna, natalMoon, lagnaReliable) {
  const to = SIGNS.indexOf(row.to);
  const parts = [`${ordinal(house_from(to, natalMoon))} from Moon`];
  if (lagnaReliable) parts.unshift(`${ordinal(house_from(to, natalLagna))} from Lagna`);
  return parts.join(", ");
}
