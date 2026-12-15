"""Assemble a complete, deterministic chart from birth data + settings."""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass

from . import analysis as A
from . import dasha as D
from . import ephemeris as E
from .constants import GLYPH, PLANETS, SIGN_LORDS, SIGNS, fmt_deg, house_from, sign_of
from .panchanga import panchanga
from .timeutil import resolve_local_time
from .vargas import (ROADMAP_VARGAS, VARGA_DIVISIONS, VARGAS, chalit_houses, varga_sign, d9_signs, equal_chalit_cusps, nakshatra_of,
                     navamsa_lon)

UNKNOWN_TIME_REFERENCE = dt.time(12, 0)


@dataclass
class BirthData:
    date: dt.date
    time: dt.time | None
    time_accuracy: str        # exact | approximate | unknown
    uncertainty_minutes: int  # for approximate
    lat: float
    lon: float
    tz_name: str
    manual_offset: float | None = None

    def validate(self):
        if self.time_accuracy not in ("exact", "approximate", "unknown"):
            raise ValueError("time_accuracy must be exact, approximate or unknown")
        if self.time_accuracy != "unknown" and self.time is None:
            raise ValueError("Birth time is required unless it is marked unknown")
        if not (-90 <= self.lat <= 90 and -180 <= self.lon <= 180):
            raise ValueError("Coordinates out of range")
        if not 1800 <= self.date.year <= 2399:
            raise ValueError("Dates between 1800 and 2399 are supported by the installed ephemeris")
        if self.time_accuracy == "approximate" and not 1 <= self.uncertainty_minutes <= 720:
            raise ValueError("Uncertainty must be between 1 and 720 minutes")


def calc_time(b: BirthData) -> dt.time:
    return b.time if b.time_accuracy != "unknown" else UNKNOWN_TIME_REFERENCE


def core_positions(utc: dt.datetime, b: BirthData, s: E.Settings) -> tuple:
    jd = E.julday(utc)
    pos = E.planet_positions(jd, s)
    asc = E.ascendant(jd, b.lat, b.lon, s)
    return jd, pos, asc


