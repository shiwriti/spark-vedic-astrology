"""Vimshottari dasha: mahadasha, antardasha and pratyantardasha."""
from __future__ import annotations

import datetime as dt

from .constants import DASHA_ORDER, DASHA_YEARS, NAK_SPAN

TOTAL = 120


def _span(years: float, year_days: float) -> dt.timedelta:
    return dt.timedelta(days=years * year_days)


def _sub(lord: str, start: dt.datetime, years: float, year_days: float, depth: int, max_depth: int):
    out = []
    t = start
    i = DASHA_ORDER.index(lord)
    for k in range(9):
        sub = DASHA_ORDER[(i + k) % 9]
        sub_years = years * DASHA_YEARS[sub] / TOTAL
        end = t + _span(sub_years, year_days)
        node = {"lord": sub, "start": t, "end": end, "years": sub_years}
        if depth < max_depth:
            node["sub"] = _sub(sub, t, sub_years, year_days, depth + 1, max_depth)
        out.append(node)
        t = end
    return out


def vimshottari(moon_lon: float, birth_utc: dt.datetime, year_days: float, cycles: int = 1) -> dict:
    nk = int((moon_lon % 360) // NAK_SPAN)
    frac = ((moon_lon % 360) % NAK_SPAN) / NAK_SPAN
    first = DASHA_ORDER[nk % 9]
    elapsed_years = DASHA_YEARS[first] * frac
    start = birth_utc - _span(elapsed_years, year_days)
    periods = []
    t = start
    i = DASHA_ORDER.index(first)
    for k in range(9 * cycles):
        lord = DASHA_ORDER[(i + k) % 9]
        years = DASHA_YEARS[lord]
        end = t + _span(years, year_days)
        periods.append({"lord": lord, "start": t, "end": end, "years": years,
                        "sub": _sub(lord, t, years, year_days, 2, 3)})
        t = end
    return {"first_lord": first, "balance_years": DASHA_YEARS[first] - elapsed_years,
            "elapsed_fraction": frac, "cycle_start": start, "mahadashas": periods}


def current(dashas: dict, when: dt.datetime) -> dict:
    out = {}
    for md in dashas["mahadashas"]:
        if md["start"] <= when < md["end"]:
            out["md"] = md
            for ad in md["sub"]:
                if ad["start"] <= when < ad["end"]:
                    out["ad"] = ad
                    for pd in ad["sub"]:
                        if pd["start"] <= when < pd["end"]:
                            out["pd"] = pd
            break
    return out


def serialize(node: dict, depth: int = 3) -> dict:
    d = {"lord": node["lord"], "start": node["start"].strftime("%Y-%m-%d"),
         "end": node["end"].strftime("%Y-%m-%d"), "years": round(node["years"], 4)}
    if depth > 1 and "sub" in node:
        d["sub"] = [serialize(s, depth - 1) for s in node["sub"]]
    return d
