// Accessors over the curated knowledge base (generated from app/knowledge/data.py).
import { PLANETS } from "../engine/constants.js";
import { loadJSON } from "../data.js";
import { pyStrip } from "../util.js";

let D = null;
export async function load() { D = D || await loadJSON("knowledge.json"); return D; }
const data = () => { if (!D) throw new Error("knowledge base not loaded"); return D; };
export const data_ = data;

export const house_significations = (h) => data().HOUSES[h - 1].significations;
export const planet_karakas = (p) => data().PLANETS[p].karakas;
export const glossary = () => data().GLOSSARY;
export const references = () => Object.fromEntries(data().REFERENCES.map((r) => [r.id, r]));

const lt = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function search_glossary(q, limit = 30) {
  q = pyStrip(q || "").toLowerCase();
  const out = [];
  for (const [gid, g] of Object.entries(glossary())) {
    const aliases = g.aliases || [];
    const hay = [g.term, aliases.join(" "), g.short].join(" ").toLowerCase();
    if (!q || hay.includes(q) || g.long.toLowerCase().includes(q)) {
      const score = q && (g.term.toLowerCase().includes(q) || aliases.map((a) => a.toLowerCase()).includes(q)) ? 0 : 1;
      out.push([score, g.term.toLowerCase(), { id: gid, ...g }]);
    }
  }
  out.sort((a, b) => a[0] - b[0] || lt(a[1], b[1]));
  return out.slice(0, limit).map((x) => x[2]);
}

export function explain(kind, key) {
  const d = data();
  if (kind === "planet" && Object.hasOwn(d.PLANETS, key)) return { title: `${key} (${d.PLANETS[key].sanskrit})`, ...d.PLANETS[key] };
  if (kind === "sign") for (const s of d.SIGNS) if (s.name.toLowerCase() === key.toLowerCase()) return { title: `${s.name} (${s.sanskrit})`, ...s };
  if (kind === "house" && /^[0-9]+$/.test(key) && Number(key) >= 1 && Number(key) <= 12) {
    const h = d.HOUSES[Number(key) - 1];
    return { title: `House ${key}: ${h.sanskrit}`, ...h };
  }
  if (kind === "nakshatra") for (const n of d.NAKSHATRAS) if (n.name.toLowerCase() === key.toLowerCase()) return { title: n.name, ...n };
  if (kind === "term" && Object.hasOwn(d.GLOSSARY, key)) return { title: d.GLOSSARY[key].term, ...d.GLOSSARY[key] };
  return null;
}

export function flashcards() {
  const d = data();
  return [
    ...Object.entries(d.GLOSSARY).map(([gid, g]) => ({ id: `g:${gid}`, front: g.term, back: g.short, deck: g.category })),
    ...PLANETS.map((p) => ({ id: `p:${p}`, front: `${p}: key significations?`, back: d.PLANETS[p].karakas.slice(0, 6).join(", "), deck: "Planets" })),
    ...d.SIGNS.map((s) => ({ id: `s:${s.name}`, front: `${s.name} (${s.sanskrit}): lord, element, modality?`,
      back: `${s.lord} · ${s.element} · ${s.modality}`, deck: "Signs" })),
    ...d.HOUSES.map((h) => ({ id: `h:${h.number}`, front: `House ${h.number} (${h.sanskrit})`, back: h.significations.slice(0, 6).join(", "), deck: "Houses" })),
    ...d.NAKSHATRAS.map((n) => ({ id: `n:${n.name}`, front: `${n.name}: lord & deity?`, back: `${n.lord} · ${n.deity} · ${n.symbol}`, deck: "Nakshatras" })),
  ];
}
