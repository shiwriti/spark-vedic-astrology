"""Offline place search (GeoNames cities ≥15k via geonamescache) and timezone lookup.

No network calls: birthplace queries never leave the machine.
GeoNames data © GeoNames.org, CC BY 4.0.
"""
from __future__ import annotations

import unicodedata
from functools import lru_cache

import geonamescache
from timezonefinder import TimezoneFinder


def _norm(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().strip()


@lru_cache(maxsize=1)
def _index():
    gc = geonamescache.GeonamesCache(min_city_population=15000)
    countries = {c: v["name"] for c, v in gc.get_countries().items()}
    admin = {}
    try:
        for code, sub in gc.get_us_states().items():
            admin[("US", code)] = sub["name"]
    except Exception:  # pragma: no cover - optional data
        pass
    rows = []
    for c in gc.get_cities().values():
        names = {_norm(c["name"])} | {_norm(a) for a in c.get("alternatenames", []) if a and len(a) < 60}
        rows.append((names, {
            "name": c["name"], "country": countries.get(c["countrycode"], c["countrycode"]),
            "admin": admin.get((c["countrycode"], c.get("admin1code")), ""),
            "lat": round(float(c["latitude"]), 5), "lon": round(float(c["longitude"]), 5),
            "tz": c["timezone"], "population": int(c.get("population", 0))}))
    return rows


@lru_cache(maxsize=1)
def _tf():
    return TimezoneFinder()


def search(q: str, limit: int = 10) -> list:
    q = _norm(q or "")
    if len(q) < 2:
        return []
    parts = [p.strip() for p in q.split(",")]
    city, country = parts[0], (parts[1] if len(parts) > 1 else "")
    exact, prefix = [], []
    for names, row in _index():
        if country and country not in _norm(row["country"]) and country not in _norm(row["admin"]):
            continue
        if city in names:
            exact.append(row)
        elif any(n.startswith(city) for n in names):
            prefix.append(row)
    key = lambda r: -r["population"]  # noqa: E731
    return (sorted(exact, key=key) + sorted(prefix, key=key))[:limit]


def timezone_at(lat: float, lon: float) -> str | None:
    return _tf().timezone_at(lat=lat, lng=lon)
