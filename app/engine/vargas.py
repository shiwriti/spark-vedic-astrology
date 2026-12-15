"""Divisional charts (vargas) and derived chart frames.

Implemented: D1 (Rashi), Chandra lagna (Moon chart), Surya lagna (Sun chart),
Bhava Chalit, and the Parashari vargas D2, D3, D4, D7, D9, D10, D12, D16, D20,
D24, D27, D30, D40, D45 and D60 (Brihat Parashara Hora Shastra, ch. 6 rules).
Only the Parashari convention is implemented; alternative schemes (e.g. Jagannatha
drekkana, Somanatha navamsa, cyclic hora) are not.
"""
from __future__ import annotations

from .constants import DASHA_ORDER, NAK_SPAN, NAKSHATRAS, PADA_SPAN, SIGNS, sign_of

VARGAS = {
    "D1": {"name": "Rashi", "status": "implemented",
           "method": "Sidereal sign of each body, with whole-sign houses from the ascendant."},
    "D9": {"name": "Navamsa", "status": "implemented",
           "method": "Each sign split into nine 3°20′ parts. Movable signs count from themselves, fixed signs "
                     "from the 9th sign, dual signs from the 5th (equivalent to longitude × 9 mod 360)."},
    "MOON": {"name": "Chandra Lagna (Moon chart)", "status": "implemented",
             "method": "D1 positions with the Moon's sign treated as the 1st house."},
    "SUN": {"name": "Surya Lagna (Sun chart)", "status": "implemented",
            "method": "D1 positions with the Sun's sign treated as the 1st house."},
    "CHALIT": {"name": "Bhava Chalit", "status": "implemented",
               "method": "Bodies placed by bhava (house) boundaries computed from the ascendant degree "
                         "(Sripati or equal-from-mid-point, per settings) rather than by sign."},
}

# n -> (name, area of life, rule text). Signs are 0=Aries. "Odd" = Aries, Gemini, ...
_VARGA_DEFS = {
    2: ("Hora", "wealth and resources",
        "15° halves. Odd signs: Sun's hora (Leo) then Moon's (Cancer). Even signs: Moon's then Sun's."),
    3: ("Drekkana", "siblings, courage, initiative",
        "10° parts: the sign itself, then the 5th, then the 9th from it."),
    4: ("Chaturthamsa", "home, property, fixed assets",
        "7°30′ parts: the sign itself, then the 4th, 7th and 10th from it."),
    7: ("Saptamsa", "children and creativity",
        "Seven 4°17′ parts counted from the sign itself (odd signs) or from the 7th sign (even signs)."),
    10: ("Dashamsa", "career, status, public work",
         "Ten 3° parts counted from the sign itself (odd signs) or from the 9th sign (even signs)."),
    12: ("Dwadashamsa", "parents and lineage",
         "Twelve 2°30′ parts counted from the sign itself."),
    16: ("Shodashamsa", "vehicles, comforts, happiness",
         "Sixteen 1°52′30″ parts counted from Aries (movable), Leo (fixed) or Sagittarius (dual signs)."),
    20: ("Vimshamsa", "spiritual practice and devotion",
         "Twenty 1°30′ parts counted from Aries (movable), Sagittarius (fixed) or Leo (dual signs)."),
    24: ("Chaturvimshamsa (Siddhamsa)", "education and learning",
         "Twenty-four 1°15′ parts counted from Leo (odd signs) or Cancer (even signs)."),
    27: ("Saptavimshamsa (Bhamsa)", "strengths and weaknesses",
         "Twenty-seven 1°6′40″ parts counted from Aries (fire), Cancer (earth), Libra (air) or Capricorn (water signs)."),
    30: ("Trimshamsa", "difficulties and character tests",
         "Unequal parts. Odd signs: Mars 0–5°, Saturn 5–10°, Jupiter 10–18°, Mercury 18–25°, Venus 25–30° "
         "(Aries, Aquarius, Sagittarius, Gemini, Libra). Even signs: Venus 0–5°, Mercury 5–12°, Jupiter 12–20°, "
         "Saturn 20–25°, Mars 25–30° (Taurus, Virgo, Pisces, Capricorn, Scorpio)."),
    40: ("Khavedamsa", "maternal legacy, general auspiciousness",
         "Forty 0°45′ parts counted from Aries (odd signs) or Libra (even signs)."),
    45: ("Akshavedamsa", "paternal legacy, conduct",
         "Forty-five 0°40′ parts counted from Aries (movable), Leo (fixed) or Sagittarius (dual signs)."),
    60: ("Shashtyamsa", "past-life karma (very time-sensitive)",
         "Sixty 0°30′ parts counted from the sign itself."),
}
VARGA_DIVISIONS = sorted(set(_VARGA_DEFS) | {9})

