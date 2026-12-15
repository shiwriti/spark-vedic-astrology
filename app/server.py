"""Local Flask server: JSON API + static single-page app.

Security posture (personal, single-user app):
  * binds to 127.0.0.1 only; Host header must be localhost/127.0.0.1 (DNS-rebinding guard)
  * password login (app/auth.py) guards every data endpoint; signed HttpOnly SameSite=Strict session cookie
  * state-changing requests need the session-bound CSRF token and a same-origin Origin header
  * strict CSP, no inline scripts; frontend builds DOM with textContent only
  * all SQL parameterized (db.py); all inputs validated against allowlists/ranges
  * generic error messages to the client; details logged server-side without birth data
"""
from __future__ import annotations

import datetime as dt
import logging
import os
import re
import secrets
import sys
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from flask import Flask, abort, jsonify, request, send_from_directory, session

from . import ai_provider, geo
from .auth import Auth, check_strength, public_mode
from .db import DB
from .engine import ephemeris as E
from .engine import sensitivity as S
from .engine import transits as T
from .engine.chart import BirthData, compute_chart
from .engine.daily import daily_panchang
from .engine.constants import PLANETS, SIGNS
from .engine.timeutil import valid_tz
from .interpret import kb, rules, tutor
from .learn import engine as LE

ROOT = Path(__file__).resolve().parent.parent
log = logging.getLogger("jyotish")


class BadInput(ValueError):
    pass


# ------------------------------------------------------------------ helpers --

def _date(s, field="date"):
    try:
        return dt.date.fromisoformat(str(s))
    except (TypeError, ValueError):
        raise BadInput(f"Invalid {field}")


def _time(s):
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", str(s or "")):
        raise BadInput("Birth time must be HH:MM (24-hour)")
    return dt.time.fromisoformat(s)


def _float(v, lo, hi, field):
    try:
        f = float(v)
    except (TypeError, ValueError):
        raise BadInput(f"Invalid {field}")
    if not lo <= f <= hi:
        raise BadInput(f"{field} out of range")
    return f


def _text(v, maxlen, field, required=True):
    v = (v or "").strip() if isinstance(v, str) else ""
    if required and not v:
        raise BadInput(f"{field} is required")
    if len(v) > maxlen:
        raise BadInput(f"{field} is too long")
    return v


def validate_profile(d: dict) -> dict:
    if not isinstance(d, dict):
        raise BadInput("Invalid body")
    acc = d.get("time_accuracy")
    if acc not in ("exact", "approximate", "unknown"):
        raise BadInput("time_accuracy must be exact, approximate or unknown")
    tz = d.get("tz_name")
    if not isinstance(tz, str) or not valid_tz(tz):
        raise BadInput("Unknown time zone")
    out = {
        "name": _text(d.get("name"), 80, "Name"),
        "birth_date": _date(d.get("birth_date"), "birth date").isoformat(),
        "birth_time": None if acc == "unknown" else _time(d.get("birth_time")).strftime("%H:%M"),
        "time_accuracy": acc,
        "uncertainty_minutes": int(_float(d.get("uncertainty_minutes") or 0, 0, 720, "uncertainty")) if acc == "approximate" else 0,
        "place": _text(d.get("place"), 160, "Birthplace"),
        "lat": _float(d.get("lat"), -90, 90, "latitude"), "lon": _float(d.get("lon"), -180, 180, "longitude"),
        "tz_name": tz,
        "manual_offset": None if d.get("manual_offset") in (None, "") else _float(d.get("manual_offset"), -14, 14, "UTC offset"),
        "notes": _text(d.get("notes"), 2000, "Notes", required=False),
    }
    try:
        out["settings"] = E.Settings.from_dict(d.get("settings") or {}).to_dict()
    except ValueError as e:
        raise BadInput(str(e))
    if acc == "approximate" and out["uncertainty_minutes"] < 1:
        raise BadInput("Give an uncertainty window (minutes) for an approximate time")
    _birth(out).validate()
    return out


