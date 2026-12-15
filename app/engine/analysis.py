"""Dignity, combustion, aspects, lordships and rule-based yoga detection.

Every yoga result lists the exact conditions that were checked so the UI can
show *why* it was (or was not) detected. Conventions are noted per rule.
"""
from __future__ import annotations

from .constants import (COMBUSTION_ORB, COMBUSTION_ORB_RETRO, DEBILITATION, DUSTHANAS, ENEMIES,
                        EXALTATION, FRIENDS, KENDRAS, MOOLATRIKONA, NODE_EXALTATION, OWN_SIGNS,
                        PLANETS, SEVEN, SIGN_LORDS, SIGNS, SPECIAL_ASPECTS, TRIKONAS, house_from,
                        ordinal)


def natural_relation(p: str, other: str) -> str:
    if other == p:
        return "self"
    if other in FRIENDS.get(p, []):
        return "friend"
    if other in ENEMIES.get(p, []):
        return "enemy"
    return "neutral"


def temporal_relation(p_sign: int, other_sign: int) -> str:
    return "friend" if house_from(other_sign, p_sign) in (2, 3, 4, 10, 11, 12) else "enemy"


_COMPOUND = {("friend", "friend"): "great friend", ("friend", "enemy"): "neutral",
             ("neutral", "friend"): "friend", ("neutral", "enemy"): "enemy",
             ("enemy", "friend"): "neutral", ("enemy", "enemy"): "great enemy"}


