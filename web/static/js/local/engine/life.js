// Life River: a deterministic lifetime map (birth → age 100) of Vimshottari periods and slow-planet cycles.
// Everything here is computed from the ephemeris; the area readings are rule templates ("synthesis"), not AI.
import * as E from "./ephemeris.js";
import * as D from "./dasha.js";
import { DUSTHANAS, KENDRAS, PLANETS, SIGN_LORDS, SIGNS, TRIKONAS, UPACHAYAS, house_from, sign_of } from "./constants.js";
import { fmtDate, MS_DAY } from "../util.js";
import { chart_state } from "./chart_state.js";

const YEAR = 365.25 * MS_DAY;
const STEP_DAYS = 4;      // coarse scan; Saturn/Jupiter/nodes never stay in a sign less than ~a week around stations
const BISECT = 12;        // 4 days / 2^12 ≈ 1.4 minutes

// One pass over the lifetime: sign of each slow body at every step, then sign changes refined by bisection.
function sign_changes(startMs, endMs, settings, body) {
  const signAt = (ms) => sign_of(E.body_position(E.julday(ms), settings, body).lon);
  const out = [];
  let t0 = startMs, s0 = signAt(t0);
  const first = s0;
  for (let t = startMs + STEP_DAYS * MS_DAY; t <= endMs; t += STEP_DAYS * MS_DAY) {
    const s1 = signAt(t);
    if (s1 !== s0) {
      let lo = t0, hi = t;
      for (let i = 0; i < BISECT; i++) { const mid = (lo + hi) / 2; if (signAt(mid) === s0) lo = mid; else hi = mid; }
      out.push({ t: hi, from: s0, to: s1 });
      s0 = s1;
    }
    t0 = t;
  }
  return { first, changes: out };
}

// Intervals where `pred(sign)` holds, with re-entries separated by less than `mergeMs` joined into one window.
function windows(track, startMs, endMs, pred, mergeMs) {
  const raw = [];
  let open = pred(track.first) ? startMs : null;
  for (const c of track.changes) {
    const was = pred(c.from), is = pred(c.to);
    if (!was && is) open = c.t;
    else if (was && !is && open !== null) { raw.push([open, c.t]); open = null; }
  }
  if (open !== null) raw.push([open, endMs]);
  const merged = [];
  for (const w of raw) {
    const last = merged[merged.length - 1];
    if (last && w[0] - last[1] < mergeMs) last[1] = w[1]; else merged.push([...w]);
  }
  return merged;
}

// The moments a body enters its natal sign (a "return"); retrograde re-entries within `mergeMs` are folded in.
function returns(track, natalSign, mergeMs, birthUtc) {
  const hits = [];
  for (const c of track.changes) {
    if (c.to !== natalSign || c.t - birthUtc < mergeMs) continue; // a re-entry shortly after birth is not a return
    const last = hits[hits.length - 1];
    if (last && c.t - last.t < mergeMs) last.reentries += 1; else hits.push({ t: c.t, reentries: 0 });
  }
  return hits;
}

const PHASE = { 12: "rising", 1: "peak", 2: "setting" };

function sade_sati_windows(track, startMs, endMs, moonSign) {
  const h = (s) => house_from(s, moonSign);
  const wins = windows(track, startMs, endMs, (s) => [12, 1, 2].includes(h(s)), 2 * YEAR);
  return wins.map(([a, b]) => {
    // phases inside the merged window: each first entry into 12th / 1st / 2nd from Moon
    const phases = [];
    let cur = h(sign_at_time(track, a)), from = a;
    for (const c of track.changes) {
      if (c.t <= a || c.t >= b) continue;
      const nh = h(c.to);
      if (!PHASE[nh] || nh === cur) continue;
      // ignore brief retrograde dips back into an earlier phase
      if (phases.length && PHASE[cur] && order(nh) < order(cur)) continue;
      phases.push({ phase: PHASE[cur] || "rising", start: from, end: c.t });
      cur = nh; from = c.t;
    }
    phases.push({ phase: PHASE[cur] || "setting", start: from, end: b });
    return { start: a, end: b, phases };
  });
}
const order = (hh) => ({ 12: 0, 1: 1, 2: 2 }[hh] ?? 3);

