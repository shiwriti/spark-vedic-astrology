# Spark Vedic Astrology — a personal Vedic astrology learning app

A local web app that calculates Vedic charts deterministically (Swiss Ephemeris, Lahiri by default),
explains every result, and teaches Jyotish using your own chart.

## Run
```sh
./run.sh            # then open http://127.0.0.1:5057
.venv/bin/python -m pytest -q   # validation + engine + API tests
```
Everything runs offline; the app does not send data to any AI provider.

### Login
The first visit asks you to create a password (10+ characters). Change it under **Privacy & data**.
Forgot it? Run `./run.sh set-password` on the machine running the app. This also signs out every session.
- Passwords are hashed with scrypt. Sign-in locks for 15 minutes after 5 failed attempts.
- Sessions use an HttpOnly, SameSite=Strict cookie. "Keep me signed in" lasts 14 days; otherwise the session ends when the browser closes.
- `JYOTISH_SECRET_KEY` (optional) sets the session-signing key. If you don't set it, a random key is generated and kept in the local DB.
- `JYOTISH_PUBLIC=1` (for hosting) sets Secure cookies and turns off password creation in the browser. Set the password with the CLI instead.
- Export and delete-all never include or remove the password.

## What's in the MVP
- **Profiles** — multiple people; offline place search; historical time zones (IANA) with DST/nonexistent-time
  warnings and a manual-offset override; birth time marked exact / approximate (± window) / unknown.
  Unknown times are never invented — the ascendant, houses and lordships are marked unreliable and readings use the Moon chart.
- **Charts** — D1, D9, Moon chart, Sun chart, Bhava Chalit; North and South Indian layouts; transit overlay for any date.
  Planet degrees, signs, houses, nakshatra/pada, retrograde, combustion, dignity, aspects, lordships, vargottama; yogas
  (present and checked-absent); birth panchanga; Vimshottari MD/AD/PD; birth-time sensitivity scan. Tap anything to learn about it.
- **Panchang** — daily almanac for any place and date: tithi, nakshatra, yoga, karana and Moon sign with end times,
  sunrise/sunset/moonrise, Rahu Kaal, Yamaganda, Gulika, Abhijit and Brahma muhurta, day/night Choghadiya and Hora,
  with the current period highlighted. A summary card sits on the Dashboard. Spot-checked against DrikPanchang.
- **Predictions** — six life themes, each split into natal → dasha → transit layers and a combined reading.
  Every factor is labelled *fact* (calculated), *rule* (traditional interpretive rule) or *synthesis*, with its basis and
  a chart highlight. 36-month timeline of dasha changes and slow-planet ingresses.
- **Learn** — 17 lessons (beginner → advanced), worked examples, quizzes, chart-specific quizzes,
  "Teach me using my chart" step-throughs, Leitner flashcards (153 cards), glossary (100 terms), practice mode with guided feedback.
- **Journal** — predictions are immutable (DB triggers); outcomes are appended: match / partial / miss / ambiguous / too early.
- **Privacy** — password login, local SQLite (mode 0600), server bound to 127.0.0.1, CSRF + Host checks, strict CSP, JSON export, delete-all.

See [docs/METHODS.md](docs/METHODS.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

## Important
Astrology is a traditional interpretive system, not an established science. The app gives no guarantees,
probability scores, or predictions about death or serious illness, and is not a substitute for medical, legal or financial advice.

## Licences
- Swiss Ephemeris © Astrodienst AG and pyswisseph — **AGPL-3.0** (fine for personal use; distributing a networked
  version requires releasing source or buying a Swiss Ephemeris professional licence).
- GeoNames data (via geonamescache, MIT) — CC BY 4.0. timezonefinder — MIT. Flask — BSD-3-Clause.
