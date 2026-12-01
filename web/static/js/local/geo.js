// Offline place search over GeoNames cities ≥15k (data: GeoNames.org, CC BY 4.0) and time-zone lookup
// (@photostructure/tz-lookup; may differ from Python's timezonefinder very close to zone borders).
import tzlookup from "../../vendor/tz-lookup/tz.mjs";
import { loadJSON } from "./data.js";
import { pyStrip } from "./util.js";

export const norm = (s) => pyStrip(s.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase());

let index = null;
async function getIndex() {
  if (index) return index;
  const d = await loadJSON("cities.json");
  const countriesN = d.countries.map(norm), adminsN = d.admins.map(norm);
  const rows = d.name.map((name, i) => {
    const names = [norm(name)];
    let prev = "";
    if (d.alt[i]) for (const x of d.alt[i].split("|")) {
      prev = prev.slice(0, parseInt(x[0], 36)) + x.slice(1);
      names.push(prev);
    }
    return { names, c: d.country[i], a: d.admin[i], row: {
      name, country: d.countries[d.country[i]], admin: d.admins[d.admin[i]], lat: d.lat[i] / 100000,
      lon: d.lon[i] / 100000, tz: d.tzs[d.tz[i]], population: d.pop[i] } };
  });
  index = { rows, countriesN, adminsN };
  return index;
}

export async function search(q, limit = 10) {
  q = norm(q || "");
  if (q.length < 2) return [];
  const parts = q.split(",").map(pyStrip);
  const city = parts[0], country = parts.length > 1 ? parts[1] : "";
  const { rows, countriesN, adminsN } = await getIndex();
  const exact = [], prefix = [];
  for (const r of rows) {
    if (country && !countriesN[r.c].includes(country) && !adminsN[r.a].includes(country)) continue;
    if (r.names.includes(city)) exact.push(r.row);
    else if (r.names.some((n) => n.startsWith(city))) prefix.push(r.row);
  }
  const key = (a, b) => b.population - a.population;
  return [...exact.sort(key), ...prefix.sort(key)].slice(0, limit).map((r) => ({ ...r }));
}

export function timezone_at(lat, lon) {
  try { return tzlookup(lat, lon); } catch { return null; }
}
