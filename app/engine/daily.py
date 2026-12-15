"""Daily panchang for a civil date and place: the five limbs from sunrise to the next sunrise, plus the
day-division tables (Rahu Kaal, Yamaganda, Gulika, Abhijit, Brahma muhurta, Choghadiya, Hora).

All times come from the Swiss Ephemeris (sunrise = upper limb with standard refraction) and are
converted with the IANA time-zone database, so DST is handled per instant.
"""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

import swisseph as swe

from . import ephemeris as E
from .constants import NAK_SPAN, NAKSHATRAS, NITYA_YOGAS, SIGNS, WEEKDAY_LORDS, WEEKDAYS
from .panchanga import _karana_name, _next_boundary, _sun_moon, _tithi_name

# 1-based eighth of the daytime (sunrise→sunset), indexed by weekday (Sunday = 0).
RAHU_KAAL = [8, 2, 7, 5, 6, 4, 3]
YAMAGANDA = [5, 4, 3, 2, 1, 7, 6]
GULIKA = [7, 6, 5, 4, 3, 2, 1]

# Choghadiya cycle; each day starts with the weekday lord's choghadiya and steps +1, nights start
# 5 places on and step −2 (equivalently +5).
CHOGHADIYA = [("Udveg", "Sun", "inauspicious"), ("Char", "Venus", "neutral"), ("Labh", "Mercury", "auspicious"),
              ("Amrit", "Moon", "auspicious"), ("Kaal", "Saturn", "inauspicious"), ("Shubh", "Jupiter", "auspicious"),
              ("Rog", "Mars", "inauspicious")]
CHOG_DAY_START = [0, 3, 6, 2, 5, 1, 4]  # Sun Udveg, Mon Amrit, Tue Rog, Wed Labh, Thu Shubh, Fri Char, Sat Kaal
CHALDEAN = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"]  # descending orbital speed order

METHOD = {
    "Day": "The Vedic day runs from local sunrise to the next sunrise. Sunrise/sunset: Sun's upper limb, standard refraction, sea level.",
    "Limbs": "Tithi = (Moon − Sun)/12°, karana = 6°, nitya yoga = (Sun + Moon)/13°20′, nakshatra = Moon/13°20′ "
             "(sidereal, profile-independent Lahiri). Each limb is listed with its end time until the next sunrise.",
    "Rahu Kaal, Yamaganda, Gulika": "Daytime split into 8 equal parts. The weekday decides which part (common North/South Indian table).",
    "Abhijit": "8th of 15 equal daytime muhurtas. Many traditions do not use it on Wednesdays.",
    "Brahma muhurta": "14th of 15 equal night muhurtas (previous sunset → sunrise), i.e. two muhurtas before sunrise ending one muhurta before it.",
    "Choghadiya": "Day and night each split into 8 parts. The sequence starts from the weekday lord's choghadiya (Gujarati/North Indian usage).",
    "Hora": "Day and night each split into 12 unequal hours. The first day hora belongs to the weekday lord, then the Chaldean order.",
}
NOT_INCLUDED = ["Lunar month (amanta/purnimanta) and samvat", "Durmuhurta and Varjyam", "Tarabala/Chandrabala for a person",
                "Muhurta selection for specific activities"]


def _jd_of_local_midnight(date: dt.date, tz: ZoneInfo) -> float:
    local = dt.datetime.combine(date, dt.time(), tzinfo=tz)
    return E.julday(local.astimezone(dt.timezone.utc).replace(tzinfo=None))


def _rise_set(jd_start: float, lat: float, lon: float, body=swe.SUN):
    geopos = (lon, lat, 0.0)
    with E._lock:
        r = swe.rise_trans(jd_start, body, swe.CALC_RISE, geopos, 1013.25, 15.0, swe.FLG_SWIEPH)
        s = swe.rise_trans(jd_start, body, swe.CALC_SET, geopos, 1013.25, 15.0, swe.FLG_SWIEPH)
    return (r[1][0] if r[0] == 0 else None), (s[1][0] if s[0] == 0 else None)


