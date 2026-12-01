"""Chart-grounded tutor.

Default mode is a deterministic, rule-based tutor that only uses the selected
profile's calculated chart and the curated knowledge base. Nothing leaves the
machine. An optional LLM provider can rephrase the grounded answer (see
ai_provider.py) — only when the user enables it.
"""
from __future__ import annotations

import datetime as dt
import re

from ..engine.constants import PLANETS, SIGNS, ordinal
from . import kb
from .rules import THEMES, frame, interpret

UNSUPPORTED = {
    r"\bkp\b|krishnamurti|sub[- ]?lord": "KP (Krishnamurti Paddhati) sub-lord theory",
    r"jaimini|chara dasha|karakamsha|arudha": "Jaimini techniques (chara karakas, chara dasha, arudhas)",
    r"ashtakavarga|bindu": "Ashtakavarga (planned advanced module)",
    r"shadbala|six[- ]fold strength": "Shadbala (planned advanced module)",
    r"\bd ?10\b|dashamsha|dasamsa": "Dashamsha / D10 (on the roadmap)",
    r"\bd ?(2|3|4|7|12|16|20|24|27|30|40|45|60)\b|shashtiamsha|saptamsha|drekkana|hora chart":
        "divisional charts other than D1 and D9 (on the roadmap)",
    r"yogini|ashtottari|kalachakra": "dasha systems other than Vimshottari",
    r"prashna|horary": "Prashna (horary astrology)",
    r"muhurta|muhurat|auspicious time|electional": "Muhurta (electional astrology)",
    r"compatib|matching|guna milan|kundli milan|ashtakoota": "compatibility matching",
    r"lal kitab|numerolog|tarot": "non-Parashari systems",
}
DECLINE = r"\b(death|die|dying|longevity|lifespan|ayurdaya|accident|disease|illness|cancer|surgery|pregnan|lawsuit|court case|lottery|stock|invest)\w*"


def _block(title, lines, kind="text", highlight=None):
    return {"title": title, "lines": [l for l in lines if l], "kind": kind, "highlight": highlight or []}


def _planet_block(chart, p, mode):
    P = {x["name"]: x for x in chart["planets"]}[p]
    info = kb.data().PLANETS[p]
    facts = [f"{p} is at {P['deg_fmt']} {P['sign_name']}, in the {ordinal(P['house'])} house, nakshatra "
             f"{P['nakshatra']} pada {P['pada']} (lord {P['nak_lord']}).",
             f"Dignity: {P['dignity']['label']}" + (f" (compound: {P['dignity']['compound']})" if P['dignity'].get('compound') else "") + ".",
             f"Rules house(s): {', '.join(map(str, P['owns_houses'])) or 'none (nodes do not own signs in this convention)'}; "
             f"aspects house(s): {', '.join(map(str, P['aspects_houses'])) or 'none'}.",
             "Retrograde." if P["retro"] and p not in ("Rahu", "Ketu") else "",
             f"Combust ({P['combustion']['distance']}° from the Sun)." if P["combustion"] and P["combustion"]["combust"] else "",
             f"Navamsa sign: {P['d9_sign_name']}" + (" — vargottama." if P["vargottama"] else ".")]
    return [_block(f"Your {p} — calculated facts", facts, "facts", [f"planet:{p}"]),
            _block(f"What {p} signifies (knowledge base)", [info["beginner"] if mode == "beginner" else info["advanced"],
                                                            "Significations: " + ", ".join(info["karakas"][:8]) + "."], "kb")]


def _house_block(chart, h, mode):
    H = {x["house"]: x for x in chart["houses"]}[h]
    info = kb.data().HOUSES[h - 1]
    facts = [f"The {ordinal(h)} house is {H['sign_name']}, ruled by {H['lord']}, who sits in the {ordinal(H['lord_house'])} "
             f"house ({H['lord_sign']}).",
             f"Occupants: {', '.join(H['occupants']) or 'none'}. Aspected by: {', '.join(H['aspected_by']) or 'none'}."]
    return [_block(f"Your {ordinal(h)} house — calculated facts", facts, "facts", [f"house:{h}", f"lord:{h}"]),
            _block(f"{ordinal(h)} house ({info['sanskrit']}) — knowledge base",
                   [info["beginner"] if mode == "beginner" else info["advanced"],
                    "Groups: " + ", ".join(info["groups"]) + ". Significations: " + ", ".join(info["significations"]) + "."], "kb")]


