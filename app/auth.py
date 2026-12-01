"""Single-user password login.

* Password hashed with scrypt (N=2^15, r=8, p=1, 16-byte random salt); compared in constant time.
* Session = Flask signed cookie (HttpOnly, SameSite=Strict, Secure when served over HTTPS) carrying a
  credential version, so changing the password signs out every other session.
* The session signing key is random, stored in the local DB (or JYOTISH_SECRET_KEY), never in source.
* Failed logins are rate-limited per client address.
* First-run password setup from the browser is allowed only in local mode (JYOTISH_PUBLIC unset);
  a hosted deployment must set the password on the server with `./run.sh set-password`.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
import threading
import time

MIN_LEN, MAX_LEN = 10, 256
_N, _R, _P = 2 ** 15, 8, 1
MAX_FAILS, WINDOW_S = 5, 15 * 60


def hash_password(pw: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(pw.encode(), salt=salt, n=_N, r=_R, p=_P, maxmem=64 * 1024 * 1024, dklen=32)
    b = lambda x: base64.b64encode(x).decode()
    return f"scrypt${_N}${_R}${_P}${b(salt)}${b(dk)}"


def verify_password(pw: str, stored: str | None) -> bool:
    try:
        algo, n, r, p, salt, dk = (stored or "").split("$")
        if algo != "scrypt":
            return False
        cand = hashlib.scrypt(pw.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p),
                              maxmem=64 * 1024 * 1024, dklen=32)
        return hmac.compare_digest(cand, base64.b64decode(dk))
    except (ValueError, TypeError):
        return False


def check_strength(pw) -> str | None:
    if not isinstance(pw, str) or len(pw) < MIN_LEN:
        return f"Use at least {MIN_LEN} characters."
    if len(pw) > MAX_LEN:
        return "Password is too long."
    return None


def public_mode() -> bool:
    return bool(os.environ.get("JYOTISH_PUBLIC"))


class Auth:
    def __init__(self, db):
        self.db = db
        self._fails: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    # ---- secrets
    def secret_key(self) -> str:
        env = os.environ.get("JYOTISH_SECRET_KEY")
        if env:
            return env
        k = self.db.get_auth("secret_key")
        if not k:
            k = secrets.token_urlsafe(48)
            self.db.set_auth("secret_key", k)
        return k

    def has_password(self) -> bool:
        return bool(self.db.get_auth("password_hash"))

    def version(self) -> str:
        return self.db.get_auth("cred_version") or ""

    def set_password(self, pw: str):
        self.db.set_auth("password_hash", hash_password(pw))
        self.db.set_auth("cred_version", secrets.token_urlsafe(12))

    def check(self, pw: str) -> bool:
        return verify_password(pw, self.db.get_auth("password_hash"))

    # ---- rate limiting
    def locked(self, client: str) -> bool:
        now = time.monotonic()
        with self._lock:
            f = [t for t in self._fails.get(client, []) if now - t < WINDOW_S]
            self._fails[client] = f
            return len(f) >= MAX_FAILS

    def fail(self, client: str):
        with self._lock:
            self._fails.setdefault(client, []).append(time.monotonic())

    def clear(self, client: str):
        with self._lock:
            self._fails.pop(client, None)
