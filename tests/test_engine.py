import datetime as dt
import pytest
from app.engine.chart import BirthData, compute_chart
from app.engine.ephemeris import Settings
from app.engine.vargas import navamsa_lon
from app.engine.constants import DASHA_YEARS


@pytest.fixture(scope="module")
def chart():
    return compute_chart(BirthData(dt.date(1983, 4, 24), dt.time(1, 35), "exact", 0, 17.38405, 78.45636, "Asia/Kolkata"), Settings())


def P(chart, name):
    return next(p for p in chart["planets"] if p["name"] == name)


def test_reference_chart(chart):
    assert chart["lagna"]["sign_name"] == "Capricorn" and chart["lagna"]["nakshatra"] == "Shravana"
    assert P(chart, "Moon")["sign_name"] == "Leo" and P(chart, "Moon")["nakshatra"] == "Purva Phalguni"
    assert P(chart, "Sun")["dignity"]["label"] == "exalted"
    assert P(chart, "Saturn")["sign_name"] == "Libra" and P(chart, "Saturn")["dignity"]["label"] == "exalted"
    assert P(chart, "Mars")["sign_name"] == "Aries" and P(chart, "Mars")["combustion"]["combust"]
    assert P(chart, "Jupiter")["house"] == 11 and P(chart, "Rahu")["sign_name"] == "Gemini"
    cur = chart["dasha"]["mahadashas"]
    assert next(m for m in cur if m["lord"] == "Jupiter")["start"] == "2026-06-19"
    sat = next(m for m in cur if m["lord"] == "Saturn")
    assert next(a for a in sat["sub"] if a["lord"] == "Mercury")["start"] == "2045-06-22"


@pytest.mark.parametrize("lon,sign", [(0.0, 0), (3.34, 1), (29.99, 8), (30.0, 9), (60.0, 6), (359.99, 11)])
def test_navamsa_boundaries(lon, sign):
    assert int(navamsa_lon(lon) // 30) == sign


def test_dasha_totals(chart):
    assert sum(DASHA_YEARS.values()) == 120
    for md in chart["dasha"]["mahadashas"]:
        assert md["sub"][0]["start"] == md["start"] and md["sub"][-1]["end"] == md["end"]
        assert sum(a["years"] for a in md["sub"]) == pytest.approx(md["years"], abs=1e-3)


def test_unknown_time_is_flagged_not_invented():
    c = compute_chart(BirthData(dt.date(1983, 4, 24), None, "unknown", 0, 17.38405, 78.45636, "Asia/Kolkata"), Settings())
    assert c["lagna"]["reliable"] is False
    assert c["time"]["accuracy"] == "unknown" and "reference" in c["time"]["basis"].lower()


from app.engine.vargas import varga_sign


@pytest.mark.parametrize("lon,n,sign", [
    (1.0, 10, 0), (31.0, 10, 9),            # D10: odd from itself, even from 9th
    (5.0, 2, 4), (20.0, 2, 3), (35.0, 2, 3), (50.0, 2, 4),   # D2: odd Sun/Moon, even Moon/Sun
    (10.5, 3, 4), (20.5, 3, 8),             # D3: 1st/5th/9th
    (4.9, 30, 0), (7.0, 30, 10), (15.0, 30, 8), (20.0, 30, 2), (27.0, 30, 6),      # D30 odd
    (34.0, 30, 1), (40.0, 30, 5), (45.0, 30, 11), (52.0, 30, 9), (58.0, 30, 7),    # D30 even
    (29.9, 60, 11), (0.4, 60, 0),
])
def test_varga_sign_rules(lon, n, sign):
    assert varga_sign(lon, n) == sign


@pytest.mark.parametrize("lon", [0.0, 3.34, 29.99, 30.0, 123.4, 359.99])
def test_varga_d9_matches_navamsa(lon):
    assert varga_sign(lon, 9) == int(navamsa_lon(lon) // 30)


def test_all_vargas_present(chart):
    for n in (2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60):
        assert f"D{n}" in chart["charts"] and len(chart["charts"][f"D{n}"]["bodies"]) >= 9
