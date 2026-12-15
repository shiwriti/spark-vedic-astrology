"""Explainable, rule-based interpretation engine.

Output is layered and every statement carries its basis:
  kind = "fact"       -> calculated by the engine
  kind = "rule"       -> a traditional interpretive rule (named convention)
  kind = "synthesis"  -> deterministic, template-based combination of the above (NOT AI)
No probabilities, certainties, health/longevity or fear-based statements are produced.
"""
from __future__ import annotations

import datetime as dt

from ..engine import transits as T
from ..engine.constants import (DEBILITATION, DUSTHANAS, EXALTATION, KENDRAS, NATURAL_BENEFICS, NATURAL_MALEFICS, PLANETS,
                                SIGN_LORDS, SIGNS, TRIKONAS, UPACHAYAS, house_from, ordinal)
from ..engine.ephemeris import Settings
from ..engine.analysis import aspected_signs
from . import kb

THEMES = {
    "personality": {"title": "Personality & temperament", "houses": [1], "karakas": ["Moon", "Sun"], "varga": "D9",
                    "yoga_categories": ["Pancha Mahapurusha", "Moon-based"]},
    "education": {"title": "Education & learning", "houses": [4, 5], "karakas": ["Mercury", "Jupiter"], "varga": "D24",
                  "yoga_categories": []},
    "career": {"title": "Career & public life", "houses": [10, 6], "karakas": ["Sun", "Saturn", "Mercury"],
               "yoga_categories": ["Raja yoga", "Pancha Mahapurusha"], "varga": "D10"},
    "relationships": {"title": "Relationships & partnership", "houses": [7], "karakas": ["Venus"],
                      "yoga_categories": [], "varga": "D9",
                      "convention": "Some traditions also use Jupiter as a significator of the husband in "
                                    "a woman's chart. This app uses Venus for everyone unless you add that "
                                    "convention in your own study."},
    "finances": {"title": "Finances & resources", "houses": [2, 11], "karakas": ["Jupiter"], "varga": "D2",
                 "varga_note": "Parashari Hora (D2) only places planets in Leo (Sun's hora) or Cancer (Moon's hora). "
                               "It is read for the overall flavour of resources, not house by house.",
                 "yoga_categories": ["Dhana yoga"]},
    "growth": {"title": "Personal & spiritual growth", "houses": [9, 12], "karakas": ["Jupiter", "Ketu"], "varga": "D20",
               "yoga_categories": ["Viparita"]},
}

PARASHARI = "Parashari principle (BPHS tradition)"


def _dignity_phrase(label):
    """Turn an engine dignity label into a readable clause, e.g. "friend's sign" -> ", in a friendly sign"."""
    if not label or label == "-":
        return ""
    if label == "own sign":
        return ", in its own sign"
    if label == "moolatrikona":
        return ", in its moolatrikona sign"
    rel = {"friend's sign": "a friendly sign", "neutral's sign": "a neutral sign", "enemy's sign": "an enemy's sign"}.get(label)
    return f", in {rel}" if rel else f", {label}"


def _f(kind, polarity, text, basis="", highlight=None, convention=None):
    return {"kind": kind, "polarity": polarity, "text": text, "basis": basis,
            "highlight": highlight or [], "convention": convention}


def frame(chart: dict, ref: str = "lagna") -> dict:
    """House frame relative to the Lagna or the Moon (Chandra lagna)."""
    P = {p["name"]: p for p in chart["planets"]}
    ref_sign = chart["lagna"]["sign"] if ref == "lagna" else P["Moon"]["sign"]
    settings = Settings.from_dict(chart["settings"])
    house_of = {p: house_from(P[p]["sign"], ref_sign) for p in PLANETS}
    asp = {h: [] for h in range(1, 13)}
    for p in PLANETS:
        for s in aspected_signs(p, P[p]["sign"], settings):
            asp[house_from(s, ref_sign)].append(p)
    houses = {}
    for h in range(1, 13):
        sign = (ref_sign + h - 1) % 12
        lord = SIGN_LORDS[sign]
        houses[h] = {"sign": sign, "sign_name": SIGNS[sign], "lord": lord, "lord_house": house_of[lord],
                     "occupants": [p for p in PLANETS if house_of[p] == h], "aspected_by": asp[h]}
    owns = {p: sorted(h for h in range(1, 13) if houses[h]["lord"] == p) for p in PLANETS}
    return {"ref": ref, "ref_sign": ref_sign, "P": P, "house_of": house_of, "houses": houses, "owns": owns,
            "label": "Lagna" if ref == "lagna" else "Moon (Chandra lagna)"}


