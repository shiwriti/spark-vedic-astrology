// Kundali matching (Ashtakoota Guna Milan, 36 points) and a Mangal dosha check.
// Everything here is a fixed lookup on the two Moon positions and Mars placements. No AI and no randomness.
// Tables follow the common North Indian convention used by most published software. Where schools differ the
// difference is reported in `conventions` instead of being silently picked.
import { FRIENDS, ENEMIES, NAKSHATRAS, NAK_SPAN, SIGNS, SIGN_LORDS } from "./constants.js";

const mod = (a, n) => ((a % n) + n) % n;

// ---- 1. Varna (1 point): spiritual temperament of the Moon sign. Water > fire > earth > air.
const VARNAS = ["Shudra", "Vaishya", "Kshatriya", "Brahmin"];
const SIGN_VARNA = [2, 1, 0, 3, 2, 1, 0, 3, 2, 1, 0, 3];

// ---- 2. Vashya (2 points): which group the Moon sign belongs to. Sagittarius and Capricorn split at 15°.
const VASHYAS = ["Chatushpada (four-footed)", "Manava (human)", "Jalachara (water)", "Vanachara (wild)", "Keeta (insect)"];
function vashyaOf(moonLon) {
  const s = Math.floor(mod(moonLon, 360) / 30), d = mod(moonLon, 30);
  if (s === 8) return d < 15 ? 1 : 0;
  if (s === 9) return d < 15 ? 0 : 2;
  return [0, 0, 1, 2, 3, 1, 1, 4, -1, -1, 1, 2][s];
}
// Rows: groom's group, columns: bride's group.
const VASHYA_PTS = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0.5, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
];

// ---- 3. Tara (3 points): count of nakshatras from one Moon to the other, taken in groups of nine.
const TARAS = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhaka", "Vadha", "Mitra", "Ati-mitra"];
const BAD_TARA = new Set([3, 5, 7]);
const taraNo = (from, to) => (mod(to - from, 27) % 9) + 1;

// ---- 4. Yoni (4 points): the animal of each nakshatra.
const YONIS = ["Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat", "Cow", "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion"];
const NAK_YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
export const YONI_PTS = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
];

// ---- 5. Graha Maitri (5 points): natural friendship between the two Moon-sign lords.
function relation(a, b) {
  if (a === b || FRIENDS[a].includes(b)) return "friend";
  return ENEMIES[a].includes(b) ? "enemy" : "neutral";
}
const MAITRI_PTS = { "friend|friend": 5, "friend|neutral": 4, "neutral|neutral": 3, "enemy|friend": 1, "enemy|neutral": 0.5, "enemy|enemy": 0 };

// ---- 6. Gana (6 points): temperament of the nakshatra.
const GANAS = ["Deva", "Manushya", "Rakshasa"];
const NAK_GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
// Rows: groom's gana, columns: bride's gana.
const GANA_PTS = [[6, 6, 1], [5, 6, 0], [1, 0, 6]];

// ---- 7. Bhakoot (7 points): distance between the Moon signs. 2/12, 5/9 and 6/8 score nothing.
const BAD_BHAKOOT = { 2: "2/12", 12: "2/12", 5: "5/9", 9: "5/9", 6: "6/8", 8: "6/8" };

// ---- 8. Nadi (8 points): constitution of the nakshatra. The same nadi scores nothing.
const NADIS = ["Adi (Vata)", "Madhya (Pitta)", "Antya (Kapha)"];
const NAK_NADI = Array.from({ length: 27 }, (_, i) => [0, 1, 2, 2, 1, 0][i % 6]);

export function moonFacts(chart) {
  const m = chart.planets.find((p) => p.name === "Moon");
  const nak = Math.floor(mod(m.lon, 360) / NAK_SPAN);
  return { lon: m.lon, sign: m.sign, sign_name: SIGNS[m.sign], lord: SIGN_LORDS[m.sign], nak, nakshatra: NAKSHATRAS[nak], pada: m.pada,
    speed: m.speed };
}

// Degrees the Moon is from the nearest nakshatra edge, set against how far it could move within the birth-time
// uncertainty. If it could cross an edge the koota results that depend on the nakshatra may change.
function moonCertainty(chart, profile) {
  const m = moonFacts(chart);
  const inNak = mod(m.lon, NAK_SPAN);
  const margin = Math.min(inNak, NAK_SPAN - inNak);
  const signMargin = Math.min(mod(m.lon, 30), 30 - mod(m.lon, 30));
  const hours = profile.time_accuracy === "unknown" ? 12 : profile.time_accuracy === "approximate" ? (profile.uncertainty_minutes || 0) / 60 : 0;
  const reach = Math.abs(m.speed) * hours / 24;
  return { hours, reach_deg: +reach.toFixed(2), margin_deg: +margin.toFixed(2),
    nakshatra_may_change: reach >= margin, sign_may_change: reach >= signMargin };
}