for _n, (_name, _area, _rule) in sorted(_VARGA_DEFS.items()):
    # One varga part = 30/n degrees of the ascendant; the ascendant moves ~1° per ~4 minutes (varies by sign).
    VARGAS[f"D{_n}"] = {"name": _name, "status": "implemented", "area": _area,
                        "method": f"{_rule} (Parashari, BPHS ch. 6.)",
                        "lagna_part_minutes_approx": round(30 / _n * 4, 1)}
VARGAS["D9"].update({"area": "marriage, dharma, inner strength", "lagna_part_minutes_approx": round(30 / 9 * 4, 1)})
ROADMAP_VARGAS: list = []

_TRIMSHAMSA_ODD = [(5, 0), (10, 10), (18, 8), (25, 2), (30, 6)]
_TRIMSHAMSA_EVEN = [(5, 1), (12, 5), (20, 11), (25, 9), (30, 7)]


def varga_sign(lon: float, n: int) -> int:
    """Sign index (0=Aries) of a sidereal longitude in the Parashari D-n chart."""
    lon %= 360.0
    s = int(lon // 30)
    d = lon - 30 * s
    odd = s % 2 == 0
    mod = s % 3  # 0 movable, 1 fixed, 2 dual
    if n == 1:
        return s
    if n == 9:
        return sign_of(navamsa_lon(lon))
    if n == 30:
        for limit, sign in (_TRIMSHAMSA_ODD if odd else _TRIMSHAMSA_EVEN):
            if d < limit:
                return sign
        return (_TRIMSHAMSA_ODD if odd else _TRIMSHAMSA_EVEN)[-1][1]
    part = min(int(d * n / 30.0), n - 1)
    if n == 2:
        first, second = (4, 3) if odd else (3, 4)
        return first if part == 0 else second
    if n == 3:
        return (s + 4 * part) % 12
    if n == 4:
        return (s + 3 * part) % 12
    start = {
        7: s if odd else s + 6,
        10: s if odd else s + 8,
        12: s,
        16: (0, 4, 8)[mod],
        20: (0, 8, 4)[mod],
        24: 4 if odd else 3,
        27: (0, 3, 6, 9)[s % 4],
        40: 0 if odd else 6,
        45: (0, 4, 8)[mod],
        60: s,
    }.get(n)
    if start is None:
        raise ValueError(f"D{n} is not implemented")
    return (start + part) % 12


def navamsa_lon(lon: float) -> float:
    return (lon * 9.0) % 360.0


def nakshatra_of(lon: float) -> dict:
    lon %= 360.0
    idx = int(lon // NAK_SPAN)
    pada = int((lon % NAK_SPAN) // PADA_SPAN) + 1
    return {"index": idx, "name": NAKSHATRAS[idx], "pada": pada, "lord": DASHA_ORDER[idx % 9],
            "fraction_elapsed": (lon % NAK_SPAN) / NAK_SPAN}


def chalit_houses(lons: dict, cusps: list) -> dict:
    """Map body -> bhava number given 12 bhava start cusps (ecliptic order)."""
    out = {}
    for body, lon in lons.items():
        for i in range(12):
            start, end = cusps[i], cusps[(i + 1) % 12]
            width = (end - start) % 360.0
            if (lon - start) % 360.0 < width:
                out[body] = i + 1
                break
    return out


def equal_chalit_cusps(asc: float) -> list:
    return [(asc - 15.0 + 30.0 * i) % 360.0 for i in range(12)]


def sign_chart(lagna_sign: int, body_signs: dict) -> dict:
    """Generic chart frame: list of 12 houses with sign and bodies."""
    houses = []
    for h in range(12):
        s = (lagna_sign + h) % 12
        houses.append({"house": h + 1, "sign": s, "sign_name": SIGNS[s],
                       "bodies": [b for b, bs in body_signs.items() if bs == s]})
    return {"lagna_sign": lagna_sign, "houses": houses}


def d9_signs(lons: dict) -> dict:
    return {b: sign_of(navamsa_lon(l)) for b, l in lons.items()}