def _dignity_rule(p: str, pl: dict, role: str, hl):
    d = pl["dignity"]["label"]
    if d in ("exalted", "moolatrikona", "own sign"):
        return _f("rule", "supportive", f"{role} {p} is {d} in {pl['sign_name']}.",
                  "A planet in exaltation, moolatrikona or its own sign is traditionally considered strong.", hl, PARASHARI)
    if d == "debilitated":
        return _f("rule", "challenging", f"{role} {p} is debilitated in {pl['sign_name']}.",
                  "A debilitated planet is traditionally considered weak. Check Neecha Bhanga conditions.", hl, PARASHARI)
    if pl["dignity"].get("compound") in ("great enemy", "enemy"):
        return _f("rule", "challenging", f"{role} {p} is in the sign of a {pl['dignity']['compound']} ({pl['sign_name']}).",
                  "Placement in an inimical sign (compound relationship) is traditionally considered uncomfortable.",
                  hl, "Panchadha maitri (compound relationship), BPHS")
    if pl["dignity"].get("compound") in ("great friend", "friend"):
        return _f("rule", "supportive", f"{role} {p} is in the sign of a {pl['dignity']['compound']} ({pl['sign_name']}).",
                  "Placement in a friendly sign (compound relationship) is traditionally considered comfortable.",
                  hl, "Panchadha maitri (compound relationship), BPHS")
    return None