def _theme_blocks(chart, theme_id, ref, when, mode, sens):
    r = interpret(chart, theme_id, ref, when, sens)
    keep = r["natal"] if mode == "advanced" else [f for f in r["natal"] if f["polarity"] != "neutral"][:6]
    lines = [f"[{f['kind']} · {f['polarity']}] {f['text']}" + (f" — {f['basis']}" if mode == "advanced" and f["basis"] else "")
             for f in keep]
    hl = sorted({t for f in keep for t in f["highlight"]})
    blocks = [_block(f"{r['title']}: natal factors", lines, "rules", hl),
              _block("Current dasha", [f"[{f['kind']}] {f['text']}" for f in r["dasha"]], "rules", ["dasha"])]
    if r["transit"]:
        blocks.append(_block("Current transits", [f"[{f['kind']}] {f['text']}" for f in r["transit"]], "rules", ["transit"]))
    blocks.append(_block("Rule-based synthesis (not AI)", r["combined"]["text"], "synthesis"))
    if r["warnings"]:
        blocks.append(_block("Limits of this answer", r["warnings"], "warning"))
    return blocks


def answer(question: str, chart: dict, mode: str, ref: str, when: dt.datetime, transit_rows: list,
           sens: dict | None, next_lessons: list) -> dict:
    q = (question or "").lower()
    blocks, missing, used = [], [], []
    if re.search(DECLINE, q):
        return {"blocks": [_block("Outside what this tutor covers", [
            "This app does not make predictions about death, longevity, illness, accidents, pregnancy, legal cases "
            "or investments. Please consult a qualified professional for those questions.",
            "I can explain the traditional meaning of a house or planet as a learning topic if that helps."], "warning")],
            "missing": [], "sources": [], "engine": "rule-based"}
    for pat, label in UNSUPPORTED.items():
        if re.search(pat, q):
            missing.append(f"{label} is not supported in this version, so I can't calculate or interpret it.")

    theme_words = {"career": r"career|job|profession|work|10th house", "relationships": r"relationship|marriage|partner|spouse|love|7th house",
                   "finances": r"money|financ|wealth|income|savings", "education": r"educat|study|studies|exam|learning ability",
                   "personality": r"personality|nature|temperament|who am i", "growth": r"spiritual|growth|purpose|dharma"}
    asked_next = re.search(r"study next|learn next|what should i (study|learn|read)", q)
    if re.search(r"navamsa|\bd ?9\b", q):
        P = {x["name"]: x for x in chart["planets"]}
        lines = [f"Navamsa ascendant: {chart['lagna']['d9_sign_name']}" + ("" if chart["lagna"]["reliable"] else
                 " — not valid because the birth time is unknown") + "."]
        lines += [f"{p}: {P[p]['sign_name']} in D1 → {P[p]['d9_sign_name']} in D9" + (" (vargottama)" if P[p]["vargottama"] else "")
                  for p in PLANETS]
        blocks.append(_block("Your Navamsa (D9) — calculated", lines, "facts", ["d9"]))
        g = kb.glossary().get("navamsa", {})
        blocks.append(_block("What the Navamsa is", [
            "Beginner view: the Navamsa zooms into each sign by splitting it into nine parts. It is traditionally used to "
            "see the inner strength of planets and is especially studied for partnership and dharma." if mode == "beginner"
            else g.get("long", ""),
            "Vargottama planets (same sign in D1 and D9) are traditionally considered steady.",
            "Tip: compare a planet's D1 dignity with its D9 sign — strength in both is read as more dependable."], "kb"))
        used.append("navamsa")
    for tid, pat in theme_words.items():
        if re.search(pat, q) and not asked_next:
            blocks += _theme_blocks(chart, tid, ref, when, mode, sens)
            used.append(tid)
            break
    if re.search(r"dasha|period|mahadasha|antardasha", q):
        cur = chart["dasha"]["current"]
        fr = frame(chart, ref)
        lines = []
        for lvl, label in (("md", "Mahadasha"), ("ad", "Antardasha"), ("pd", "Pratyantardasha")):
            if lvl in cur:
                lord = cur[lvl]["lord"]
                lines.append(f"{label}: {lord} ({cur[lvl]['start']} → {cur[lvl]['end']}); rules "
                             f"{', '.join(map(str, fr['owns'][lord])) or 'no houses'}, sits in the {ordinal(fr['house_of'][lord])} "
                             f"from the {fr['label']}.")
        blocks.append(_block("Your current Vimshottari periods — calculated", lines, "facts", ["dasha"]))
        if re.search(r"transit|gochar", q):
            md = cur.get("md", {}).get("lord")
            ad = cur.get("ad", {}).get("lord")
            P = {x["name"]: x for x in chart["planets"]}
            inter = []
            for r in transit_rows:
                for lord in filter(None, {md, ad}):
                    if r["sign"] == P[lord]["sign_name"]:
                        inter.append(f"Transit {r['planet']} is passing over natal {lord} (the dasha lord) in {r['sign']}.")
                    if r["house_from_moon"] and r["planet"] in ("Jupiter", "Saturn"):
                        own = fr["owns"][lord]
                        th = r["house_from_lagna"] if ref == "lagna" else r["house_from_moon"]
                        if th in own:
                            inter.append(f"Transit {r['planet']} is in house {th}, which dasha lord {lord} rules.")
            inter = list(dict.fromkeys(inter)) or ["No slow transit is currently over the dasha lords or the houses they rule."]
            blocks.append(_block("How the dasha and transits interact", inter + [
                "Traditional rule of thumb: the dasha shows which natal promises are active; transits over the dasha lord or "
                "its houses are read as timing triggers within that period."], "rules", ["dasha", "transit"]))
        used.append("vimshottari")
    elif re.search(r"transit|gochar|sade ?sati|saturn now|jupiter now", q):
        lines = [f"{r['planet']} in {r['sign']} {r['deg']}° — {ordinal(r['house_from_moon'])} from Moon"
                 + (f", {ordinal(r['house_from_lagna'])} from Lagna" if r["house_from_lagna"] else "")
                 + f" ({r['gochara']})" for r in transit_rows]
        blocks.append(_block(f"Transits on {when:%Y-%m-%d} — calculated", lines, "facts", ["transit"]))
        used.append("gochara")
    if re.search(r"yoga", q):
        ys = [y for y in chart["yogas"] if y["present"]]
        blocks.append(_block("Yogas detected by the rule engine", [f"{y['name']}: {' '.join(y['facts'])} ({y['convention']})" for y in ys]
                             or ["No yogas from the supported list were detected."], "facts"))
        used.append("yoga")
    for p in PLANETS:
        if re.search(rf"\b{p.lower()}\b", q) and not re.search(r"transit|dasha|sade", q):
            blocks += _planet_block(chart, p, mode)
            used.append(p)
    m = re.search(r"\b(1[0-2]|[1-9])(st|nd|rd|th)? house\b", q)
    if m and not any(u in used for u in THEMES):
        blocks += _house_block(chart, int(m.group(1)), mode)
    if re.search(r"lagna|ascendant|rising", q):
        L = chart["lagna"]
        info = next(s for s in kb.data().SIGNS if s["name"] == L["sign_name"])
        blocks.append(_block("Your Lagna", [
            f"{L['sign_name']} {L['deg_fmt']}, nakshatra {L['nakshatra']} pada {L['pada']}; Lagna lord {L['lord']}.",
            "Not reliable — birth time unknown." if not L["reliable"] else "",
            info["beginner"] if mode == "beginner" else info["advanced"]], "facts", ["lagna", "lord:1"]))
    if asked_next:
        blocks.append(_block("Suggested next steps", [f"Lesson: {l['title']} ({l['level']})" for l in next_lessons[:3]] + [
            "Try Practice mode on a house lord from your chart.",
            "Open the Charts tab and tap each planet to read its dignity and aspects."], "kb"))
    if not blocks and not missing:
        stop = {"what", "is", "a", "an", "the", "my", "does", "do", "mean", "means", "explain", "tell", "me", "about",
                "how", "why", "of", "in", "and", "to", "for", "please", "define", "meaning", "difference", "between"}
        words = [w for w in re.findall(r"[a-z\-]+", q) if w not in stop and len(w) > 2]
        hits = []
        for w in (" ".join(words), *words):
            for h in kb.search_glossary(w)[:3] if w else []:
                if h["id"] not in {x["id"] for x in hits}:
                    hits.append(h)
            if hits:
                break
        hits = hits[:3]
        if hits:
            blocks.append(_block("From the glossary", [f"{h['term']}: {h['long'] if mode == 'advanced' else h['short']}" for h in hits], "kb"))
        else:
            blocks.append(_block("I couldn't match that question", [
                "Try asking about a planet, a house (e.g. '10th house'), your Navamsa, career, relationships, finances, "
                "your current dasha, transits, yogas, or what to study next."], "warning"))
    if missing:
        blocks.append(_block("Not supported", missing, "warning"))
    if not chart["lagna"]["reliable"]:
        blocks.append(_block("Birth-time note", ["Birth time is unknown: ascendant, houses, house lordships and the D9 "
                                                 "ascendant are not valid. Houses above are counted from the Moon where possible."], "warning"))
    return {"blocks": blocks, "missing": missing, "sources": used, "engine": "rule-based"}
