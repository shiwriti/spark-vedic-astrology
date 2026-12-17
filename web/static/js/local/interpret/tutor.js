// Chart-grounded, rule-based answers for "Talk to an Astrologer" (port of app/interpret/tutor.py). It only reads the selected profile's
// calculated chart and the curated knowledge base. No AI model is involved and nothing leaves the browser.
import { PLANETS, SIGNS } from "../engine/constants.js";
import * as AV from "../engine/ashtakavarga.js";
import * as kb from "./kb.js";
import { THEMES, frame, interpret } from "./rules.js";
import { fmtDate, ordinal } from "../util.js";

const UNSUPPORTED = [
  [/\bkp\b|krishnamurti|sub[- ]?lord/, "KP (Krishnamurti Paddhati) sub-lord theory"],
  [/jaimini|chara dasha|karakamsha|arudha/, "Jaimini techniques (chara karakas, chara dasha, arudhas)"],
  [/shadbala|six[- ]fold strength/, "Shadbala (planned advanced module)"],
  [/yogini|ashtottari|kalachakra/, "Dasha systems other than Vimshottari"],
  [/prashna|horary/, "Prashna (horary astrology)"],
  [/muhurta|muhurat|auspicious time|electional/, "Muhurta (electional astrology)"],
  [/lal kitab|numerolog|tarot/, "Non-Parashari systems"],
];
const DECLINE = /\b(death|die|dying|longevity|lifespan|ayurdaya|accident|disease|illness|cancer|surgery|pregnan|lawsuit|court case|lottery|stock|invest)\w*/;
const THEME_WORDS = {
  career: /career|job|profession|\bwork|10th house/,
  relationships: /relationship|marriage|marry|partner|spouse|love|7th house/,
  finances: /money|financ|wealth|income|savings/,
  education: /educat|\bstudy\b|studies|exam|learning ability/,
  personality: /personality|nature|temperament|who am i/,
  growth: /spiritual|growth|purpose|dharma/,
};
const VARGA_WORDS = [
  [/\bd ?60\b|shashti?amsh?a/, "D60"], [/\bd ?45\b|akshavedamsh?a/, "D45"], [/\bd ?40\b|khavedamsh?a/, "D40"],
  [/\bd ?30\b|trimsh?amsh?a/, "D30"], [/\bd ?27\b|bhamsh?a|nakshatramsh?a/, "D27"], [/\bd ?24\b|chaturvimsh?amsh?a|siddhamsh?a/, "D24"],
  [/\bd ?20\b|vimsh?amsh?a/, "D20"], [/\bd ?16\b|shodashamsh?a|kalamsh?a/, "D16"], [/\bd ?12\b|dwadashamsh?a/, "D12"],
  [/\bd ?10\b|dash?amsh?a|dasamsa/, "D10"], [/\bd ?7\b|saptamsh?a/, "D7"], [/\bd ?4\b|chaturthamsh?a/, "D4"],
  [/\bd ?3\b|drekkana|drekkan/, "D3"], [/\bd ?2\b|hora chart/, "D2"], [/chalit/, "CHALIT"],
  [/moon chart|chandra lagna/, "MOON"], [/sun chart|surya lagna/, "SUN"],
];
const STOP = new Set(["what", "is", "a", "an", "the", "my", "does", "do", "mean", "means", "explain", "tell", "me", "about",
  "how", "why", "of", "in", "and", "to", "for", "please", "define", "meaning", "difference", "between"]);

const TONE = { supportive: "In your favour: ", challenging: "Worth watching: " };
export const EXAMPLES = ["What does my career look like?", "Explain my Navamsa", "How does my current dasha interact with transits?",
  "Tell me about my 10th house", "Where is my Saturn?", "What yogas do I have?", "What should I study next?"];

const block = (title, lines, kind = "text", highlight = []) => ({ title, lines: lines.filter(Boolean), kind, highlight });
const byName = (chart) => Object.fromEntries(chart.planets.map((x) => [x.name, x]));
const pick = (mode, info) => (mode === "beginner" ? info.beginner : info.advanced);
const list = (xs, none = "none") => (xs.length ? xs.join(", ") : none);