def house_factors(fr: dict, h: int, yogas: list) -> list:
    out = []
    H = fr["houses"][h]
    lord, lh = H["lord"], H["lord_house"]
    pl = fr["P"][lord]
    sig = kb.house_significations(h)
    out.append(_f("fact", "neutral",
                  f"{ordinal(h)} house ({', '.join(sig[:4])}) from the {fr['label']}: {H['sign_name']}, ruled by {lord}. "
                  f"{lord} sits in the {ordinal(lh)} house ({pl['sign_name']}).",
                  "Calculated: whole-sign houses.", [f"house:{h}", f"lord:{h}"]))
    # lord placement
    if lh in KENDRAS or lh in TRIKONAS:
        out.append(_f("rule", "supportive", f"The {ordinal(h)} lord is in a {'kendra' if lh in KENDRAS else 'trikona'} ({ordinal(lh)}).",
                      "Lords placed in kendras (1, 4, 7, 10) or trikonas (1, 5, 9) are traditionally considered well placed.",
                      [f"lord:{h}"], PARASHARI))
    elif lh in DUSTHANAS:
        if h in DUSTHANAS:
            out.append(_f("rule", "mixed", f"The {ordinal(h)} lord (a dusthana lord) is itself in a dusthana ({ordinal(lh)}).",
                          "Viparita principle: a dusthana lord in a dusthana can reduce that house's difficulties, "
                          "though authors differ on the conditions.", [f"lord:{h}"], "Viparita Raja yoga (B. V. Raman)"))
        else:
            out.append(_f("rule", "challenging", f"The {ordinal(h)} lord is in a dusthana ({ordinal(lh)}).",
                          "Lords in the 6th, 8th or 12th are traditionally said to make their house's matters work "
                          "through effort, obstacles, service or distance.", [f"lord:{h}"], PARASHARI))
    link = kb.house_significations(lh)
    out.append(_f("synthesis", "neutral",
                  f"Link: the {ordinal(h)} lord in the {ordinal(lh)} connects {sig[0]} with {', '.join(link[:3])}.",
                  "Template: a house lord carries its house's matters into the house it occupies.", [f"lord:{h}", f"house:{lh}"]))
    r = _dignity_rule(lord, pl, f"The {ordinal(h)} lord", [f"lord:{h}"])
    if r:
        out.append(r)
    if pl["combustion"] and pl["combustion"]["combust"]:
        out.append(_f("rule", "challenging", f"The {ordinal(h)} lord {lord} is combust ({pl['combustion']['distance']}° from the Sun).",
                      "Combust planets are traditionally said to give their results less visibly or less freely.",
                      [f"lord:{h}", "planet:Sun"], "Surya Siddhanta orbs"))
    if pl["retro"] and lord not in ("Rahu", "Ketu"):
        out.append(_f("rule", "mixed", f"The {ordinal(h)} lord {lord} is retrograde.",
                      "Interpretations differ: some read retrograde planets as strong (cheshta bala), others as "
                      "delayed or internalised results.", [f"lord:{h}"], "Conventions differ"))
    if pl.get("vargottama"):
        out.append(_f("rule", "supportive", f"The {ordinal(h)} lord {lord} is vargottama (same sign in D1 and D9).",
                      "Vargottama planets are traditionally considered steady and reliable.", [f"lord:{h}", "d9"], PARASHARI))
    d9 = pl["d9_sign"]
    if lord in EXALTATION:
        if d9 == EXALTATION[lord][0]:
            out.append(_f("rule", "supportive", f"In the Navamsa, the {ordinal(h)} lord {lord} is in its exaltation sign ({SIGNS[d9]}).",
                          "Divisional-chart factor: Navamsa strength is traditionally said to support the planet's delivery.", ["d9"], PARASHARI))
        elif d9 == DEBILITATION[lord][0]:
            out.append(_f("rule", "challenging", f"In the Navamsa, the {ordinal(h)} lord {lord} is in its debilitation sign ({SIGNS[d9]}).",
                          "Divisional-chart factor: Navamsa weakness is traditionally said to reduce the planet's delivery.", ["d9"], PARASHARI))
    # occupants
    for p in H["occupants"]:
        if p in NATURAL_BENEFICS:
            out.append(_f("rule", "supportive", f"Natural benefic {p} occupies the {ordinal(h)}.",
                          "Natural benefics in a house are traditionally said to protect and nourish it.", [f"planet:{p}"], PARASHARI))
        elif p in NATURAL_MALEFICS:
            if h in UPACHAYAS:
                out.append(_f("rule", "supportive", f"Natural malefic {p} occupies the {ordinal(h)}, an upachaya house.",
                              "Malefics in upachaya houses (3, 6, 10, 11) are traditionally said to improve with time and effort.",
                              [f"planet:{p}"], PARASHARI))
            else:
                out.append(_f("rule", "challenging", f"Natural malefic {p} occupies the {ordinal(h)}.",
                              "Natural malefics in a non-upachaya house are traditionally said to add pressure to it.",
                              [f"planet:{p}"], PARASHARI))
    asp_b = [p for p in H["aspected_by"] if p not in H["occupants"]]
    ben = [p for p in asp_b if p in ("Jupiter", "Venus")]
    mal = [p for p in asp_b if p in ("Saturn", "Mars")]
    if ben:
        out.append(_f("rule", "supportive", f"{' and '.join(ben)} aspect{'s' if len(ben) == 1 else ''} the {ordinal(h)}.",
                      "Aspects (drishti) of Jupiter and Venus are traditionally considered protective.", [f"aspects:{p}" for p in ben], PARASHARI))
    if mal:
        out.append(_f("rule", "supportive" if h in UPACHAYAS else "challenging",
                      f"{' and '.join(mal)} aspect{'s' if len(mal) == 1 else ''} the {ordinal(h)}.",
                      "Aspects of Saturn and Mars add discipline or pressure. In upachaya houses this is often read as helpful.",
                      [f"aspects:{p}" for p in mal], PARASHARI))
    return out


