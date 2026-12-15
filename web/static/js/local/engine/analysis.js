import { COMBUSTION_ORB, COMBUSTION_ORB_RETRO, DEBILITATION, DUSTHANAS, ENEMIES, EXALTATION, FRIENDS, KENDRAS,
  MOOLATRIKONA, NODE_EXALTATION, OWN_SIGNS, PLANETS, SEVEN, SIGN_LORDS, SIGNS, SPECIAL_ASPECTS, TRIKONAS,
  house_from, ordinal } from "./constants.js";
import { pyMod, pyFloorDiv, pyRound, pyFloatStr } from "../util.js";

export function natural_relation(p, other) {
  if (other === p) return "self";
  if ((FRIENDS[p] || []).includes(other)) return "friend";
  if ((ENEMIES[p] || []).includes(other)) return "enemy";
  return "neutral";
}

export const temporal_relation = (pSign, otherSign) =>
  [2, 3, 4, 10, 11, 12].includes(house_from(otherSign, pSign)) ? "friend" : "enemy";

const COMPOUND = { "friend|friend": "great friend", "friend|enemy": "neutral", "neutral|friend": "friend",
  "neutral|enemy": "enemy", "enemy|friend": "neutral", "enemy|enemy": "great enemy" };

export function dignity(p, lon, signs, settings) {
  const s = pyFloorDiv(lon, 30);
  const deg = pyMod(lon, 30);
  if (p === "Rahu" || p === "Ketu") {
    if (settings.node_dignity === "taurus-scorpio") {
      const ex = NODE_EXALTATION[p];
      if (s === ex) return { label: "exalted", convention: "node-dignity: taurus-scorpio" };
      if (s === (ex + 6) % 12) return { label: "debilitated", convention: "node-dignity: taurus-scorpio" };
    }
    return { label: "-", note: "No dignity assigned to nodes under current settings." };
  }
  const mt = MOOLATRIKONA[p];
  const [exSign, exDeg] = EXALTATION[p];
  const debSign = DEBILITATION[p][0];
  const shares = mt[0] === exSign;
  let label;
  if (s === mt[0] && mt[1] <= deg && deg < mt[2]) label = "moolatrikona";
  else if (s === exSign && (!shares || deg < mt[1])) label = "exalted";
  else if (OWN_SIGNS[p].includes(s)) label = "own sign";
  else if (s === debSign) label = "debilitated";
  else {
    const lord = SIGN_LORDS[s];
    const nat = natural_relation(p, lord);
    const tmp = temporal_relation(signs[p], signs[lord]);
    return { label: `${nat}'s sign`, sign_lord: lord, natural: nat, temporal: tmp, compound: COMPOUND[`${nat}|${tmp}`] };
  }
  const out = { label };
  if (label === "exalted") out.from_deep_exaltation = pyRound(Math.abs(deg - exDeg), 2);
  return out;
}

export function combustion(p, lon, sunLon, retro) {
  if (!(p in COMBUSTION_ORB)) return null;
  const orb = retro ? (COMBUSTION_ORB_RETRO[p] ?? COMBUSTION_ORB[p]) : COMBUSTION_ORB[p];
  const dist = Math.abs(pyMod(lon - sunLon + 180, 360) - 180);
  return { combust: dist < orb, distance: pyRound(dist, 2), orb };
}

export function aspect_offsets(p, settings) {
  if (p === "Rahu" || p === "Ketu") return { "7th": [7], "5-7-9": [5, 7, 9], none: [] }[settings.node_aspects];
  return SPECIAL_ASPECTS[p] || [7];
}

export const aspected_signs = (p, sign, settings) => aspect_offsets(p, settings).map((n) => (sign + n - 1) % 12);

export const lordships = (lagnaSign) => Array.from({ length: 12 }, (_, i) => {
  const h = i + 1;
  return { house: h, sign: (lagnaSign + h - 1) % 12, lord: SIGN_LORDS[(lagnaSign + h - 1) % 12] };
});

