import { PLANETS } from "./constants.js";
import { pyMod, pyStr, dtMs, dtParts, tdHours } from "../util.js";

export const ENGINE_VERSION = "1.0.0";

let swe = null;
export function setSwe(instance) { swe = instance; }
export const getSwe = () => swe;

const AYA_IDS = { lahiri: "SE_SIDM_LAHIRI", true_chitra: "SE_SIDM_TRUE_CITRA", raman: "SE_SIDM_RAMAN",
  krishnamurti: "SE_SIDM_KRISHNAMURTI", yukteshwar: "SE_SIDM_YUKTESHWAR", fagan_bradley: "SE_SIDM_FAGAN_BRADLEY" };
export const AYANAMSAS = {
  lahiri: "Lahiri (Chitrapaksha)",
  true_chitra: "True Chitrapaksha (Spica at 180°)",
  raman: "B. V. Raman",
  krishnamurti: "Krishnamurti (KP)",
  yukteshwar: "Sri Yukteshwar",
  fagan_bradley: "Fagan/Bradley (Western sidereal)",
};
export const NODE_TYPES = { mean: "Mean node", true: "True (osculating) node" };
export const CHALIT_METHODS = { sripati: "Sripati (Porphyry trisection, cusps at sandhi)",
  equal: "Equal bhavas with the ascendant as mid-point of the 1st bhava" };
export const DASHA_YEARS_DAYS = { "365.25": "365.25 days (Julian year)", "365.2422": "365.2422 days (tropical year)",
  "360": "360 days (savana year)" };
export const NODE_ASPECTS = { "7th": "Rahu/Ketu aspect the 7th only", "5-7-9": "Rahu/Ketu aspect 5th, 7th, 9th",
  none: "Rahu/Ketu cast no aspects" };
export const NODE_DIGNITY = { none: "No dignity assigned to Rahu/Ketu",
  "taurus-scorpio": "Rahu exalted in Taurus, Ketu in Scorpio (one common convention)" };

const SWE_IDS = { Sun: "SE_SUN", Moon: "SE_MOON", Mars: "SE_MARS", Mercury: "SE_MERCURY",
  Jupiter: "SE_JUPITER", Venus: "SE_VENUS", Saturn: "SE_SATURN" };

const has = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

export class Settings {
  constructor(o = {}) {
    this.ayanamsa = o.ayanamsa ?? "lahiri";
    this.node_type = o.node_type ?? "mean";
    this.chalit = o.chalit ?? "sripati";
    this.dasha_year_days = o.dasha_year_days ?? "365.25";
    this.node_aspects = o.node_aspects ?? "7th";
    this.node_dignity = o.node_dignity ?? "none";
    this.zodiac = "sidereal";
    this.rashi_houses = "whole-sign";
    this.varga_convention = "parashari";
    Object.freeze(this);
  }

  static from_dict(d, strFn = pyStr) {
    d = d && typeof d === "object" && Object.keys(d).length ? d : {};
    const g = (k, def) => (Object.prototype.hasOwnProperty.call(d, k) ? d[k] : def);
    const s = new Settings({
      ayanamsa: g("ayanamsa", "lahiri"), node_type: g("node_type", "mean"), chalit: g("chalit", "sripati"),
      dasha_year_days: strFn(g("dasha_year_days", "365.25")),
      node_aspects: g("node_aspects", "7th"), node_dignity: g("node_dignity", "none"),
    });
    s.validate();
    return s;
  }

  validate() {
    for (const [value, allowed, label] of [
      [this.ayanamsa, AYANAMSAS, "ayanamsa"], [this.node_type, NODE_TYPES, "node_type"],
      [this.chalit, CHALIT_METHODS, "chalit"], [this.dasha_year_days, DASHA_YEARS_DAYS, "dasha_year_days"],
      [this.node_aspects, NODE_ASPECTS, "node_aspects"], [this.node_dignity, NODE_DIGNITY, "node_dignity"],
    ]) {
      if (!has(allowed, value)) {
        const e = new Error(`Unsupported ${label}`);
        e.pyValueError = true;
        throw e;
      }
    }
  }

  to_dict() {
    return { ayanamsa: this.ayanamsa, node_type: this.node_type, chalit: this.chalit,
      dasha_year_days: this.dasha_year_days, node_aspects: this.node_aspects, node_dignity: this.node_dignity,
      zodiac: this.zodiac, rashi_houses: this.rashi_houses, varga_convention: this.varga_convention };
  }

  key() { return JSON.stringify(this.to_dict()); }