def karaka_factors(fr: dict, karakas: list) -> list:
    out = []
    for k in karakas:
        pl = fr["P"][k]
        h = fr["house_of"][k]
        out.append(_f("fact", "neutral", f"Significator (karaka) {k} ({', '.join(kb.planet_karakas(k)[:3])}) is in "
                      f"{pl['sign_name']}, the {ordinal(h)} house from the {fr['label']}.", "Calculated.", [f"planet:{k}"]))
        r = _dignity_rule(k, pl, "Significator", [f"planet:{k}"])
        if r:
            out.append(r)
        if h in DUSTHANAS and k not in ("Ketu",):
            out.append(_f("rule", "mixed", f"Significator {k} is in a dusthana ({ordinal(h)}).",
                          "Traditionally read as results arriving through effort, service or inner work.", [f"planet:{k}"], PARASHARI))
        if pl["combustion"] and pl["combustion"]["combust"]:
            out.append(_f("rule", "challenging", f"Significator {k} is combust.",
                          "Combustion is traditionally said to reduce a planet's independent expression.", [f"planet:{k}"], "Surya Siddhanta orbs"))
    return out


def _lean(factors: list) -> tuple:
    s = sum(1 for f in factors if f["polarity"] == "supportive")
    c = sum(1 for f in factors if f["polarity"] == "challenging")
    if s >= c * 2 and s:
        lean = "mostly supportive"
    elif c >= s * 2 and c:
        lean = "more challenging than supportive"
    else:
        lean = "mixed"
    return lean, s, c


VARGA_RULE = "Parashari varga reading (BPHS)"


def _varga_dignity(planet: str, sign: int) -> str | None:
    if planet in EXALTATION and EXALTATION[planet][0] == sign:
        return "exalted"
    if planet in DEBILITATION and DEBILITATION[planet][0] == sign:
        return "debilitated"
    if planet not in ("Rahu", "Ketu") and SIGN_LORDS[sign] == planet:
        return "own sign"
    return None


def varga_place(chart: dict, vk: str, planet: str) -> dict:
    v = chart["charts"][vk]
    sign = v["bodies"][planet]
    return {"sign": sign, "sign_name": SIGNS[sign], "house": house_from(sign, v["lagna_sign"]),
            "dignity": _varga_dignity(planet, sign)}


