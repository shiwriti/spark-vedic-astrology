// Lal Kitab rules that apply only to the annual chart (Varshphal). Paraphrased in our own words, gentle wording.
//
// Rule shape: { id, when, natal?, tone: "good"|"watch"|"neutral", text, remedy?, ages? }
//   when   condition (lal_kitab_cond.js DSL) evaluated on the ANNUAL chart's H.
//   natal  optional condition evaluated on the BIRTH chart's H. Both must hold for the rule to apply.
//   ages   optional list of running years of life (1 = the first year) when the rule applies, as in the 35-year cycle.
//
// "Planet P sits in natal house X and comes to annual house Y" is written as natal + when, with no DSL extension:
//   { natal: { in: ["Saturn", 6] }, when: { in: ["Saturn", [2, 7, 9, 12]] } }
// The helpers N() and A() below are only shorthand for { in: [...] } and read as "natal" and "annual".
const N = (p, h) => ({ in: [p, h] });
const A = (p, h) => ({ in: [p, h] });
const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];

// General ways of reading the year, in plain words.
export const VARSH_PRINCIPLES = [
  "The annual chart moves every planet to a new house each year. Its good or bad shifts are read on top of the birth chart, not instead of it.",
  "A planet that is strong at birth can turn difficult for a year, and a weak one can turn helpful, depending on where the year places it.",
  "Any planet in house 2 of the annual chart acts as the year's planet of fortune and tends to lift money matters.",
  "House 2 works best for the year when house 10 also holds a planet and the two are not enemies. Then the year tends to be very rewarding.",
  "To judge planets in house 4, look at the Moon in the annual chart. If the Moon is doing well, they tend to do well too. Their effect shows most in the house where Saturn sits.",
  "To judge planets in house 11, natal or annual, look at Saturn. If Saturn is doing well, they tend to do well too. Their effect shows most in the house where Jupiter sits.",
  "Even a well placed planet in the annual chart can turn against you if you act against its nature that year. Respecting its themes keeps it kind.",
  "When reading the year, give most weight to the planet whose period is running in the 35-year cycle for your age.",
  "The book splits each year into three parts of four months, with a different planet most active in each part.",
  "Some pairings, such as the Sun and Mercury sitting far apart, cannot happen at birth and appear only in an annual chart.",
  "Yearly remedies are often timed around the birthday. Some start a little before it and run for about 43 days.",
  "Do not weaken a planet with remedies in a year when it sits in a neutral house. It may rule something you depend on, such as your work.",
  "A planet that is causing trouble in the annual chart can be steered towards a kinder house through what you do with the items it rules.",
];

// Planet in natal house 8 that comes to annual house 2, with annual house 8 empty.
const NATAL8_TO_2 = PLANETS.map((p) => ({
  id: `varsh-natal8-to-2-${p.toLowerCase()}`, natal: N(p, 8), when: { all: [A(p, 2), { empty: 8 }] }, tone: "good",
  text: `${p} moves from house 8 at birth to house 2 this year, with house 8 left empty. This tends to be a strong year for money.`,
}));

// Venus in natal 9: a planet from natal house 4 that comes to annual house 1.
const VENUS9_H4_TO_1 = PLANETS.filter((p) => p !== "Venus").map((p) => ({
  id: `varsh-venus9-h4-to-1-${p.toLowerCase()}`, natal: { all: [N("Venus", 9), N(p, 4)] }, when: A(p, 1), tone: "watch",
  text: `${p} moves from house 4 at birth to house 1 this year while Venus sits in house 9 at birth. Money may slip away more easily, so spend with care.`,
}));

// Rahu in natal 9: a planet from natal house 4 that comes to annual house 1.
const RAHU9_H4_TO_1 = PLANETS.filter((p) => p !== "Rahu").map((p) => ({
  id: `varsh-rahu9-h4-to-1-${p.toLowerCase()}`, natal: { all: [N("Rahu", 9), N(p, 4)] }, when: A(p, 1), tone: "watch",
  text: `${p} moves from house 4 at birth to house 1 this year while Rahu sits in house 9 at birth. Legal matters and children's affairs may need extra care.`,
}));

// Venus and Mercury facing each other (seven houses apart), except the Venus 12 and Mercury 6 pair, which is good.
const VEN_MER_FACING = Array.from({ length: 12 }, (_, i) => i + 1)
  .filter((v) => v !== 12)
  .map((v) => ({
    id: `varsh-venus-mercury-facing-${v}`, when: { all: [A("Venus", v), A("Mercury", ((v + 5) % 12) + 1)] }, tone: "watch",
    text: "Venus and Mercury face each other across the chart this year. Their results tend to be weaker, so keep plans in love and trade simple.",
  }));

