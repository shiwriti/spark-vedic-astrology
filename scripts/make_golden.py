"""Generate golden request/response pairs from the Flask reference implementation for the JS parity tests.

Run: .venv/bin/python scripts/make_golden.py   (writes tests-js/golden/*.json)
"""
from __future__ import annotations

import datetime as dt
import json
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app import server  # noqa: E402
from app.interpret import kb, rules  # noqa: E402
from app.learn.lessons_data import LESSONS  # noqa: E402

OUT = ROOT / "tests-js" / "golden"
PW = "correct horse battery"
S = dict(ayanamsa="lahiri", node_type="mean", chalit="sripati", dasha_year_days="365.25", node_aspects="7th",
         node_dignity="none")


def prof(name, date, time, acc, place, lat, lon, tz, unc=0, mo=None, **settings):
    return {"name": name, "birth_date": date, "birth_time": time, "time_accuracy": acc, "uncertainty_minutes": unc,
            "place": place, "lat": lat, "lon": lon, "tz_name": tz, "manual_offset": mo, "notes": "",
            "settings": {**S, **settings}}


PROFILES = [
    prof("Hyderabad exact", "1983-04-24", "01:35", "exact", "Hyderabad, Telangana", 17.38405, 78.45636, "Asia/Kolkata"),
    prof("Hyderabad approx", "1983-04-24", "01:35", "approximate", "Hyderabad", 17.38405, 78.45636, "Asia/Kolkata", 30),
    prof("Hyderabad unknown", "1983-04-24", None, "unknown", "Hyderabad", 17.38405, 78.45636, "Asia/Kolkata"),
    prof("Sydney DST", "1990-01-15", "14:20", "exact", "Sydney", -33.8688, 151.2093, "Australia/Sydney"),
    prof("New York DST", "1995-07-04", "09:15", "exact", "New York", 40.7128, -74.006, "America/New_York"),
    prof("NY gap", "2021-03-14", "02:30", "exact", "New York", 40.7128, -74.006, "America/New_York"),
    prof("NY fold", "2021-11-07", "01:30", "approximate", "New York", 40.7128, -74.006, "America/New_York", 15),
    prof("Kolkata war time", "1945-03-10", "06:00", "exact", "Kolkata", 22.5726, 88.3639, "Asia/Kolkata"),
    prof("Manual offset", "1950-05-05", "10:00", "exact", "Mumbai", 19.076, 72.8777, "Asia/Kolkata", mo=5.0),
    prof("Oslo", "1975-06-21", "23:45", "exact", "Oslo", 59.9139, 10.7522, "Europe/Oslo"),
    prof("Reykjavik", "1960-12-21", "03:10", "approximate", "Reykjavik", 64.1466, -21.9426, "Atlantic/Reykjavik", 60),
    prof("Tromso", "1999-06-21", "12:00", "exact", "Tromso", 69.6492, 18.9553, "Europe/Oslo"),
    prof("London BST", "1970-01-01", "00:10", "approximate", "London", 51.5074, -0.1278, "Europe/London", 120),
    prof("Kolkata 1850", "1850-03-03", "05:00", "exact", "Kolkata", 22.5726, 88.3639, "Asia/Kolkata"),
    prof("Settings A", "1983-04-24", "01:35", "exact", "Hyderabad", 17.38405, 78.45636, "Asia/Kolkata",
         ayanamsa="true_chitra", node_type="true", chalit="equal", dasha_year_days="365.2422", node_aspects="5-7-9",
         node_dignity="taurus-scorpio"),
    prof("Settings B", "2001-09-09", "18:05", "exact", "Sao Paulo", -23.5505, -46.6333, "America/Sao_Paulo",
         ayanamsa="raman", dasha_year_days="360", node_aspects="none"),
    prof("Settings C", "1972-02-29", "04:44", "unknown", "Tokyo", 35.6762, 139.6503, "Asia/Tokyo", ayanamsa="krishnamurti",
         node_type="true"),
    prof("Settings D", "2010-10-10", "10:10", "approximate", "Cape Town", -33.9249, 18.4241, "Africa/Johannesburg", 45,
         ayanamsa="yukteshwar", chalit="equal", node_dignity="taurus-scorpio"),
    prof("Settings E", "1962-08-15", "21:30", "exact", "Los Angeles", 34.0522, -118.2437, "America/Los_Angeles",
         ayanamsa="fagan_bradley", node_aspects="5-7-9"),
]

DATES = ["2026-12-01", "2010-06-15"]

