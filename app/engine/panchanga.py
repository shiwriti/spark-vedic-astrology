"""Panchanga: tithi, vara, nakshatra, nitya yoga and karana for a moment and place."""
from __future__ import annotations

import datetime as dt

from . import ephemeris as E
from .constants import (MOVABLE_KARANAS, NAK_SPAN, NAKSHATRAS, NITYA_YOGAS, TITHIS, WEEKDAY_LORDS,
                        WEEKDAYS)


def _tithi_name(i: int) -> tuple:
    if i < 14:
        return "Shukla", f"Shukla {TITHIS[i]}"
    if i == 14:
        return "Shukla", "Purnima (full Moon)"
    if i < 29:
        return "Krishna", f"Krishna {TITHIS[i - 15]}"
    return "Krishna", "Amavasya (new Moon)"


def _karana_name(k: int) -> str:
    if k == 0:
        return "Kimstughna"
    if k >= 57:
        return ["Shakuni", "Chatushpada", "Naga"][k - 57]
    return MOVABLE_KARANAS[(k - 1) % 7]


def _sun_moon(jd: float, settings):
    p = E.planet_positions(jd, settings)
    return p["Sun"]["lon"], p["Moon"]["lon"]


def _next_boundary(jd: float, settings, fn, step: float) -> float:
    """Find when fn(sun, moon) (monotonic, degrees) next crosses a multiple of step."""
    s, m = _sun_moon(jd, settings)
    v0 = fn(s, m)
    target = (int(v0 // step) + 1) * step
    lo, hi = jd, jd + 1.5
    for _ in range(40):
        mid = (lo + hi) / 2
        s, m = _sun_moon(mid, settings)
        v = fn(s, m)
        if v < v0 - 180:  # wrapped past 360
            v += 360
        if v >= target:
            hi = mid
        else:
            lo = mid
    return hi


def panchanga(utc: dt.datetime, lat: float, lon: float, tz_offset_hours: float, settings) -> dict:
    jd = E.julday(utc)
    sun, moon = _sun_moon(jd, settings)
    elong = (moon - sun) % 360
    t_idx = int(elong // 12)
    paksha, tithi = _tithi_name(t_idx)
    k_idx = int(elong // 6)
    y_idx = int(((sun + moon) % 360) // NAK_SPAN)
    n_idx = int(moon // NAK_SPAN)

    local = utc + dt.timedelta(hours=tz_offset_hours)
    local_midnight_utc = dt.datetime.combine(local.date(), dt.time()) - dt.timedelta(hours=tz_offset_hours)
    rise, sset = E.sunrise_sunset(E.julday(local_midnight_utc), lat, lon)
    weekday = (local.date().weekday() + 1) % 7  # Sunday = 0
    before_sunrise = rise is not None and jd < rise
    vara_idx = (weekday - 1) % 7 if before_sunrise else weekday

    def to_local(j):
        if j is None:
            return None
        return (E.jd_to_datetime(j) + dt.timedelta(hours=tz_offset_hours)).strftime("%Y-%m-%d %H:%M")

    tithi_end = _next_boundary(jd, settings, lambda s, m: (m - s) % 360, 12)
    nak_end = _next_boundary(jd, settings, lambda s, m: m % 360, NAK_SPAN)
    return {
        "tithi": {"index": t_idx + 1, "name": tithi, "paksha": paksha,
                  "elapsed": round((elong % 12) / 12, 3), "ends_local": to_local(tithi_end)},
        "vara": {"name": WEEKDAYS[vara_idx], "lord": WEEKDAY_LORDS[vara_idx],
                 "note": "Vedic day runs sunrise to sunrise" + (
                     "; this moment is before local sunrise, so the previous weekday applies." if before_sunrise else ".")},
        "nakshatra": {"name": NAKSHATRAS[n_idx], "index": n_idx + 1, "ends_local": to_local(nak_end)},
        "yoga": {"name": NITYA_YOGAS[y_idx], "index": y_idx + 1},
        "karana": {"name": _karana_name(k_idx), "index": k_idx + 1},
        "sunrise_local": to_local(rise), "sunset_local": to_local(sset),
        "method": "Tithi = (Moon − Sun)/12°, karana = half-tithi (6°), nitya yoga = (Sun + Moon)/13°20′, "
                  "nakshatra = Moon/13°20′. Sunrise: upper limb with standard refraction.",
    }