function planetBlocks(chart, p, mode) {
  const P = byName(chart)[p];
  const info = kb.data_().PLANETS[p];
  const d = P.dignity;
  const facts = [
    `${p} is at ${P.deg_fmt} ${P.sign_name}, in the ${ordinal(P.house)} house, nakshatra ${P.nakshatra} pada ${P.pada} (lord ${P.nak_lord}).`,
    `Dignity: ${d.label}${d.compound ? ` (compound: ${d.compound})` : ""}.`,
    `Rules house(s): ${list(P.owns_houses, "none (nodes do not own signs in this convention)")}. Aspects house(s): ${list(P.aspects_houses)}.`,
    P.retro && p !== "Rahu" && p !== "Ketu" ? "Retrograde." : "",
    P.combustion && P.combustion.combust ? `Combust (${P.combustion.distance}° from the Sun).` : "",
    `Navamsa sign: ${P.d9_sign_name}${P.vargottama ? ", vargottama." : "."}`,
  ];
  return [block(`Your ${p}`, facts, "facts", [`planet:${p}`]),
    block(`What ${p} stands for`, [pick(mode, info), `Significations: ${info.karakas.slice(0, 8).join(", ")}.`], "kb")];
}

function houseBlocks(chart, n, mode) {
  const H = chart.houses.find((x) => x.house === n);
  const info = kb.data_().HOUSES[n - 1];
  const facts = [
    `The ${ordinal(n)} house is ${H.sign_name}, ruled by ${H.lord}, who sits in the ${ordinal(H.lord_house)} house (${H.lord_sign}).`,
    `Occupants: ${list(H.occupants)}. Aspected by: ${list(H.aspected_by)}.`,
  ];
  return [block(`Your ${ordinal(n)} house`, facts, "facts", [`house:${n}`, `lord:${n}`]),
    block(`What the ${ordinal(n)} house (${info.sanskrit}) covers`, [pick(mode, info),
      `Groups: ${info.groups.join(", ")}. Significations: ${info.significations.join(", ")}.`], "kb")];
}

function themeBlocks(chart, tid, ref, when, mode, sens) {
  const r = interpret(chart, tid, ref, when, sens);
  const keep = mode === "advanced" ? r.natal : r.natal.filter((f) => f.polarity !== "neutral").slice(0, 6);
  const lines = keep.map((f) => `${TONE[f.polarity] || ""}${f.text}${mode === "advanced" && f.basis ? ` (${f.basis})` : ""}`);
  const hl = [...new Set(keep.flatMap((f) => f.highlight))].sort();
  const out = [block(`${r.title}: what the birth chart shows`, lines, "rules", hl),
    block("Current dasha", r.dasha.map((f) => f.text), "rules", ["dasha"])];
  if (r.transit.length) out.push(block("Current transits", r.transit.map((f) => f.text), "rules", ["transit"]));
  out.push(block("Putting it together", r.combined.text, "synthesis"));
  if (r.warnings.length) out.push(block("Please keep in mind", r.warnings, "warning"));
  return out;
}

function vargaBlocks(chart, vk, mode) {
  const v = chart.charts[vk], info = chart.vargas[vk];
  if (!v || !info) return [];
  const label = vk === "CHALIT" || vk === "MOON" || vk === "SUN" ? info.name : `${vk} (${info.name})`;
  const lines = [`Ascendant of this chart: ${SIGNS[v.lagna_sign]}${chart.lagna.reliable || vk === "MOON" || vk === "SUN" ? "" : ", not valid because the birth time is unknown"}.`];
  for (const p of PLANETS) {
    const s = v.bodies[p];
    if (s === undefined) continue;
    lines.push(`${p}: ${SIGNS[s]}, ${ordinal(((s - v.lagna_sign + 12) % 12) + 1)} house.`);
  }
  const out = [block(`Your ${label}`, lines, "facts", [vk.toLowerCase()])];
  const about = [info.area ? `Traditionally read for: ${info.area}.` : "", mode === "advanced" && info.method ? `Method: ${info.method}` : "",
    info.lagna_part_minutes_approx && chart.time.accuracy !== "exact"
      ? `Its ascendant changes roughly every ${info.lagna_part_minutes_approx} minutes of birth time, so treat it with care when the time is not exact.` : "",
    "Open the Charts tab to see this chart drawn out."];
  out.push(block(`About the ${label}`, about, "kb"));
  return out;
}

function ashtakavargaBlock(chart) {
  const av = AV.forChart(chart);
  const ref = chart.lagna.sign;
  const lines = Array.from({ length: 12 }, (_, i) => {
    const s = (ref + i) % 12;
    return `House ${i + 1} (${SIGNS[s]}): ${av.sav[s]} bindus${av.sav[s] >= 28 ? ", above the usual 28 average" : ""}.`;
  });
  return block("Your Sarvashtakavarga, house by house", [...lines, av.note,
    "Tradition reads houses with more bindus as easier for transits to deliver. The total is always 337."], "facts", ["ashtakavarga"]);
}

