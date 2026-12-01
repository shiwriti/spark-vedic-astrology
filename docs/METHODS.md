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
