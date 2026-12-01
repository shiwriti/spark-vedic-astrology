"""Astronomical validation against independently published reference values."""
import datetime as dt
import pytest
from app.engine import ephemeris as E
from app.engine.ephemeris import Settings
from app.engine.transits import find_ingresses
from app.engine.panchanga import panchanga
from app.engine.timeutil import resolve_local_time

S = Settings()


def utc(*a):
    return dt.datetime(*a)


def angdiff(a, b):
    return abs((a - b + 180) % 360 - 180)


def test_lahiri_ayanamsa_j2000():
    # Lahiri (Chitrapaksha) at J2000.0 is ~23°51′ (23.85°).
    assert E.ayanamsa_value(2451545.0, S) == pytest.approx(23.853, abs=0.01)


@pytest.mark.parametrize("when,lon", [
    (utc(2000, 3, 20, 7, 35), 0.0),     # March equinox 2000
    (utc(2024, 12, 21, 9, 20), 270.0),  # December solstice 2024
])
def test_tropical_sun_at_equinox_solstice(when, lon):
    assert angdiff(E.tropical_longitude(E.julday(when), "Sun"), lon) < 0.02


def test_new_moon_at_2024_total_eclipse():
    pos = E.planet_positions(E.julday(utc(2024, 4, 8, 18, 18)), S)
    assert angdiff(pos["Sun"]["lon"], pos["Moon"]["lon"]) < 0.3


@pytest.mark.parametrize("body,start,expected,to", [
    ("Saturn", utc(2025, 3, 1), dt.date(2025, 3, 29), "Pisces"),
    ("Jupiter", utc(2025, 5, 1), dt.date(2025, 5, 14), "Gemini"),
    ("Rahu", utc(2025, 5, 1), dt.date(2025, 5, 18), "Aquarius"),
])
def test_sidereal_ingresses_2025(body, start, expected, to):
    rows = [r for r in find_ingresses(start, start + dt.timedelta(days=45), S, bodies=(body,)) if r["to"] == to]
    assert rows, f"{body} should enter {to}"
    assert abs((rows[0]["utc"].date() - expected).days) <= 1


def test_amavasya_diwali_2024():
    p = panchanga(utc(2024, 11, 1, 4, 30), 28.61, 77.21, 5.5, S)
    assert p["tithi"]["name"].startswith("Amavasya")


def test_historical_timezones():
    kol = resolve_local_time(dt.date(1943, 6, 1), dt.time(12, 0), "Asia/Kolkata")
    assert kol.offset_hours == pytest.approx(6.5)  # WWII war time in Calcutta
    ny = resolve_local_time(dt.date(2021, 3, 14), dt.time(2, 30), "America/New_York")
    assert any("does not exist" in w for w in ny.warnings)
    ist = resolve_local_time(dt.date(1984, 11, 19), dt.time(7, 30), "Asia/Kolkata")
    assert ist.utc.replace(tzinfo=None) == dt.datetime(1984, 11, 19, 2, 0)


def test_daily_panchang_matches_reference():
    # Reference: DrikPanchang, New Delhi, Friday 1 Nov 2024 (sunrise 06:33, Rahu Kaal 10:41–12:04,
    # Yamaganda 14:50–16:13, Gulika 07:56–09:19, Amavasya ends 18:16). Allow ±2 minutes.
    import datetime as dt
    from app.engine.daily import daily_panchang

    def mins(s):
        h, m = s[11:16].split(":")
        return int(h) * 60 + int(m)

    d = daily_panchang(dt.date(2024, 11, 1), 28.6139, 77.209, "Asia/Kolkata")
    assert d["vara"]["lord"] == "Venus"
    for got, want in [(d["sunrise"], "06:33"), (d["periods"][0]["start"], "10:41"), (d["periods"][1]["start"], "14:50"),
                      (d["periods"][2]["start"], "07:56"), (d["limbs"]["tithi"][0]["end"], "18:16")]:
        assert abs(mins(got) - mins("x" * 11 + want)) <= 2
    assert d["limbs"]["tithi"][0]["name"].startswith("Amavasya")
    # Friday day choghadiya starts with Char; night starts with Rog; first hora is Venus.
    assert [c["name"] for c in d["choghadiya"][:8]] == ["Char", "Labh", "Amrit", "Kaal", "Shubh", "Rog", "Udveg", "Char"]
    assert d["choghadiya"][8]["name"] == "Rog" and d["hora"][0]["lord"] == "Venus" and len(d["hora"]) == 24