export function ashtakoota(bride, groom) {
  const b = moonFacts(bride), g = moonFacts(groom);
  const rows = [];

  const vb = SIGN_VARNA[b.sign], vg = SIGN_VARNA[g.sign];
  rows.push({ id: "varna", name: "Varna", max: 1, score: vg >= vb ? 1 : 0, bride: VARNAS[vb], groom: VARNAS[vg],
    looks_at: "Work ethic and outlook, from the Moon sign's element",
    reason: vg >= vb ? "The groom's varna is equal to or higher than the bride's, which the rule counts as a match."
      : "The groom's varna is lower than the bride's, which the rule scores as 0." });

  const wb = vashyaOf(b.lon), wg = vashyaOf(g.lon), vp = VASHYA_PTS[wg][wb];
  rows.push({ id: "vashya", name: "Vashya", max: 2, score: vp, bride: VASHYAS[wb], groom: VASHYAS[wg],
    looks_at: "Mutual attraction and who tends to lead, from the Moon sign's group",
    reason: wb === wg ? "Both Moons fall in the same group." : `A ${VASHYAS[wg].split(" ")[0]} and ${VASHYAS[wb].split(" ")[0]} pairing scores ${vp} of 2 in the standard table.` });

  const tbg = taraNo(b.nak, g.nak), tgb = taraNo(g.nak, b.nak);
  const okBG = !BAD_TARA.has(tbg), okGB = !BAD_TARA.has(tgb);
  rows.push({ id: "tara", name: "Tara", max: 3, score: okBG && okGB ? 3 : okBG || okGB ? 1.5 : 0,
    bride: `${TARAS[tgb - 1]} (${tgb}) from groom`, groom: `${TARAS[tbg - 1]} (${tbg}) from bride`,
    looks_at: "Wellbeing and fortune, from the count between the two birth nakshatras",
    reason: `Counting nakshatras and reducing by 9 gives ${tbg} from the bride to the groom and ${tgb} the other way. ` +
      (okBG && okGB ? "Neither count lands on 3, 5 or 7." : okBG || okGB ? "One count lands on 3, 5 or 7, so half marks." : "Both counts land on 3, 5 or 7.") });

  const yb = NAK_YONI[b.nak], yg = NAK_YONI[g.nak], yp = YONI_PTS[yg][yb];
  rows.push({ id: "yoni", name: "Yoni", max: 4, score: yp, bride: YONIS[yb], groom: YONIS[yg],
    looks_at: "Physical and instinctive compatibility, from the nakshatra animal",
    reason: yb === yg ? "Both nakshatras share the same animal." : yp === 0 ? `${YONIS[yg]} and ${YONIS[yb]} are a traditional enemy pair.`
      : `${YONIS[yg]} and ${YONIS[yb]} score ${yp} of 4 in the yoni table.` });

  const rgb = relation(g.lord, b.lord), rbg = relation(b.lord, g.lord);
  const mp = MAITRI_PTS[[rgb, rbg].sort().join("|")];
  rows.push({ id: "maitri", name: "Graha Maitri", max: 5, score: mp, bride: `${b.lord} (lord of ${b.sign_name})`, groom: `${g.lord} (lord of ${g.sign_name})`,
    looks_at: "Mental wavelength and friendship, from the Moon-sign lords",
    reason: g.lord === b.lord ? `Both Moon signs are ruled by ${g.lord}.`
      : `${g.lord} treats ${b.lord} as ${rgb === "friend" ? "a friend" : rgb === "enemy" ? "an enemy" : "neutral"}, and ${b.lord} treats ${g.lord} as ${rbg === "friend" ? "a friend" : rbg === "enemy" ? "an enemy" : "neutral"} (natural friendships).` });

  const gb = NAK_GANA[b.nak], gg = NAK_GANA[g.nak], gp = GANA_PTS[gg][gb];
  rows.push({ id: "gana", name: "Gana", max: 6, score: gp, bride: GANAS[gb], groom: GANAS[gg],
    looks_at: "Temperament, from the nakshatra's gana",
    reason: gb === gg ? "Both are the same gana." : `A ${GANAS[gg]} groom with a ${GANAS[gb]} bride scores ${gp} of 6.` });

  const dist = mod(g.sign - b.sign, 12) + 1, bad = BAD_BHAKOOT[dist];
  rows.push({ id: "bhakoot", name: "Bhakoot", max: 7, score: bad ? 0 : 7, bride: b.sign_name, groom: g.sign_name,
    looks_at: "Family welfare, prosperity and children, from the distance between Moon signs",
    reason: dist === 1 ? "Both Moons are in the same sign." : `The groom's Moon is ${dist} signs from the bride's (${mod(b.sign - g.sign, 12) + 1} the other way). ` +
      (bad ? `${bad} is one of the three combinations the rule scores as 0 (Bhakoot dosha).` : "That pairing is not 2/12, 5/9 or 6/8, so full marks.") });

  const nb = NAK_NADI[b.nak], ng = NAK_NADI[g.nak];
  rows.push({ id: "nadi", name: "Nadi", max: 8, score: nb === ng ? 0 : 8, bride: NADIS[nb], groom: NADIS[ng],
    looks_at: "Health and constitution, and traditionally children, from the nakshatra's nadi",
    reason: nb === ng ? "Both nakshatras belong to the same nadi (Nadi dosha), which the rule scores as 0." : "The nadis differ, so full marks." });

  const total = rows.reduce((s, r) => s + r.score, 0);
  const notes = [];
  const nadiRow = rows[7], bhRow = rows[6];
  if (nadiRow.score === 0) {
    if (b.nak === g.nak && b.pada !== g.pada) notes.push({ koota: "nadi", text: "Same nakshatra but different padas. Many astrologers treat this as cancelling Nadi dosha." });
    else if (b.sign === g.sign && b.nak !== g.nak) notes.push({ koota: "nadi", text: "Same Moon sign but different nakshatras. Some texts treat this as cancelling Nadi dosha." });
    else if (b.nak === g.nak && b.pada === g.pada) notes.push({ koota: "nadi", text: "Same nakshatra and same pada. Traditional texts treat this as the strongest form of Nadi dosha." });
  }
  if (bhRow.score === 0) {
    if (g.lord === b.lord) notes.push({ koota: "bhakoot", text: `Both Moon signs share the lord ${g.lord}. Many astrologers treat this as cancelling Bhakoot dosha.` });
    else if (rgb === "friend" && rbg === "friend") notes.push({ koota: "bhakoot", text: `The Moon-sign lords ${g.lord} and ${b.lord} are mutual friends. Some astrologers treat this as cancelling Bhakoot dosha.` });
  }
  if (rows[5].score <= 1 && rows[4].score >= 4) notes.push({ koota: "gana", text: "Gana scores low, but Graha Maitri is strong. Some astrologers give this less weight as a result." });

  return { total, max: 36, rows, notes, band: band(total),
    bride_moon: { ...b }, groom_moon: { ...g } };
}