function navamsaBlocks(chart, mode) {
  const P = byName(chart);
  const lines = [`Navamsa ascendant: ${chart.lagna.d9_sign_name}${chart.lagna.reliable ? "" : ", not valid because the birth time is unknown"}.`,
    ...PLANETS.map((p) => `${p}: ${P[p].sign_name} in D1 → ${P[p].d9_sign_name} in D9${P[p].vargottama ? " (vargottama)" : ""}`)];
  const g = kb.glossary().navamsa || {};
  return [block("Your Navamsa (D9)", lines, "facts", ["d9"]),
    block("What the Navamsa is", [
      mode === "beginner" ? "Beginner view: the Navamsa zooms into each sign by splitting it into nine parts. It is traditionally used to " +
        "see the inner strength of planets and is especially studied for partnership and dharma." : g.long || "",
      "Vargottama planets (same sign in D1 and D9) are traditionally considered steady.",
      "Tip: compare a planet's D1 dignity with its D9 sign. Strength in both is read as more dependable."], "kb")];
}

function dashaBlocks(chart, ref, q, rows) {
  const cur = chart.dasha.current, fr = frame(chart, ref);
  const lines = [];
  for (const [lvl, label] of [["md", "Mahadasha"], ["ad", "Antardasha"], ["pd", "Pratyantardasha"]]) {
    if (!cur[lvl]) continue;
    const lord = cur[lvl].lord;
    lines.push(`${label}: ${lord} (${cur[lvl].start} → ${cur[lvl].end}), rules ${list(fr.owns[lord], "no houses")}, ` +
      `sits in the ${ordinal(fr.house_of[lord])} from the ${fr.label}.`);
  }
  const out = [block("Your current Vimshottari periods", lines, "facts", ["dasha"])];
  if (/transit|gochar/.test(q)) {
    const P = byName(chart);
    const lords = [...new Set([cur.md && cur.md.lord, cur.ad && cur.ad.lord].filter(Boolean))];
    let inter = [];
    for (const r of rows) for (const lord of lords) {
      if (r.sign === P[lord].sign_name) inter.push(`Transit ${r.planet} is passing over natal ${lord} (the dasha lord) in ${r.sign}.`);
      if (r.house_from_moon && (r.planet === "Jupiter" || r.planet === "Saturn")) {
        const th = ref === "lagna" ? r.house_from_lagna : r.house_from_moon;
        if (fr.owns[lord].includes(th)) inter.push(`Transit ${r.planet} is in house ${th}, which dasha lord ${lord} rules.`);
      }
    }
    inter = [...new Set(inter)];
    if (!inter.length) inter = ["No slow transit is currently over the dasha lords or the houses they rule."];
    out.push(block("How the dasha and transits interact", [...inter,
      "Traditional rule of thumb: the dasha shows which natal promises are active, and transits over the dasha lord or " +
      "its houses are read as timing triggers within that period."], "rules", ["dasha", "transit"]));
  }
  return out;
}

function transitBlock(rows, sade, when) {
  const lines = rows.map((r) => `${r.planet} in ${r.sign} ${r.deg}°, ${ordinal(r.house_from_moon)} from Moon` +
    (r.house_from_lagna ? `, ${ordinal(r.house_from_lagna)} from Lagna` : "") + ` (${r.gochara})`);
  if (sade) lines.push(sade.active ? `Saturn: ${sade.status}.` : "Sade Sati is not running now.");
  return block(`Where the planets are on ${fmtDate(when)}`, lines, "facts", ["transit"]);
}

