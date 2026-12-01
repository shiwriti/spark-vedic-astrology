"""Thin deterministic wrapper around the Swiss Ephemeris (pyswisseph).

swisseph keeps global state (sidereal mode, ephemeris path), so every
calculation is serialized through a module lock.
"""
from __future__ import annotations

import datetime as dt
import os
import threading
from dataclasses import asdict, dataclass

import swisseph as swe

from .constants import PLANETS

EPHE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "ephe")
ENGINE_VERSION = "1.0.0"

AYANAMSAS = {
    "lahiri": (swe.SIDM_LAHIRI, "Lahiri (Chitrapaksha)"),
    "true_chitra": (swe.SIDM_TRUE_CITRA, "True Chitrapaksha (Spica at 180°)"),
    "raman": (swe.SIDM_RAMAN, "B. V. Raman"),
    "krishnamurti": (swe.SIDM_KRISHNAMURTI, "Krishnamurti (KP)"),
    "yukteshwar": (swe.SIDM_YUKTESHWAR, "Sri Yukteshwar"),
    "fagan_bradley": (swe.SIDM_FAGAN_BRADLEY, "Fagan/Bradley (Western sidereal)"),
}
NODE_TYPES = {"mean": "Mean node", "true": "True (osculating) node"}
CHALIT_METHODS = {"sripati": "Sripati (Porphyry trisection, cusps at sandhi)",
                  "equal": "Equal bhavas with the ascendant as mid-point of the 1st bhava"}
DASHA_YEARS_DAYS = {"365.25": "365.25 days (Julian year)", "365.2422": "365.2422 days (tropical year)",
                    "360": "360 days (savana year)"}
NODE_ASPECTS = {"7th": "Rahu/Ketu aspect the 7th only", "5-7-9": "Rahu/Ketu aspect 5th, 7th, 9th",
                "none": "Rahu/Ketu cast no aspects"}
NODE_DIGNITY = {"none": "No dignity assigned to Rahu/Ketu",
                "taurus-scorpio": "Rahu exalted in Taurus, Ketu in Scorpio (one common convention)"}

_SWE_IDS = {"Sun": swe.SUN, "Moon": swe.MOON, "Mars": swe.MARS, "Mercury": swe.MERCURY,
            "Jupiter": swe.JUPITER, "Venus": swe.VENUS, "Saturn": swe.SATURN}

_lock = threading.RLock()
swe.set_ephe_path(EPHE_DIR)


@dataclass(frozen=True)
class Settings:
    ayanamsa: str = "lahiri"
    node_type: str = "mean"
    chalit: str = "sripati"
    dasha_year_days: str = "365.25"
    node_aspects: str = "7th"
    node_dignity: str = "none"
    zodiac: str = "sidereal"           # fixed: Vedic charts are sidereal
    rashi_houses: str = "whole-sign"   # fixed: Parashari D1 houses are whole-sign
    varga_convention: str = "parashari"

    @classmethod
    def from_dict(cls, d: dict | None) -> "Settings":
        d = d or {}
        s = cls(
            ayanamsa=d.get("ayanamsa", "lahiri"),
            node_type=d.get("node_type", "mean"),
            chalit=d.get("chalit", "sripati"),
            dasha_year_days=str(d.get("dasha_year_days", "365.25")),
            node_aspects=d.get("node_aspects", "7th"),
            node_dignity=d.get("node_dignity", "none"),
        )
        s.validate()
        return s

    def validate(self):
        for value, allowed, label in [
            (self.ayanamsa, AYANAMSAS, "ayanamsa"), (self.node_type, NODE_TYPES, "node_type"),
            (self.chalit, CHALIT_METHODS, "chalit"), (self.dasha_year_days, DASHA_YEARS_DAYS, "dasha_year_days"),
            (self.node_aspects, NODE_ASPECTS, "node_aspects"), (self.node_dignity, NODE_DIGNITY, "node_dignity"),
        ]:
            if value not in allowed:
                raise ValueError(f"Unsupported {label}")

    def to_dict(self):
        return asdict(self)

    def describe(self):
        return {
            "Zodiac": "Sidereal",
            "Ayanamsha": AYANAMSAS[self.ayanamsa][1],
            "Rashi (D1) houses": "Whole-sign houses from the ascendant",
            "Bhava Chalit": CHALIT_METHODS[self.chalit],
            "Lunar nodes": NODE_TYPES[self.node_type],
            "Node aspects": NODE_ASPECTS[self.node_aspects],
            "Node dignity": NODE_DIGNITY[self.node_dignity],
            "Navamsa (D9)": "Parashari: 9 equal parts of 3°20′; movable signs start from the same sign, fixed from the 9th, dual from the 5th",
            "Dasha year": DASHA_YEARS_DAYS[self.dasha_year_days],
        }


