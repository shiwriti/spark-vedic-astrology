# Methods & conventions

All values come from the deterministic engine in `app/engine/`. No AI model produces positions, charts, dashas or dates.

| Area | Method |
|---|---|
| Ephemeris | Swiss Ephemeris files (`ephe/`, DE431-based, 1800–2399 CE) |
| Zodiac | Sidereal; ayanamsha per profile: Lahiri (default), Raman, Krishnamurti, Fagan-Bradley, True Chitra, Yukteshwar |
| Nodes | Mean (default) or true; Ketu = Rahu + 180° |
| Ascendant | `houses_ex` sidereal ascendant |
| Rashi houses | Whole-sign from the ascendant (Moon/Sun charts use the Moon/Sun sign as the 1st) |
| Bhava Chalit | Sripati (default: Porphyry trisection, cusps at sandhi) or equal bhavas with the ascendant as mid-point of the 1st |
| D9 Navamsa | Parashari: 3°20′ parts; movable signs from themselves, fixed from the 9th, dual from the 5th |
| Nakshatra | 13°20′ spans; padas of 3°20′ |
| Retrograde | Negative longitudinal speed; nodes are always shown as nodal motion |
| Combustion | Moon 12°, Mars 17°, Mercury 14° (12° retro), Jupiter 11°, Venus 10° (8° retro), Saturn 15° |
| Dignity | Moolatrikona, exaltation, own, debilitation, then compound (natural + temporary) relationship |
| Aspects | 7th for all; Mars 4/8, Jupiter 5/9, Saturn 3/10; Rahu/Ketu configurable (none, 7th, or 5/7/9) |
| Yogas | Rule list in `app/engine/analysis.py`; each records its conditions, convention and references |
| Panchanga | Tithi (Moon−Sun)/12°, karana 6°, yoga (Sun+Moon)/13°20′, nakshatra, vara; sunrise upper limb with refraction |
| Vimshottari | Balance from Moon's nakshatra fraction; 120-year cycle; MD › AD › PD; year length 365.25 (default), 365.2422 or 360 days |
| Transits | Sidereal positions for the chosen date; houses from Moon and Lagna; classical gochara table (no vedha); natal planets in the same sign (with orb) |
| Ashtakavarga | Parashari tables (BPHS). Bhinnashtakavarga for the seven planets from the natal signs of the seven planets and the Lagna; Sarvashtakavarga is their sum (always 337). No shodhana reductions or Kakshya. Rahu and Ketu have no BAV, so only SAV is read for them. With an unknown birth time the Lagna row is uncertain, so the numbers are flagged approximate and their weight in readings is halved |
| Sade Sati | Saturn in the 12th, 1st or 2nd from the natal Moon |
| Birth-time sensitivity | Recompute across the ± window (or the whole day for unknown times) and report what changes |

## Validation (tests/test_validation.py)
Lahiri ayanamsha at J2000; Sun at the 2000 equinox and 2024 solstice; Sun–Moon conjunction at the
2024-04-08 eclipse; Saturn→Pisces (2025-03-29), Jupiter→Gemini (2025-05-14), Rahu→Aquarius (2025-05-18) within ±1 day;
Amavasya on Diwali 2024; Kolkata 1943 war time (+6:30); nonexistent New York DST time; navamsa boundaries; dasha sums.

## Divisional charts (vargas)

D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45 and D60 use the Parashari (BPHS) rules, implemented in `app/engine/vargas.py::varga_sign`. Two charts need special handling:

- **D2 hora:** a planet can only fall in Leo or Cancer, so the D2 is read for Sun-hora or Moon-hora emphasis, not house by house.
- **D30 trimshamsha:** uses the unequal 5/5/8/7/5° portions.

Higher vargas are very sensitive to birth time. The lagna changes sign roughly every 120/n minutes; for example, D10 changes about every 12 minutes and D60 about every 2 minutes. They are flagged as unreliable unless the birth time is exact.

