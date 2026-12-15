"""Chart-aware learning: template context, lesson rendering, chart quizzes and practice."""
from __future__ import annotations

import random
import re
import string

from ..engine.constants import NAKSHATRAS, PLANETS, SIGNS, ordinal
from ..interpret import kb
from ..interpret.rules import frame, house_factors

_KEY = re.compile(r"\{([a-z0-9_]+)\}")


def _join(xs):
    return ", ".join(map(str, xs)) if xs else "none"


def build_context(chart: dict, transit_rows: list | None = None, sade: dict | None = None) -> dict:
    P = {p["name"]: p for p in chart["planets"]}
    L = chart["lagna"]
    H = {h["house"]: h for h in chart["houses"]}
    ll = L["lord"]
    c = {
        "lagna_sign": L["sign_name"], "lagna_degree": L["deg_fmt"], "lagna_nakshatra": L["nakshatra"],
        "lagna_lord": ll, "lagna_lord_house": str(P[ll]["house"]), "lagna_lord_sign": P[ll]["sign_name"],
        "lagna_lord_dignity": P[ll]["dignity"]["label"],
        "moon_sign": P["Moon"]["sign_name"], "moon_house": str(P["Moon"]["house"]),
        "moon_nakshatra": P["Moon"]["nakshatra"], "moon_pada": str(P["Moon"]["pada"]),
        "moon_nakshatra_lord": P["Moon"]["nak_lord"], "sun_sign": P["Sun"]["sign_name"], "sun_house": str(P["Sun"]["house"]),
        "d9_lagna_sign": L["d9_sign_name"],
        "vargottama_planets": _join([p for p in PLANETS if P[p]["vargottama"]]),
        "yogas_present": _join([y["name"] for y in chart["yogas"] if y["present"]]),
        "birth_time_accuracy": chart["time"]["accuracy"],
        "tithi": chart["panchanga"]["tithi"]["name"], "vara": chart["panchanga"]["vara"]["name"],
        "birth_nakshatra": chart["panchanga"]["nakshatra"]["name"], "nitya_yoga": chart["panchanga"]["yoga"]["name"],
        "karana": chart["panchanga"]["karana"]["name"],
    }
    for n, h in H.items():
        c[f"h{n}_sign"] = h["sign_name"]
        c[f"h{n}_lord"] = h["lord"]
        c[f"h{n}_lord_house"] = str(h["lord_house"])
        c[f"h{n}_lord_sign"] = h["lord_sign"]
        c[f"h{n}_occupants"] = _join(h["occupants"])
    for p in PLANETS:
        k = p.lower()
        c[f"{k}_sign"] = P[p]["sign_name"]
        c[f"{k}_house"] = str(P[p]["house"])
        c[f"{k}_degree"] = P[p]["deg_fmt"]
        c[f"{k}_nakshatra"] = P[p]["nakshatra"]
        c[f"{k}_dignity"] = P[p]["dignity"]["label"]
        c[f"{k}_retro"] = "retrograde" if P[p]["retro"] else "direct"
        c[f"{k}_aspects_houses"] = _join(P[p]["aspects_houses"])
        c[f"{k}_owns"] = " and ".join(map(str, P[p]["owns_houses"])) or "no houses"
        c[f"d9_{k}_sign"] = P[p]["d9_sign_name"]
    cur = chart["dasha"]["current"]
    for lvl in ("md", "ad"):
        if lvl in cur:
            lord = cur[lvl]["lord"]
            c[f"{lvl}_lord"] = lord
            c[f"{lvl}_end"] = cur[lvl]["end"]
            c[f"{lvl}_lord_owns"] = " and ".join(map(str, P[lord]["owns_houses"])) or "no houses"
            c[f"{lvl}_lord_house"] = str(P[lord]["house"])
    if "md" in cur:
        c["md_start"] = cur["md"]["start"]
    if transit_rows:
        tr = {r["planet"]: r for r in transit_rows}
        c["transit_date"] = chart["dasha"]["as_of"]
        for p in ("saturn", "jupiter", "rahu"):
            r = tr[p.capitalize()]
            c[f"t_{p}_sign"] = r["sign"]
            c[f"t_{p}_house_from_lagna"] = str(r["house_from_lagna"]) if r["house_from_lagna"] else "unknown"
            c[f"t_{p}_house_from_moon"] = str(r["house_from_moon"])
    if sade:
        c["sade_sati"] = sade["status"]
    return c


class _Safe(dict):
    def __missing__(self, key):
        return "(not available)"


def fill(text: str, ctx: dict) -> str:
    return string.Formatter().vformat(text, (), _Safe(ctx))


