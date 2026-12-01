import { DASHA_ORDER, DASHA_YEARS, NAK_SPAN } from "./constants.js";
import { pyMod, pyFloorDiv, pyRound, tdDays, fmtDate } from "../util.js";

const TOTAL = 120;
const span = (years, yearDays) => tdDays(years * yearDays);

function sub(lord, start, years, yearDays, depth, maxDepth) {
  const out = [];
  let t = start;
  const i = DASHA_ORDER.indexOf(lord);
  for (let k = 0; k < 9; k++) {
    const s = DASHA_ORDER[(i + k) % 9];
    const subYears = years * DASHA_YEARS[s] / TOTAL;
    const end = t + span(subYears, yearDays);
    const node = { lord: s, start: t, end, years: subYears };
    if (depth < maxDepth) node.sub = sub(s, t, subYears, yearDays, depth + 1, maxDepth);
    out.push(node);
    t = end;
  }
  return out;
}

export function vimshottari(moonLon, birthUtc, yearDays, cycles = 1) {
  const nk = pyFloorDiv(pyMod(moonLon, 360), NAK_SPAN);
  const frac = pyMod(pyMod(moonLon, 360), NAK_SPAN) / NAK_SPAN;
  const first = DASHA_ORDER[nk % 9];
  const elapsed = DASHA_YEARS[first] * frac;
  const start = birthUtc - span(elapsed, yearDays);
  const periods = [];
  let t = start;
  const i = DASHA_ORDER.indexOf(first);
  for (let k = 0; k < 9 * cycles; k++) {
    const lord = DASHA_ORDER[(i + k) % 9];
    const years = DASHA_YEARS[lord];
    const end = t + span(years, yearDays);
    periods.push({ lord, start: t, end, years, sub: sub(lord, t, years, yearDays, 2, 3) });
    t = end;
  }
  return { first_lord: first, balance_years: DASHA_YEARS[first] - elapsed, elapsed_fraction: frac,
    cycle_start: start, mahadashas: periods };
}

export function current(dashas, when) {
  const out = {};
  for (const md of dashas.mahadashas) {
    if (md.start <= when && when < md.end) {
      out.md = md;
      for (const ad of md.sub) {
        if (ad.start <= when && when < ad.end) {
          out.ad = ad;
          for (const pd of ad.sub) if (pd.start <= when && when < pd.end) out.pd = pd;
        }
      }
      break;
    }
  }
  return out;
}

export function serialize(node, depth = 3) {
  const d = { lord: node.lord, start: fmtDate(node.start), end: fmtDate(node.end), years: pyRound(node.years, 4) };
  if (depth > 1 && node.sub) d.sub = node.sub.map((s) => serialize(s, depth - 1));
  return d;
}

// vimshottari(...).mahadashas[0].end without building the sub-periods.
export function first_md_end(moonLon, birthUtc, yearDays) {
  const nk = pyFloorDiv(pyMod(moonLon, 360), NAK_SPAN);
  const frac = pyMod(pyMod(moonLon, 360), NAK_SPAN) / NAK_SPAN;
  const first = DASHA_ORDER[nk % 9];
  const start = birthUtc - span(DASHA_YEARS[first] * frac, yearDays);
  return start + span(DASHA_YEARS[first], yearDays);
}