OPTIONS = {"ayanamsa": {k: v[1] for k, v in AYANAMSAS.items()}, "node_type": NODE_TYPES,
           "chalit": CHALIT_METHODS, "dasha_year_days": DASHA_YEARS_DAYS,
           "node_aspects": NODE_ASPECTS, "node_dignity": NODE_DIGNITY}


def julday(utc: dt.datetime) -> float:
    h = utc.hour + utc.minute / 60 + utc.second / 3600 + utc.microsecond / 3.6e9
    return swe.julday(utc.year, utc.month, utc.day, h, swe.GREG_CAL)


def jd_to_datetime(jd: float) -> dt.datetime:
    y, m, d, h = swe.revjul(jd, swe.GREG_CAL)
    return dt.datetime(y, m, d) + dt.timedelta(hours=h)


def _flags():
    return swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED


def ephemeris_source() -> str:
    with _lock:
        _, ret = swe.calc_ut(2451545.0, swe.MOON, swe.FLG_SWIEPH)
    if ret & swe.FLG_SWIEPH:
        return "Swiss Ephemeris data files (DE431-based, 1800–2399 CE)"
    return "Moshier analytical ephemeris (built-in fallback)"


def planet_positions(jd_ut: float, settings: Settings) -> dict:
    """Sidereal longitude (deg) and speed (deg/day) for the nine grahas."""
    out = {}
    with _lock:
        swe.set_sid_mode(AYANAMSAS[settings.ayanamsa][0], 0, 0)
        fl = _flags()
        for name, pid in _SWE_IDS.items():
            xx, _ = swe.calc_ut(jd_ut, pid, fl)
            out[name] = {"lon": xx[0] % 360.0, "speed": xx[3], "lat": xx[1]}
        node_id = swe.MEAN_NODE if settings.node_type == "mean" else swe.TRUE_NODE
        xx, _ = swe.calc_ut(jd_ut, node_id, fl)
        out["Rahu"] = {"lon": xx[0] % 360.0, "speed": xx[3], "lat": 0.0}
        out["Ketu"] = {"lon": (xx[0] + 180.0) % 360.0, "speed": xx[3], "lat": 0.0}
    return {p: out[p] for p in PLANETS}


def ayanamsa_value(jd_ut: float, settings: Settings) -> float:
    with _lock:
        swe.set_sid_mode(AYANAMSAS[settings.ayanamsa][0], 0, 0)
        return swe.get_ayanamsa_ut(jd_ut)


def ascendant(jd_ut: float, lat: float, lon: float, settings: Settings) -> float:
    with _lock:
        swe.set_sid_mode(AYANAMSAS[settings.ayanamsa][0], 0, 0)
        _, ascmc = swe.houses_ex(jd_ut, lat, lon, b"W", swe.FLG_SIDEREAL)
    return ascmc[0] % 360.0


def sripati_cusps(jd_ut: float, lat: float, lon: float, settings: Settings) -> list:
    """Start (sandhi) of each of the 12 Sripati bhavas, sidereal degrees."""
    with _lock:
        swe.set_sid_mode(AYANAMSAS[settings.ayanamsa][0], 0, 0)
        cusps, _ = swe.houses_ex(jd_ut, lat, lon, b"S", swe.FLG_SIDEREAL)
    return [c % 360.0 for c in cusps[:12]]


def tropical_longitude(jd_ut: float, body: str) -> float:
    with _lock:
        xx, _ = swe.calc_ut(jd_ut, _SWE_IDS[body], swe.FLG_SWIEPH)
    return xx[0] % 360.0


def sunrise_sunset(jd_ut_start: float, lat: float, lon: float):
    """Next sunrise and sunset after jd_ut_start (upper limb, standard refraction)."""
    geopos = (lon, lat, 0.0)
    with _lock:
        r = swe.rise_trans(jd_ut_start, swe.SUN, swe.CALC_RISE, geopos, 1013.25, 15.0, swe.FLG_SWIEPH)
        s = swe.rise_trans(jd_ut_start, swe.SUN, swe.CALC_SET, geopos, 1013.25, 15.0, swe.FLG_SWIEPH)
    rise = r[1][0] if r[0] == 0 else None
    sset = s[1][0] if s[0] == 0 else None
    return rise, sset
