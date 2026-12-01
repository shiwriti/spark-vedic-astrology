"""Accessors over the curated knowledge base (app/knowledge/data.py)."""
from __future__ import annotations

from functools import lru_cache

from ..engine.constants import PLANETS


@lru_cache(maxsize=1)
def data():
    from ..knowledge import data as d
    return d


def house_significations(h: int) -> list:
    return data().HOUSES[h - 1]["significations"]


def planet_karakas(p: str) -> list:
    return data().PLANETS[p]["karakas"]


def glossary() -> dict:
    return data().GLOSSARY


def references() -> dict:
    return {r["id"]: r for r in data().REFERENCES}


def search_glossary(q: str, limit: int = 30) -> list:
    q = (q or "").strip().lower()
    out = []
    for gid, g in glossary().items():
        hay = " ".join([g["term"], " ".join(g.get("aliases", [])), g["short"]]).lower()
        if not q or q in hay or q in g["long"].lower():
            score = 0 if q and (q in g["term"].lower() or q in [a.lower() for a in g.get("aliases", [])]) else 1
            out.append((score, g["term"].lower(), {"id": gid, **g}))
    out.sort(key=lambda x: (x[0], x[1]))
    return [x[2] for x in out[:limit]]


def explain(kind: str, key: str) -> dict | None:
    """Explanation for a tappable chart element: planet, sign, house, nakshatra or glossary term."""
    d = data()
    if kind == "planet" and key in d.PLANETS:
        return {"title": f"{key} ({d.PLANETS[key]['sanskrit']})", **d.PLANETS[key]}
    if kind == "sign":
        for s in d.SIGNS:
            if s["name"].lower() == key.lower():
                return {"title": f"{s['name']} ({s['sanskrit']})", **s}
    if kind == "house" and key.isdigit() and 1 <= int(key) <= 12:
        h = d.HOUSES[int(key) - 1]
        return {"title": f"House {key} — {h['sanskrit']}", **h}
    if kind == "nakshatra":
        for n in d.NAKSHATRAS:
            if n["name"].lower() == key.lower():
                return {"title": n["name"], **n}
    if kind == "term" and key in d.GLOSSARY:
        return {"title": d.GLOSSARY[key]["term"], **d.GLOSSARY[key]}
    return None


def flashcards() -> list:
    d = data()
    cards = [{"id": f"g:{gid}", "front": g["term"], "back": g["short"], "deck": g["category"]}
             for gid, g in d.GLOSSARY.items()]
    cards += [{"id": f"p:{p}", "front": f"{p}: key significations?", "back": ", ".join(d.PLANETS[p]["karakas"][:6]),
               "deck": "Planets"} for p in PLANETS]
    cards += [{"id": f"s:{s['name']}", "front": f"{s['name']} ({s['sanskrit']}): lord, element, modality?",
               "back": f"{s['lord']} · {s['element']} · {s['modality']}", "deck": "Signs"} for s in d.SIGNS]
    cards += [{"id": f"h:{h['number']}", "front": f"House {h['number']} ({h['sanskrit']})",
               "back": ", ".join(h["significations"][:6]), "deck": "Houses"} for h in d.HOUSES]
    cards += [{"id": f"n:{n['name']}", "front": f"{n['name']}: lord & deity?", "back": f"{n['lord']} · {n['deity']} · {n['symbol']}",
               "deck": "Nakshatras"} for n in d.NAKSHATRAS]
    return cards