def resolve_highlight(tok: str, chart: dict) -> str:
    if tok == "dasha" and "md" in chart["dasha"]["current"]:
        return f"planet:{chart['dasha']['current']['md']['lord']}"
    return tok


def render_lesson(lesson: dict, chart: dict | None, ctx: dict | None) -> dict:
    out = {k: v for k, v in lesson.items() if k not in ("chart_steps", "chart_quiz")}
    out["glossary"] = [{"id": t, **kb.glossary()[t]} for t in lesson.get("key_terms", []) if t in kb.glossary()]
    out["references_full"] = [kb.references()[r] for r in lesson.get("references", []) if r in kb.references()]
    if chart is None:
        out["chart_steps"], out["chart_quiz"] = [], []
        return out
    lagna_ok = chart["lagna"]["reliable"]
    steps = []
    for st in lesson.get("chart_steps", []):
        uses_lagna = any(k.startswith(("lagna", "h", "d9_lagna")) or k.endswith("_house") or k.endswith("_owns")
                         for k in _KEY.findall(st["text"]))
        steps.append({"text": fill(st["text"], ctx),
                      "highlight": [resolve_highlight(t, chart) for t in st.get("highlight", [])],
                      "uncertain": uses_lagna and not lagna_ok})
    out["chart_steps"] = steps
    out["chart_quiz"] = [chart_quiz(q, ctx) for q in lesson.get("chart_quiz", [])]
    return out


def chart_quiz(q: dict, ctx: dict) -> dict:
    pools = {"signs": SIGNS, "planets": PLANETS, "houses": [str(i) for i in range(1, 13)], "nakshatras": NAKSHATRAS}
    answer = ctx.get(q["answer_key"], "")
    pool = [x for x in pools[q["options_from"]] if x != answer]
    rng = random.Random(f"{q['q']}|{answer}")
    opts = rng.sample(pool, 3) + [answer]
    rng.shuffle(opts)
    return {"q": fill(q["q"], ctx), "options": opts, "answer": opts.index(answer), "explain": fill(q["explain"], ctx)}


# ---------------------------------------------------------------- practice ---

def practice_prompt(chart: dict, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    h = rng.choice([1, 2, 4, 5, 7, 9, 10, 11])
    H = next(x for x in chart["houses"] if x["house"] == h)
    return {"id": f"house-lord-{h}", "house": h,
            "prompt": f"Your {ordinal(h)} house is {H['sign_name']}, and its lord {H['lord']} sits in the "
                      f"{ordinal(H['lord_house'])} house ({H['lord_sign']}). How would you interpret this for "
                      f"{', '.join(kb.house_significations(h)[:3])}?",
            "highlight": [f"house:{h}", f"lord:{h}", f"house:{H['lord_house']}"]}


def practice_feedback(chart: dict, house: int, answer: str) -> dict:
    fr = frame(chart, "lagna" if chart["lagna"]["reliable"] else "moon")
    factors = house_factors(fr, house, chart["yogas"])
    text = (answer or "").lower()
    H = fr["houses"][house]
    checks = [
        ("mentioned the lord's placement house", [str(H["lord_house"]), ordinal(H["lord_house"]).lower()] +
         [s.lower() for s in kb.house_significations(H["lord_house"])[:4]]),
        ("considered the lord's dignity/sign", [fr["P"][H["lord"]]["dignity"]["label"].split("'")[0], H["lord"].lower(),
                                                fr["P"][H["lord"]]["sign_name"].lower(), "dignity", "exalt", "debilit", "own"]),
        ("considered occupants or aspects", ["aspect", "drishti", "occup", "conjunct"] + [p.lower() for p in H["occupants"] + H["aspected_by"]]),
        ("used the house's own significations", [s.lower() for s in kb.house_significations(house)[:5]]),
        ("acknowledged nuance or mixed indications", ["but", "however", "mixed", "although", "depends", "may", "might"]),
    ]
    covered, missed = [], []
    for label, words in checks:
        (covered if any(w and w in text for w in words) else missed).append(label)
    return {"covered": covered, "missed": missed, "factors": factors,
            "alternatives": [
                "Some astrologers weigh the lord's nakshatra lord and its condition, which this exercise does not score.",
                "Results also depend on dasha timing. A placement is described as most noticeable during its lord's periods.",
                "Different schools (e.g. KP, Jaimini) would approach the same question with different techniques."],
            "uncertainty": None if chart["lagna"]["reliable"] else
            "Birth time is unknown, so houses are counted from the Moon for this exercise.",
            "note": "Feedback is keyword-based and meant to prompt reflection, not to grade correctness."}
