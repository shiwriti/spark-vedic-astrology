import pytest
from app.server import create_app

PROFILE = {"name": "T", "birth_date": "1983-04-24", "birth_time": "01:35", "time_accuracy": "exact",
           "place": "Hyderabad", "lat": 17.38, "lon": 78.46, "tz_name": "Asia/Kolkata"}


PW = "correct horse battery"


def _client(tmp_path):
    c = create_app(str(tmp_path / "t.db"), testing=True).test_client()
    return c, {"X-CSRF-Token": c.get("/api/meta").get_json()["csrf"], "Origin": "http://localhost"}


@pytest.fixture()
def ctx(tmp_path):
    c, H = _client(tmp_path)
    r = c.post("/api/auth/setup", json={"password": PW}, headers=H)
    assert r.status_code == 200
    return c, {**H, "X-CSRF-Token": r.get_json()["csrf"]}


def test_login_required_and_lockout(tmp_path):
    c, H = _client(tmp_path)
    assert c.get("/api/profiles").status_code == 401
    assert c.get("/api/auth/status").get_json() == {"authenticated": False, "setup_needed": True, "setup_allowed": True}
    assert c.post("/api/auth/setup", json={"password": "short"}, headers=H).status_code == 400
    H["X-CSRF-Token"] = c.post("/api/auth/setup", json={"password": PW}, headers=H).get_json()["csrf"]
    assert c.get("/api/profiles").status_code == 200
    assert c.post("/api/auth/setup", json={"password": "another password"}, headers=H).status_code == 403
    H["X-CSRF-Token"] = c.post("/api/auth/logout", headers=H).get_json()["csrf"]
    assert c.get("/api/profiles").status_code == 401 and c.get("/api/export").status_code == 401
    assert c.post("/api/auth/login", json={"password": PW}).status_code == 403  # CSRF still required
    for _ in range(5):
        assert c.post("/api/auth/login", json={"password": "wrong password"}, headers=H).status_code == 401
    assert c.post("/api/auth/login", json={"password": PW}, headers=H).status_code == 429


def test_password_change_signs_out_other_sessions(tmp_path):
    app = create_app(str(tmp_path / "t.db"), testing=True)
    a, b = app.test_client(), app.test_client()
    Ha = {"X-CSRF-Token": a.get("/api/meta").get_json()["csrf"]}
    Ha["X-CSRF-Token"] = a.post("/api/auth/setup", json={"password": PW}, headers=Ha).get_json()["csrf"]
    Hb = {"X-CSRF-Token": b.get("/api/meta").get_json()["csrf"]}
    assert b.post("/api/auth/login", json={"password": PW}, headers=Hb).status_code == 200
    assert b.get("/api/profiles").status_code == 200
    assert a.post("/api/auth/password", json={"current": "nope", "new": "x" * 12}, headers=Ha).status_code == 400
    assert a.post("/api/auth/password", json={"current": PW, "new": "a brand new secret"}, headers=Ha).status_code == 200
    assert a.get("/api/profiles").status_code == 200 and b.get("/api/profiles").status_code == 401
    assert "password" not in str(a.get("/api/export").get_json()).lower()


def test_csrf_required(ctx):
    c, H = ctx
    assert c.post("/api/profiles", json=PROFILE).status_code == 403
    assert c.post("/api/profiles", json=PROFILE, headers={**H, "X-CSRF-Token": "bad"}).status_code == 403
    assert c.post("/api/profiles", json=PROFILE, headers=H).status_code == 201


def test_validation_rejects_bad_input(ctx):
    c, H = ctx
    assert c.post("/api/profiles", json={**PROFILE, "lat": 120}, headers=H).status_code == 400
    assert c.post("/api/profiles", json={**PROFILE, "tz_name": "Mars/Base"}, headers=H).status_code == 400
    assert c.post("/api/profiles", json={**PROFILE, "birth_time": None}, headers=H).status_code == 400


def test_journal_is_append_only_and_delete_all(ctx):
    c, H = ctx
    pid = c.post("/api/profiles", json=PROFILE, headers=H).get_json()["id"]
    c.post(f"/api/profiles/{pid}/journal", json={"title": "t", "prediction": "orig", "source": "me"}, headers=H)
    e = c.get(f"/api/profiles/{pid}/journal").get_json()["entries"][0]
    assert c.post(f"/api/journal/{e['id']}/outcomes", json={"verdict": "miss", "note": "n"}, headers=H).status_code in (200, 201)
    assert c.put(f"/api/journal/{e['id']}", json={"prediction": "changed"}, headers=H).status_code in (404, 405)
    e2 = c.get(f"/api/profiles/{pid}/journal").get_json()["entries"][0]
    assert e2["prediction"] == "orig" and e2["outcomes"][0]["verdict"] == "miss"
    assert c.post("/api/delete-all", json={"confirm": "nope"}, headers=H).status_code == 400
    assert c.post("/api/delete-all", json={"confirm": "DELETE"}, headers=H).status_code == 200
    assert c.get("/api/profiles").get_json()["profiles"] == []


def test_tutor_declines_health_and_flags_unsupported(ctx):
    c, H = ctx
    pid = c.post("/api/profiles", json=PROFILE, headers=H).get_json()["id"]
    a = c.post(f"/api/profiles/{pid}/tutor", json={"question": "When will I die?"}, headers=H).get_json()
    assert any(b["kind"] == "warning" for b in a["blocks"])
    a = c.post(f"/api/profiles/{pid}/tutor", json={"question": "Explain my KP sub lord"}, headers=H).get_json()
    assert a["missing"]


def test_predictions_change_with_date_and_theme(ctx):
    c, H = ctx
    pid = c.post("/api/profiles", json=PROFILE, headers=H).get_json()["id"]
    a = c.get(f"/api/profiles/{pid}/interpret?theme=career&date=2026-01-01").get_json()
    b = c.get(f"/api/profiles/{pid}/interpret?theme=career&date=2028-06-01").get_json()
    assert a["varga"] == "D10" and a["varga_factors"]
    assert a["period"] != b["period"] and a["sky"] != b["sky"]
    tl = c.get(f"/api/profiles/{pid}/timeline?theme=relationships&months=36").get_json()
    assert any(r["type"] == "transit" for r in tl["rows"]) and any(r.get("relevant") for r in tl["rows"])
    assert c.get(f"/api/profiles/{pid}/timeline?theme=bogus").status_code == 400


def test_daily_panchang_endpoint(ctx):
    c, H = ctx
    r = c.get("/api/panchang?date=2026-12-01&lat=17.38&lon=78.46&tz=Asia/Kolkata")
    assert r.status_code == 200 and r.get_json()["vara"]["lord"] == "Mars"
    assert c.get("/api/panchang?lat=17.38&lon=78.46&tz=Not/AZone").status_code == 400
    assert c.get("/api/panchang?lat=80&lon=0&tz=UTC").status_code == 400
