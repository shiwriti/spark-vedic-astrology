// Local civil time -> UT with historical time-zone handling, using the platform's IANA data via Intl.
import { badInput, dtMs, dtParts, fmtDateTime, pyRound, pyFloorDiv, pad2, tdHours, MS_DAY } from "../util.js";
import TZ_NAMES from "./tznames.js";
import { loadJSON } from "../data.js";

const NAMES = new Set(TZ_NAMES);
export const valid_tz = (name) => typeof name === "string" && NAMES.has(name);

const fmtCache = new Map();
function partsFmt(zone) {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric",
      day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", era: "short" });
    fmtCache.set(zone, f);
  }
  return f;
}

// UTC offset in ms of `zone` at instant `ms` (whole seconds, like tzdata).
export function offsetAt(zone, ms) {
  if (zone === "Factory") return 0;
  const inst = Math.floor(ms / 1000) * 1000;
  const p = {};
  for (const x of partsFmt(zone).formatToParts(new Date(inst))) p[x.type] = x.value;
  let y = +p.year;
  if (p.era === "BC" || p.era === "B") y = 1 - y;
  return dtMs(y, +p.month, +p.day, +p.hour, +p.minute, +p.second) - inst;
}

const nameFmts = new Map();
function zoneName(zone, ms, locale, style) {
  const k = `${zone}|${locale}|${style}`;
  let f = nameFmts.get(k);
  if (!f) { f = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: style }); nameFmts.set(k, f); }
  const part = f.formatToParts(new Date(ms)).find((x) => x.type === "timeZoneName");
  return part ? part.value : "";
}

function numericName(off) {
  const s = off < 0 ? "-" : "+";
  let t = Math.abs(off) / 1000;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return s + pad2(h) + (m || sec ? pad2(m) : "") + (sec ? pad2(sec) : "");
}

// tzname(): Intl short abbreviations where a locale has one, else tzdata's numeric form ("+0630", "-02").
export function tzname(zone, ms, off) {
  for (const loc of ["en-US", "en-GB", "en-AU", "en-IN", "en-IE", "en-NZ", "en-CA"]) {
    const n = zoneName(zone, ms, loc, "short");
    if (/^[A-Z]{2,5}$/.test(n) && (n !== "GMT" && n !== "UTC" || off === 0)) return n;
  }
  return numericName(off);
}

const yearOff = (zone, y, mo) => offsetAt(zone, dtMs(y, mo, 1, 12));
// dst(): true when ICU calls the period daylight/summer time, or the offset exceeds the year's standard
// offset, or (for historic periods ICU only names "GMT±") a temporary raise such as war time.
export function isDst(zone, ms, off) {
  if (zone === "Factory") return false;
  if (/Daylight|Summer/.test(zoneName(zone, ms, "en-US", "long"))) return true;
  const y = dtParts(ms).year;
  if (off > Math.min(yearOff(zone, y, 1), yearOff(zone, y, 7))) return true;
  if (!/^GMT/.test(zoneName(zone, ms, "en-US", "long"))) return false;
  const minOf = (ys) => Math.min(...ys.flatMap((yy) => [yearOff(zone, yy, 1), yearOff(zone, yy, 7)]));
  return off > minOf([y - 3, y - 2, y - 1]) && off > minOf([y + 1, y + 2, y + 3]);
}


// Exact zoneinfo dst()/tzname() periods exported from Python (tzdst.json); offsets themselves come from Intl.
let TZDST = null;
const zoneDst = new Map();
export async function loadTz() { TZDST = TZDST || await loadJSON("tzdst.json"); }

function dstTable(zone) {
  if (!TZDST || !Object.hasOwn(TZDST.zones, zone)) return null;
  let t = zoneDst.get(zone);
  if (!t) {
    const [periods, last, rule] = TZDST.data[TZDST.zones[zone]];
    const list = [];
    let end = 0;
    for (const p of periods ? periods.split(";") : []) {
      const [a, len, ab] = p.split(",").map((x) => parseInt(x, 36));
      const start = end + a;
      end = start + len;
      list.push([start, end, TZDST.abbrs[ab]]);
    }
    t = { list, last: last === null ? null : parseInt(last, 36), rule };
    zoneDst.set(zone, t);
  }
  return t;
}