export function answer({ question, chart, mode, ref, when, rows, sade, sens, nextLessons }) {
  const q = String(question || "").toLowerCase();
  if (DECLINE.test(q)) {
    return { blocks: [block("I won't read the chart for this one", [
      "I don't make predictions about death, longevity, illness, accidents, pregnancy, legal cases " +
      "or investments. For those, please talk to a doctor, lawyer or financial adviser you trust.",
      "I'm happy to explain what a house or planet traditionally means, if that would help you learn."], "warning")],
    missing: [], sources: [], engine: "rule-based" };
  }
  const blocks = [], missing = [], used = [];
  for (const [re, label] of UNSUPPORTED) if (re.test(q)) missing.push(`${label} isn't something I practise, so I won't guess at it.`);

  const askedNext = /study next|learn next|what should i (study|learn|read)/.test(q);
  if (/navamsa|\bd ?9\b/.test(q)) { blocks.push(...navamsaBlocks(chart, mode)); used.push("navamsa"); }
  for (const [re, vk] of VARGA_WORDS) if (re.test(q)) { blocks.push(...vargaBlocks(chart, vk, mode)); used.push(vk); }
  if (/ashtakavarga|bindu/.test(q)) { blocks.push(ashtakavargaBlock(chart)); used.push("ashtakavarga"); }
  if (/compatib|matching|guna milan|kundli milan|ashtakoota/.test(q)) {
    blocks.push(block("Compatibility matching", ["Matching needs two profiles. Open the Match page, pick both people, and it " +
      "calculates the Ashtakoota points with the reasoning for each koota."], "kb"));
    used.push("matching");
  }
  if (!askedNext) {
    for (const [tid, re] of Object.entries(THEME_WORDS)) {
      if (re.test(q)) { blocks.push(...themeBlocks(chart, tid, ref, when, mode, sens)); used.push(tid); break; }
    }
  }
  if (/dasha|period|mahadasha|antardasha/.test(q)) { blocks.push(...dashaBlocks(chart, ref, q, rows)); used.push("vimshottari"); }
  else if (/transit|gochar|sade ?sati|saturn now|jupiter now/.test(q)) { blocks.push(transitBlock(rows, sade, when)); used.push("gochara"); }
  if (/yoga/.test(q)) {
    const ys = chart.yogas.filter((y) => y.present);
    blocks.push(block("Yogas in your chart",
      ys.length ? ys.map((y) => `${y.name}: ${y.facts.join(" ")} (${y.convention})`) : ["I don't see any of the yogas I check for in this chart."], "facts"));
    used.push("yoga");
  }
  if (!/transit|dasha|sade/.test(q)) {
    for (const p of PLANETS) if (new RegExp(`\\b${p.toLowerCase()}\\b`).test(q)) { blocks.push(...planetBlocks(chart, p, mode)); used.push(p); }
  }
  const m = /\b(1[0-2]|[1-9])(st|nd|rd|th)? house\b/.exec(q);
  if (m && !used.some((u) => Object.hasOwn(THEMES, u))) blocks.push(...houseBlocks(chart, Number(m[1]), mode));
  if (/lagna|ascendant|rising/.test(q) && !/chandra lagna|surya lagna/.test(q)) {
    const L = chart.lagna;
    const info = kb.data_().SIGNS.find((s) => s.name === L.sign_name);
    blocks.push(block("Your Lagna", [`${L.sign_name} ${L.deg_fmt}, nakshatra ${L.nakshatra} pada ${L.pada}, Lagna lord ${L.lord}.`,
      L.reliable ? "" : "Not reliable: birth time unknown.", pick(mode, info)], "facts", ["lagna", "lord:1"]));
  }
  if (askedNext) {
    blocks.push(block("What I'd study next", [...nextLessons.slice(0, 3).map((l) => `Lesson: ${l.title} (${l.level})`),
      "Try Practice mode on a house lord from your chart.",
      "Open the Charts tab and tap each planet to read its dignity and aspects."], "kb"));
  }
  if (!blocks.length && !missing.length) {
    const words = (q.match(/[a-z-]+/g) || []).filter((w) => !STOP.has(w) && w.length > 2);
    let hits = [];
    for (const w of [words.join(" "), ...words]) {
      if (!w) continue;
      for (const hh of kb.search_glossary(w).slice(0, 3)) if (!hits.some((x) => x.id === hh.id)) hits.push(hh);
      if (hits.length) break;
    }
    hits = hits.slice(0, 3);
    if (hits.length) blocks.push(block("In simple words", hits.map((g) => `${g.term}: ${mode === "advanced" ? g.long : g.short}`), "kb"));
    else blocks.push(block("I didn't quite follow", ["Could you put it another way? You can ask me about a planet, a house (for example '10th house'), " +
      "your Navamsa or another divisional chart, career, relationships, finances, your current dasha, transits, yogas, " +
      "ashtakavarga, or what to study next."], "warning"));
  }
  if (missing.length) blocks.push(block("Outside my practice", missing, "warning"));
  if (!chart.lagna.reliable) {
    blocks.push(block("About the birth time", ["The birth time is unknown, so the ascendant, houses, house lordships and divisional-chart " +
      "ascendants can't be trusted. Where I could, I counted the houses from the Moon instead."], "warning"));
  }
  return { blocks, missing, sources: used, engine: "rule-based" };
}
