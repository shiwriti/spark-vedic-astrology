import { DASHA_ORDER, NAK_SPAN, NAKSHATRAS, PADA_SPAN, SIGNS, sign_of } from "./constants.js";
import { pyMod, pyFloorDiv, pyRound, imod } from "../util.js";

export const VARGAS = {
  D1: { name: "Rashi", status: "implemented",
    method: "Sidereal sign of each body, with whole-sign houses from the ascendant." },
  D9: { name: "Navamsa", status: "implemented",
    method: "Each sign split into nine 3°20′ parts. Movable signs count from themselves, fixed signs " +
      "from the 9th sign, dual signs from the 5th (equivalent to longitude × 9 mod 360)." },
  MOON: { name: "Chandra Lagna (Moon chart)", status: "implemented",
    method: "D1 positions with the Moon's sign treated as the 1st house." },
  SUN: { name: "Surya Lagna (Sun chart)", status: "implemented",
    method: "D1 positions with the Sun's sign treated as the 1st house." },
  CHALIT: { name: "Bhava Chalit", status: "implemented",
    method: "Bodies placed by bhava (house) boundaries computed from the ascendant degree " +
      "(Sripati or equal-from-mid-point, per settings) rather than by sign." },
};

const VARGA_DEFS = {
  2: ["Hora", "wealth and resources",
    "15° halves. Odd signs: Sun's hora (Leo) then Moon's (Cancer). Even signs: Moon's then Sun's."],
  3: ["Drekkana", "siblings, courage, initiative",
    "10° parts: the sign itself, then the 5th, then the 9th from it."],
  4: ["Chaturthamsa", "home, property, fixed assets",
    "7°30′ parts: the sign itself, then the 4th, 7th and 10th from it."],
  7: ["Saptamsa", "children and creativity",
    "Seven 4°17′ parts counted from the sign itself (odd signs) or from the 7th sign (even signs)."],
  10: ["Dashamsa", "career, status, public work",
    "Ten 3° parts counted from the sign itself (odd signs) or from the 9th sign (even signs)."],
  12: ["Dwadashamsa", "parents and lineage",
    "Twelve 2°30′ parts counted from the sign itself."],
  16: ["Shodashamsa", "vehicles, comforts, happiness",
    "Sixteen 1°52′30″ parts counted from Aries (movable), Leo (fixed) or Sagittarius (dual signs)."],
  20: ["Vimshamsa", "spiritual practice and devotion",
    "Twenty 1°30′ parts counted from Aries (movable), Sagittarius (fixed) or Leo (dual signs)."],
  24: ["Chaturvimshamsa (Siddhamsa)", "education and learning",
    "Twenty-four 1°15′ parts counted from Leo (odd signs) or Cancer (even signs)."],
  27: ["Saptavimshamsa (Bhamsa)", "strengths and weaknesses",
    "Twenty-seven 1°6′40″ parts counted from Aries (fire), Cancer (earth), Libra (air) or Capricorn (water signs)."],
  30: ["Trimshamsa", "difficulties and character tests",
    "Unequal parts. Odd signs: Mars 0–5°, Saturn 5–10°, Jupiter 10–18°, Mercury 18–25°, Venus 25–30° " +
    "(Aries, Aquarius, Sagittarius, Gemini, Libra). Even signs: Venus 0–5°, Mercury 5–12°, Jupiter 12–20°, " +
    "Saturn 20–25°, Mars 25–30° (Taurus, Virgo, Pisces, Capricorn, Scorpio)."],
  40: ["Khavedamsa", "maternal legacy, general auspiciousness",
    "Forty 0°45′ parts counted from Aries (odd signs) or Libra (even signs)."],
  45: ["Akshavedamsa", "paternal legacy, conduct",
    "Forty-five 0°40′ parts counted from Aries (movable), Leo (fixed) or Sagittarius (dual signs)."],
  60: ["Shashtyamsa", "past-life karma (very time-sensitive)",
    "Sixty 0°30′ parts counted from the sign itself."],
};
export const VARGA_DIVISIONS = [...Object.keys(VARGA_DEFS).map(Number), 9].sort((a, b) => a - b);