// zoneinfo's (dst() != 0, tzname()) at instant ms with UTC offset off; null if not in DST
function dstAbbr(zone, ms, off) {
  const t = dstTable(zone);
  if (!t) return isDst(zone, ms, off) ? tzname(zone, ms, off) : null;
  const u = Math.floor(ms / 1000);
  if (t.last !== null && u < t.last) {
    let lo = 0, hi = t.list.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (t.list[mid][1] <= u) lo = mid + 1; else hi = mid; }
    return lo < t.list.length && t.list[lo][0] <= u ? t.list[lo][2] : null;
  }
  return t.rule && off === t.rule[0] * 1000 ? TZDST.abbrs[t.rule[1]] : null;
}

export function fmt_offset(hours) {
  const sign = hours >= 0 ? "+" : "-";
  const total = pyRound(Math.abs(hours) * 60);
  return `UTC${sign}${pad2(pyFloorDiv(total, 60))}:${pad2(total % 60)}`;
}

export class ResolvedTime {
  constructor(utc, offset_hours, tz_name, source, warnings = []) {
    Object.assign(this, { utc, offset_hours, tz_name, source, warnings });
  }
  as_dict() {
    return { utc: fmtDateTime(this.utc, true) + " UTC", offset_hours: this.offset_hours,
      offset_label: fmt_offset(this.offset_hours), tz_name: this.tz_name, source: this.source,
      warnings: [...this.warnings] };
  }
}

// date = {y, m, d}; time = {h, mi}
export function resolve_local_time(date, time, tz_name, manual_offset_hours = null) {
  const naive = dtMs(date.y, date.m, date.d, time.h, time.mi);
  const warnings = [];
  if (manual_offset_hours !== null && manual_offset_hours !== undefined) {
    if (!(manual_offset_hours >= -14 && manual_offset_hours <= 14)) throw badInput("UTC offset must be between -14 and +14 hours");
    return new ResolvedTime(naive - tdHours(manual_offset_hours), manual_offset_hours, tz_name, "manual-offset",
      ["Using the manually entered UTC offset instead of the time-zone database."]);
  }
  if (!valid_tz(tz_name)) throw badInput("Unknown time zone");
  const o1 = offsetAt(tz_name, naive - MS_DAY), o2 = offsetAt(tz_name, naive + MS_DAY);
  const valid = (o) => offsetAt(tz_name, naive - o) === o;
  let offA = o1, offB = o1, probe;
  if (o1 !== o2) {
    const v1 = valid(o1), v2 = valid(o2);
    if (v1 && v2) offB = o2;
    else if (v2) offA = offB = o2;
    else if (!v1) offB = o2;
  }
  const utc = naive - offA;
  const rt = utc + offsetAt(tz_name, utc);
  const h = (o) => o / 3600000;
  if (rt !== naive) {
    warnings.push("This local time does not exist (clocks jumped forward, e.g. DST start). " +
      `Interpreted using the pre-transition offset ${fmt_offset(h(offA))}. Please verify the recorded time.`);
    probe = naive - offA - MS_DAY;
  } else {
    probe = utc;
    if (offA !== offB) warnings.push("This local time occurred twice (clocks went back, e.g. DST end). " +
      `Using the first occurrence (${fmt_offset(h(offA))}); the second would be ${fmt_offset(h(offB))}. Override the offset if needed.`);
  }
  if (date.y < 1970) warnings.push("Time-zone history before 1970 is best-effort in the IANA database. Verify the offset " +
    "(war time, local mean time, regional times such as Bombay Time) and override it if needed.");
  const abbr = dstAbbr(tz_name, probe, offA);
  if (abbr !== null) warnings.push(`Daylight/war time was in effect (${abbr}).`);
  return new ResolvedTime(utc, h(offA), tz_name, "tzdb", warnings);
}

// datetime.combine(d, t, tzinfo=zone) (fold=0) -> naive UTC ms
export function wall_to_utc(zone, naive) {
  const o1 = offsetAt(zone, naive - MS_DAY), o2 = offsetAt(zone, naive + MS_DAY);
  if (o1 !== o2 && offsetAt(zone, naive - o1) !== o1 && offsetAt(zone, naive - o2) === o2) return naive - o2;
  return naive - o1;
}
// aware UTC -> naive local wall time ms
export const utc_to_wall = (zone, utc) => utc + offsetAt(zone, utc);
