"""Regenerate the static data used by the browser port (web/static/js/local) from the Python sources.

Usage: .venv/bin/python scripts/export_content.py
Writes web/static/data/{knowledge,lessons,cities,tzdst}.json, web/static/js/local/engine/tznames.js and
shared/{ids,settings}.json. City data: GeoNames (geonames.org), CC BY 4.0, via geonamescache.
"""
from __future__ import annotations

import json
import sys
import zoneinfo
from pathlib import Path
from zoneinfo._zoneinfo import ZoneInfo as PyZoneInfo, _TZStr, _ttinfo

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import geonamescache  # noqa: E402

from app import geo  # noqa: E402
from app.engine import ephemeris as E  # noqa: E402
from app.interpret import kb, rules  # noqa: E402
from app.knowledge import data as K  # noqa: E402
from app.learn import lessons_data  # noqa: E402

DATA = ROOT / "web" / "static" / "data"
SHARED = ROOT / "shared"


def dump(path: Path, obj, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(obj, ensure_ascii=False, indent=1 if pretty else None,
                      separators=None if pretty else (",", ":"))
    path.write_text(text + "\n", encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {path.stat().st_size:,} bytes")


B36 = "0123456789abcdefghijklmnopqrstuvwxyz"


def b36(n: int) -> str:
    digits = B36
    s, m = "", abs(n)
    while True:
        s = digits[m % 36] + s
        m //= 36
        if not m:
            break
    return ("-" if n < 0 else "") + s


def front_code(names: list) -> str:
    """Sorted names joined by "|"; each starts with one base36 digit = prefix length shared with the previous."""
    out, prev = [], ""
    for x in names:
        k = 0
        while k < min(len(prev), len(x), 35) and prev[k] == x[k]:
            k += 1
        out.append(B36[k] + x[k:])
        prev = x
    return "|".join(out)


def cities():
    """Columns mirror geo._index() rows. The normalized primary name is not stored (the client derives it with
    the same NFKD/ASCII normalization); "alt" holds the other normalized names, front-coded."""
    gc = geonamescache.GeonamesCache(min_city_population=15000)
    countries, admins, tzs = [], [], []
    idx = lambda lst, v: lst.index(v) if v in lst else (lst.append(v) or len(lst) - 1)  # noqa: E731
    cols = {k: [] for k in ("name", "alt", "country", "admin", "lat", "lon", "tz", "pop")}
    for names, row in geo._index():
        main = geo._norm(row["name"])
        assert main in names and "|" not in "".join(names)
        cols["name"].append(row["name"])
        cols["alt"].append(front_code(sorted(n for n in names if n != main)))
        cols["country"].append(idx(countries, row["country"]))
        cols["admin"].append(idx(admins, row["admin"]))
        for k in ("lat", "lon"):
            cols[k].append(round(row[k] * 100000))
            assert cols[k][-1] / 100000 == row[k]
        cols["tz"].append(idx(tzs, row["tz"]))
        cols["pop"].append(row["population"])
    assert len(cols["name"]) == len(gc.get_cities())
    return {"attribution": "GeoNames (geonames.org), CC BY 4.0", "countries": countries, "admins": admins,
            "tzs": tzs, **cols}


def tzdst():
    """Periods where zoneinfo's dst() is non-zero, with tzname(), so the JS port matches Python's warnings.

    Per zone: explicit transitions as "start,length,abbr;..." (seconds, base36, start delta from previous end)
    plus the rule after the last transition: [dst utcoffset seconds, abbr] or null.
    """
    abbrs, datasets, zones = [], {}, {}
    ai = lambda a: abbrs.index(a) if a in abbrs else (abbrs.append(a) or len(abbrs) - 1)  # noqa: E731
    for z in sorted(zoneinfo.available_timezones()):
        tz = PyZoneInfo.no_cache(z)
        tr, tt = tz._trans_utc, tz._ttinfos
        parts, prev_end = [], 0
        for i in range(len(tr) - 1):
            if tt[i].dstoff:
                start, end = tr[i], tr[i + 1]
                parts.append(f"{b36(start - prev_end)},{b36(end - start)},{b36(ai(tt[i].tzname))}")
                prev_end = end
        after = tz._tz_after
        rule = None
        if isinstance(after, _TZStr):
            rule = [int(after.dst.utcoff.total_seconds()), ai(after.dst.tzname)] if after.dst.dstoff else None
        elif isinstance(after, _ttinfo) and after.dstoff:
            rule = [int(after.utcoff.total_seconds()), ai(after.tzname)]
        entry = json.dumps([";".join(parts), b36(tr[-1]) if tr else None, rule])
        zones[z] = datasets.setdefault(entry, len(datasets))
    data = [None] * len(datasets)
    for k, v in datasets.items():
        data[v] = json.loads(k)
    return {"abbrs": abbrs, "zones": zones, "data": data}


def main():
    knowledge = {"REFERENCES": K.REFERENCES, "SIGNS": K.SIGNS, "PLANETS": K.PLANETS, "HOUSES": K.HOUSES,
                 "NAKSHATRAS": K.NAKSHATRAS, "GLOSSARY": K.GLOSSARY}
    dump(DATA / "knowledge.json", json.loads(json.dumps(knowledge)))
    dump(DATA / "lessons.json", json.loads(json.dumps(lessons_data.LESSONS)))
    dump(DATA / "cities.json", cities())
    dump(DATA / "tzdst.json", tzdst())
    names = sorted(zoneinfo.available_timezones())
    tzjs = ROOT / "web" / "static" / "js" / "local" / "engine" / "tznames.js"
    tzjs.write_text("// Generated by scripts/export_content.py from Python zoneinfo.available_timezones().\n"
                    "export default " + json.dumps(names, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"{tzjs.relative_to(ROOT)}: {len(names)} zones")
    dump(SHARED / "ids.json", {"lessons": [l["id"] for l in lessons_data.LESSONS],
                               "cards": [c["id"] for c in kb.flashcards()],
                               "themes": list(rules.THEMES)}, pretty=True)
    dump(SHARED / "settings.json", json.loads(json.dumps({"options": E.OPTIONS, "defaults": E.Settings().to_dict()})),
         pretty=True)


if __name__ == "__main__":
    main()
