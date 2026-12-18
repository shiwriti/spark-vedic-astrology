# Spark Vedic Astrology — a personal Vedic astrology learning app

A web app that calculates Vedic charts deterministically (Swiss Ephemeris, Lahiri by default),
explains every result, and teaches Jyotish using your own chart.

## How it's built
- **`web/`** — static site. All calculations run **in the browser**: Swiss Ephemeris compiled to WebAssembly
  (`web/static/vendor/swisseph`) plus a JS port of the engine (`web/static/js/local`). Birth data is never sent anywhere for calculation.
- **`functions/api/`** — Cloudflare Pages Functions: username and password accounts, each with its own profiles, journal,
  lesson progress and flashcards, stored in **Cloudflare D1** (SQLite). Schema in `migrations/`.
- **`app/`** — the original Python/Flask engine. It is the reference implementation: `tests-js/` checks the browser
  engine against golden outputs generated from it (`.venv/bin/python scripts/make_golden.py`).

Hosting on Cloudflare's free plan is enough for personal use.

## Run locally
Requires Node 20+.
```sh
npm install
npm run db:migrate:local
npm run set-password:local      # creates the first (admin) account: asks for a username and password
npm run dev                     # http://localhost:8788
npm test                        # browser-engine parity tests
.venv/bin/python -m pytest -q   # reference engine tests
```

## Deploy (GitHub → Cloudflare Pages, auto-deploy on push)
One-time setup:
1. Push this folder to a GitHub repo (`gh repo create spark-vedic-astrology --public --source . --push`).
2. Create a free Cloudflare account, then from this folder:
   ```sh
   npx wrangler login
   npx wrangler d1 create spark-vedic-db      # copy the database_id into wrangler.toml, commit & push
   npm run db:migrate:remote
   npm run set-password:remote
   ```
3. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → choose the repo.
   Framework preset *None*, build command *(empty)*, output directory `web`. Save and deploy.
   (The D1 binding `DB` comes from `wrangler.toml`; if it is missing, add it under Settings → Bindings.)

After that, **every `git push` to `main` redeploys automatically**; other branches get preview URLs.
If you add a file in `migrations/`, run `npm run db:migrate:remote` before pushing.

### Accounts, login & security
- Each account has its own profiles, journal, lesson progress and flashcards. The server scopes every query to the
  signed-in account, so one account can't read or change another's data.
- Admins can open **View (read-only)** on any other account under **Accounts**. A banner shows whose data is on
  screen, and the server only allows reads (profiles, journal, lessons, flashcards) in that view. Views are not logged.
- Admins add accounts, reset their passwords and delete them under **Accounts** in the top menu. There is no public sign-up.
- From the command line: `npm run set-password:remote -- --user=NAME` creates the account or resets its password
  (add `--admin` to make it an admin). The very first account is always an admin.
- Your password never leaves the browser: it is stretched with scrypt (N=2^15) locally and the server stores only
  SHA-256 of the result (the free plan allows ~10 ms CPU per request, too little for server-side scrypt).
- Sign-in locks for 15 minutes after 5 failures per IP. Sessions: random token in a `__Host-` HttpOnly, Secure,
  SameSite=Strict cookie ("keep me signed in" = 14 days, otherwise 12 hours). Writes need a CSRF token and same-origin `Origin`.
- Forgot a password? An admin can reset it under **Accounts**. If the admin forgets theirs, run
  `npm run set-password:remote -- --user=NAME`. Either way that account's sessions are signed out. Change your own under **Privacy & password**.
- Export / import (JSON, including exports from the old desktop version) and delete-all are under **Privacy & password**.

## What's in the MVP
- **Profiles** — multiple people; offline place search; historical time zones (IANA) with DST/nonexistent-time
  warnings and a manual-offset override; birth time marked exact / approximate (± window) / unknown.
  Unknown times are never invented — the ascendant, houses and lordships are marked unreliable and readings use the Moon chart.
- **Charts** — D1, D9, Moon chart, Sun chart, Bhava Chalit; North and South Indian layouts; transit overlay for any date.
  Planet degrees, signs, houses, nakshatra/pada, retrograde, combustion, dignity, aspects, lordships, vargottama; yogas
  (present and checked-absent); birth panchanga; Vimshottari MD/AD/PD; birth-time sensitivity scan. Tap anything to learn about it.
- **Simple / Detailed readings**: the Charts reading and River of Life default to everyday language. Detailed shows the houses, lords, bindus and weights behind each line. The choice is remembered.
- **Panchang** — daily almanac for any place and date: tithi, nakshatra, yoga, karana and Moon sign with end times,
  sunrise/sunset/moonrise, Rahu Kaal, Yamaganda, Gulika, Abhijit and Brahma muhurta, day/night Choghadiya and Hora,
  with the current period highlighted. A summary card sits on the Dashboard. Spot-checked against DrikPanchang.
- **Kundali matching**: Ashtakoota Guna Milan (36 points) between a female profile (bride) and a male profile (groom), both chosen by you, with each koota's values and
  reasoning, dosha exceptions shown as notes only, Mangal dosha from Lagna, Moon and Venus, and a warning when an
  uncertain birth time could move the Moon into another nakshatra. Tests cover hand-checked pairs.
- **Predictions** — six life themes, each split into natal → dasha → transit layers and a combined reading.
  Every factor is labelled *fact* (calculated), *rule* (traditional interpretive rule) or *synthesis*, with its basis and
  a chart highlight. 36-month timeline of dasha changes and slow-planet ingresses.