def varga_factors(chart: dict, theme: dict) -> list:
    """Natal factors from the theme's divisional chart (houses counted from the varga ascendant)."""
    vk = theme.get("varga")
    if not vk:
        return []
    info = chart["vargas"][vk]
    v = chart["charts"][vk]
    vl = v["lagna_sign"]
    tag = f"{vk} {info['name']}"
    out = []
    if theme.get("varga_note"):
        out.append(_f("rule", "neutral", theme["varga_note"], info["method"], [f"varga:{vk}"], VARGA_RULE))
    else:
        lord = SIGN_LORDS[vl]
        lp = varga_place(chart, vk, lord)
        out.append(_f("fact", "neutral", f"{tag}: the ascendant is {SIGNS[vl]} (lord {lord}). {lord} sits in "
                      f"{lp['sign_name']}, the {ordinal(lp['house'])} of the {vk}.",
                      f"Calculated: {info['method']}", [f"varga:{vk}", f"vhouse:1", f"vplanet:{lord}"]))
        for h in theme["houses"]:
            sg = (vl + h - 1) % 12
            hl = SIGN_LORDS[sg]
            hp = varga_place(chart, vk, hl)
            occ = [p for p in PLANETS if v["bodies"][p] == sg]
            out.append(_f("fact", "neutral", f"{vk} house {h} is {SIGNS[sg]}, lord {hl} (in the {ordinal(hp['house'])} of the {vk})"
                          + (f", occupied by {', '.join(occ)}." if occ else ", with no occupants."),
                          "Calculated.", [f"varga:{vk}", f"vhouse:{h}", f"vplanet:{hl}"] + [f"vplanet:{o}" for o in occ]))
            if hp["house"] in (6, 8, 12):
                out.append(_f("rule", "mixed", f"In the {vk}, the {ordinal(h)} lord {hl} falls in a dusthana ({ordinal(hp['house'])}).",
                              "Traditionally read as results that come through effort or obstacles in this area.",
                              [f"varga:{vk}", f"vplanet:{hl}"], VARGA_RULE))
            elif hp["house"] in (1, 4, 5, 7, 9, 10):
                out.append(_f("rule", "supportive", f"In the {vk}, the {ordinal(h)} lord {hl} is in a kendra/trikona ({ordinal(hp['house'])}).",
                              "Lords in angles or trines of a varga are traditionally read as strengthening that varga's theme.",
                              [f"varga:{vk}", f"vplanet:{hl}"], VARGA_RULE))
    for k in theme["karakas"]:
        kp = varga_place(chart, vk, k)
        same = kp["sign"] == chart["charts"]["D1"]["bodies"][k]
        out.append(_f("fact", "neutral", f"Significator {k} is in {kp['sign_name']} in the {vk}"
                      + ("" if theme.get("varga_note") else f", the {ordinal(kp['house'])} from the {vk} ascendant")
                      + (", the same sign as in D1." if same else "."), "Calculated.", [f"varga:{vk}", f"vplanet:{k}"]))
        if kp["dignity"] in ("exalted", "own sign"):
            out.append(_f("rule", "supportive", f"{k} is {kp['dignity']} in the {vk}.",
                          "A significator dignified in the relevant varga is traditionally read as strengthening the theme.",
                          [f"varga:{vk}", f"vplanet:{k}"], VARGA_RULE))
        elif kp["dignity"] == "debilitated":
            out.append(_f("rule", "challenging", f"{k} is debilitated in the {vk}.",
                          "Traditionally read as this significator needing more effort to deliver in this area. "
                          "Check for cancellation factors in D1.", [f"varga:{vk}", f"vplanet:{k}"], VARGA_RULE))
    return out


def dasha_factors(chart: dict, fr: dict, theme: dict) -> list:
    out = []
    cur = chart["dasha"]["current"]
    vk = theme.get("varga")
    for level, label in (("md", "Mahadasha"), ("ad", "Antardasha"), ("pd", "Pratyantardasha")):
        if level not in cur:
            continue
        lord = cur[level]["lord"]
        owns = fr["owns"][lord]
        sits = fr["house_of"][lord]
        links = sorted(set(owns + [sits]) & set(theme["houses"]))
        is_karaka = lord in theme["karakas"]
        aspects = [h for h in theme["houses"] if lord in fr["houses"][h]["aspected_by"]]
        period = f"{label} of {lord} ({cur[level]['start']} → {cur[level]['end']})"
        base = (f"{period}: {lord} rules house(s) {', '.join(map(str, owns)) or 'none (node)'} and sits in the "
                f"{ordinal(sits)} from the {fr['label']}.")
        out.append(_f("fact", "neutral", base, "Calculated: Vimshottari.", ["dasha", f"planet:{lord}"]))
        if vk and not theme.get("varga_note"):
            vp = varga_place(chart, vk, lord)
            vpol = "supportive" if vp["house"] in (1, 4, 5, 7, 9, 10) or vp["dignity"] in ("exalted", "own sign") else \
                   "challenging" if vp["dignity"] == "debilitated" else "mixed" if vp["house"] in (6, 8, 12) else "neutral"
            out.append(_f("fact", vpol, f"In the {vk} ({chart['vargas'][vk]['name']}), {label.lower()} lord {lord} is in "
                          f"{vp['sign_name']}, the {ordinal(vp['house'])} house" + (f", {vp['dignity']}" if vp["dignity"] else "") + ".",
                          "Calculated. Kendra/trikona placement or dignity in the theme's varga is traditionally read as "
                          "the period delivering more fully in this area.", [f"varga:{vk}", f"vplanet:{lord}"], VARGA_RULE))
        if links or is_karaka or aspects:
            why = []
            if links:
                why.append(f"connected to house(s) {', '.join(map(str, links))} by ownership or placement")
            if aspects:
                why.append(f"aspects house(s) {', '.join(map(str, aspects))}")
            if is_karaka:
                why.append("is a significator of this theme")
            pol = _lean([f for f in [_dignity_rule(lord, fr["P"][lord], "", [])] if f])[0]
            out.append(_f("rule", "supportive" if pol == "mostly supportive" else
                          "challenging" if pol.startswith("more") else "mixed",
                          f"This theme is activated during the {label.lower()} because {lord} {', and '.join(why)}.",
                          "A dasha lord is traditionally said to bring forward the houses it rules, occupies and aspects, "
                          "coloured by its own strength.", ["dasha"], "Vimshottari (BPHS)"))
        else:
            out.append(_f("rule", "neutral", f"{lord} has no direct link to this theme's houses or significators.",
                          "Indirect links (nakshatra lord, conjunctions) may still matter but are not evaluated here.", ["dasha"], "Vimshottari (BPHS)"))
    return out