export const LK_VARSH_RULES = [
  // ---------- General annual placements ----------
  { id: "varsh-h2-h10-occupied", when: { all: [{ occupied: 2 }, { occupied: 10 }] }, tone: "good",
    text: "Planets sit in both house 2 and house 10 this year. If they are not enemies, it tends to be a very good year for money." },
  { id: "varsh-rahu-4-care", when: A("Rahu", 4), tone: "watch",
    text: "Rahu in house 4 is normally kind, but this year it turns touchy if you disturb the home. Avoid digging the floor, building a new hearth, storing coal, or redoing the roof or toilet this year." },
  { id: "varsh-jupiter-4-respect", when: A("Jupiter", 4), tone: "neutral",
    text: "Jupiter is at its strongest in house 4 this year. Keep it that way by respecting teachers and elders and leaving peepal trees unharmed." },
  { id: "varsh-ketu-1-travel", when: A("Ketu", 1), tone: "neutral",
    text: "Ketu in house 1 this year can make planned trips or transfers fall through at the last moment. Keep plans flexible." },
  { id: "varsh-moon-4-jewellery", when: A("Moon", 4), tone: "watch",
    text: "With the Moon in house 4 this year, avoid having new jewellery made and avoid selling jewellery. Money may otherwise drift to others." },
  { id: "varsh-jupiter-7-grain", when: A("Jupiter", 7), tone: "watch",
    text: "With Jupiter in house 7 this year, the book advises against giving away grain as alms. Give in other ways instead." },
  { id: "varsh-saturn-9-food", when: A("Saturn", 9), tone: "watch",
    text: "With Saturn in house 9 this year, it is better to avoid eating food prepared in other people's homes." },
  { id: "varsh-moon-7-building", when: A("Moon", 7), tone: "watch",
    text: "With the Moon in house 7 this year, avoid funding the building of a temple or rest house. It may cost you money." },
  { id: "varsh-moon-11-weddings", when: A("Moon", 11), tone: "watch",
    text: "With the Moon in house 11 this year, the book advises keeping away from wedding ceremonies. It may bring worry at home." },
  { id: "varsh-rahu-5-lending", when: A("Rahu", 5), tone: "watch",
    text: "With Rahu in house 5 this year, avoid lending money. It may not come back." },
  { id: "varsh-venus12-mercury6", when: { all: [A("Venus", 12), A("Mercury", 6)] }, tone: "good",
    text: "Venus in house 12 with Mercury in house 6 is a very good pairing for the year." },
  { id: "varsh-venus-mercury-together", when: { all: [{ with: ["Venus", "Mercury"] }, { not: A("Venus", [1, 4, 7]) }] }, tone: "watch",
    text: "Venus and Mercury share a house outside houses 1, 4 and 7 this year. Both tend to give weaker results, so keep plans in love and trade simple." },
  ...VEN_MER_FACING,
  { id: "varsh-sun1-moon2-saturn11", when: { all: [A("Sun", 1), A("Moon", 2), A("Saturn", 11)] }, tone: "good",
    text: "Sun in house 1, Moon in house 2 and Saturn in house 11 favour a calm, principled year. Honest dealings come easily." },
  { id: "varsh-sun2-mercury9", when: { all: [A("Sun", 2), A("Mercury", 9)] }, tone: "neutral",
    text: "Sun in house 2 with Mercury in house 9 can make your mood changeable. A wish for recognition is strong and is often met." },
  { id: "varsh-sun6-mercury12", when: { all: [A("Sun", 6), A("Mercury", 12)] }, tone: "watch",
    text: "Sun in house 6 with Mercury in house 12 may strain dealings with government offices. Keep paperwork in order." },
  { id: "varsh-sun7-mercury-235", when: { all: [A("Sun", 7), { any: [A("Mercury", [2, 3, 5]), A("Jupiter", [2, 3, 5]), A("Venus", [2, 3, 5])] }] }, tone: "good",
    text: "Sun in house 7 with Mercury, Jupiter or Venus in house 2, 3 or 5 favours travel, including abroad, and earning along the way." },
  { id: "varsh-mercury2-sun8", when: { all: [A("Mercury", 2), A("Sun", 8)] }, tone: "neutral",
    text: "Mercury in house 2 with the Sun in house 8 keeps money firmly in focus. Business tends to pay." },

  // ---------- Birth chart compared with the annual chart ----------
  { id: "varsh-saturn11-to-6", natal: N("Saturn", 11), when: A("Saturn", 6), tone: "neutral",
    text: "Saturn moves from house 11 at birth to house 6 this year. It is neither good nor bad here. Avoid remedies that weaken Saturn, as it rules your work." },
  ...NATAL8_TO_2,
  { id: "varsh-early-saturn-11", when: A("Saturn", 11), ages: [1, 2, 3, 4, 5, 6], tone: "good",
    text: "In the first six years of life, Saturn in house 11 of the annual chart tends to help the parents' finances." },
  { id: "varsh-early-saturn-8", when: A("Saturn", 8), ages: [1, 2, 3, 4, 5, 6], tone: "watch",
    text: "In the first six years of life, Saturn in house 8 of the annual chart means the child's health may need a little extra care." },
  { id: "varsh-sun-saturn5-to-5", natal: { all: [{ with: ["Sun", "Saturn"] }, N("Sun", 5)] }, when: A("Saturn", 5), tone: "watch",
    text: "Sun and Saturn share house 5 at birth, and Saturn returns to house 5 this year. Both may feel muted for some years. Patience and steady habits help." },
  { id: "varsh-sun-saturn7-mercury5-moon1", natal: { all: [{ with: ["Sun", "Saturn"] }, N("Sun", 7)] }, when: { all: [A("Mercury", 5), A("Moon", 1)] }, tone: "watch",
    text: "Sun and Saturn share house 7 at birth, and this year has Mercury in house 5 and the Moon in house 1. Stay well within the rules and keep legal paperwork clean." },
  { id: "varsh-sun-saturn8-age37", natal: { all: [{ with: ["Sun", "Saturn"] }, N("Sun", 8)] }, when: { all: [{ with: ["Sun", "Saturn"] }, A("Sun", 5)] }, ages: [37], tone: "watch",
    text: "Sun and Saturn share house 8 at birth and meet again in house 5 in your 37th year. Hold off on buying a house or starting a new business that year." },
  { id: "varsh-sun9-mercury5", natal: N("Sun", 9), when: A("Mercury", 5), tone: "good",
    text: "With the Sun in house 9 at birth, Mercury in house 5 this year tends to lift your luck. The book links this rise to around age 34." },
  { id: "varsh-sun10-venus4", natal: N("Sun", 10), when: A("Venus", 4), tone: "watch",
    text: "With the Sun in house 10 at birth, Venus in house 4 this year suggests your father may need a little more of your time and care." },
  { id: "varsh-sun10-venus5", natal: N("Sun", 10), when: A("Venus", 5), tone: "watch",
    text: "With the Sun in house 10 at birth, Venus in house 5 this year suggests your mother may need a little more of your time and care." },
  { id: "varsh-sun11-mercury3", natal: N("Sun", 11), when: A("Mercury", 3), tone: "neutral",
    text: "With the Sun in house 11 at birth, Mercury in house 3 this year gives little boost to luck, but it does act as a shield." },
  { id: "varsh-mercury5-sun9", natal: N("Mercury", 5), when: A("Sun", 9), tone: "good",
    text: "With Mercury in house 5 at birth, the Sun in house 9 this year marks a turning point for luck, especially after age 34." },
  { id: "varsh-moon2-to-1", natal: N("Moon", 2), when: A("Moon", 1), tone: "good",
    text: "The Moon moves from house 2 at birth to house 1 this year. Both the Moon and Jupiter tend to give very good results." },
  { id: "varsh-moon3-to-1", natal: N("Moon", 3), when: A("Moon", 1), tone: "good",
    text: "The Moon moves from house 3 at birth to house 1 this year. Both the Moon and Mercury tend to do well. Looking after the women in your family brings extra good fortune." },
  { id: "varsh-moon11-to-1-2", natal: N("Moon", 11), when: A("Moon", [1, 2]), tone: "good",
    text: "The Moon moves from house 11 at birth to house 1 or 2 this year. It tends to give very good results." },
  { id: "varsh-moon12-to-1", natal: N("Moon", 12), when: A("Moon", 1), tone: "watch",
    text: "The Moon moves from house 12 at birth to house 1 this year. Money may drain away, for you and for your in-laws. Spend with care.",
    remedy: "Visit places of worship during the year." },
  { id: "varsh-mercury8-to-8", natal: N("Mercury", 8), when: A("Mercury", 8), tone: "watch",
    text: "Mercury sits in house 8 both at birth and this year. Work and money may meet hold-ups.",
    remedy: "Around the birthday, bury a little jaggery or honey in a clay pot in a quiet spot. Or release whole green gram into running water." },
  { id: "varsh-mercury9-to-11", natal: N("Mercury", 9), when: A("Mercury", 11), tone: "watch",
    text: "Mercury moves from house 9 at birth to house 11 this year. Do not accept amulets, talismans or sacred ash from others this year." },
  { id: "varsh-mercury11-to-3", natal: { all: [N("Mercury", 11), { empty: 3 }] }, when: A("Mercury", 3), tone: "good",
    text: "Mercury moves from house 11 at birth, with house 3 empty, to house 3 this year. Luck tends to rise fully and sudden gains are possible." },
  { id: "varsh-mercury12-sun6", natal: N("Mercury", 12), when: A("Sun", 6), tone: "watch",
    text: "With Mercury in house 12 at birth, the Sun in house 6 this year suggests your mother and her side of the family may need extra care." },
  { id: "varsh-jupiter2-saturn2", natal: N("Jupiter", 2), when: A("Saturn", 2), tone: "watch",
    text: "With Jupiter in house 2 at birth, Saturn comes to house 2 this year. Health may need care and your in-laws may face money pressure." },
  { id: "varsh-jsm2-saturn1-foundation", natal: { all: [{ with: ["Jupiter", "Sun", "Mercury"] }, N("Jupiter", 2), N("Saturn", 1), { any: [{ occupied: 7 }, { occupied: 10 }] }] },
    when: A("Saturn", 1), tone: "watch",
    text: "With Jupiter, Sun and Mercury together in house 2 at birth and Saturn in house 1, Saturn returns to house 1 this year. Better not to lay the foundation of a new house this year." },
  { id: "varsh-venus1-to-7", natal: N("Venus", 1), when: A("Venus", 7), tone: "watch",
    text: "Venus moves from house 1 at birth to house 7 this year. Health may need a little care.",
    remedy: "Donate some barley, mustard seed or a mix of seven grains." },
  { id: "varsh-venus1-sun7", natal: N("Venus", 1), when: A("Sun", 7), tone: "watch",
    text: "With Venus in house 1 at birth, the Sun in house 7 this year suggests your spouse's health may need care." },
  { id: "varsh-venus1-mercury3-6", natal: N("Venus", 1), when: A("Mercury", [3, 6]), tone: "good",
    text: "With Venus in house 1 at birth, Mercury in house 3 or 6 this year tends to help you win legal disputes." },
  { id: "varsh-venus-saturn1-sun7", natal: { all: [{ with: ["Venus", "Saturn"] }, N("Venus", 1), { any: [N("Rahu", 1), N("Ketu", 1)] }] }, when: A("Sun", 7), tone: "watch",
    text: "With Venus, Saturn and a node together in house 1 at birth, the Sun in house 7 makes this a testing year. Patience helps." },
  { id: "varsh-venus7-moon-rahu1", natal: N("Venus", 7), when: { all: [A("Moon", 1), A("Rahu", 1), { occupied: 3 }] }, tone: "watch",
    text: "With Venus in house 7 at birth, the Moon and Rahu meet in house 1 this year. Keep valuables secure, as theft or loss is more likely." },
  { id: "varsh-venus-saturn12-mercury6", natal: { all: [{ with: ["Venus", "Saturn"] }, N("Venus", 12)] }, when: A("Mercury", 6), tone: "neutral",
    text: "With Venus and Saturn together in house 12 at birth, Mercury in house 6 this year may make you come across as stern. You still tend to earn respect." },
  ...VENUS9_H4_TO_1,
  { id: "varsh-saturn5-to-1", natal: N("Saturn", 5), when: A("Saturn", 1), tone: "watch",
    text: "Saturn moves from house 5 at birth to house 1 this year. Money may need careful handling." },
  { id: "varsh-saturn5-to-5", natal: N("Saturn", 5), when: A("Saturn", 5), tone: "watch",
    text: "Saturn sits in house 5 both at birth and this year. A simple offering helps keep it calm.",
    remedy: "From about 13 days before the birthday, offer a few almonds at a temple each day for 43 days and bring half home. Then release the collected almonds into running water." },
  { id: "varsh-saturn6-good-houses", natal: N("Saturn", 6), when: A("Saturn", [2, 7, 9, 12]), tone: "good",
    text: "Saturn moves from house 6 at birth to house 2, 7, 9 or 12 this year. It tends to give good results." },
  { id: "varsh-saturn6-rahu-3-6", natal: N("Saturn", 6), when: A("Rahu", [3, 6]), tone: "good",
    text: "With Saturn in house 6 at birth, Rahu in house 3 or 6 this year is very helpful. Long-running problems tend to ease." },
  { id: "varsh-saturn6-to-6", natal: N("Saturn", 6), when: A("Saturn", 6), tone: "watch",
    text: "Saturn sits in house 6 both at birth and this year. Stay away from alcohol, as it may draw you into legal trouble." },
  { id: "varsh-saturn7-mars-pair", natal: N("Saturn", 7), when: { all: [A("Saturn", 7), A("Mars", 1), { any: [A("Jupiter", 1), A("Venus", 1)] }] }, tone: "good",
    text: "Saturn in house 7 receives the gaze of Mars with Jupiter or Venus from house 1 this year. Sudden gains are possible." },
  { id: "varsh-saturn7-sun-moon-mars7", natal: N("Saturn", 7), when: { any: [A("Sun", 7), A("Moon", 7), A("Mars", 7)] }, tone: "watch",
    text: "With Saturn in house 7 at birth, the Sun, Moon or Mars in house 7 this year means health may need a little care." },
  { id: "varsh-saturn7-mercury7", natal: N("Saturn", 7), when: A("Mercury", 7), tone: "watch",
    text: "With Saturn in house 7 at birth, Mercury in house 7 this year means your eyes may need care." },
  { id: "varsh-saturn9-venus2", natal: N("Saturn", 9), when: A("Venus", 2), tone: "good",
    text: "With Saturn in house 9 at birth, Venus in house 2 this year makes Saturn far more helpful than usual." },
  { id: "varsh-saturn10-to-7", natal: N("Saturn", 10), when: A("Saturn", 7), tone: "good",
    text: "Saturn moves from house 10 at birth to house 7 this year. Money tends to arrive from somewhere, and your in-laws may also do well." },
  { id: "varsh-saturn11-to-1", natal: N("Saturn", 11), when: A("Saturn", 1), tone: "good",
    text: "Saturn moves from house 11 at birth to house 1 this year. Money tends to grow, as long as it is earned honestly." },
  { id: "varsh-rahu4-to-4", natal: N("Rahu", 4), when: A("Rahu", 4), tone: "watch",
    text: "Rahu sits in house 4 both at birth and this year. Keep coal and other Rahu items out of the house and avoid major work on the home." },
  { id: "varsh-rahu5-to-5", natal: N("Rahu", 5), when: A("Rahu", 5), tone: "watch",
    text: "Rahu sits in house 5 both at birth and this year. Your father-in-law may need extra care.",
    remedy: "Release a few almonds into running water before the year begins." },
  { id: "varsh-rahu7-to-7", natal: N("Rahu", 7), when: A("Rahu", 7), tone: "watch",
    text: "Rahu sits in house 7 both at birth and this year. Married life may need patience.",
    remedy: "Keep a small piece of silver in a pot of Ganga water at home for the year." },
  { id: "varsh-rahu8-mars-saturn-28", natal: N("Rahu", 8), when: { all: [A("Mars", [1, 8]), A("Saturn", 6)] }, ages: [28], tone: "good",
    text: "With Rahu in house 8 at birth, Mars in house 1 or 8 and Saturn in house 6 in your 28th year tend to raise luck and money." },
  { id: "varsh-rahu8-to-8", natal: N("Rahu", 8), when: A("Rahu", 8), tone: "watch",
    text: "Rahu sits in house 8 both at birth and this year. Larger losses are possible, so avoid risky moves.",
    remedy: "Each month until the next birthday, take 8 almonds to a temple, offer 4 and bring 4 home." },
  ...RAHU9_H4_TO_1,
  { id: "varsh-rahu12-to-12", natal: N("Rahu", 12), when: A("Rahu", 12), tone: "watch",
    text: "Rahu sits in house 12 both at birth and this year. It is better not to start new ventures this year." },
  { id: "varsh-ketu1-to-1", natal: N("Ketu", 1), when: A("Ketu", 1), tone: "good",
    text: "Ketu sits in house 1 both at birth and this year. A new child in the family, such as a son, grandson or nephew, is possible." },
];
