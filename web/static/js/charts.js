/* North and South Indian chart renderers (SVG, built with DOM.s — no innerHTML). */
(function () {
  "use strict";
  const { s } = window.DOM;
  const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
  const ABBR = { Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke" };
  const ORDER = Object.keys(ABBR);

  const A = [0, 0], B = [400, 0], C = [400, 400], D = [0, 400], T = [200, 0], R = [400, 200], Bm = [200, 400], L = [0, 200], O = [200, 200];
  const q1 = [100, 100], q2 = [300, 100], q3 = [300, 300], q4 = [100, 300];
  const NORTH = {
    1: [T, q2, O, q1], 2: [A, T, q1], 3: [A, q1, L], 4: [L, q1, O, q4], 5: [L, q4, D], 6: [D, q4, Bm],
    7: [Bm, q4, O, q3], 8: [Bm, q3, C], 9: [C, q3, R], 10: [R, q3, O, q2], 11: [R, q2, B], 12: [B, q2, T],
  };
  // South Indian: fixed sign cells (col,row) on a 4x4 grid.
  const SOUTH = [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]];

  const centroid = pts => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const nearestTo = (pts, target) => pts.reduce((best, p) => (Math.hypot(p[0] - target[0], p[1] - target[1]) < Math.hypot(best[0] - target[0], best[1] - target[1]) ? p : best));

  /* opts: {style, lagnaSign, bodies:{planet:sign}, meta:{planet:{deg, retro, combust}}, transits:{planet:sign},
            highlight:{houses:Set, planets:Set}, centerTitle, onPlanet, onHouse} */
  function render(opts) {
    const byHouse = {};
    for (let i = 1; i <= 12; i++) byHouse[i] = { natal: [], transit: [] };
    const houseOfSign = sg => ((sg - opts.lagnaSign + 12) % 12) + 1;
    for (const p of ORDER) {
      if (opts.bodies[p] === undefined) continue;
      byHouse[houseOfSign(opts.bodies[p])].natal.push(p);
    }
    for (const p of ORDER) {
      if (opts.transits && opts.transits[p] !== undefined) byHouse[houseOfSign(opts.transits[p])].transit.push(p);
    }
    const hl = opts.highlight || { houses: new Set(), planets: new Set() };
    const svg = s("svg", { viewBox: "-2 -2 404 404", role: "img", "aria-label": opts.ariaLabel || "Chart" });

    const planetLabel = p => {
      const m = (opts.meta || {})[p] || {};
      let t = ABBR[p];
      if (m.deg !== undefined) t += " " + Math.floor(m.deg) + "°";
      if (m.retro) t += "ᴿ";
      if (m.combust) t += "ᶜ";
      return t;
    };

    const drawLabels = (house, cx, cy, maxW) => {
      const cell = byHouse[house];
      const lines = cell.natal.map(p => ({ p, text: planetLabel(p), cls: "planet" }))
        .concat(cell.transit.map(p => ({ p, text: "t·" + ABBR[p], cls: "transit" })));
      const n = lines.length;
      const lh = n > 4 ? 12 : 15;
      const fs = n > 4 ? 10.5 : 13;
      lines.forEach((ln, i) => {
        const y = cy + (i - (n - 1) / 2) * lh;
        const t = s("text", { x: cx, y, "text-anchor": "middle", "dominant-baseline": "middle",
          class: [ln.cls, ln.cls === "planet" && hl.planets.has(ln.p) ? "hl" : ""], "font-size": ln.cls === "planet" ? fs : fs - 1.5,
          tabindex: ln.cls === "planet" ? 0 : null, role: ln.cls === "planet" ? "button" : null },
          s("title", null, ln.cls === "planet" ? ln.p : "Transit " + ln.p), ln.text);
        if (ln.cls === "planet" && opts.onPlanet) {
          t.addEventListener("click", e => { e.stopPropagation(); opts.onPlanet(ln.p); });
          t.addEventListener("keydown", e => { if (e.key === "Enter") opts.onPlanet(ln.p); });
        }
        svg.appendChild(t);
      });
      void maxW;
    };

    if (opts.style === "south") {
      for (let sg = 0; sg < 12; sg++) {
        const [c, r] = SOUTH[sg];
        const x = c * 100, y = r * 100, house = houseOfSign(sg);
        const rect = s("rect", { x, y, width: 100, height: 100, class: ["cell", hl.houses.has(house) ? "hl" : "", house === 1 ? "asc" : ""] },
          s("title", null, `${SIGNS[sg]} — house ${house}`));
        if (opts.onHouse) rect.addEventListener("click", () => opts.onHouse(house, sg));
        svg.appendChild(rect);
        svg.appendChild(s("text", { x: x + 5, y: y + 13, class: "signno" }, SIGNS[sg].slice(0, 3)));
        svg.appendChild(s("text", { x: x + 95, y: y + 95, class: "signno", "text-anchor": "end" }, String(house)));
        if (house === 1) {
          svg.appendChild(s("line", { x1: x, y1: y + 26, x2: x + 26, y2: y, class: "asc-mark" }));
          svg.appendChild(s("text", { x: x + 95, y: y + 13, class: "signno", "text-anchor": "end" }, "Asc"));
        }
        drawLabels(house, x + 50, y + 54, 90);
      }
      svg.appendChild(s("rect", { x: 100, y: 100, width: 200, height: 200, fill: "none", stroke: "none" }));
      (opts.centerTitle || "").split("\n").forEach((line, i) =>
        svg.appendChild(s("text", { x: 200, y: 192 + i * 18, "text-anchor": "middle", class: "center" }, line)));
    } else {
      svg.appendChild(s("rect", { x: 0, y: 0, width: 400, height: 400, fill: "none", stroke: "currentColor" }));
      for (let house = 1; house <= 12; house++) {
        const pts = NORTH[house];
        const sg = (opts.lagnaSign + house - 1) % 12;
        const poly = s("polygon", { points: pts.map(p => p.join(",")).join(" "),
          class: ["cell", hl.houses.has(house) ? "hl" : "", house === 1 ? "asc" : ""] },
          s("title", null, `House ${house} — ${SIGNS[sg]}`));
        if (opts.onHouse) poly.addEventListener("click", () => opts.onHouse(house, sg));
        svg.appendChild(poly);
        const cen = centroid(pts);
        const inner = nearestTo(pts, O);
        const np = lerp(cen, inner, pts.length === 4 ? 0.62 : 0.55);
        svg.appendChild(s("text", { x: np[0], y: np[1], class: "signno", "text-anchor": "middle", "dominant-baseline": "middle" }, String(sg + 1)));
        const lp = pts.length === 4 ? lerp(cen, inner, -0.25) : lerp(cen, inner, -0.12);
        drawLabels(house, lp[0], lp[1], pts.length === 4 ? 110 : 80);
      }
    }
    return svg;
  }

  window.Charts = { render, SIGNS, ABBR, ORDER };
})();