for (const n of Object.keys(VARGA_DEFS).map(Number).sort((a, b) => a - b)) {
  const [name, area, rule] = VARGA_DEFS[n];
  VARGAS[`D${n}`] = { name, status: "implemented", area, method: `${rule} (Parashari, BPHS ch. 6.)`,
    lagna_part_minutes_approx: pyRound(30 / n * 4, 1) };
}
Object.assign(VARGAS.D9, { area: "marriage, dharma, inner strength", lagna_part_minutes_approx: pyRound(30 / 9 * 4, 1) });
export const ROADMAP_VARGAS = [];

const TRIM_ODD = [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]];
const TRIM_EVEN = [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]];

export function varga_sign(lon, n) {
  lon = pyMod(lon, 360.0);
  const s = pyFloorDiv(lon, 30);
  const d = lon - 30 * s;
  const odd = s % 2 === 0;
  const mod = s % 3;
  if (n === 1) return s;
  if (n === 9) return sign_of(navamsa_lon(lon));
  if (n === 30) {
    const tbl = odd ? TRIM_ODD : TRIM_EVEN;
    for (const [limit, sign] of tbl) if (d < limit) return sign;
    return tbl[tbl.length - 1][1];
  }
  const part = Math.min(Math.trunc(d * n / 30.0), n - 1);
  if (n === 2) {
    const [first, second] = odd ? [4, 3] : [3, 4];
    return part === 0 ? first : second;
  }
  if (n === 3) return (s + 4 * part) % 12;
  if (n === 4) return (s + 3 * part) % 12;
  const start = {
    7: odd ? s : s + 6, 10: odd ? s : s + 8, 12: s, 16: [0, 4, 8][mod], 20: [0, 8, 4][mod],
    24: odd ? 4 : 3, 27: [0, 3, 6, 9][s % 4], 40: odd ? 0 : 6, 45: [0, 4, 8][mod], 60: s,
  }[n];
  if (start === undefined) throw new Error(`D${n} is not implemented`);
  return (start + part) % 12;
}

export const navamsa_lon = (lon) => pyMod(lon * 9.0, 360.0);

export function nakshatra_of(lon) {
  lon = pyMod(lon, 360.0);
  const idx = pyFloorDiv(lon, NAK_SPAN);
  const pada = pyFloorDiv(pyMod(lon, NAK_SPAN), PADA_SPAN) + 1;
  return { index: idx, name: NAKSHATRAS[idx], pada, lord: DASHA_ORDER[idx % 9],
    fraction_elapsed: pyMod(lon, NAK_SPAN) / NAK_SPAN };
}

export function chalit_houses(lons, cusps) {
  const out = {};
  for (const [body, lon] of Object.entries(lons)) {
    for (let i = 0; i < 12; i++) {
      const start = cusps[i], end = cusps[(i + 1) % 12];
      const width = pyMod(end - start, 360.0);
      if (pyMod(lon - start, 360.0) < width) { out[body] = i + 1; break; }
    }
  }
  return out;
}

export const equal_chalit_cusps = (asc) => Array.from({ length: 12 }, (_, i) => pyMod(asc - 15.0 + 30.0 * i, 360.0));

export function sign_chart(lagnaSign, bodySigns) {
  const houses = [];
  for (let h = 0; h < 12; h++) {
    const s = (lagnaSign + h) % 12;
    houses.push({ house: h + 1, sign: s, sign_name: SIGNS[s],
      bodies: Object.entries(bodySigns).filter(([, bs]) => bs === s).map(([b]) => b) });
  }
  return { lagna_sign: lagnaSign, houses };
}

export const d9_signs = (lons) => Object.fromEntries(Object.entries(lons).map(([b, l]) => [b, sign_of(navamsa_lon(l))]));
export { imod };