def transit_factors(chart: dict, fr: dict, theme: dict, when: dt.datetime) -> list:
    settings = Settings.from_dict(chart["settings"])
    tp = T.transit_positions(when, settings)
    out = []
    notes = {"Jupiter": ("supportive", "Jupiter's transit is traditionally read as expansion, guidance and support."),
             "Saturn": ("mixed", "Saturn's transit is traditionally read as a period asking for patience, structure and steady effort."),
             "Rahu": ("mixed", "Rahu's transit is traditionally read as intensity, ambition or unconventional developments."),
             "Ketu": ("mixed", "Ketu's transit is traditionally read as detachment, review or inner focus.")}
    for p in ("Jupiter", "Saturn", "Rahu", "Ketu"):
        s = tp[p]["sign"]
        h = house_from(s, fr["ref_sign"])
        asp = [house_from(x, fr["ref_sign"]) for x in aspected_signs(p, s, settings)]
        touched = [x for x in theme["houses"] if x == h or x in asp]
        if touched:
            pol, rule = notes[p]
            how = "transits" if h in touched else "aspects"
            out.append(_f("fact", "neutral", f"On {when:%Y-%m-%d}, {p} is in {SIGNS[s]} (the {ordinal(h)} from your {fr['label']}) and {how} "
                          f"house(s) {', '.join(map(str, touched))}.", "Calculated: current sidereal positions.", ["transit"]))
            out.append(_f("rule", pol, f"{p} in transit over/aspecting this theme's houses.", rule, ["transit"], "Gochara"))
    return out