function sign_at_time(track, t) {
  let s = track.first;
  for (const c of track.changes) { if (c.t > t) break; s = c.to; }
  return s;
}

// ---- life-area readings (rule templates) -------------------------------------------------------
export const AREAS = [
  { id: "career", icon: "💼", title: "Career & work", houses: [10, 6], karakas: ["Saturn", "Sun"],
    words: "work, responsibility and public standing" },
  { id: "love", icon: "💞", title: "Love & relationships", houses: [7, 5], karakas: ["Venus"],
    words: "partnership, romance and close bonds" },
  { id: "money", icon: "🪙", title: "Money & resources", houses: [2, 11], karakas: ["Jupiter"],
    words: "earnings, savings and gains", note: "Not financial advice. Use it only as a prompt for reflection." },
  { id: "home", icon: "🏡", title: "Home & family", houses: [4], karakas: ["Moon"],
    words: "home, mother, comfort and inner security" },
  { id: "wellbeing", icon: "🌿", title: "Wellbeing & energy", houses: [1, 6], karakas: ["Sun"],
    words: "energy, routines and self-care",
    note: "Astrology does not diagnose. For any health concern, please see a qualified professional." },
  { id: "spirit", icon: "🕉", title: "Spirit & learning", houses: [9, 12], karakas: ["Jupiter", "Ketu"],
    words: "beliefs, teachers, study and inner life" },
];

const STYLE = { Sun: "through leadership, recognition and confidence", Moon: "through feelings, care and contact with people",
  Mars: "through drive, courage and decisive action", Mercury: "through learning, communication and skill",
  Jupiter: "through growth, guidance and wisdom", Venus: "through harmony, comfort and creativity",
  Saturn: "through patience, structure and steady effort", Rahu: "through ambition, novelty and unconventional paths",
  Ketu: "through detachment, research and letting go" };

const STRONG = new Set(["exalted", "moolatrikona", "own sign"]);

function links(pl, area) {
  const out = [];
  const own = pl.owns_houses.filter((x) => area.houses.includes(x));
  if (own.length) out.push({ kind: "owns", text: `${pl.name} rules H${own.join(" & H")}` });
  if (area.houses.includes(pl.house)) out.push({ kind: "sits", text: `${pl.name} sits in H${pl.house}` });
  const asp = pl.aspects_houses.filter((x) => area.houses.includes(x));
  if (asp.length) out.push({ kind: "aspects", text: `${pl.name} aspects H${asp.join(" & H")}` });
  if (area.karakas.includes(pl.name)) out.push({ kind: "karaka", text: `${pl.name} is a natural significator (karaka) of this area` });
  return out;
}