- **Learn** — 17 lessons (beginner → advanced), worked examples, quizzes, chart-specific quizzes,
  "Teach me using my chart" step-throughs, Leitner flashcards (153 cards), glossary (100 terms), practice mode with guided feedback.
- **Journal** — predictions are immutable (DB triggers); outcomes are appended: match / partial / miss / ambiguous / too early.
- **Talk to an Astrologer**: a chat bubble on every page after sign-in. Each user is given one of ten astrologer
  personas at random (kept in localStorage). Opening the chat shows a 5 to 30 second "connecting" wait once per
  browser tab, and each reply arrives after a short typing pause (4 to 18 seconds, longer for longer answers).
  Answers come from the selected profile's calculated chart and the knowledge base using fixed rules
  (`web/static/js/local/interpret/tutor.js`, ported from `app/interpret/tutor.py`), and nothing leaves the browser.
  The panel footer says it is an automated chart guide, and if someone asks whether they're talking to a real person
  the persona says no. It declines death, illness, legal and investment questions and says plainly when a technique
  (KP, Jaimini, Shadbala, other dashas, prashna, muhurta) is outside its scope. Simple and Detailed modes. Chats are
  kept in memory only. Each user gets 100 questions a day, counted in localStorage, so this is a soft limit.
- **Privacy** — password login, browser-side calculation, D1 storage, CSRF + Origin checks, strict CSP, JSON export/import, delete-all.

See [docs/METHODS.md](docs/METHODS.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

### Lal Kitab (separate school)

The Lal Kitab page (`#/lalkitab`) uses its own deterministic engine, `web/static/js/local/engine/lal_kitab.js`, and is kept apart from the Parashari readings. It covers:

- A fixed-sign chart (house 1 = Aries ... house 12 = Pisces). Each planet keeps its whole-sign house from the D1 lagna.
- Permanent (pucca) houses, exaltation and debilitation, Lal Kitab friendships, one-way house aspects, sleeping planets and houses, colliding and supporting pairs.
- Special charts (religious, blind, half-blind, tender), karmic debts (rin) and the 35-year cycle of ruling planets.
- About 1,280 placement and combination rules from the planet chapters (`lal_kitab_combos_*.js`), written in a small condition language (`lal_kitab_cond.js`). Each rule shows the condition that triggered it.
- All nine debts, including father's (pitru) and self debt, artificial planets (masnui), settled planets (kayam), sacrificial planets, birth day and hour planets, relatives and symbolic signs per planet, ages when planets wake, house and weak-planet remedies, and the book's core principles.

- Year by year (Varshphal): a slider for years 1 to 100 of life moves each planet to its annual house using the fixed table in `lal_kitab_varsh.js`. The table comes from two independent transcriptions of different editions (Ankana, from the 1952 Lal Kitab, and vedic-engine, from the Arun Sanhita edition). They agree on 1,196 of 1,200 cells. The 4 disputed cells (years 72 and 86) are settled by the table's own structure, where each column runs through all 12 houses once per 12-year block. The book prints only years 1 to 100, so the slider stops there. Year N runs from birthday N-1 to birthday N. The year is read with the normal Lal Kitab rules plus 98 annual-chart rules (`lal_kitab_varsh_rules.js`).
- 15 rules that depend on the planet's real sidereal sign (`lal_kitab_sign_rules.js`) and 12 rules that differ for women and men (`lal_kitab_gender_rules.js`). Both apply to the birth chart only, and gender rules need the profile's gender.

Not encoded: the longevity chapter, and the book's rules on death, fertility and pregnancy, and demeaning gender rules, which are left out on purpose. The book's four-month split of the year is garbled in the source, so it is shown only as a principle. Where the book says one planet "aspects" or is "strong", the rules use house placements as an approximation.

Two conventions are fixed and listed on the page: Rahu is exalted in Gemini and Ketu in Sagittarius, and house 9 is woken by Jupiter. Placement notes in `lal_kitab_notes.js` are short paraphrases in our own words. They leave out lifespan, death and illness claims, and only include gentle, low-cost remedies, which are optional. The reference book is not stored in this repo (`/private/` is gitignored).

## Hindi
The "अ हिंदी" / "A English" item in the account menu switches the interface to Hindi. The choice is saved in the browser. The Hindi text is written in plain, natural Hindi rather than word-for-word transliteration, and it uses the usual Jyotish terms (भाव, दशा, गोचर, नवांश).

- `web/static/js/i18n.js` translates text on the page after it renders. Numbers, dates, planet and sign names inside a sentence become `{0}` slots, so one entry covers every chart. Long passages are matched one sentence at a time.
- `web/static/i18n/hi.js` is the dictionary, about 3,300 entries. It is loaded only when Hindi is on.
- The Panchang and Navagraha banners have Hindi versions (`img/scenes/*.hi.svg`).
- These stay in English: lessons, the glossary, Lal Kitab rule texts, anything you type (journal, tutor questions) and profile names.
- A sentence the dictionary hasn't seen appears in English. `I18N.misses()` in the browser console lists them. The tutor's replies follow English keywords, so questions typed in Hindi may not be understood.

## Important
Astrology is a traditional interpretive system, not an established science. The app gives no guarantees,
probability scores, or predictions about death or serious illness, and is not a substitute for medical, legal or financial advice.

## Licences
- This project: **AGPL-3.0-or-later** (required by Swiss Ephemeris; the public repo satisfies the source-availability terms).
- Swiss Ephemeris © Astrodienst AG, via swisseph-wasm / pyswisseph — AGPL-3.0.
- GeoNames data — CC BY 4.0. tz-lookup — CC0. @noble/hashes — MIT. Flask (reference engine) — BSD-3-Clause.