def compute_chart(b: BirthData, s: E.Settings, now_utc: dt.datetime | None = None) -> dict:
    b.validate()
    rt = resolve_local_time(b.date, calc_time(b), b.tz_name, b.manual_offset)
    utc = rt.utc
    jd, pos, asc = core_positions(utc, b, s)
    lagna = sign_of(asc)
    lons = {p: pos[p]["lon"] for p in PLANETS}
    signs = {p: sign_of(l) for p, l in lons.items()}
    lagna_reliable = b.time_accuracy != "unknown"

    comb, dign, planets = {}, {}, []
    d9 = d9_signs(lons)
    for p in PLANETS:
        retro = pos[p]["speed"] < 0
        comb[p] = A.combustion(p, lons[p], lons["Sun"], retro)
        dign[p] = A.dignity(p, lons[p], signs, s)
    for p in PLANETS:
        nk = nakshatra_of(lons[p])
        retro = pos[p]["speed"] < 0
        planets.append({
            "name": p, "glyph": GLYPH[p], "lon": round(lons[p], 4), "sign": signs[p], "sign_name": SIGNS[signs[p]],
            "deg": round(lons[p] % 30, 4), "deg_fmt": fmt_deg(lons[p] % 30),
            "nakshatra": nk["name"], "pada": nk["pada"], "nak_lord": nk["lord"],
            "house": house_from(signs[p], lagna), "house_from_moon": house_from(signs[p], signs["Moon"]),
            "retro": retro, "node_motion": "mean nodes always move backward" if p in ("Rahu", "Ketu") and s.node_type == "mean" else None,
            "speed": round(pos[p]["speed"], 4),
            "combustion": comb[p], "dignity": dign[p],
            "aspects_houses": [house_from(x, lagna) for x in A.aspected_signs(p, signs[p], s)],
            "owns_houses": A.houses_owned(p, lagna),
            "d9_sign": d9[p], "d9_sign_name": SIGNS[d9[p]], "vargottama": d9[p] == signs[p],
        })

    aspects_on = {h: [] for h in range(1, 13)}
    for pl in planets:
        for h in pl["aspects_houses"]:
            aspects_on[h].append(pl["name"])
    houses = []
    for row in A.lordships(lagna):
        lord = row["lord"]
        houses.append({**row, "sign_name": SIGNS[row["sign"]],
                       "lord_house": house_from(signs[lord], lagna), "lord_sign": SIGNS[signs[lord]],
                       "occupants": [p for p in PLANETS if house_from(signs[p], lagna) == row["house"]],
                       "aspected_by": aspects_on[row["house"]]})

    # Chalit
    cusps = E.sripati_cusps(jd, b.lat, b.lon, s) if s.chalit == "sripati" else equal_chalit_cusps(asc)
    ch = chalit_houses(lons, cusps)
    chalit = {"cusps": [{"house": i + 1, "start": round(c, 3), "sign_name": SIGNS[sign_of(c)],
                         "deg_fmt": fmt_deg(c % 30)} for i, c in enumerate(cusps)],
              "placements": {p: ch[p] for p in PLANETS},
              "shifted": [{"planet": p, "rashi_house": house_from(signs[p], lagna), "bhava": ch[p]}
                          for p in PLANETS if ch[p] != house_from(signs[p], lagna)]}

    year_days = float(s.dasha_year_days)
    birth_utc = utc
    vim = D.vimshottari(lons["Moon"], birth_utc, year_days)
    now = now_utc or dt.datetime.utcnow()
    cur = D.current(vim, now)

    asc_nk = nakshatra_of(asc)
    chart = {
        "engine": {"version": E.ENGINE_VERSION, "ephemeris": E.ephemeris_source(),
                   "ayanamsa_value": round(E.ayanamsa_value(jd, s), 6), "julian_day_ut": round(jd, 6)},
        "settings": s.to_dict(), "settings_described": s.describe(),
        "time": {**rt.as_dict(), "local_used": dt.datetime.combine(b.date, calc_time(b)).strftime("%Y-%m-%d %H:%M"),
                 "accuracy": b.time_accuracy,
                 "basis": ("recorded birth time" if lagna_reliable else
                           "birth time UNKNOWN. 12:00 local is only a reference for planetary positions, so the "
                           "ascendant, houses and time-sensitive results are not valid")},
        "lagna": {"lon": round(asc, 4), "sign": lagna, "sign_name": SIGNS[lagna], "deg_fmt": fmt_deg(asc % 30),
                  "nakshatra": asc_nk["name"], "pada": asc_nk["pada"], "lord": SIGN_LORDS[lagna],
                  "d9_sign": sign_of(navamsa_lon(asc)), "d9_sign_name": SIGNS[sign_of(navamsa_lon(asc))],
                  "reliable": lagna_reliable},
        "planets": planets, "houses": houses, "chalit": chalit,
        "charts": {
            "D1": {"lagna_sign": lagna, "bodies": {p: signs[p] for p in PLANETS}},
            "D9": {"lagna_sign": sign_of(navamsa_lon(asc)), "bodies": d9},
            "MOON": {"lagna_sign": signs["Moon"], "bodies": {p: signs[p] for p in PLANETS}},
            "SUN": {"lagna_sign": signs["Sun"], "bodies": {p: signs[p] for p in PLANETS}},
            "CHALIT": {"lagna_sign": lagna, "bhava": {p: ch[p] for p in PLANETS}},
            **{f"D{n}": {"lagna_sign": varga_sign(asc, n), "bodies": {p: varga_sign(lons[p], n) for p in PLANETS}}
               for n in VARGA_DIVISIONS if n != 9},
        },
        "vargas": VARGAS, "roadmap_vargas": ROADMAP_VARGAS,
        "yogas": A.detect_yogas(signs, lons, lagna, dign, comb, d9, s),
        "panchanga": panchanga(utc, b.lat, b.lon, rt.offset_hours, s),
        "dasha": {"system": "Vimshottari", "first_lord": vim["first_lord"],
                  "balance_years": round(vim["balance_years"], 4),
                  "birth_nakshatra": nakshatra_of(lons["Moon"])["name"],
                  "mahadashas": [D.serialize(m, 3) for m in vim["mahadashas"]],
                  "current": {k: {"lord": v["lord"], "start": v["start"].strftime("%Y-%m-%d"),
                                  "end": v["end"].strftime("%Y-%m-%d")} for k, v in cur.items()},
                  "as_of": now.strftime("%Y-%m-%d"),
                  "method": f"Moon's nakshatra lord starts the sequence. Balance = unelapsed fraction of the "
                            f"nakshatra × that lord's years. Year = {s.dasha_year_days} days."},
    }
    return chart