def interpret(chart: dict, theme_id: str, ref: str, when: dt.datetime, sensitivity: dict | None = None) -> dict:
    theme = THEMES[theme_id]
    fr = frame(chart, ref)
    natal = []
    for h in theme["houses"]:
        natal += house_factors(fr, h, chart["yogas"])
    natal += karaka_factors(fr, theme["karakas"])
    for y in chart["yogas"]:
        if y["present"] and y["category"] in theme["yoga_categories"]:
            natal.append(_f("rule", "supportive" if not y["id"].startswith("kemadruma") else "mixed",
                            f"{y['name']}: {' '.join(y['facts'][:2])}", y["notes"], [], y["convention"]))
    lean, s, c = _lean(natal)
    vfac = varga_factors(chart, theme)
    dashas = dasha_factors(chart, fr, theme)
    trans = transit_factors(chart, fr, theme, when)
    dlean = _lean(dashas)[0]
    active = any(f["kind"] == "rule" and "activated" in f["text"] for f in dashas)
    tlean = _lean(trans)[0] if trans else None

    sig = kb.house_significations(theme["houses"][0])
    combined = [f"Natal indications for {theme['title'].lower()} look {lean} "
                f"({s} supportive and {c} challenging factors listed, but counting factors is a teaching aid, not a probability)."]
    if active:
        combined.append(f"The current dasha period links to this theme, so tradition would say these natal indications are "
                        f"'switched on' now ({dlean}).")
    else:
        combined.append("The current dasha period has no direct link to this theme, so tradition would treat it as a "
                        "background theme for now.")
    cur = chart["dasha"]["current"]
    if cur.get("ad"):
        chain = " › ".join(cur[k]["lord"] for k in ("md", "ad", "pd") if k in cur)
        nxt = cur.get("pd", cur["ad"])["end"]
        combined.insert(1, f"On {when:%Y-%m-%d} the running period is {chain} (this sub-period ends {nxt}).")
    vk = theme.get("varga")
    if vk and not theme.get("varga_note") and cur.get("ad"):
        places = [f"{cur[k]['lord']} in the {ordinal(varga_place(chart, vk, cur[k]['lord'])['house'])}"
                  for k in ("md", "ad", "pd") if k in cur]
        combined.append(f"In the {vk} ({chart['vargas'][vk]['name']}), the divisional chart for this theme, the period "
                        f"lords sit as follows: {', '.join(places)}.")
    if trans:
        combined.append(f"Slow transits currently touch this theme's houses ({tlean}). Transits are read as timing that "
                        "operates within what the natal chart and dasha allow.")
    else:
        combined.append("No slow transit (Jupiter, Saturn, Rahu, Ketu) is touching these houses at the moment.")
    conflicts = [f["text"] for f in natal if f["polarity"] == "challenging"]
    if s and c:
        combined.append("Supporting and challenging indications coexist. A typical traditional reading is that "
                        f"{sig[0]} develops through effort around the challenging points listed below.")
    warnings = []
    if ref == "moon":
        warnings.append("Houses are counted from the Moon (Chandra lagna) because the birth time is unknown or the "
                        "Moon frame was selected.")
    if sensitivity:
        lag = next((i for i in sensitivity["items"] if i["key"] == "lagna"), None)
        if lag and not lag["stable"] and ref == "lagna":
            warnings.append("Your ascendant changes within the birth-time uncertainty window "
                            f"({' / '.join(lag['values'])}), so house-based factors here may not apply.")
    if vk and chart["time"]["accuracy"] != "exact":
        warnings.append(f"The {vk} ascendant changes roughly every {chart['vargas'][vk]['lagna_part_minutes_approx']} minutes of "
                        "birth time. With an approximate or unknown time, the varga houses here may not apply.")
    if theme.get("missing"):
        warnings.append(theme["missing"])
    if theme.get("convention"):
        warnings.append(theme["convention"])
    settings = Settings.from_dict(chart["settings"])
    tp = T.transit_positions(when, settings)
    sky = [{"planet": p, "sign": SIGNS[tp[p]["sign"]], "house": house_from(tp[p]["sign"], fr["ref_sign"]),
            "retro": tp[p]["retro"]} for p in ("Jupiter", "Saturn", "Rahu", "Ketu", "Mars", "Sun")]
    period = {k: cur[k] for k in ("md", "ad", "pd") if k in cur}
    return {"theme": theme_id, "title": theme["title"], "frame": fr["label"], "natal": natal, "dasha": dashas,
            "varga": vk, "varga_info": chart["vargas"].get(vk) if vk else None, "varga_factors": vfac,
            "period": period, "sky": sky,
            "transit": trans, "combined": {"kind": "synthesis", "text": combined, "challenging_points": conflicts},
            "warnings": warnings, "as_of": when.strftime("%Y-%m-%d"),
            "disclaimer": "Guidance for reflection, not prediction. Your choices shape your path."}