**Theme → varga used in Predictions:** personality D9, education D24, career D10, relationships D9, finances D2 (emphasis only), personal growth D20. For a selected date, each period lord (MD, AD and PD) is placed in the theme's varga by house, counted from the varga lagna, and by dignity. The 36-month timeline lists dasha changes and the sign changes of Saturn, Jupiter and Rahu/Ketu. Each row is flagged as relevant when it touches the theme's houses or involves a lord of those houses.

## Weighted reasoning (timeline insights)

Each supporting or challenging factor in a dasha or transit reading carries a fixed weight that reflects how much
weight tradition usually gives it. The weights rank importance. They are not probabilities.

| Factor | Weight |
|---|---|
| Exalted, moolatrikona or own sign; debilitated; yogakaraka | 2 |
| Transiting planet with 6+ BAV bindus, or 0 to 1 | 2 |
| Vargottama; D9 debilitation; Sade Sati | 1.5 |
| Transiting planet with 5 bindus, or 2 to 3 | 1.5 |
| Kendra/trikona or dusthana placement; trine lordship; combustion; D9 dignity; gochara from the Moon; SAV 30+ or 25 or less; period-lord pairing; double transit | 1 |
| Upachaya placement; friend or enemy sign | 0.75 (great friend or great enemy 1) |
| Lagna lordship; average BAV (4 bindus) | 0.5 |

The reading compares the two weighted totals. A total under 0.5 reads "few strong signals" and a total up to 1.25
reads "leans". Otherwise one side at least twice the other reads "mostly supportive" or "more challenging", at least
1.4 times reads "leans", and anything closer reads "mixed". Each factor shows a strong, moderate or minor tag in the UI.


## Chart state and synthesis (`engine/chart_state.js`, `/synthesis`)

The River of Life "What it suggests" panel goes through three steps, so planet-in-house rules never reach the text on their own.

The same synthesis also drives the River of Life "Combined reading" (the rule-by-rule layers stay underneath as notes), the Charts page "What [date] brings" card (active areas plus each dasha lord's functional role and strength), and the event "Why" boxes in Key events, which score lords by functional role, neecha bhanga and dig bala instead of a flat lordship rule.

1. **Chart state.** Each planet gets a functional role from the houses it rules counted from the Lagna (from the Moon if the birth time is unknown). Points per ruled house: 1st +1.5, 5th/9th +2, 3rd/6th/11th −1.5, 8th −2 (0 if it also rules the 1st, or for the Sun and Moon), 2nd/12th and angles 0. Ruling an angle and a trine makes a yogakaraka. A score of 1.5 or more is benefic, −1 or less malefic, and trine plus dusthana lordship is mixed. Rahu and Ketu take their dispositor's role. Strength adds up dignity (exalted +2, own/moolatrikona +1.5, friend/enemy ±0.5 to 0.75, debilitated −2 or −0.5 when a neecha bhanga yoga is present), combustion −1, vargottama +1, Navamsa exaltation or debilitation ±1, dig bala +1 (only with a reliable Lagna) and own-sign BAV (≥5 +0.5, ≤2 −0.5). Retrograde is shown but not scored.
2. **Natal promise per area.** House lords (role, strength, placement in an angle, trine or dusthana), functional benefics and malefics occupying or aspecting the area houses (malefics count as support in upachayas), SAV bindus, significator strength, and D10 (career) or D9 (love). Supports and drags are summed into one label: strong (supports at least double the drags and 4.5 ahead), strong with effort, mixed, or slower.
3. **Timing.** An area is *in focus* only when a running mahadasha or antardasha lord rules, occupies or aspects its houses (nodes also through their dispositor) **and** Jupiter and Saturn both occupy or aspect the same area house from the Lagna or the Moon (the double transit rule). Period only = building. Double transit only = stirring. Neither = quiet. The tone (supported, mixed, needs effort) combines the promise, the linked period lords' quality and the transits with their BAV, and each area gets one sentence.

These weights are this app's own working scheme built on Parashari rules. They are not a published standard, and other schools weigh things differently.