  describe() {
    return {
      "Zodiac": "Sidereal",
      "Ayanamsha": AYANAMSAS[this.ayanamsa],
      "Rashi (D1) houses": "Whole-sign houses from the ascendant",
      "Bhava Chalit": CHALIT_METHODS[this.chalit],
      "Lunar nodes": NODE_TYPES[this.node_type],
      "Node aspects": NODE_ASPECTS[this.node_aspects],
      "Node dignity": NODE_DIGNITY[this.node_dignity],
      "Navamsa (D9)": "Parashari: 9 equal parts of 3°20′; movable signs start from the same sign, fixed from the 9th, dual from the 5th",
      "Dasha year": DASHA_YEARS_DAYS[this.dasha_year_days],
    };
  }
}

export const OPTIONS = { ayanamsa: AYANAMSAS, node_type: NODE_TYPES, chalit: CHALIT_METHODS,
  dasha_year_days: DASHA_YEARS_DAYS, node_aspects: NODE_ASPECTS, node_dignity: NODE_DIGNITY };

export function julday(utcMs) {
  const p = dtParts(utcMs);
  const h = p.hour + p.minute / 60 + p.second / 3600 + p.us / 3.6e9;
  return swe.julday(p.year, p.month, p.day, h);
}

export function jd_to_datetime(jd) {
  const r = swe.revjul(jd, 1);
  return dtMs(r.year, r.month, r.day) + tdHours(r.hour);
}

const flags = () => swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL | swe.SEFLG_SPEED;
const sid = (settings) => swe.set_sid_mode(swe[AYA_IDS[settings.ayanamsa]], 0, 0);

let sourceCache = null;
export function ephemeris_source() {
  if (sourceCache) return sourceCache;
  const M = swe.SweModule;
  const xx = M._malloc(48), serr = M._malloc(256);
  const ret = M.ccall("swe_calc_ut", "number", ["number", "number", "number", "number", "number"],
    [2451545.0, swe.SE_MOON, swe.SEFLG_SWIEPH, xx, serr]);
  M._free(xx); M._free(serr);
  sourceCache = ret >= 0 && (ret & swe.SEFLG_SWIEPH)
    ? "Swiss Ephemeris 2.10.03 data files (WASM build, DE441-based, 1800–2399 CE)"
    : "Moshier analytical ephemeris (built-in fallback)";
  return sourceCache;
}

function bodyPos(jd, name, fl) {
  const xx = swe.calc_ut(jd, swe[SWE_IDS[name]], fl);
  return { lon: pyMod(xx[0], 360.0), speed: xx[3], lat: xx[1] };
}

export function planet_positions(jd, settings) {
  sid(settings);
  const fl = flags();
  const out = {};
  for (const name of Object.keys(SWE_IDS)) out[name] = bodyPos(jd, name, fl);
  Object.assign(out, nodes(jd, settings, fl));
  return Object.fromEntries(PLANETS.map((p) => [p, out[p]]));
}

function nodes(jd, settings, fl) {
  const xx = swe.calc_ut(jd, settings.node_type === "mean" ? swe.SE_MEAN_NODE : swe.SE_TRUE_NODE, fl);
  return { Rahu: { lon: pyMod(xx[0], 360.0), speed: xx[3], lat: 0.0 },
           Ketu: { lon: pyMod(xx[0] + 180.0, 360.0), speed: xx[3], lat: 0.0 } };
}

// Same values as planet_positions(jd, settings)[name], computing only that body.
export function body_position(jd, settings, name) {
  sid(settings);
  if (name === "Rahu" || name === "Ketu") return nodes(jd, settings, flags())[name];
  return bodyPos(jd, name, flags());
}

export function ayanamsa_value(jd, settings) {
  sid(settings);
  return swe.get_ayanamsa_ut(jd);
}

export function ascendant(jd, lat, lon, settings) {
  sid(settings);
  return pyMod(swe.houses_ex(jd, swe.SEFLG_SIDEREAL, lat, lon, "W").ascmc[0], 360.0);
}

export function sripati_cusps(jd, lat, lon, settings) {
  sid(settings);
  const c = swe.houses_ex(jd, swe.SEFLG_SIDEREAL, lat, lon, "S").cusps;
  return Array.from(c.slice(1, 13), (x) => pyMod(x, 360.0));
}

export function tropical_longitude(jd, body) {
  return pyMod(swe.calc_ut(jd, swe[SWE_IDS[body]], swe.SEFLG_SWIEPH)[0], 360.0);
}

export function sunrise_sunset(jdStart, lat, lon) {
  const geo = [lon, lat, 0.0];
  const r = swe.rise_trans(jdStart, swe.SE_SUN, null, swe.SEFLG_SWIEPH, swe.SE_CALC_RISE, geo, 1013.25, 15.0);
  const s = swe.rise_trans(jdStart, swe.SE_SUN, null, swe.SEFLG_SWIEPH, swe.SE_CALC_SET, geo, 1013.25, 15.0);
  return [r ? r[0] : null, s ? s[0] : null];
}