function planet_reading(chart, ref, lord, area, S) {
  const byName = Object.fromEntries(chart.planets.map((p) => [p.name, p]));
  const raw = byName[lord];
  // houses are counted from the reference sign (Lagna, or Moon when birth time is unknown)
  const pl = { ...raw, house: house_from(raw.sign, ref),
    owns_houses: (raw.owns_houses || []).map((x) => house_from(x - 1 + chart.lagna.sign, ref)),
    aspects_houses: (raw.aspects_houses || []).map((x) => house_from(x - 1 + chart.lagna.sign, ref)) };
  let L = links(pl, area);
  const facts = [`${lord} in ${raw.sign_name} ${raw.deg_fmt}, H${pl.house} (${raw.dignity?.label || "-"})` +
    (raw.retro && !["Rahu", "Ketu"].includes(lord) ? ", retrograde" : "") + (raw.combustion?.combust ? ", combust" : "")];
  let rule = null;
  if (lord === "Rahu" || lord === "Ketu") {
    const disp = SIGN_LORDS[raw.sign];
    const dp = byName[disp];
    const dpl = { ...dp, house: house_from(dp.sign, ref),
      owns_houses: (dp.owns_houses || []).map((x) => house_from(x - 1 + chart.lagna.sign, ref)),
      aspects_houses: (dp.aspects_houses || []).map((x) => house_from(x - 1 + chart.lagna.sign, ref)) };
    const dl = links(dpl, area).filter((x) => x.kind !== "karaka");
    if (dl.length) { L = L.concat(dl.map((x) => ({ ...x, text: `via dispositor: ${x.text}` }))); }
    rule = `Nodes give the results of their sign lord (${disp}) and of the house they occupy.`;
  }
  facts.push(...L.map((x) => x.text));
  // strength and functional role come from the shared chart state (dignity, neecha bhanga, combustion, D9, dig bala, bindus)
  const ps = S.planets[lord], nb = ps.strength.tags.some((t) => t.includes("neecha bhanga"));
  const strong = (ps.strength.label === "strong" || STRONG.has(raw.dignity?.label)) && ps.role !== "malefic" && !nb;
  const weak = ps.strength.label === "weak" || (raw.dignity?.label === "debilitated" && !nb);
  const hType = KENDRAS.includes(pl.house) || TRIKONAS.includes(pl.house) ? "angle"
    : DUSTHANAS.includes(pl.house) ? "dusthana" : UPACHAYAS.includes(pl.house) ? "upachaya" : "neutral";
  const active = L.length > 0;
  let tone, text;
  if (!active) {
    tone = "background";
    text = `${lord} has no direct link to ${area.words} in this chart, so this area stays more in the background, ` +
      `shaped mostly by its own house lord and by transits rather than by this period.`;
  } else {
    tone = strong && hType !== "dusthana" ? "supported" : weak || hType === "dusthana" ? "effort" : "mixed";
    const lead = `${lord} links to this area (${L.map((x) => x.kind).filter((v, i, a) => a.indexOf(v) === i).join(", ")}), ` +
      `so ${area.words} tend to come forward ${STYLE[lord]}.`;
    const dig = strong ? ` Its dignity (${raw.dignity.label}) is traditionally read as able to deliver its significations well.`
      : nb ? ` It is debilitated, but cancellation (neecha bhanga) conditions are met, so tradition reads it as rising after an early struggle.`
      : weak ? ` Its condition is weak (${ps.strength.tags.filter((t) => !t.startsWith("retro")).slice(0, 2).join(", ")}), traditionally read as delivering through effort, learning and later rewards.`
      : "";
    const fn = ps.role === "yogakaraka" ? ` For this ascendant it is a yogakaraka (${ps.role_why}), a strong positive.`
      : ps.role === "malefic" ? ` For this ascendant it is a functional malefic (${ps.role_why}), so results can come with friction.` : "";
    const hs = hType === "angle" ? ` Placed in an angle/trine (H${pl.house}), its results are usually visible.`
      : hType === "dusthana" ? ` Placed in H${pl.house} (a dusthana), themes often come through challenge, service or inner work rather than ease.`
      : hType === "upachaya" ? ` Placed in H${pl.house} (an upachaya), results tend to grow with time and effort.` : "";
    text = lead + dig + fn + hs;
  }
  return { area: area.id, tone, facts, rule: rule || "Parashari: a period lord activates the houses it rules, occupies and aspects, and its natural significations.",
    text, note: area.note || null };
}

const TONE_LABEL = { supported: "Well supported", mixed: "Active, mixed", effort: "Active, asks effort", background: "In the background" };

export function readings(chart) {
  const ref = chart.lagna.reliable ? chart.lagna.sign : chart.planets.find((p) => p.name === "Moon").sign;
  const out = {};
  const S = chart_state(chart);
  for (const p of PLANETS) out[p] = AREAS.map((a) => { const r = planet_reading(chart, ref, p, a, S); return { ...r, tone_label: TONE_LABEL[r.tone] }; });
  return { ref: chart.lagna.reliable ? "lagna" : "moon", by_lord: out };
}

