"""Birth-time sensitivity: which results change across the uncertainty window."""
from __future__ import annotations

import datetime as dt

from . import dasha as D
from . import ephemeris as E
from .constants import PLANETS, SIGNS, sign_of
from .timeutil import resolve_local_time
from .vargas import nakshatra_of, navamsa_lon


def _window(b) -> tuple:
    if b.time_accuracy == "unknown":
        return dt.datetime.combine(b.date, dt.time(0, 0)), dt.datetime.combine(b.date, dt.time(23, 59)), 10
    base = dt.datetime.combine(b.date, b.time)
    m = b.uncertainty_minutes if b.time_accuracy == "approximate" else 2
    return base - dt.timedelta(minutes=m), base + dt.timedelta(minutes=m), max(1, min(5, m // 10 or 1))


def analyse(b, s: E.Settings) -> dict:
    start, end, step = _window(b)
    seen = {"lagna": [], "d9_lagna": [], "moon_sign": [], "moon_nakshatra": [], "moon_pada": [],
            "dasha_at_birth": [], "planet_signs": [], "planet_d9": []}
    md_ends = []
    t = start
    year_days = float(s.dasha_year_days)
    while t <= end:
        rt = resolve_local_time(t.date(), t.time(), b.tz_name, b.manual_offset)
        jd = E.julday(rt.utc)
        pos = E.planet_positions(jd, s)
        asc = E.ascendant(jd, b.lat, b.lon, s)
        moon = pos["Moon"]["lon"]
        nk = nakshatra_of(moon)
        vals = {
            "lagna": SIGNS[sign_of(asc)], "d9_lagna": SIGNS[sign_of(navamsa_lon(asc))],
            "moon_sign": SIGNS[sign_of(moon)], "moon_nakshatra": nk["name"],
            "moon_pada": f"{nk['name']} pada {nk['pada']}", "dasha_at_birth": nk["lord"],
            "planet_signs": ", ".join(f"{p} {SIGNS[sign_of(pos[p]['lon'])]}" for p in PLANETS),
            "planet_d9": ", ".join(f"{p} {SIGNS[sign_of(navamsa_lon(pos[p]['lon']))]}" for p in PLANETS),
        }
        for k, v in vals.items():
            if v not in seen[k]:
                seen[k].append(v)
        vim = D.vimshottari(moon, rt.utc, year_days)
        md_ends.append(vim["mahadashas"][0]["end"])
        t += dt.timedelta(minutes=step)

    labels = {"lagna": "Ascendant (Lagna) sign and all house placements",
              "d9_lagna": "Navamsa (D9) ascendant", "moon_sign": "Moon sign",
              "moon_nakshatra": "Moon nakshatra", "moon_pada": "Moon nakshatra pada",
              "dasha_at_birth": "Dasha running at birth", "planet_signs": "Planet signs (D1)",
              "planet_d9": "Planet Navamsa signs"}
    items = []
    for k, vs in seen.items():
        items.append({"item": labels[k], "key": k, "stable": len(vs) == 1,
                      "values": vs if k not in ("planet_signs", "planet_d9") or len(vs) == 1 else
                      [f"{len(vs)} different combinations"]})
    spread_days = (max(md_ends) - min(md_ends)).total_seconds() / 86400
    items.append({"item": "Vimshottari period dates", "key": "dasha_dates", "stable": spread_days < 31,
                  "values": [f"Dasha dates shift by up to {spread_days:.0f} days across the window"]})
    always = []
    if b.time_accuracy != "exact":
        always = ["House-based readings, house lordships and the Bhava Chalit depend on the ascendant.",
                  "Sensitive divisional charts (e.g. the D9 ascendant, and D10 or D60 when added) change within minutes."]
    return {"window_local": [start.strftime("%Y-%m-%d %H:%M"), end.strftime("%Y-%m-%d %H:%M")],
            "step_minutes": step, "accuracy": b.time_accuracy, "items": items, "notes": always,
            "method": "The chart is recomputed across the birth-time window and each result is checked for change."}
