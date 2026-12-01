// Python-compatible numeric, string and date helpers used by the engine port.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}
export const badInput = (msg) => new ApiError(400, msg);
export const notFound = () => new ApiError(404, "Not found");

// ---- numbers (CPython semantics)
export function pyMod(a, b) {
  let m = a % b;
  if (m) {
    if ((b < 0) !== (m < 0)) m += b;
  } else m = b < 0 ? -0 : 0;
  return m;
}

export function pyFloorDiv(a, b) {
  const mod = a % b;
  let div = (a - mod) / b;
  if (mod && (b < 0) !== (mod < 0)) div -= 1.0;
  if (!div) return 0;
  let fl = Math.floor(div);
  if (div - fl > 0.5) fl += 1;
  return fl;
}

export const imod = (a, b) => ((a % b) + b) % b;

// Exact decimal rounding to nd places, round-half-even on the exact binary value (like round()/format()).
export function pyFixed(x, nd) {
  if (!Number.isFinite(x)) return String(x);
  const neg = x < 0 || Object.is(x, -0);
  const s = Math.abs(x).toFixed(100);
  const [ip, fp] = s.split(".");
  const keep = fp.slice(0, nd), rest = fp.slice(nd);
  let up;
  if (rest[0] > "5") up = true;
  else if (rest[0] < "5") up = false;
  else if (/[1-9]/.test(rest.slice(1))) up = true;
  else up = Number((ip + keep).slice(-1)) % 2 === 1;
  let digits = ip + keep;
  if (up) {
    const arr = digits.split("");
    let i = arr.length - 1;
    while (i >= 0) {
      if (arr[i] === "9") { arr[i] = "0"; i--; } else { arr[i] = String(Number(arr[i]) + 1); break; }
    }
    digits = (i < 0 ? "1" : "") + arr.join("");
  }
  const intDigits = digits.length - nd;
  let out = nd ? digits.slice(0, intDigits) + "." + digits.slice(intDigits) : digits;
  out = out.replace(/^0+(?=\d)/, "");
  return (neg ? "-" : "") + out;
}

export function pyRound(x, nd) {
  if (nd === undefined) return Number(pyFixed(x, 0)) + 0;
  return Number(pyFixed(x, nd)) + 0;
}

export function pyFloatStr(x) {
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
  if (x === 0) return Object.is(x, -0) ? "-0.0" : "0.0";
  const ax = Math.abs(x);
  if (ax >= 1e16 || ax < 1e-4) {
    let [m, e] = x.toExponential().split("e");
    const sign = e[0] === "-" ? "-" : "+";
    e = e.replace(/^[+-]/, "");
    return `${m}e${sign}${e.padStart(2, "0")}`;
  }
  const s = String(x);
  return /[.e]/.test(s) ? s : s + ".0";
}

export const truthy = (v) => !(v === null || v === undefined || v === false || v === 0 || v === "" ||
  (Array.isArray(v) && v.length === 0) || (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0));

const PY_WS = "\t\n\x0b\x0c\r\x1c\x1d\x1e\x1f \x85\xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000";
export function pyStrip(s) {
  let a = 0, b = s.length;
  while (a < b && PY_WS.includes(s[a])) a++;
  while (b > a && PY_WS.includes(s[b - 1])) b--;
  return s.slice(a, b);
}
export const pyLen = (s) => [...s].length;
export const pySlice = (s, n) => (s.length <= n ? s : [...s].slice(0, n).join(""));

// float(v) as Python does it; undefined when Python would raise
const FLOAT_RE = /^[+-]?(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?$/;
export function pyFloat(v) {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v !== "string") return undefined;
  const s = pyStrip(v);
  if (FLOAT_RE.test(s)) return Number(s.replace(/_/g, ""));
  const m = /^([+-]?)(inf|infinity|nan)$/i.exec(s);
  if (m) return m[2].toLowerCase() === "nan" ? NaN : (m[1] === "-" ? -Infinity : Infinity);
  return undefined;
}

// int(s) for query-string values (Flask type=int); returns a Number (may be unsafe-large) or null
export function pyIntArg(s) {
  if (typeof s !== "string") return null;
  const t = pyStrip(s);
  if (!/^[+-]?\d(?:_?\d)*$/.test(t)) return null;
  return BigInt(t.replace(/_/g, ""));
}

export function ordinal(n) {
  const m100 = imod(n, 100);
  const suf = m100 >= 10 && m100 <= 20 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[imod(n, 10)] || "th");
  return `${n}${suf}`;
}