def daily_panchang(date: dt.date, lat: float, lon: float, tz_name: str, settings: E.Settings | None = None,
                   now_utc: dt.datetime | None = None) -> dict:
    settings = settings or E.Settings()
    tz = ZoneInfo(tz_name)

    def loc(jd):
        if jd is None:
            return None
        return E.jd_to_datetime(jd).replace(tzinfo=dt.timezone.utc).astimezone(tz).strftime("%Y-%m-%d %H:%M")

    m0 = _jd_of_local_midnight(date, tz)
    m1 = _jd_of_local_midnight(date + dt.timedelta(days=1), tz)
    rise, sset = _rise_set(m0, lat, lon)
    next_rise, _ = _rise_set(m1, lat, lon)
    _, prev_set = _rise_set(_jd_of_local_midnight(date - dt.timedelta(days=1), tz), lat, lon)
    if None in (rise, sset, next_rise, prev_set) or not (m0 <= rise < sset < m1) or prev_set > rise:
        raise ValueError("The Sun does not rise and set normally on this date at this latitude, "
                         "so sunrise-based panchang divisions are undefined here.")
    weekday = (date.weekday() + 1) % 7  # Sunday = 0
    day_len, night_len = sset - rise, next_rise - sset

    # ---- the five limbs, each with every change until the next sunrise
    def limb(fn, step, namer):
        out, jd = [], rise
        while jd < next_rise and len(out) < 4:
            s, m = _sun_moon(jd + 1e-6, settings)
            idx = int(fn(s, m) // step)
            end = _next_boundary(jd + 1e-6, settings, fn, step)
            out.append({"name": namer(idx), "start": loc(jd), "end": loc(end), "after_next_sunrise": end >= next_rise})
            jd = end
        return out

    tithi_fn, nak_fn = (lambda s, m: (m - s) % 360), (lambda s, m: m % 360)
    yoga_fn = lambda s, m: (s + m) % 360  # noqa: E731
    limbs = {
        "tithi": limb(tithi_fn, 12, lambda i: _tithi_name(i)[1]),
        "nakshatra": limb(nak_fn, NAK_SPAN, lambda i: NAKSHATRAS[i]),
        "yoga": limb(yoga_fn, NAK_SPAN, lambda i: NITYA_YOGAS[i]),
        "karana": limb(tithi_fn, 6, _karana_name),
        "moon_sign": limb(nak_fn, 30, lambda i: SIGNS[i]),
    }
    s0, _ = _sun_moon(rise, settings)

    def seg(start, length, parts, k):  # k is 1-based
        a = start + length * (k - 1) / parts
        return {"start": loc(a), "end": loc(a + length / parts), "_a": a, "_b": a + length / parts}

    periods = [
        {"name": "Rahu Kaal", "quality": "avoid", **seg(rise, day_len, 8, RAHU_KAAL[weekday]),
         "note": "Traditionally avoided for starting new ventures."},
        {"name": "Yamaganda", "quality": "avoid", **seg(rise, day_len, 8, YAMAGANDA[weekday]),
         "note": "Traditionally avoided for auspicious beginnings."},
        {"name": "Gulika Kaal", "quality": "mixed", **seg(rise, day_len, 8, GULIKA[weekday]),
         "note": "Said to make actions repeat, so it is avoided for funerary matters, sometimes favoured for recurring good acts."},
        {"name": "Abhijit muhurta", "quality": "good", **seg(rise, day_len, 15, 8),
         "note": "Midday muhurta, " + ("though many traditions skip it on Wednesdays." if weekday == 3 else "widely considered auspicious.")},
        {"name": "Brahma muhurta", "quality": "good", **seg(prev_set, rise - prev_set, 15, 14),
         "note": "Pre-dawn period traditionally recommended for study and meditation."},
    ]

    chog = []
    for part, (start, length, first, stepk) in enumerate([(rise, day_len, CHOG_DAY_START[weekday], 1),
                                                           (sset, night_len, (CHOG_DAY_START[weekday] + 5) % 7, 5)]):
        for k in range(8):
            name, lord, quality = CHOGHADIYA[(first + stepk * k) % 7]
            chog.append({"name": name, "lord": lord, "quality": quality, "night": part == 1, **seg(start, length, 8, k + 1)})

    hora_start = CHALDEAN.index(WEEKDAY_LORDS[weekday])
    horas = []
    for k in range(24):
        night = k >= 12
        horas.append({"lord": CHALDEAN[(hora_start + k) % 7], "night": night,
                      **seg(sset if night else rise, night_len if night else day_len, 12, k % 12 + 1)})

    now_jd = E.julday(now_utc) if now_utc else None
    for lst in (periods, chog, horas):
        for x in lst:
            x["current"] = now_jd is not None and x["_a"] <= now_jd < x["_b"]
            del x["_a"], x["_b"]

    moonrise, moonset = _rise_set(m0, lat, lon, swe.MOON)
    return {
        "date": date.isoformat(), "tz_name": tz_name, "lat": lat, "lon": lon,
        "vara": {"name": WEEKDAYS[weekday], "lord": WEEKDAY_LORDS[weekday]},
        "sunrise": loc(rise), "sunset": loc(sset), "next_sunrise": loc(next_rise),
        "moonrise": loc(moonrise) if moonrise and moonrise < m1 else None,
        "moonset": loc(moonset) if moonset and moonset < m1 else None,
        "day_length_min": round(day_len * 1440), "night_length_min": round(night_len * 1440),
        "sun_sign": SIGNS[int(s0 // 30)],
        "limbs": limbs, "periods": periods, "choghadiya": chog, "hora": horas,
        "now_local": loc(now_jd) if now_jd else None,
        "is_today": bool(now_jd and rise <= now_jd < next_rise),
        "ayanamsa": E.AYANAMSAS[settings.ayanamsa][1],
        "method": METHOD, "not_included": NOT_INCLUDED,
    }
