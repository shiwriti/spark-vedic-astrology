// Ashtakavarga (Parashari, BPHS ch. 66–72 tables): Bhinnashtakavarga (BAV) for the seven planets and the
// Sarvashtakavarga (SAV). Each contributor (seven planets + Lagna) gives one bindu to the signs counted from its
// own natal sign in its benefic-house list. Rahu and Ketu have no BAV in this scheme.
// Totals are fixed by construction: Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52, Saturn 39, SAV 337.
import { SIGNS } from "./constants.js";

export const AV_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
const CONTRIB = [...AV_PLANETS, "Lagna"];

// BAV_RULES[planet][contributor] = houses (1-12) counted from the contributor's sign that receive a bindu.
export const BAV_RULES = {
  Sun: { Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12] },
  Moon: { Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [2, 3, 5, 6, 9, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11] },
  Mars: { Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11] },
  Mercury: { Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11] },
  Jupiter: { Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11] },
  Venus: { Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 5, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11] },
  Saturn: { Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11] },
};

export const METHOD = "Parashari Ashtakavarga (BPHS tables). Each of the seven planets and the Lagna gives one bindu "
  + "(benefic point) to fixed houses counted from its natal sign. A planet's Bhinnashtakavarga (BAV) runs 0–8 per sign; "
  + "4 is average, 5 or more is traditionally good for that planet's transit and 3 or less is weak. The Sarvashtakavarga "
  + "(SAV) adds the seven BAVs (total always 337, about 28 per sign). Rahu and Ketu have no BAV, so only SAV is used "
  + "for them. Reductions (trikona and ekadhipatya shodhana) and Kakshya are not applied.";

// signs: { Sun: 0-11, ..., Saturn: 0-11, Lagna: 0-11 }
export function ashtakavarga(signs) {
  const bav = {};
  for (const p of AV_PLANETS) {
    const row = Array(12).fill(0);
    for (const c of CONTRIB) for (const h of BAV_RULES[p][c]) row[(signs[c] + h - 1) % 12]++;
    bav[p] = row;
  }
  const sav = Array.from({ length: 12 }, (_, i) => AV_PLANETS.reduce((a, p) => a + bav[p][i], 0));
  return { bav, sav };
}

export function forChart(chart) {
  const signs = Object.fromEntries(chart.planets.map((p) => [p.name, p.sign]));
  signs.Lagna = chart.lagna.sign;
  const { bav, sav } = ashtakavarga(signs);
  return { bav, sav, signs: SIGNS, reliable: !!chart.lagna.reliable, method: METHOD,
    totals: Object.fromEntries(AV_PLANETS.map((p) => [p, bav[p].reduce((a, b) => a + b, 0)])),
    note: chart.lagna.reliable ? null
      : "Birth time is unknown, so the Lagna's contribution (one bindu in up to 9 signs per table) is uncertain. Treat these numbers as approximate." };
}
