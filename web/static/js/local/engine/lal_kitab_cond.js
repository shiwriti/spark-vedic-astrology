// Tiny condition language for Lal Kitab combination rules. H maps planet name -> house (1..12).
// Forms:
//   { in: ["Saturn", 7] }            planet in house
//   { in: ["Saturn", [1, 7]] }       planet in any of these houses
//   { with: ["Sun", "Saturn"] }      all listed planets share one house
//   { empty: 7 } / { occupied: 7 }   house has no planet / at least one planet
//   { all: [c, ...] } { any: [c, ...] } { not: c }
const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

export function evalCond(c, H) {
  if (!c) return true;
  if (c.all) return c.all.every((x) => evalCond(x, H));
  if (c.any) return c.any.some((x) => evalCond(x, H));
  if (c.not) return !evalCond(c.not, H);
  if (c.in) { const [p, h] = c.in; return Array.isArray(h) ? h.includes(H[p]) : H[p] === h; }
  if (c.with) return c.with.every((p) => H[p] === H[c.with[0]]);
  if (c.empty) return !PLANETS.some((p) => H[p] === c.empty);
  if (c.occupied) return PLANETS.some((p) => H[p] === c.occupied);
  throw new Error("unknown condition " + JSON.stringify(c));
}

// Plain-English description of a condition, for the "why" line.
export function describeCond(c) {
  if (c.all) return c.all.map(describeCond).join(" and ");
  if (c.any) return "(" + c.any.map(describeCond).join(" or ") + ")";
  if (c.not) return "not " + describeCond(c.not);
  if (c.in) { const [p, h] = c.in; return `${p} in house ${Array.isArray(h) ? h.join(" or ") : h}`; }
  if (c.with) return `${c.with.join(" and ")} together`;
  if (c.empty) return `house ${c.empty} empty`;
  if (c.occupied) return `house ${c.occupied} occupied`;
  return "";
}