export function houses_owned(p, lagnaSign) {
  if (!(p in OWN_SIGNS)) return [];
  return OWN_SIGNS[p].map((s) => house_from(s, lagnaSign)).sort((a, b) => a - b);
}

function assoc(a, b, signs, settings) {
  const ways = [];
  if (signs[a] === signs[b]) ways.push("conjunction");
  if (aspected_signs(a, signs[a], settings).includes(signs[b]) && aspected_signs(b, signs[b], settings).includes(signs[a]))
    ways.push("mutual aspect");
  if (a in OWN_SIGNS && b in OWN_SIGNS && OWN_SIGNS[b].includes(signs[a]) && OWN_SIGNS[a].includes(signs[b]))
    ways.push("sign exchange");
  return ways;
}

const inter = (a, b) => a.filter((x) => b.includes(x));

export function detect_yogas(signs, lons, lagna, dign, comb, d9, settings) {
  const res = [];
  const H = Object.fromEntries(PLANETS.map((p) => [p, house_from(signs[p], lagna)]));
  const moon = signs.Moon;
  const lordOf = {};
  for (let h = 1; h <= 12; h++) lordOf[h] = SIGN_LORDS[(lagna + h - 1) % 12];
  const add = (id, name, present, facts, notes = "", { convention = "Parashari", refs = ["raman-300"], glossary = null,
    category = "General" } = {}) => {
    res.push({ id, name, present, facts, notes, convention, references: [...refs], glossary: glossary || id, category });
  };

  const jh = house_from(signs.Jupiter, moon);
  const mods = [];
  if (dign.Jupiter.label === "debilitated") mods.push("Jupiter is debilitated, which many authors say weakens the yoga.");
  if (comb.Jupiter && comb.Jupiter.combust) mods.push("Jupiter is combust, which many authors say weakens the yoga.");
  add("gajakesari-yoga", "Gajakesari Yoga", KENDRAS.includes(jh),
    [`Jupiter is in the ${ordinal(jh)} house from the Moon (needs 1st, 4th, 7th or 10th).`, ...mods],
    "A common combination. Some authors add strength conditions (Jupiter not debilitated, combust or " +
    "in an enemy sign). Read it as a supportive factor, not a standalone result.", { category: "Moon-based" });

  let present = signs.Sun === signs.Mercury;
  const facts = [`Sun in ${SIGNS[signs.Sun]}, Mercury in ${SIGNS[signs.Mercury]}.`];
  if (present && comb.Mercury.combust)
    facts.push(`Mercury is combust (${pyFloatStr(comb.Mercury.distance)}° from the Sun). ` +
      "Many authors consider the yoga stronger when Mercury is not combust.");
  add("budhaditya-yoga", "Budha-Aditya Yoga", present, facts,
    "Very common because Mercury never moves more than about 28° from the Sun.");

  for (const [planet, yid, yname] of [["Mars", "ruchaka", "Ruchaka"], ["Mercury", "bhadra", "Bhadra"],
    ["Jupiter", "hamsa", "Hamsa"], ["Venus", "malavya", "Malavya"], ["Saturn", "sasa", "Sasa"]]) {
    const strong = ["exalted", "own sign", "moolatrikona"].includes(dign[planet].label);
    add(yid, `${yname} Yoga (Pancha Mahapurusha)`, strong && KENDRAS.includes(H[planet]),
      [`${planet} is in the ${ordinal(H[planet])} house (${SIGNS[signs[planet]]}), dignity: ${dign[planet].label}.`,
        "Needs: own sign, moolatrikona or exaltation AND a kendra (1, 4, 7, 10) from the Lagna."],
      "Some authors also count kendras from the Moon, but this app uses the Lagna (BPHS).",
      { refs: ["bphs", "raman-300"], glossary: yid, category: "Pancha Mahapurusha" });
  }

  add("chandra-mangala-yoga", "Chandra-Mangala Yoga", signs.Moon === signs.Mars,
    [`Moon in ${SIGNS[signs.Moon]}, Mars in ${SIGNS[signs.Mars]} (needs the same sign).`],
    "Some authors also accept a mutual 7th-house aspect, but this app checks conjunction only.", { category: "Moon-based" });

  const others = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  const second = others.filter((p) => house_from(signs[p], moon) === 2);
  const twelfth = others.filter((p) => house_from(signs[p], moon) === 12);
  const fact = [`Planets in the 2nd from the Moon: ${second.join(", ") || "none"}.`,
    `Planets in the 12th from the Moon: ${twelfth.join(", ") || "none"}.`,
    "Sun, Rahu and Ketu are excluded (common convention)."];
  add("sunapha", "Sunapha Yoga", second.length > 0 && !twelfth.length, fact, "", { category: "Moon-based" });
  add("anapha", "Anapha Yoga", twelfth.length > 0 && !second.length, fact, "", { category: "Moon-based" });
  add("durudhara", "Durudhara Yoga", second.length > 0 && twelfth.length > 0, fact, "", { category: "Moon-based" });
  const kem = !second.length && !twelfth.length;
  const cancel = SEVEN.filter((p) => p !== "Moon" && (KENDRAS.includes(H[p]) || KENDRAS.includes(house_from(signs[p], moon))));
  const kemFacts = [...fact];
  if (kem) kemFacts.push("Cancellation (bhanga) factors often cited: a planet in a kendra from the Lagna or the " +
    `Moon. Found: ${cancel.join(", ") || "none"}.`);
  add("kemadruma-yoga", "Kemadruma Yoga", kem, kemFacts,
    "Texts give several cancellation rules and differ on them. It is read as a call for steady self-support, " +
    "not as a fixed outcome.", { category: "Moon-based" });

  const yk = SEVEN.filter((p) => inter(houses_owned(p, lagna), [4, 7, 10]).length && inter(houses_owned(p, lagna), [5, 9]).length);
  for (const p of yk) {
    add(`yogakaraka-${p.toLowerCase()}`, `Yogakaraka: ${p}`, true,
      [`${p} rules houses ${houses_owned(p, lagna).join(", ")} (a kendra and a trikona).`],
      "A planet ruling both a kendra and a trikona is called a yogakaraka for this ascendant.",
      { refs: ["bphs"], glossary: "raja-yoga", category: "Raja yoga" });
  }
  let seen = new Set();
  for (const k of KENDRAS) {
    for (const t of TRIKONAS) {
      const a = lordOf[k], b = lordOf[t];
      if (a === b || seen.has(`${a}|${b}`) || seen.has(`${b}|${a}`)) continue;
      const ways = assoc(a, b, signs, settings);
      if (ways.length) {
        seen.add(`${a}|${b}`);
        const notes = [];
        for (const x of [a, b]) {
          const bad = inter(houses_owned(x, lagna), DUSTHANAS).sort((m, n) => m - n);
          if (bad.length) notes.push(`${x} also rules dusthana house(s) ${bad.join(", ")}, ` +
            "which classical rules say mixes the result.");
        }
        add(`raja-${a.toLowerCase()}-${b.toLowerCase()}`, `Raja Yoga: ${a} + ${b}`, true,
          [`${a} rules the ${houses_owned(a, lagna).map(ordinal).join(", ")}, and ` +
            `${b} rules the ${houses_owned(b, lagna).map(ordinal).join(", ")}.`,
          `Association: ${ways.join(", ")} (${a} in ${ordinal(H[a])}, ${b} in ${ordinal(H[b])}).`, ...notes],
          "Parashari kendra–trikona association. Results depend on the strength of both planets " +
          "and on dashas.", { refs: ["bphs", "raman-300"], glossary: "raja-yoga", category: "Raja yoga" });
      }
    }
  }

  const wealth = [1, 2, 5, 9, 11];
  seen = new Set();
  wealth.forEach((h1, i) => {
    for (const h2 of wealth.slice(i + 1)) {
      const a = lordOf[h1], b = lordOf[h2];
      const key = [a, b].sort().join("|");
      if (a === b || seen.has(key)) continue;
      const ways = assoc(a, b, signs, settings);
      if (ways.length) {
        seen.add(key);
        add(`dhana-${a.toLowerCase()}-${b.toLowerCase()}`, `Dhana Yoga: ${a} + ${b}`, true,
          [`Lords of the ${ordinal(h1)} (${a}) and ${ordinal(h2)} (${b}) are associated by ${ways.join(", ")}.`],
          "Wealth-related combination among lords of houses 1, 2, 5, 9 and 11. It describes potential, " +
          "which depends on effort, strength and timing.", { refs: ["bphs", "raman-300"], glossary: "dhana-yoga", category: "Dhana yoga" });
      }
    }
  });

  for (const [h, nm] of [[6, "Harsha"], [8, "Sarala"], [12, "Vimala"]]) {
    const lord = lordOf[h];
    add(`viparita-${nm.toLowerCase()}`, `${nm} Yoga (Viparita Raja)`, DUSTHANAS.includes(H[lord]),
      [`The ${ordinal(h)} lord ${lord} is in the ${ordinal(H[lord])} house (needs 6th, 8th or 12th).`],
      "Some authors require the lord to be in a different dusthana or unassociated with other lords.",
      { refs: ["raman-300"], glossary: "viparita-raja-yoga", category: "Viparita" });
  }

  SEVEN.forEach((a, i) => {
    for (const b of SEVEN.slice(i + 1)) {
      if (OWN_SIGNS[b].includes(signs[a]) && OWN_SIGNS[a].includes(signs[b])) {
        const pair = [H[a], H[b]];
        const kind = pair.some((x) => [6, 8, 12].includes(x)) ? "Dainya" : pair.includes(3) ? "Khala" : "Maha";
        add(`parivartana-${a.toLowerCase()}-${b.toLowerCase()}`, `${kind} Parivartana: ${a} ↔ ${b}`, true,
          [`${a} sits in ${SIGNS[signs[a]]} (owned by ${b}) and ${b} sits in ${SIGNS[signs[b]]} (owned by ${a}).`,
            `Houses linked: ${ordinal(H[a])} and ${ordinal(H[b])}.`],
          "Maha (benefic houses), Khala (involves the 3rd) and Dainya (involves 6, 8 or 12) follow Phaladeepika.",
          { refs: ["phaladeepika"], glossary: "parivartana", category: "Exchange" });
      }
    }
  });

  for (const p of SEVEN) {
    if (dign[p].label !== "debilitated") continue;
    const debLord = SIGN_LORDS[signs[p]];
    const exLord = SIGN_LORDS[EXALTATION[p][0]];
    const conds = [];
    for (const [who, label] of [[debLord, "lord of the debilitation sign"], [exLord, "lord of the exaltation sign"]]) {
      if (KENDRAS.includes(H[who]) || KENDRAS.includes(house_from(signs[who], moon)))
        conds.push(`${who} (${label}) is in a kendra from the Lagna or Moon.`);
    }
    if (d9[p] === EXALTATION[p][0]) conds.push(`${p} is exalted in the Navamsa.`);
    add(`neecha-bhanga-${p.toLowerCase()}`, `Neecha Bhanga: ${p}`, conds.length > 0,
      [`${p} is debilitated in ${SIGNS[signs[p]]}.`, ...(conds.length ? conds : ["None of the checked cancellation conditions are met."])],
      "Only three commonly cited conditions are checked. Texts list more and differ in detail.",
      { refs: ["phaladeepika", "raman-300"], glossary: "neecha-bhanga", category: "Dignity" });
  }
  return res;
}