def timeline(chart: dict, ref: str, start: dt.datetime, months: int = 36, theme_id: str | None = None,
             include_pd: bool = False) -> list:
    """Change points in the window: antardasha (optionally pratyantardasha) starts and slow-planet ingresses.

    Each row is tagged with the themes it touches; with theme_id it also reports where the period lord sits in
    that theme's varga and whether the row is relevant to the theme.
    """
    fr = frame(chart, ref)
    end = start + dt.timedelta(days=int(months * 30.44))
    theme = THEMES.get(theme_id) if theme_id else None
    vk = theme.get("varga") if theme else None
    settings = Settings.from_dict(chart["settings"])
    rows = []

    def dasha_row(kind, chain, lord, a0, a1):
        houses = sorted(set(fr["owns"][lord] + [fr["house_of"][lord]]))
        aspected = [h for h in range(1, 13) if lord in fr["houses"][h]["aspected_by"]]
        themes = [t["title"] for t in THEMES.values() if set(t["houses"]) & set(houses) or lord in t["karakas"]]
        row = {"type": kind, "start": a0, "end": a1, "lord": lord, "title": f"{chain} period",
               "basis": f"{lord} rules {', '.join(map(str, fr['owns'][lord])) or 'no houses'} and sits in the "
                        f"{ordinal(fr['house_of'][lord])} from the {fr['label']}"
                        f"{_dignity_phrase(fr['P'][lord]['dignity']['label'])}.", "themes": themes}
        if theme:
            row["relevant"] = bool(set(theme["houses"]) & (set(houses) | set(aspected))) or lord in theme["karakas"]
            if vk and not theme.get("varga_note"):
                vp = varga_place(chart, vk, lord)
                row["varga"] = f"{vk}: {lord} in {vp['sign_name']}, {ordinal(vp['house'])} house" + (f" ({vp['dignity']})" if vp["dignity"] else "")
                row["varga_house"] = vp["house"]
        rows.append(row)

    for md in chart["dasha"]["mahadashas"]:
        for ad in md["sub"]:
            if ad["end"] < f"{start:%Y-%m-%d}" or ad["start"] > f"{end:%Y-%m-%d}":
                continue
            dasha_row("dasha", f"{md['lord']} – {ad['lord']}", ad["lord"], ad["start"], ad["end"])
            if include_pd:
                for pd in ad.get("sub", []):
                    if pd["end"] < f"{start:%Y-%m-%d}" or pd["start"] > f"{end:%Y-%m-%d}":
                        continue
                    dasha_row("sub-period", f"{md['lord']} – {ad['lord']} – {pd['lord']}", pd["lord"], pd["start"], pd["end"])

    ings = T.find_ingresses(start, end, settings, bodies=("Saturn", "Jupiter", "Rahu"))
    nxt = {}
    for ing in sorted(ings, key=lambda x: x["utc"], reverse=True):
        ing["until"] = nxt.get(ing["planet"])
        nxt[ing["planet"]] = ing["utc"].strftime("%Y-%m-%d")
    for ing in ings:
        to = SIGNS.index(ing["to"])
        h = house_from(to, fr["ref_sign"])
        asp = [house_from(x, fr["ref_sign"]) for x in aspected_signs(ing["planet"], to, settings)]
        title = f"{ing['planet']} enters {ing['to']}"
        touched = {h, *asp}
        if ing["planet"] == "Rahu":
            k = (to + 6) % 12
            title += f" (Ketu enters {SIGNS[k]})"
            touched |= {house_from(k, fr["ref_sign"])}
        themes = [t["title"] for t in THEMES.values() if set(t["houses"]) & touched]
        extra = ""
        if ing["planet"] == "Saturn":
            ss = T.sade_sati(to, fr["P"]["Moon"]["sign"])
            if ss["active"]:
                extra = f" {ss['status']}."
        row = {"type": "transit", "start": ing["utc"].strftime("%Y-%m-%d"), "end": ing["until"], "lord": ing["planet"],
               "title": title,
               "basis": f"{ordinal(h)} house from the {fr['label']}, and it aspects the {', '.join(ordinal(x) for x in asp)}. "
                        f"It is {ordinal(house_from(to, fr['P']['Moon']['sign']))} from the Moon.{extra}",
               "themes": themes}
        if theme:
            row["relevant"] = bool(set(theme["houses"]) & touched)
        rows.append(row)
    rows.sort(key=lambda r: (r["start"], r["type"] != "dasha"))
    return rows