INVALID = [
    "not a dict", [], {},
    {**PROFILES[0], "time_accuracy": "maybe"},
    {**PROFILES[0], "tz_name": "Mars/Base"}, {**PROFILES[0], "tz_name": 5},
    {**PROFILES[0], "name": "  "}, {**PROFILES[0], "name": "x" * 81}, {**PROFILES[0], "name": 7},
    {**PROFILES[0], "birth_date": "1983-13-01"}, {**PROFILES[0], "birth_date": None}, {**PROFILES[0], "birth_date": "19830424"},
    {**PROFILES[0], "birth_date": "1983-W17-1"}, {**PROFILES[0], "birth_date": "1700-01-01"},
    {**PROFILES[0], "birth_date": "2400-01-01"}, {**PROFILES[0], "birth_time": "7:30"},
    {**PROFILES[0], "birth_time": "24:00"}, {**PROFILES[0], "birth_time": None}, {**PROFILES[0], "birth_time": "23:59"},
    {**PROFILES[1], "uncertainty_minutes": 0}, {**PROFILES[1], "uncertainty_minutes": "45.9"},
    {**PROFILES[1], "uncertainty_minutes": 721}, {**PROFILES[1], "uncertainty_minutes": "abc"},
    {**PROFILES[1], "uncertainty_minutes": True}, {**PROFILES[1], "uncertainty_minutes": "0.5"},
    {**PROFILES[0], "uncertainty_minutes": 99}, {**PROFILES[2], "birth_time": "garbage"},
    {**PROFILES[0], "place": ""}, {**PROFILES[0], "place": "p" * 161},
    {**PROFILES[0], "lat": "91"}, {**PROFILES[0], "lat": "1_5.5"}, {**PROFILES[0], "lat": "nan"},
    {**PROFILES[0], "lat": " 15.5 "}, {**PROFILES[0], "lon": None}, {**PROFILES[0], "lon": "-inf"},
    {**PROFILES[0], "lon": [1]}, {**PROFILES[0], "lat": True},
    {**PROFILES[0], "manual_offset": ""}, {**PROFILES[0], "manual_offset": "5.5"}, {**PROFILES[0], "manual_offset": 15},
    {**PROFILES[0], "manual_offset": 0}, {**PROFILES[0], "notes": "n" * 2001}, {**PROFILES[0], "notes": "  hi  "},
    {**PROFILES[0], "settings": {"ayanamsa": "bogus"}}, {**PROFILES[0], "settings": {"dasha_year_days": 360}},
    {**PROFILES[0], "settings": {"dasha_year_days": 365.25}}, {**PROFILES[0], "settings": {"node_type": "true"}},
    {**PROFILES[0], "settings": None}, {**PROFILES[0], "settings": {"chalit": "placidus"}},
    {**PROFILES[0], "name": "  Ünïcode name  ", "place": "\u00a0Hyderabad\u3000"},
    {**PROFILES[0], "tz_name": "Asia/Calcutta"}, {**PROFILES[0], "tz_name": "UTC"},
]

PANCHANG = [
    (17.38405, 78.45636, "Asia/Kolkata", "2026-12-03"), (17.38405, 78.45636, "Asia/Kolkata", "1983-04-24"),
    (-33.8688, 151.2093, "Australia/Sydney", "2026-06-21"), (-33.8688, 151.2093, "Australia/Sydney", "2026-04-05"),
    (64.1466, -21.9426, "Atlantic/Reykjavik", "2026-06-21"), (65.9, 18.9, "Europe/Stockholm", "2026-06-21"),
    (-65.9, 140.0, "Antarctica/DumontDUrville", "2026-12-21"), (65.9, -150.0, "America/Anchorage", "2026-12-21"),
    (40.7128, -74.006, "America/New_York", "2026-03-08"), (40.7128, -74.006, "America/New_York", "2026-11-01"),
    (51.5074, -0.1278, "Europe/London", "2026-10-25"), (22.5726, 88.3639, "Asia/Kolkata", "1900-01-01"),
    (22.5726, 88.3639, "Asia/Kolkata", "2037-12-30"), (35.6762, 139.6503, "Asia/Tokyo", "2026-11-30"),
    (-23.5505, -46.6333, "America/Sao_Paulo", "2027-01-01"), (28.6139, 77.209, "Asia/Kolkata", "2025-08-12"),
    (12.97, 77.59, "Asia/Kolkata", "2026-01-14"), (0.0, 0.0, "UTC", "2026-12-04"),
    (17.38405, 78.45636, "Asia/Calcutta", "2026-12-05"),
]
PANCHANG_ERR = ["lat=15&lon=74&tz=Nowhere&date=2026-12-01", "lat=67&lon=74&tz=Asia/Kolkata&date=2026-12-01",
                "lat=15&lon=181&tz=Asia/Kolkata&date=2026-12-01", "lat=15&lon=74&tz=Asia/Kolkata&date=1800-01-01",
                "lat=15&lon=74&tz=Asia/Kolkata&date=2399-12-31", "lat=15&lon=74&tz=Asia/Kolkata&date=bad",
                "lat=x&lon=74&tz=Asia/Kolkata&date=2026-12-01", "lon=74&tz=Asia/Kolkata&date=2026-12-01",
                "lat=15&lon=74&date=2026-12-01"]
