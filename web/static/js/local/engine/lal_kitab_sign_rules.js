// Lal Kitab rules that depend on the ACTUAL sidereal sign a planet occupies in the D1 chart, not its house.
// Paraphrased in our own words, gentle wording.
//
// Rule shape: { id, planet, sign?, house?, tone: "good"|"watch"|"neutral", text, remedy?, cond? }
//   planet  the planet whose real sign is tested.
//   sign    real sign name ("Aries".."Pisces") or an array of them. Compare with chart.planets[i].sign_name
//           (chart.planets[i].sign is the same sign as a 0-based index, 0 = Aries).
//   house   optional Lal Kitab house (whole-sign house from the D1 lagna, the same number used in H).
//   cond    optional extra condition on H in the lal_kitab_cond.js DSL.
//
// Only rules where the book clearly means the real sign are kept. Where the book names a sign only because
// Lal Kitab gives every house a fixed sign (house 1 = Aries and so on), the rule is a house rule and is left out.

export const LK_SIGN_RULES = [
  // ---------- Rahu ----------
  { id: "sign-rahu-pisces", planet: "Rahu", sign: "Pisces", tone: "watch",
    text: "Rahu in Pisces tends to give troubled results, much as it does in house 8 or 12. Keep finances and promises tidy." },
  { id: "sign-rahu-gemini-virgo", planet: "Rahu", sign: ["Gemini", "Virgo"], tone: "good",
    text: "Rahu in Gemini or Virgo tends to behave well, much as it does in house 6." },
  { id: "sign-rahu-capricorn", planet: "Rahu", sign: "Capricorn", tone: "good",
    text: "Capricorn is a friendly sign for Rahu, so it tends to settle and give steadier results." },
  { id: "sign-rahu-cancer-leo", planet: "Rahu", sign: ["Cancer", "Leo"], tone: "watch",
    text: "Rahu in Cancer or Leo sits in the sign of the Moon or the Sun, which Lal Kitab treats as hostile ground. Its results may feel restless." },
  { id: "sign-rahu-2-sag-pisces", planet: "Rahu", sign: ["Sagittarius", "Pisces"], house: 2, tone: "watch",
    text: "Rahu in house 2 in Sagittarius or Pisces is slow to give good results. The book points to ages 11, 21 and 42 as turning points." },
  { id: "sign-rahu-6-sag-pisces", planet: "Rahu", sign: ["Sagittarius", "Pisces"], house: 6, tone: "watch",
    text: "Rahu in house 6 is usually protective, but in Sagittarius or Pisces it loses some of that. Keep all dealings scrupulously honest." },

  // ---------- Mars ----------
  { id: "sign-mars-3-strong", planet: "Mars", sign: ["Aries", "Scorpio", "Capricorn"], house: 3, tone: "good",
    text: "Mars in house 3 in Aries, Scorpio or Capricorn is very helpful. A south-facing main door is not a worry for you." },
  { id: "sign-mars-12-cap-aqu-saturn2", planet: "Mars", sign: ["Capricorn", "Aquarius"], house: 12, cond: { in: ["Saturn", 2] }, tone: "watch",
    text: "Mars in house 12 in Capricorn or Aquarius, with Saturn in house 2, calls for care with authorities. Keep official and political dealings clean.",
    remedy: "Offer sugar drops (batasha) at a temple for 12 days in a row." },

  // ---------- Moon ----------
  { id: "sign-moon-8-tau-sco-jupiter", planet: "Moon", sign: ["Taurus", "Scorpio"], house: 8, cond: { in: ["Jupiter", [5, 9]] }, tone: "good",
    text: "The Moon in house 8 in Taurus or Scorpio, with Jupiter in house 5 or 9, is a good sign for wealth." },
  { id: "sign-moon-scorpio-sun6", planet: "Moon", sign: "Scorpio", cond: { in: ["Sun", 6] }, tone: "watch",
    text: "The Moon in Scorpio with the Sun in house 6 suggests your spouse's wellbeing may need extra care." },

  // ---------- Mercury ----------
  { id: "sign-mercury-virgo-moon3", planet: "Mercury", sign: "Virgo", cond: { in: ["Moon", 3] }, tone: "good",
    text: "Mercury in Virgo with the Moon in house 3 gives a clean, sensible approach to love and relationships." },

  // ---------- Saturn ----------
  { id: "sign-saturn-7-enemy", planet: "Saturn", sign: ["Aries", "Scorpio", "Cancer", "Leo"], house: 7, tone: "watch",
    text: "Saturn in house 7 in the sign of an enemy (Mars, the Moon or the Sun) can make pride get in the way. Humility keeps it kind." },
  { id: "sign-saturn-friendly-jupiter10", planet: "Saturn", sign: ["Libra", "Taurus", "Gemini", "Virgo"], cond: { in: ["Jupiter", 10] }, tone: "good",
    text: "With Jupiter in house 10, Saturn in its exaltation sign Libra or a friendly sign softens Jupiter's usual difficulties there." },
  { id: "sign-saturn-libra-moon11", planet: "Saturn", sign: "Libra", cond: { in: ["Moon", 11] }, tone: "good",
    text: "Saturn exalted in Libra with the Moon in house 11 makes giving milk a helpful habit.",
    remedy: "Donate a little milk now and then." },

  // ---------- Venus ----------
  { id: "sign-venus-strong-ketu6", planet: "Venus", sign: ["Taurus", "Libra", "Pisces"], cond: { in: ["Ketu", 6] }, tone: "good",
    text: "With Ketu in house 6, Venus in its own sign or in Pisces, its exaltation sign, is good for your spouse's health." },
];
