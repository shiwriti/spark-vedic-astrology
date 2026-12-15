"""Optional AI rephrasing of grounded tutor answers.

Disabled unless BOTH:
  1. OPENAI_API_KEY is set in the environment (never stored by the app), and
  2. the user has turned on AI consent in Settings.

Only the payload returned by build_payload() is sent, and the user can preview it.
It contains the question, the selected profile's *calculated chart summary* and
the rule-based answer. It never includes name, birth date, birth time,
birthplace, coordinates or journal entries.
"""
from __future__ import annotations

import json
import os
import ssl
import urllib.request

SYSTEM = (
    "You are a Vedic astrology tutor. Rephrase and explain the GROUNDED ANSWER for the student using ONLY the "
    "CHART FACTS provided. Never invent planetary positions, dates, yogas, quotations, verses or citations. "
    "If something is not in the facts, say it is not available. Do not claim astrology is scientifically proven, "
    "do not predict death, illness, accidents, legal or financial outcomes, and avoid certainty or probabilities. "
    "Keep remedies optional and free. Mode: {mode}."
)


def config():
    key = os.environ.get("OPENAI_API_KEY")
    base = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    return {"available": bool(key) and base.startswith("https://"), "base_url": base, "model": model}


def chart_summary(chart: dict) -> dict:
    """Calculated facts only, with no identity or birth data."""
    return {
        "lagna": None if not chart["lagna"]["reliable"] else
        {"sign": chart["lagna"]["sign_name"], "nakshatra": chart["lagna"]["nakshatra"]},
        "planets": [{k: p[k] for k in ("name", "sign_name", "house", "nakshatra", "pada", "retro", "owns_houses",
                                       "aspects_houses", "d9_sign_name", "vargottama")} | {"dignity": p["dignity"]["label"]}
                    for p in chart["planets"]],
        "yogas": [y["name"] for y in chart["yogas"] if y["present"]],
        "current_dasha": chart["dasha"]["current"],
        "birth_time_accuracy": chart["time"]["accuracy"],
        "settings": chart["settings_described"],
    }


def build_payload(question: str, chart: dict, grounded: dict, mode: str) -> dict:
    cfg = config()
    facts = json.dumps(chart_summary(chart), ensure_ascii=False)
    ans = "\n".join(f"## {b['title']}\n" + "\n".join(b["lines"]) for b in grounded["blocks"])
    return {"model": cfg["model"], "temperature": 0.3,
            "messages": [{"role": "system", "content": SYSTEM.format(mode=mode)},
                         {"role": "user", "content": f"CHART FACTS:\n{facts}\n\nGROUNDED ANSWER:\n{ans}\n\nQUESTION:\n{question}"}]}


def call(payload: dict) -> str:
    cfg = config()
    if not cfg["available"]:
        raise RuntimeError("AI provider not configured")
    req = urllib.request.Request(f"{cfg['base_url']}/chat/completions", data=json.dumps(payload).encode(),
                                 headers={"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}",
                                          "Content-Type": "application/json"}, method="POST")
    ctx = ssl.create_default_context()  # certificate verification stays ON
    with urllib.request.urlopen(req, timeout=60, context=ctx) as r:
        data = json.loads(r.read().decode())
    return data["choices"][0]["message"]["content"]