GEO = ["hyderabad", "bengaluru", "new york", "sao paulo", "são paulo", "mum", "london, united kingdom", "london, ontario",
       "springfield", "zz", "a", "", "   ", "x" * 101, "paris, texas", "münchen", "san", "delhi, india", "Kraków"]
TZ = [(17.38405, 78.45636), (40.7128, -74.006), (-33.8688, 151.2093), (51.5074, -0.1278), (64.1466, -21.9426),
      (35.6762, 139.6503), (-23.5505, -46.6333), (0.0, 0.0), (90, 0), (-90, 180), (91, 0), ("x", 0), (19.076, 72.8777)]
GLOSSARY = ["", "lagna", "dasha", "NAK", "yoga", "zzzz", "house lord", "a" * 100]
SEEDS = ["1", "2", "3", "42", "-7", "12345678901234567890", "abc"]


def main():
    tmp = tempfile.mkdtemp()
    app = server.create_app(db_path=str(Path(tmp) / "g.sqlite3"), testing=True)
    c = app.test_client()
    H = {"X-CSRF-Token": c.get("/api/meta").get_json()["csrf"], "Origin": "http://localhost"}
    H["X-CSRF-Token"] = c.post("/api/auth/setup", json={"password": PW}, headers=H).get_json()["csrf"]

    profiles = []
    for p in PROFILES:
        r = c.post("/api/profiles", json=p, headers=H)
        assert r.status_code == 201, (p["name"], r.get_json())
        profiles.append(c.get(f"/api/profiles/{r.get_json()['id']}").get_json())
    for lid in ("signs-1", LESSONS[3]["id"]):
        c.post("/api/progress", json={"lesson_id": lid, "score": 2, "total": 3}, headers=H)
    for cid, ok in ((kb.flashcards()[0]["id"], True), (kb.flashcards()[5]["id"], False), (kb.flashcards()[0]["id"], True)):
        c.post("/api/flashcards/review", json={"card_id": cid, "correct": ok}, headers=H)
    state = {"profiles": profiles, "progress": app.db.progress(), "cards": app.db.cards()}

    def get(path):
        r = c.get(path)
        return {"m": "GET", "path": path, "status": r.status_code, "resp": r.get_json()}

    def post(path, body):
        r = c.post(path, json=body, headers=H)
        return {"m": "POST", "path": path, "body": body, "status": r.status_code, "resp": r.get_json()}

    groups: dict[str, list] = {k: [] for k in ("charts", "interpret", "timeline", "practice", "lessons", "misc")}
    for p in profiles:
        pid = p["id"]
        groups["charts"].append(get(f"/api/profiles/{pid}/sensitivity"))
        for d in DATES:
            q = f"date={d}"
            groups["charts"] += [get(f"/api/profiles/{pid}/chart?{q}"), get(f"/api/profiles/{pid}/transits?{q}")]
            for th in rules.THEMES:
                for ref in ("lagna", "moon"):
                    groups["interpret"].append(get(f"/api/profiles/{pid}/interpret?theme={th}&{q}&ref={ref}"))
            groups["timeline"].append(get(f"/api/profiles/{pid}/timeline?{q}"))
        q = "date=2026-12-01"
        groups["interpret"].append(get(f"/api/profiles/{pid}/interpret?{q}"))
        groups["timeline"] += [get(f"/api/profiles/{pid}/timeline?{q}&pd=1"),
                               get(f"/api/profiles/{pid}/timeline?{q}&months=12&pd=1&theme=career&ref=moon"),
                               get(f"/api/profiles/{pid}/timeline?{q}&months=24.9&theme=relationships")]
        for sd in SEEDS:
            groups["practice"].append(get(f"/api/profiles/{pid}/practice?{q}&seed={sd}"))
        for h, ans in ((1, "The lord is in the 10th house so career but it may depend on dignity and aspects"),
                       (7, "marriage partner exalt conjunct drishti however"), ("4.7", "   "), (12, "")):
            groups["practice"].append(post(f"/api/profiles/{pid}/practice?{q}", {"house": h, "answer": ans}))
        for l in LESSONS:
            groups["lessons"].append(get(f"/api/lessons/{l['id']}?profile={pid}&{q}"))

    pid = profiles[0]["id"]
    m = groups["misc"]
    m += [get(f"/api/profiles/{pid}/chart?date=2031-03-20"), get(f"/api/profiles/{pid}/transits?date=2000-02-29"),
          get(f"/api/profiles/{pid}/interpret?theme=nope"), get(f"/api/profiles/{pid}/interpret?date=2026-02-30"),
          get("/api/profiles/9999/interpret?date=2026-12-01"), get("/api/profiles/9999/chart?date=2026-12-01"),
          get("/api/profiles/9999/interpret?theme=nope"), get("/api/profiles/9999/timeline?months=0"),
          get(f"/api/profiles/{pid}/timeline?date=2026-12-01&months=241"),
          get(f"/api/profiles/{pid}/timeline?date=2026-12-01&months=abc"),
          get(f"/api/profiles/{pid}/timeline?date=2026-12-01&theme=bogus"),
          get("/api/profiles/9999/timeline?date=2026-12-01&theme=bogus"),
          get(f"/api/profiles/{pid}/chart?date=20261201"), get(f"/api/profiles/{pid}/chart?date=2026-W48-2"),
          get("/api/profiles/9999/practice?date=bad"), get(f"/api/profiles/{pid}/practice?date=bad"),
          post(f"/api/profiles/{pid}/practice", {"house": 13, "answer": "x"}),
          post(f"/api/profiles/{pid}/practice", {"house": 2, "answer": ""}),
          post(f"/api/profiles/{pid}/practice", {"answer": "x"}),
          post("/api/profiles/9999/practice", {"house": 2, "answer": "x"}),
          post(f"/api/profiles/{pid}/practice?date=2026-12-01", {"house": "3", "answer": "x" * 4001}),
          get("/api/lessons"), get("/api/lessons/nope"), get(f"/api/lessons/{LESSONS[0]['id']}"),
          get(f"/api/lessons/{LESSONS[1]['id']}?profile=0"), get(f"/api/lessons/{LESSONS[1]['id']}?profile=abc"),
          get(f"/api/lessons/{LESSONS[1]['id']}?profile=9999")]
    m += [get("/api/glossary?" + urlencode({"q": q})) for q in GLOSSARY] + [get("/api/glossary")]
    from app.knowledge import data as K
    keys = [("planet", p) for p in K.PLANETS] + [("sign", s["name"]) for s in K.SIGNS] + \
           [("sign", s["name"].upper()) for s in K.SIGNS[:2]] + [("house", str(h)) for h in range(0, 14)] + \
           [("nakshatra", n["name"]) for n in K.NAKSHATRAS] + [("term", t) for t in K.GLOSSARY] + \
           [("planet", "Pluto"), ("bogus", "Sun"), ("", ""), ("house", "01"), ("house", " 3")]
    m += [get("/api/explain?" + urlencode({"kind": k, "key": v})) for k, v in keys]
    m += [get("/api/flashcards"), get("/api/flashcards?deck=Basics"), get("/api/flashcards?deck=nope")]
    m += [get("/api/geo?" + urlencode({"q": q})) for q in GEO] + [get("/api/geo")]
    m += [get("/api/tz?" + urlencode({"lat": a, "lon": b})) for a, b in TZ]
    m += [get("/api/panchang?" + urlencode({"lat": a, "lon": b, "tz": t, "date": dd})) for a, b, t, dd in PANCHANG]
    m += [get("/api/panchang?" + q) for q in PANCHANG_ERR]
    meta = c.get("/api/meta").get_json()
    meta.pop("csrf")
    m.append({"m": "GET", "path": "/api/meta", "status": 200, "resp": meta})

    vals = []
    for body in [*PROFILES, *INVALID]:
        try:
            vals.append({"body": body, "ok": server.validate_profile(body)})
        except ValueError as e:
            vals.append({"body": body, "error": str(e)})
        except Exception as e:  # noqa: BLE001 - Flask would answer 500
            vals.append({"body": body, "error500": type(e).__name__})

    snaps = [{"profile": p, "date": dd, "snapshot": _snapshot(app, p, dd)} for p in profiles[:6] for dd in DATES]

    OUT.mkdir(parents=True, exist_ok=True)
    stamp = {"generated": dt.date.today().isoformat()}
    _dump("state", {**stamp, **state})
    for k, v in groups.items():
        _dump(k, v)
    _dump("validate", vals)
    _dump("snapshots", snaps)
    print({k: len(v) for k, v in groups.items()}, "validate", len(vals))


def _snapshot(app, p, date):
    with app.test_request_context(f"/?date={date}"):
        when = server._when()
    from app.engine import ephemeris as E
    from app.engine.chart import compute_chart
    c = compute_chart(server._birth(p), E.Settings.from_dict(p["settings"]), when)
    return {"engine": c["engine"], "settings": c["settings"], "dasha_current": c["dasha"]["current"],
            "as_of": c["dasha"]["as_of"]}


def _dump(name, obj):
    (OUT / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")))


if __name__ == "__main__":
    main()