// ---- main ---------------------------------------------------------------------------------------
export function life_river(chart, settings, birthUtc, nowUtc, years = 100) {
  const end = birthUtc + years * YEAR;
  const moon = chart.planets.find((p) => p.name === "Moon");
  const natal = Object.fromEntries(chart.planets.map((p) => [p.name, p.sign]));
  const bDate = chart.time.local_used.slice(0, 10);
  const vim = D.vimshottari(moon.lon, birthUtc, Number(settings.dasha_year_days));
  const mds = vim.mahadashas.filter((m) => m.end > birthUtc && m.start < end).map((m) => ({
    lord: m.lord, start: m.start < birthUtc ? bDate : fmtDate(m.start), end: fmtDate(Math.min(m.end, end)),
    true_start: fmtDate(m.start), partial: m.start < birthUtc,
    ads: m.sub.filter((a) => a.end > birthUtc && a.start < end)
      .map((a) => ({ lord: a.lord, start: a.start < birthUtc ? bDate : fmtDate(a.start), end: fmtDate(Math.min(a.end, end)) })),
  }));

  const sat = sign_changes(birthUtc, end, settings, "Saturn");
  const jup = sign_changes(birthUtc, end, settings, "Jupiter");
  const rah = sign_changes(birthUtc, end, settings, "Rahu");
  const d = (ms) => fmtDate(ms);
  const age = (ms) => Math.round(((ms - birthUtc) / YEAR) * 10) / 10;
  const span = ([a, b]) => ({ start: d(a), end: d(b), age_start: age(a), age_end: age(b) });

  const sade = sade_sati_windows(sat, birthUtc, end, moon.sign).map((w) => ({
    ...span([w.start, w.end]), phases: w.phases.map((p) => ({ phase: p.phase, start: d(p.start), end: d(p.end) })) }));
  const hm = (s) => house_from(s, moon.sign);
  const ashtama = windows(sat, birthUtc, end, (s) => hm(s) === 8, YEAR).map(span);
  const kantaka = windows(sat, birthUtc, end, (s) => hm(s) === 4, YEAR).map(span);
  const ret = (track, sign, merge) => returns(track, sign, merge, birthUtc).map((r) => ({ date: d(r.t), age: age(r.t), reentries: r.reentries }));

  return {
    birth: bDate, birth_local: chart.time.local_used, end: d(end), now: d(nowUtc), years,
    moon_sign: SIGNS[moon.sign], lagna_reliable: chart.lagna.reliable,
    mahadashas: mds,
    saturn: { natal_sign: SIGNS[natal.Saturn], sade_sati: sade, ashtama, kantaka, returns: ret(sat, natal.Saturn, 14 * YEAR) },
    jupiter: { natal_sign: SIGNS[natal.Jupiter], returns: ret(jup, natal.Jupiter, 6 * YEAR) },
    rahu: { natal_sign: SIGNS[natal.Rahu], returns: ret(rah, natal.Rahu, 9 * YEAR) },
    areas: AREAS.map(({ id, icon, title, houses, karakas, note, words }) => ({ id, icon, title, houses, karakas, note: note || null, words })),
    readings: readings(chart),
    method: [
      `Vimshottari from the Moon's nakshatra (year = ${settings.dasha_year_days} days). The first period is shown from birth.`,
      "Sade Sati = transiting Saturn in the 12th, 1st and 2nd sign from the natal Moon (rising / peak / setting). " +
        "Retrograde re-entries within 2 years are merged into one window.",
      "Ashtama Shani = Saturn 8th from the Moon. Kantaka Shani = 4th from the Moon.",
      "A return = the transiting planet first entering its natal sign each cycle (sign-based, not exact degree, with retrograde re-entries folded in). Saturn ≈ 29.5 y, Jupiter ≈ 12 y, Rahu ≈ 18.6 y.",
      `Sign changes are found on a ${STEP_DAYS}-day scan and refined by bisection, using your saved ayanamsha and node settings.`,
      chart.lagna.reliable ? "Life-area readings count houses from the Lagna."
        : "Birth time unknown: life-area readings count houses from the Moon, and Lagna-based readings are not shown.",
    ],
  };
}