function band(total) {
  if (total < 18) return { id: "low", label: "Below 18", text: "Traditionally considered too low for a match on Guna Milan alone." };
  if (total <= 24) return { id: "fair", label: "18 to 24", text: "Traditionally an acceptable match." };
  if (total <= 32) return { id: "good", label: "25 to 32", text: "Traditionally a good match." };
  return { id: "high", label: "33 to 36", text: "Traditionally an excellent match." };
}

// ---- Mangal (Kuja) dosha: Mars in 1, 2, 4, 7, 8 or 12 counted from Lagna, Moon and Venus.
const MANGAL_HOUSES = [1, 2, 4, 7, 8, 12];
export function mangal(chart) {
  const sign = (n) => chart.planets.find((p) => p.name === n).sign;
  const mars = sign("Mars");
  const refs = [];
  if (chart.lagna.reliable) refs.push({ from: "Lagna", sign: chart.lagna.sign });
  refs.push({ from: "Moon", sign: sign("Moon") }, { from: "Venus", sign: sign("Venus") });
  const checks = refs.map((r) => {
    const house = mod(mars - r.sign, 12) + 1;
    return { from: r.from, house, present: MANGAL_HOUSES.includes(house), north_only: house === 2 };
  });
  return { mars_sign: SIGNS[mars], checks, lagna_used: chart.lagna.reliable,
    present: checks.some((c) => c.present), count: checks.filter((c) => c.present).length };
}

export function matchCharts(bride, groom, brideProfile, groomProfile) {
  const ak = ashtakoota(bride, groom);
  const mb = mangal(bride), mg = mangal(groom);
  let mangalSummary;
  if (!mb.present && !mg.present) mangalSummary = "Neither chart has Mars in a Mangal dosha house from the references checked.";
  else if (mb.present && mg.present) mangalSummary = "Both charts have Mangal dosha. Traditionally the two are considered to balance each other.";
  else mangalSummary = `Only the ${mb.present ? "bride's" : "groom's"} chart has Mangal dosha by these references. Astrologers usually look at cancellation rules before reading anything into it.`;
  return {
    ashtakoota: ak,
    mangal: { bride: mb, groom: mg, summary: mangalSummary },
    certainty: { bride: moonCertainty(bride, brideProfile), groom: moonCertainty(groom, groomProfile) },
    conventions: [
      "Guna Milan uses only the two Moon positions (sign and nakshatra). It does not look at the 7th house, Venus, dashas or the rest of either chart.",
      "Varna, Vashya and Gana scores depend on which person is the bride and which is the groom. Tara, Yoni, Graha Maitri, Bhakoot and Nadi do not.",
      "Vashya uses the split signs (Sagittarius and Capricorn change group at 15°) and the widely used 5 by 5 score table. Some texts score Vashya differently.",
      "Gana: some tables give a Deva groom with a Rakshasa bride 0 instead of 1.",
      "Mangal dosha here uses houses 1, 2, 4, 7, 8 and 12 from Lagna, Moon and Venus. Many North Indian astrologers leave out the 2nd house. Cancellation rules (Mars in own sign, aspects from Jupiter and so on) are not applied.",
      "Dosha cancellations (parihara) are listed as notes only. The score above never changes because of them, since schools disagree on which exceptions apply.",
      "South Indian practice often uses a different system (Dasha Porutham, 10 factors). It is not implemented here.",
    ],
  };
}