def _birth(p: dict) -> BirthData:
    return BirthData(date=dt.date.fromisoformat(p["birth_date"]),
                     time=dt.time.fromisoformat(p["birth_time"]) if p["birth_time"] else None,
                     time_accuracy=p["time_accuracy"], uncertainty_minutes=p["uncertainty_minutes"] or 0,
                     lat=p["lat"], lon=p["lon"], tz_name=p["tz_name"], manual_offset=p["manual_offset"])


def _when():
    d = request.args.get("date")
    if not d:
        return dt.datetime.utcnow().replace(microsecond=0)
    return dt.datetime.combine(_date(d), dt.time(12, 0))


def _lessons():
    from .learn.lessons_data import LESSONS
    return LESSONS


# ------------------------------------------------------------------ factory --

def create_app(db_path: str | None = None, testing: bool = False) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config["TESTING"] = testing
    app.config["MAX_CONTENT_LENGTH"] = 256 * 1024
    db = DB(db_path or os.environ.get("JYOTISH_DB", ROOT / "data" / "jyotish.sqlite3"))
    auth = Auth(db)
    app.secret_key = auth.secret_key()
    app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Strict",
                      SESSION_COOKIE_SECURE=public_mode(), SESSION_COOKIE_NAME="jyotish_session",
                      PERMANENT_SESSION_LIFETIME=dt.timedelta(days=14))
    app.db = db
    app.auth = auth
    OPEN_API = {"/api/meta", "/api/auth/status", "/api/auth/login", "/api/auth/setup", "/api/auth/logout"}

    def csrf_token():
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(32)
        return session["csrf"]

    def signed_in() -> bool:
        v = session.get("auth")
        return bool(v) and auth.has_password() and secrets.compare_digest(v, auth.version())

    def start_session(remember: bool):
        session.clear()  # new session on sign-in (prevents session fixation)
        session.permanent = bool(remember)
        session["auth"] = auth.version()
        return csrf_token()

    @lru_cache(maxsize=64)
    def chart_cached(key: tuple, when: str):
        p = dict(key[1])
        p["settings"] = dict(key[2])
        return compute_chart(_birth(p), E.Settings.from_dict(p["settings"]), dt.datetime.fromisoformat(when))

    @lru_cache(maxsize=32)
    def sens_cached(key: tuple):
        p = dict(key[1])
        p["settings"] = dict(key[2])
        return S.analyse(_birth(p), E.Settings.from_dict(p["settings"]))

    def profile_or_404(pid: int) -> dict:
        p = db.get_profile(pid)
        if not p:
            abort(404)
        return p

    def _key(p):
        core = tuple(sorted((k, p[k]) for k in ("birth_date", "birth_time", "time_accuracy", "uncertainty_minutes",
                                                  "lat", "lon", "tz_name", "manual_offset")))
        return (p["id"], core, tuple(sorted(p["settings"].items())))

    def chart_for(p, when):
        return chart_cached(_key(p), when.isoformat())

    def sens_for(p):
        return sens_cached(_key(p))

    def transit_rows(chart, when):
        s = E.Settings.from_dict(chart["settings"])
        tp = T.transit_positions(when, s)
        moon = next(x for x in chart["planets"] if x["name"] == "Moon")
        rows = T.overlay(tp, chart["lagna"]["sign"], moon["sign"], {x["name"]: x["lon"] for x in chart["planets"]}, s,
                         chart["lagna"]["reliable"])
        return rows, T.sade_sati(tp["Saturn"]["sign"], moon["sign"]), tp

    def default_ref(chart):
        r = request.args.get("ref")
        if r in ("lagna", "moon"):
            return r if (r == "moon" or chart["lagna"]["reliable"]) else "moon"
        return "lagna" if chart["lagna"]["reliable"] else "moon"

    # ---- security middleware
    @app.before_request
    def guard():
        host = (request.host or "").split(":")[0]
        if host not in ("127.0.0.1", "localhost") and not testing:
            abort(400)
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            origin = request.headers.get("Origin")
            if origin and not re.fullmatch(r"https?://(127\.0\.0\.1|localhost)(:\d+)?", origin):
                abort(403)
            if not secrets.compare_digest(request.headers.get("X-CSRF-Token", ""), session.get("csrf", "") or "\0"):
                abort(403)
        if request.path.startswith("/api/") and request.path not in OPEN_API and not signed_in():
            return jsonify(error="Please sign in."), 401

    @app.after_request
    def headers(resp):
        resp.headers["Content-Security-Policy"] = ("default-src 'self'; script-src 'self'; style-src 'self'; "
                                                   "img-src 'self' data:; connect-src 'self'; object-src 'none'; "
                                                   "base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "no-referrer"
        resp.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        resp.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
        if request.path.startswith("/api/"):
            resp.headers["Cache-Control"] = "no-store"
        return resp

    @app.errorhandler(BadInput)
    def bad_input(e):
        return jsonify(error=str(e)), 400

    @app.errorhandler(ValueError)
    def value_error(e):
        log.info("validation error: %s", type(e).__name__)
        return jsonify(error=str(e) if len(str(e)) < 200 else "Invalid input"), 400

    for code, msg in ((400, "Bad request"), (401, "Please sign in."), (403, "Forbidden"), (429, "Too many attempts"), (404, "Not found"), (405, "Method not allowed"),
                      (413, "Request too large")):
        app.register_error_handler(code, lambda e, m=msg, c=code: (jsonify(error=m), c))

    @app.errorhandler(Exception)
    def unexpected(e):
        log.exception("unhandled error on %s", request.path)
        return jsonify(error="Something went wrong. Please try again."), 500

    # ---- static
    @app.get("/")
    def index():
        return send_from_directory(ROOT / "static", "index.html")

    @app.get("/static/<path:path>")
    def static_files(path):
        return send_from_directory(ROOT / "static", path)

    # ---- meta
    @app.get("/api/meta")
    def meta():
        cfg = ai_provider.config()
        return jsonify(csrf=csrf_token(), options=E.OPTIONS, defaults=E.Settings().to_dict(),
                       engine={"version": E.ENGINE_VERSION, "ephemeris": E.ephemeris_source()},
                       themes={k: v["title"] for k, v in rules.THEMES.items()}, planets=PLANETS, signs=SIGNS,
                       ai={"available": cfg["available"], "model": cfg["model"] if cfg["available"] else None,
                           "base_url": cfg["base_url"] if cfg["available"] else None,
                           "consent": bool(db.get_setting("ai_consent", False))},
                       references=list(kb.references().values()))

    @app.post("/api/settings")
    def save_settings():
        d = request.get_json(silent=True) or {}
        if "ai_consent" in d:
            db.set_setting("ai_consent", bool(d["ai_consent"]))
        return jsonify(ok=True)

    # ---- geo
    @app.get("/api/geo")
    def geo_search():
        return jsonify(results=geo.search(_text(request.args.get("q"), 100, "query")))

    @app.get("/api/tz")
    def tz_lookup():
        lat = _float(request.args.get("lat"), -90, 90, "latitude")
        lon = _float(request.args.get("lon"), -180, 180, "longitude")
        return jsonify(tz=geo.timezone_at(lat, lon))

    # ---- daily panchang (place-based, not tied to a profile)
    @app.get("/api/panchang")
    def panchang_day():
        tz = request.args.get("tz", "")
        if not valid_tz(tz):
            raise BadInput("Unknown time zone")
        lat = _float(request.args.get("lat"), -66, 66, "latitude")
        lon = _float(request.args.get("lon"), -180, 180, "longitude")
        d = request.args.get("date")
        day = _date(d) if d else dt.datetime.now(ZoneInfo(tz)).date()
        if not dt.date(1800, 1, 2) <= day <= dt.date(2399, 12, 30):
            raise BadInput("date out of range")
        return jsonify(daily_panchang(day, lat, lon, tz, now_utc=dt.datetime.utcnow().replace(microsecond=0)))

    # ---- profiles
    @app.get("/api/profiles")
    def profiles():
        return jsonify(profiles=db.list_profiles())

    @app.post("/api/profiles")
    def create_profile():
        p = validate_profile(request.get_json(silent=True))
        return jsonify(id=db.save_profile(p)), 201

    @app.get("/api/profiles/<int:pid>")
    def get_profile(pid):
        return jsonify(profile_or_404(pid))

    @app.put("/api/profiles/<int:pid>")
    def update_profile(pid):
        profile_or_404(pid)
        db.save_profile(validate_profile(request.get_json(silent=True)), pid)
        return jsonify(id=pid)

    @app.delete("/api/profiles/<int:pid>")
    def delete_profile(pid):
        profile_or_404(pid)
        db.delete_profile(pid)
        return jsonify(ok=True)

    # ---- charts & calculations
    @app.get("/api/profiles/<int:pid>/chart")
    def chart(pid):
        when = _when()
        c = chart_for(profile_or_404(pid), when)
        rows, sade, _ = transit_rows(c, when)
        return jsonify(chart=c, transits={"date": when.strftime("%Y-%m-%d"), "rows": rows, "sade_sati": sade})

    @app.get("/api/profiles/<int:pid>/sensitivity")
    def sensitivity(pid):
        return jsonify(sens_for(profile_or_404(pid)))

    @app.get("/api/profiles/<int:pid>/transits")
    def transits(pid):
        when = _when()
        c = chart_for(profile_or_404(pid), when)
        rows, sade, tp = transit_rows(c, when)
        return jsonify(date=when.strftime("%Y-%m-%d"), rows=rows, sade_sati=sade,
                       bodies={p: v["sign"] for p, v in tp.items()},
                       method="Sidereal positions at 12:00 UTC on the selected date (current time if no date). "
                              "Classical gochara table counted from the natal Moon. Vedha is not applied.")

    @app.get("/api/profiles/<int:pid>/interpret")
    def interpret(pid):
        theme = request.args.get("theme", "personality")
        if theme not in rules.THEMES:
            raise BadInput("Unknown theme")
        when = _when()
        p = profile_or_404(pid)
        c = chart_for(p, when)
        sens = sens_for(p) if p["time_accuracy"] != "exact" else None
        return jsonify(rules.interpret(c, theme, default_ref(c), when, sens))

    @app.get("/api/profiles/<int:pid>/timeline")
    def timeline(pid):
        months = int(_float(request.args.get("months", 36), 1, 240, "months"))
        when = _when()
        c = chart_for(profile_or_404(pid), when)
        theme = request.args.get("theme")
        if theme is not None and theme not in rules.THEMES:
            raise BadInput("Unknown theme")
        include_pd = request.args.get("pd") == "1"
        return jsonify(rows=rules.timeline(c, default_ref(c), when, months, theme, include_pd), ref=default_ref(c),
                       note="Dates are calculated. Theme tags are traditional associations, not forecasts of events.")

    # ---- learning
    @app.get("/api/lessons")
    def lessons():
        prog = db.progress()
        return jsonify(lessons=[{k: l[k] for k in ("id", "level", "module", "title", "minutes")} | {"progress": prog.get(l["id"])}
                                for l in _lessons()])

    @app.get("/api/lessons/<lesson_id>")
    def lesson(lesson_id):
        l = next((x for x in _lessons() if x["id"] == lesson_id), None)
        if not l:
            abort(404)
        pid = request.args.get("profile", type=int)
        c = ctx = None
        if pid:
            when = _when()
            c = chart_for(profile_or_404(pid), when)
            rows, sade, _ = transit_rows(c, when)
            ctx = LE.build_context(c, rows, sade)
        return jsonify(LE.render_lesson(l, c, ctx))

    @app.post("/api/progress")
    def progress():
        d = request.get_json(silent=True) or {}
        lid = d.get("lesson_id")
        if not any(x["id"] == lid for x in _lessons()):
            raise BadInput("Unknown lesson")
        score = d.get("score")
        total = d.get("total")
        db.set_progress(lid, int(score) if isinstance(score, int) else None, int(total) if isinstance(total, int) else None)
        return jsonify(ok=True)

    @app.get("/api/glossary")
    def glossary():
        return jsonify(results=kb.search_glossary(request.args.get("q", "")[:80], limit=500))

    @app.get("/api/explain")
    def explain():
        kind = request.args.get("kind", "")
        key = request.args.get("key", "")[:60]
        if kind not in ("planet", "sign", "house", "nakshatra", "term"):
            raise BadInput("Unknown kind")
        r = kb.explain(kind, key)
        if not r:
            abort(404)
        return jsonify(r)

    @app.get("/api/flashcards")
    def flashcards():
        state = db.cards()
        today = dt.date.today().isoformat()
        cards = [c | {"box": state.get(c["id"], {}).get("box", 1), "due": state.get(c["id"], {}).get("due", today)}
                 for c in kb.flashcards()]
        deck = request.args.get("deck")
        if deck:
            cards = [c for c in cards if c["deck"] == deck]
        return jsonify(cards=cards, decks=sorted({c["deck"] for c in kb.flashcards()}), today=today)

    @app.post("/api/flashcards/review")
    def review():
        d = request.get_json(silent=True) or {}
        cid = d.get("card_id")
        if not any(c["id"] == cid for c in kb.flashcards()):
            raise BadInput("Unknown card")
        return jsonify(db.review_card(cid, bool(d.get("correct"))))

    @app.get("/api/profiles/<int:pid>/practice")
    def practice(pid):
        c = chart_for(profile_or_404(pid), _when())
        seed = request.args.get("seed", type=int)
        return jsonify(LE.practice_prompt(c, seed))

    @app.post("/api/profiles/<int:pid>/practice")
    def practice_check(pid):
        d = request.get_json(silent=True) or {}
        house = int(_float(d.get("house"), 1, 12, "house"))
        c = chart_for(profile_or_404(pid), _when())
        return jsonify(LE.practice_feedback(c, house, _text(d.get("answer"), 4000, "Answer")))

    # ---- tutor
    @app.post("/api/profiles/<int:pid>/tutor")
    def ask(pid):
        d = request.get_json(silent=True) or {}
        q = _text(d.get("question"), 1000, "Question")
        mode = d.get("mode") if d.get("mode") in ("beginner", "advanced") else "beginner"
        when = _when()
        p = profile_or_404(pid)
        c = chart_for(p, when)
        rows, _, _ = transit_rows(c, when)
        sens = sens_for(p) if p["time_accuracy"] != "exact" else None
        prog = db.progress()
        nxt = [l for l in _lessons() if l["id"] not in prog]
        ref = d.get("ref") if d.get("ref") in ("lagna", "moon") else ("lagna" if c["lagna"]["reliable"] else "moon")
        if not c["lagna"]["reliable"]:
            ref = "moon"
        grounded = tutor.answer(q, c, mode, ref, when, rows, sens, nxt)
        action = d.get("ai")  # None | "preview" | "send"
        if action in ("preview", "send"):
            cfg = ai_provider.config()
            payload = ai_provider.build_payload(q, c, grounded, mode)
            grounded["ai_preview"] = {"endpoint": f"{cfg['base_url']}/chat/completions", "payload": payload}
            if action == "send":
                if not (cfg["available"] and db.get_setting("ai_consent", False)):
                    raise BadInput("AI is not enabled. Set OPENAI_API_KEY and turn on consent in Settings.")
                try:
                    grounded["ai_text"] = ai_provider.call(payload)
                except Exception:
                    log.warning("AI provider call failed")
                    grounded["ai_error"] = "The AI provider could not be reached, so only the grounded answer is shown."
        return jsonify(grounded)

    # ---- auth
    def _pw_body():
        d = request.get_json(silent=True) or {}
        return d, d.get("password") if isinstance(d.get("password"), str) else ""

    @app.get("/api/auth/status")
    def auth_status():
        return jsonify(authenticated=signed_in(), setup_needed=not auth.has_password(),
                       setup_allowed=not auth.has_password() and not public_mode())

    @app.post("/api/auth/setup")
    def auth_setup():
        if auth.has_password() or public_mode():
            abort(403)
        d, pw = _pw_body()
        err = check_strength(pw)
        if err:
            raise BadInput(err)
        auth.set_password(pw)
        log.info("password set via first-run setup")
        return jsonify(ok=True, csrf=start_session(d.get("remember") is True))

    @app.post("/api/auth/login")
    def auth_login():
        client = request.remote_addr or "?"
        if auth.locked(client):
            return jsonify(error="Too many failed attempts. Try again in 15 minutes."), 429
        d, pw = _pw_body()
        if not pw or len(pw) > 256 or not auth.check(pw):
            auth.fail(client)
            log.warning("failed sign-in attempt")
            return jsonify(error="Incorrect password."), 401
        auth.clear(client)
        return jsonify(ok=True, csrf=start_session(d.get("remember") is True))

    @app.post("/api/auth/logout")
    def auth_logout():
        session.clear()
        return jsonify(ok=True, csrf=csrf_token())

    @app.post("/api/auth/password")
    def auth_change():
        d = request.get_json(silent=True) or {}
        cur, new = d.get("current"), d.get("new")
        if not isinstance(cur, str) or not auth.check(cur):
            raise BadInput("Current password is incorrect.")
        err = check_strength(new)
        if err:
            raise BadInput(err)
        auth.set_password(new)  # rotates the credential version: other sessions are signed out
        return jsonify(ok=True, csrf=start_session(session.permanent))

    # ---- journal
    @app.get("/api/profiles/<int:pid>/journal")
    def journal(pid):
        profile_or_404(pid)
        return jsonify(entries=db.list_entries(pid))

    @app.post("/api/profiles/<int:pid>/journal")
    def add_journal(pid):
        p = profile_or_404(pid)
        d = request.get_json(silent=True) or {}
        e = {"title": _text(d.get("title"), 160, "Title"), "prediction": _text(d.get("prediction"), 8000, "Prediction"),
             "basis": _text(d.get("basis"), 4000, "Basis", required=False),
             "source": d.get("source") if d.get("source") in ("me", "app-rules", "ai") else "me",
             "window_start": _date(d["window_start"]).isoformat() if d.get("window_start") else None,
             "window_end": _date(d["window_end"]).isoformat() if d.get("window_end") else None}
        c = chart_for(p, _when())
        e["chart_snapshot"] = {"engine": c["engine"], "settings": c["settings"], "dasha_current": c["dasha"]["current"],
                               "as_of": c["dasha"]["as_of"]}
        return jsonify(id=db.add_entry(pid, e)), 201

    @app.post("/api/journal/<int:jid>/outcomes")
    def add_outcome(jid):
        if db.entry_profile(jid) is None:
            abort(404)
        d = request.get_json(silent=True) or {}
        v = d.get("verdict")
        if v not in ("match", "partial", "miss", "ambiguous", "too-early"):
            raise BadInput("Unknown verdict")
        return jsonify(id=db.add_outcome(jid, v, _text(d.get("note"), 4000, "Note", required=False))), 201

    @app.delete("/api/journal/<int:jid>")
    def delete_journal(jid):
        if db.entry_profile(jid) is None:
            abort(404)
        db.delete_entry(jid)
        return jsonify(ok=True)

    # ---- privacy
    @app.get("/api/export")
    def export():
        resp = jsonify(db.export_all())
        resp.headers["Content-Disposition"] = "attachment; filename=jyotish-export.json"
        return resp

    @app.post("/api/delete-all")
    def delete_all():
        if (request.get_json(silent=True) or {}).get("confirm") != "DELETE":
            raise BadInput('Type DELETE to confirm')
        db.delete_all()
        chart_cached.cache_clear()
        sens_cached.cache_clear()
        return jsonify(ok=True)

    return app


def set_password_cli():
    import getpass
    a = Auth(DB(os.environ.get("JYOTISH_DB", ROOT / "data" / "jyotish.sqlite3")))
    pw = getpass.getpass("New password: ")
    err = check_strength(pw)
    if err:
        sys.exit(err)
    if getpass.getpass("Repeat password: ") != pw:
        sys.exit("Passwords do not match.")
    a.set_password(pw)
    print("Password set. All existing sessions are signed out.")


def main():
    if sys.argv[1:] == ["set-password"]:
        return set_password_cli()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    port = int(os.environ.get("PORT", "5057"))
    app = create_app()
    print(f"Vedic Jyotish app running at http://127.0.0.1:{port}")
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)


if __name__ == "__main__":
    main()