export const pad2 = (n) => String(n).padStart(2, "0");

// ---- naive datetimes as float milliseconds since 1970 (proleptic Gregorian, no zone)
export const MS_DAY = 86400000;
export function dtMs(y, mo, d, h = 0, mi = 0, s = 0, us = 0) {
  const t = new Date(0);
  t.setUTCFullYear(y, mo - 1, d);
  t.setUTCHours(h, mi, s, 0);
  return t.getTime() + us / 1000;
}
export function dtParts(ms) {
  let base = Math.floor(ms);
  let us = Math.round((ms - base) * 1000);
  if (us >= 1000) { base += 1; us -= 1000; }
  const t = new Date(base);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate(), hour: t.getUTCHours(),
           minute: t.getUTCMinutes(), second: t.getUTCSeconds(), us: t.getUTCMilliseconds() * 1000 + us,
           weekday: imod(t.getUTCDay() - 1, 7) };
}
export const y4 = (y) => String(y).padStart(4, "0");
export function fmtDate(ms) {
  const p = dtParts(ms);
  return `${y4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`;
}
export function fmtDateTime(ms, seconds = false) {
  const p = dtParts(ms);
  return `${y4(p.year)}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}` + (seconds ? `:${pad2(p.second)}` : "");
}
// datetime.isoformat()
export function isoformat(ms) {
  const p = dtParts(ms);
  let s = `${y4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  if (p.us) s += "." + String(p.us).padStart(6, "0");
  return s;
}
// timedelta(days=x) / timedelta(hours=x) / timedelta(minutes=x): rounded to whole microseconds
export const tdDays = (x) => pyRound(x * 86400e6) / 1000;
export const tdHours = (x) => pyRound(x * 3600e6) / 1000;
export const tdMinutes = (x) => pyRound(x * 60e6) / 1000;
// (a - b).total_seconds() on microsecond-resolution datetimes
export const totalSeconds = (msA, msB) => Math.round((msA - msB) * 1000) / 1e6;

export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y, m) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

// date.fromisoformat (Python 3.11 accepted forms)
export function parseIsoDate(s) {
  if (typeof s !== "string" || !/^[\x00-\x7f]*$/.test(s)) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    if (y < 1 || mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
    return { y, m: mo, d };
  }
  m = /^(\d{4})-W(\d{2})(?:-(\d))?$/.exec(s) || /^(\d{4})W(\d{2})(\d)?$/.exec(s);
  if (!m) return null;
  const y = +m[1], w = +m[2], wd = m[3] === undefined ? 1 : +m[3];
  if (y < 1 || wd < 1 || wd > 7 || w < 1 || w > 53) return null;
  const jan1 = dtMs(y, 1, 1);
  const firstWd = imod(new Date(jan1).getUTCDay() - 1, 7) + 1;
  if (w === 53 && !(firstWd === 4 || (firstWd === 3 && isLeap(y)))) return null;
  const week1Monday = jan1 + (firstWd > 4 ? 8 - firstWd : 1 - firstWd) * MS_DAY;
  const p = dtParts(week1Monday + ((w - 1) * 7 + wd - 1) * MS_DAY);
  if (p.year < 1 || p.year > 9999) return null;
  return { y: p.year, m: p.month, d: p.day };
}
export const isoDate = ({ y, m, d }) => `${y4(y)}-${pad2(m)}-${pad2(d)}`;

export const nowUtcMs = () => Math.floor(Date.now() / 1000) * 1000;

// ---- containers
export function sortKeysDeep(v) {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = sortKeysDeep(v[k]);
    return out;
  }
  return v === undefined ? null : v;
}

export class LRU {
  constructor(max) { this.max = max; this.map = new Map(); }
  get(k) {
    if (!this.map.has(k)) return undefined;
    const v = this.map.get(k);
    this.map.delete(k);
    this.map.set(k, v);
    return v;
  }
  set(k, v) {
    this.map.delete(k);
    this.map.set(k, v);
    if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
  }
}

export const own = (o, k) => o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
export const get = (o, k, def = null) => (own(o, k) ? o[k] : def);
export const isDict = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export const range = (a, b) => { const r = []; for (let i = a; i < b; i++) r.push(i); return r; };

// str(v) for JSON-decoded values (JSON numbers are treated as int when integral)
export function pyStr(v) {
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return Number.isInteger(v) && Math.abs(v) < 1e16 ? String(v) : pyFloatStr(v);
  return JSON.stringify(v);
}
