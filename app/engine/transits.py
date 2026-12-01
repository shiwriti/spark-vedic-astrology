"""Gochara (transits): positions for a date, natal overlay, and sign ingresses."""
from __future__ import annotations

import datetime as dt

from . import ephemeris as E
from .constants import PLANETS, SIGNS, house_from, ordinal, sign_of
from .vargas import nakshatra_of

# Traditional "favourable houses from the natal Moon" (gochara), commonly taught
# per Phaladeepika. Vedha (obstruction) is NOT applied in this version.
GOCHARA_GOOD = {"Sun": [3, 6, 10, 11], "Moon": [1, 3, 6, 7, 10, 11], "Mars": [3, 6, 11],
                "Mercury": [2, 4, 6, 8, 10, 11], "Jupiter": [2, 5, 7, 9, 11],
                "Venus": [1, 2, 3, 4, 5, 8, 9, 11, 12], "Saturn": [3, 6, 11],
                "Rahu": [3, 6, 11], "Ketu": [3, 6, 11]}


def sade_sati(sat_sign: int, moon_sign: int) -> dict:
    h = house_from(sat_sign, moon_sign)
    phases = {12: "Sade Sati — first phase (Saturn in the 12th from the Moon)",
              1: "Sade Sati — peak phase (Saturn over the natal Moon sign)",
              2: "Sade Sati — final phase (Saturn in the 2nd from the Moon)",
              8: "Ashtama Shani (Saturn in the 8th from the Moon)",
              4: "Kantaka/Ardhashtama Shani (Saturn in the 4th from the Moon)"}
    return {"house_from_moon": h, "status": phases.get(h, "Not active"), "active": h in phases}


def transit_positions(when_utc: dt.datetime, settings) -> dict:
    jd = E.julday(when_utc)
    pos = E.planet_positions(jd, settings)
    out = {}
    for p in PLANETS:
        lon = pos[p]["lon"]
        nk = nakshatra_of(lon)
        out[p] = {"lon": lon, "sign": sign_of(lon), "sign_name": SIGNS[sign_of(lon)],
                  "deg": lon % 30, "nakshatra": nk["name"], "pada": nk["pada"],
                  "retro": pos[p]["speed"] < 0 and p not in ("Rahu", "Ketu")}
    return out


def overlay(transits: dict, natal_lagna: int, natal_moon: int, natal_lons: dict, settings,
            lagna_reliable: bool = True) -> list:
    rows = []
    for p, t in transits.items():
        hm = house_from(t["sign"], natal_moon)
        row = {"planet": p, "sign": t["sign_name"], "deg": round(t["deg"], 2), "nakshatra": t["nakshatra"],
               "retro": t["retro"], "house_from_moon": hm,
               "house_from_lagna": house_from(t["sign"], natal_lagna) if lagna_reliable else None,
               "gochara": "traditionally favourable" if hm in GOCHARA_GOOD[p] else "traditionally challenging",
               "conjunct_natal": []}
        for q, nl in natal_lons.items():
            if sign_of(nl) == t["sign"]:
                gap = abs((nl - t["lon"] + 180) % 360 - 180)
                row["conjunct_natal"].append({"planet": q, "orb": round(gap, 1)})
        rows.append(row)
    return rows


def find_ingresses(start_utc: dt.datetime, end_utc: dt.datetime, settings,
                   bodies=("Saturn", "Jupiter", "Rahu", "Mars")) -> list:
    """Sign changes for slow bodies, located to ~1 minute by bisection."""
    out = []
    step = 1.0
    jd0, jd1 = E.julday(start_utc), E.julday(end_utc)
    for body in bodies:
        prev_jd = jd0
        prev = sign_of(E.planet_positions(prev_jd, settings)[body]["lon"])
        j = jd0 + step
        while j <= jd1:
            cur = sign_of(E.planet_positions(j, settings)[body]["lon"])
            if cur != prev:
                lo, hi = prev_jd, j
                for _ in range(20):
                    mid = (lo + hi) / 2
                    if sign_of(E.planet_positions(mid, settings)[body]["lon"]) == prev:
                        lo = mid
                    else:
                        hi = mid
                out.append({"planet": body, "utc": E.jd_to_datetime(hi), "from": SIGNS[prev], "to": SIGNS[cur]})
                prev = cur
            prev_jd = j
            j += step
    out.sort(key=lambda r: r["utc"])
    return out


def describe_ingress(row: dict, natal_lagna: int, natal_moon: int, lagna_reliable: bool) -> str:
    to = SIGNS.index(row["to"])
    parts = [f"{ordinal(house_from(to, natal_moon))} from Moon"]
    if lagna_reliable:
        parts.insert(0, f"{ordinal(house_from(to, natal_lagna))} from Lagna")
    return ", ".join(parts)