def dignity(p: str, lon: float, signs: dict, settings) -> dict:
    s = int(lon // 30)
    deg = lon % 30
    if p in ("Rahu", "Ketu"):
        if settings.node_dignity == "taurus-scorpio":
            ex = NODE_EXALTATION[p]
            if s == ex:
                return {"label": "exalted", "convention": "node-dignity: taurus-scorpio"}
            if s == (ex + 6) % 12:
                return {"label": "debilitated", "convention": "node-dignity: taurus-scorpio"}
        return {"label": "-", "note": "No dignity assigned to nodes under current settings."}
    mt = MOOLATRIKONA[p]
    ex_sign, ex_deg = EXALTATION[p]
    deb_sign, _ = DEBILITATION[p]
    shares = mt[0] == ex_sign  # Moon (Taurus) and Mercury (Virgo)
    if s == mt[0] and mt[1] <= deg < mt[2]:
        label = "moolatrikona"
    elif s == ex_sign and (not shares or deg < mt[1]):
        label = "exalted"
    elif s in OWN_SIGNS[p]:
        label = "own sign"
    elif s == deb_sign:
        label = "debilitated"
    else:
        lord = SIGN_LORDS[s]
        nat = natural_relation(p, lord)
        tmp = temporal_relation(signs[p], signs[lord])
        return {"label": f"{nat}'s sign", "sign_lord": lord, "natural": nat, "temporal": tmp,
                "compound": _COMPOUND[(nat, tmp)]}
    out = {"label": label}
    if label == "exalted":
        out["from_deep_exaltation"] = round(abs(deg - ex_deg), 2)
    return out


def combustion(p: str, lon: float, sun_lon: float, retro: bool):
    if p not in COMBUSTION_ORB:
        return None
    orb = COMBUSTION_ORB_RETRO.get(p, COMBUSTION_ORB[p]) if retro else COMBUSTION_ORB[p]
    dist = abs((lon - sun_lon + 180) % 360 - 180)
    return {"combust": dist < orb, "distance": round(dist, 2), "orb": orb}


def aspect_offsets(p: str, settings) -> list:
    if p in ("Rahu", "Ketu"):
        return {"7th": [7], "5-7-9": [5, 7, 9], "none": []}[settings.node_aspects]
    return SPECIAL_ASPECTS.get(p, [7])


def aspected_signs(p: str, sign: int, settings) -> list:
    return [(sign + n - 1) % 12 for n in aspect_offsets(p, settings)]


def lordships(lagna_sign: int) -> list:
    return [{"house": h, "sign": (lagna_sign + h - 1) % 12, "lord": SIGN_LORDS[(lagna_sign + h - 1) % 12]}
            for h in range(1, 13)]


def houses_owned(p: str, lagna_sign: int) -> list:
    if p not in OWN_SIGNS:
        return []
    return sorted(house_from(s, lagna_sign) for s in OWN_SIGNS[p])


# ---------------------------------------------------------------- yogas ---

def _assoc(a: str, b: str, signs: dict, settings) -> list:
    """Ways in which planets a and b are associated (Parashari sambandha)."""
    ways = []
    if signs[a] == signs[b]:
        ways.append("conjunction")
    if signs[b] in aspected_signs(a, signs[a], settings) and signs[a] in aspected_signs(b, signs[b], settings):
        ways.append("mutual aspect")
    if a in OWN_SIGNS and b in OWN_SIGNS and signs[a] in OWN_SIGNS[b] and signs[b] in OWN_SIGNS[a]:
        ways.append("sign exchange")
    return ways


def detect_yogas(signs: dict, lons: dict, lagna: int, dign: dict, comb: dict, d9: dict, settings) -> list:
    res = []
    H = {p: house_from(signs[p], lagna) for p in PLANETS}
    moon = signs["Moon"]
    lord_of = {h: SIGN_LORDS[(lagna + h - 1) % 12] for h in range(1, 13)}

    def add(id_, name, present, facts, notes="", convention="Parashari", refs=("raman-300",), glossary=None,
            category="General"):
        res.append({"id": id_, "name": name, "present": present, "facts": facts, "notes": notes,
                    "convention": convention, "references": list(refs), "glossary": glossary or id_,
                    "category": category})

    # Gajakesari
    jh = house_from(signs["Jupiter"], moon)
    mods = []
    if dign["Jupiter"]["label"] == "debilitated":
        mods.append("Jupiter is debilitated, which many authors say weakens the yoga.")
    if comb.get("Jupiter") and comb["Jupiter"]["combust"]:
        mods.append("Jupiter is combust, which many authors say weakens the yoga.")
    add("gajakesari-yoga", "Gajakesari Yoga", jh in KENDRAS,
        [f"Jupiter is in the {ordinal(jh)} house from the Moon (needs 1st, 4th, 7th or 10th)."] + mods,
        "A common combination. Some authors add strength conditions (Jupiter not debilitated, combust or "
        "in an enemy sign). Read it as a supportive factor, not a standalone result.", category="Moon-based")

    # Budhaditya
    present = signs["Sun"] == signs["Mercury"]
    facts = [f"Sun in {SIGNS[signs['Sun']]}, Mercury in {SIGNS[signs['Mercury']]}."]
    if present and comb["Mercury"]["combust"]:
        facts.append(f"Mercury is combust ({comb['Mercury']['distance']}° from the Sun). "
                     "Many authors consider the yoga stronger when Mercury is not combust.")
    add("budhaditya-yoga", "Budha-Aditya Yoga", present, facts,
        "Very common because Mercury never moves more than about 28° from the Sun.")

    # Pancha Mahapurusha (from Lagna, per BPHS)
    for planet, yid, yname in [("Mars", "ruchaka", "Ruchaka"), ("Mercury", "bhadra", "Bhadra"),
                               ("Jupiter", "hamsa", "Hamsa"), ("Venus", "malavya", "Malavya"),
                               ("Saturn", "sasa", "Sasa")]:
        strong = dign[planet]["label"] in ("exalted", "own sign", "moolatrikona")
        present = strong and H[planet] in KENDRAS
        add(yid, f"{yname} Yoga (Pancha Mahapurusha)", present,
            [f"{planet} is in the {ordinal(H[planet])} house ({SIGNS[signs[planet]]}), dignity: {dign[planet]['label']}.",
             "Needs: own sign, moolatrikona or exaltation AND a kendra (1, 4, 7, 10) from the Lagna."],
            "Some authors also count kendras from the Moon, but this app uses the Lagna (BPHS).",
            refs=("bphs", "raman-300"), glossary=yid, category="Pancha Mahapurusha")

    # Chandra-Mangala
    add("chandra-mangala-yoga", "Chandra-Mangala Yoga", signs["Moon"] == signs["Mars"],
        [f"Moon in {SIGNS[signs['Moon']]}, Mars in {SIGNS[signs['Mars']]} (needs the same sign)."],
        "Some authors also accept a mutual 7th-house aspect, but this app checks conjunction only.",
        category="Moon-based")

    # Sunapha / Anapha / Durudhara / Kemadruma (exclude Sun and nodes)
    others = [p for p in ("Mars", "Mercury", "Jupiter", "Venus", "Saturn")]
    second = [p for p in others if house_from(signs[p], moon) == 2]
    twelfth = [p for p in others if house_from(signs[p], moon) == 12]
    fact = [f"Planets in the 2nd from the Moon: {', '.join(second) or 'none'}.",
            f"Planets in the 12th from the Moon: {', '.join(twelfth) or 'none'}.",
            "Sun, Rahu and Ketu are excluded (common convention)."]
    add("sunapha", "Sunapha Yoga", bool(second) and not twelfth, fact, category="Moon-based")
    add("anapha", "Anapha Yoga", bool(twelfth) and not second, fact, category="Moon-based")
    add("durudhara", "Durudhara Yoga", bool(second) and bool(twelfth), fact, category="Moon-based")
    kem = not second and not twelfth
    cancel = [p for p in SEVEN if p != "Moon" and (H[p] in KENDRAS or house_from(signs[p], moon) in KENDRAS)]
    kem_facts = list(fact)
    if kem:
        kem_facts.append("Cancellation (bhanga) factors often cited: a planet in a kendra from the Lagna or the "
                         f"Moon. Found: {', '.join(cancel) or 'none'}.")
    add("kemadruma-yoga", "Kemadruma Yoga", kem, kem_facts,
        "Texts give several cancellation rules and differ on them. It is read as a call for steady self-support, "
        "not as a fixed outcome.", category="Moon-based")

    # Raja yogas: kendra lord + trikona lord association
    yk = [p for p in SEVEN if set(houses_owned(p, lagna)) & {4, 7, 10} and set(houses_owned(p, lagna)) & {5, 9}]
    for p in yk:
        add(f"yogakaraka-{p.lower()}", f"Yogakaraka: {p}", True,
            [f"{p} rules houses {', '.join(map(str, houses_owned(p, lagna)))} (a kendra and a trikona)."],
            "A planet ruling both a kendra and a trikona is called a yogakaraka for this ascendant.",
            refs=("bphs",), glossary="raja-yoga", category="Raja yoga")
    seen = set()
    for k in KENDRAS:
        for t in TRIKONAS:
            a, b = lord_of[k], lord_of[t]
            if a == b or (a, b) in seen or (b, a) in seen:
                continue
            ways = _assoc(a, b, signs, settings)
            if ways:
                seen.add((a, b))
                notes = []
                for x in (a, b):
                    bad = set(houses_owned(x, lagna)) & set(DUSTHANAS)
                    if bad:
                        notes.append(f"{x} also rules dusthana house(s) {', '.join(map(str, sorted(bad)))}, "
                                     "which classical rules say mixes the result.")
                add(f"raja-{a.lower()}-{b.lower()}", f"Raja Yoga: {a} + {b}", True,
                    [f"{a} rules the {', '.join(ordinal(h) for h in houses_owned(a, lagna))}, and "
                     f"{b} rules the {', '.join(ordinal(h) for h in houses_owned(b, lagna))}.",
                     f"Association: {', '.join(ways)} ({a} in {ordinal(H[a])}, {b} in {ordinal(H[b])})."] + notes,
                    "Parashari kendra–trikona association. Results depend on the strength of both planets "
                    "and on dashas.", refs=("bphs", "raman-300"), glossary="raja-yoga", category="Raja yoga")

    # Dhana yoga: association among lords of 1, 2, 5, 9, 11
    wealth = [1, 2, 5, 9, 11]
    seen = set()
    for i, h1 in enumerate(wealth):
        for h2 in wealth[i + 1:]:
            a, b = lord_of[h1], lord_of[h2]
            if a == b or tuple(sorted((a, b))) in seen:
                continue
            ways = _assoc(a, b, signs, settings)
            if ways:
                seen.add(tuple(sorted((a, b))))
                add(f"dhana-{a.lower()}-{b.lower()}", f"Dhana Yoga: {a} + {b}", True,
                    [f"Lords of the {ordinal(h1)} ({a}) and {ordinal(h2)} ({b}) are associated by {', '.join(ways)}."],
                    "Wealth-related combination among lords of houses 1, 2, 5, 9 and 11. It describes potential, "
                    "which depends on effort, strength and timing.", refs=("bphs", "raman-300"),
                    glossary="dhana-yoga", category="Dhana yoga")

    # Viparita Raja yogas
    for h, nm in [(6, "Harsha"), (8, "Sarala"), (12, "Vimala")]:
        lord = lord_of[h]
        add(f"viparita-{nm.lower()}", f"{nm} Yoga (Viparita Raja)", H[lord] in DUSTHANAS,
            [f"The {ordinal(h)} lord {lord} is in the {ordinal(H[lord])} house (needs 6th, 8th or 12th)."],
            "Some authors require the lord to be in a different dusthana or unassociated with other lords.",
            refs=("raman-300",), glossary="viparita-raja-yoga", category="Viparita")

    # Parivartana (sign exchange), Phaladeepika classification
    for i, a in enumerate(SEVEN):
        for b in SEVEN[i + 1:]:
            if signs[a] in OWN_SIGNS[b] and signs[b] in OWN_SIGNS[a]:
                pair = {H[a], H[b]}
                kind = ("Dainya" if pair & {6, 8, 12} else "Khala" if 3 in pair else "Maha")
                add(f"parivartana-{a.lower()}-{b.lower()}", f"{kind} Parivartana: {a} ↔ {b}", True,
                    [f"{a} sits in {SIGNS[signs[a]]} (owned by {b}) and {b} sits in {SIGNS[signs[b]]} (owned by {a}).",
                     f"Houses linked: {ordinal(H[a])} and {ordinal(H[b])}."],
                    "Maha (benefic houses), Khala (involves the 3rd) and Dainya (involves 6, 8 or 12) follow Phaladeepika.",
                    refs=("phaladeepika",), glossary="parivartana", category="Exchange")

    # Neecha Bhanga (subset of commonly cited conditions)
    for p in SEVEN:
        if dign[p]["label"] != "debilitated":
            continue
        deb_lord = SIGN_LORDS[signs[p]]
        ex_lord = SIGN_LORDS[EXALTATION[p][0]]
        conds = []
        for who, label in [(deb_lord, "lord of the debilitation sign"), (ex_lord, "lord of the exaltation sign")]:
            if H[who] in KENDRAS or house_from(signs[who], moon) in KENDRAS:
                conds.append(f"{who} ({label}) is in a kendra from the Lagna or Moon.")
        if d9[p] == EXALTATION[p][0]:
            conds.append(f"{p} is exalted in the Navamsa.")
        add(f"neecha-bhanga-{p.lower()}", f"Neecha Bhanga: {p}", bool(conds),
            [f"{p} is debilitated in {SIGNS[signs[p]]}."] + (conds or ["None of the checked cancellation conditions are met."]),
            "Only three commonly cited conditions are checked. Texts list more and differ in detail.",
            refs=("phaladeepika", "raman-300"), glossary="neecha-bhanga", category="Dignity")
    return res
