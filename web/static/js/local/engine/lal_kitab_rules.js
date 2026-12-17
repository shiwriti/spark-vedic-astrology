// Lal Kitab rule tables used by lal_kitab.js. All wording is our own plain-English paraphrase.

// Family members each planet stands for.
export const RELATIVES = {
  Sun: ["you yourself", "father"], Moon: ["mother", "elder women of the family"], Mars: ["brothers"],
  Mercury: ["sisters", "daughters", "father's sisters"], Jupiter: ["father", "grandfather", "teachers"],
  Venus: ["wife or life partner"], Saturn: ["father's brothers", "workers and helpers"],
  Rahu: ["in-laws", "brothers-in-law"], Ketu: ["sons", "maternal uncles", "nephews"],
};

// Everyday hints that a planet may be under strain. Gentle wording, folk signs only.
export const SYMBOLIC_SIGNS = {
  Sun: ["frequent dry mouth or spitting", "a reddish cow or brown buffalo at home falls ill or goes missing", "the body feels stiff or one limb feels sluggish"],
  Moon: ["a milk animal or horse at home falls ill", "taps, wells or water tanks at home run low", "taste, smell or eyesight feel dull", "mother feels unwell more often"],
  Mars: ["quick temper and frequent arguments", "low energy or low blood levels", "aching joints or tired eyes"],
  Mercury: ["teeth feel weak", "sense of smell dulls", "stopped clocks or watches lying around the house"],
  Jupiter: ["hair thins early at the crown", "studies meet hurdles for no clear reason", "gold goes missing", "rumours or a bad name you did not earn"],
  Venus: ["the thumb aches without an injury", "skin troubles"],
  Saturn: ["the house needs repair after repair", "eyebrow hair thins", "small mishaps with fire or wiring at home"],
  Rahu: ["a black pet dog goes missing", "fingernails darken", "rivals appear out of nowhere", "friction with in-laws", "muddled thinking"],
  Ketu: ["toenails darken or weaken", "urinary discomfort", "worries around a son", "a lizard falling on you, read as a folk omen"],
};

// Artificial (masnui) planets: two planets sharing a house behave like a third.
export const MASNUI = [
  { forms: "Sun", by: ["Mercury", "Venus"], plain: "Together they act like an extra Sun, tied to your own vitality and self-respect." },
  { forms: "Moon", by: ["Sun", "Jupiter"], plain: "Together they act like an extra Moon, tied to matters of your parents." },
  { forms: "Mars (helpful)", by: ["Sun", "Mercury"], plain: "Together they act like a helpful Mars, tied to the wellbeing of children." },
  { forms: "Mars (harsh)", by: ["Sun", "Saturn"], plain: "Together they act like a harsh Mars, tied to children's earnings. Patience helps here." },
  { forms: "Mercury", by: ["Jupiter", "Rahu"], plain: "Together they act like an extra Mercury, tied to public reputation." },
  { forms: "Jupiter", by: ["Sun", "Venus"], plain: "Together they act like an extra Jupiter, tied to the arrival of children." },
  { forms: "Venus", by: ["Rahu", "Ketu"], plain: "Together they act like an extra Venus, tied to worldly comforts and joy from children." },
  { forms: "Saturn (Ketu-like)", by: ["Venus", "Jupiter"], plain: "Together they act like a Ketu-flavoured Saturn. Health routines deserve steady care." },
  { forms: "Saturn (Rahu-like)", by: ["Mars", "Mercury"], plain: "Together they act like a Rahu-flavoured Saturn. Health routines deserve steady care." },
  { forms: "Rahu (exalted)", by: ["Mars", "Saturn"], plain: "Together they act like a strong Rahu. Disputes can flare, so pick battles carefully." },
  { forms: "Rahu (debilitated)", by: ["Sun", "Saturn"], plain: "Together they act like a weak Rahu. Disputes can flare, so pick battles carefully." },
  { forms: "Ketu (exalted)", by: ["Venus", "Saturn"], plain: "Together they act like a strong Ketu, tied to comfort and enjoyment." },
  { forms: "Ketu (debilitated)", by: ["Moon", "Saturn"], plain: "Together they act like a weak Ketu, tied to comfort and enjoyment." },
];

// Sacrificial goat: when a planet is troubled, these planets take the strain in its place.
export const SACRIFICE = { Sun: ["Ketu"], Moon: ["Jupiter", "Mars", "Sun"], Mars: ["Ketu"], Mercury: ["Venus"],
  Jupiter: ["Ketu"], Venus: ["Moon"], Saturn: ["Rahu", "Ketu"] };

// Planet of the birth weekday (0 = Sunday) and of the birth hour (local clock, sunrise taken as about 6 and sunset as about 18).
export const BIRTH_DAY = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
export const BIRTH_TIME = [[4, 6, "Ketu"], [6, 8, "Jupiter"], [8, 10, "Sun"], [10, 11, "Moon"], [11, 13, "Mars"], [13, 15, "Venus"],
  [15, 18, "Mercury"], [18, 19, "Saturn"], [19, 21, "Rahu"], [21, 24, "Saturn"], [0, 4, "Saturn"]];

// Grahphal (settled results) and rashiphal (changeable, responds to remedies) by house, where the book names them.
export const PHAL_HOUSE = { 1: { g: ["Mars"], r: ["Rahu"] }, 3: { g: ["Saturn"] }, 4: { g: ["Moon"], r: ["Venus", "Mars", "Ketu"] },
  5: { g: ["Jupiter", "Sun"] }, 6: { g: ["Mercury", "Ketu"], r: ["Sun", "Mars", "Jupiter", "Saturn"] }, 7: { g: ["Venus"], r: ["Sun", "Jupiter", "Rahu"] },
  8: { g: ["Mars"] }, 9: { g: ["Jupiter"], r: ["Saturn"] }, 10: { g: ["Saturn"], r: ["Mercury", "Ketu"] }, 11: { g: ["Saturn", "Jupiter"] },
  12: { g: ["Rahu"], r: ["Mercury"] } };
export const ALL_GRAHPHAL = [2, 8, 11];

// Ages at which a quiet planet tends to wake up, and the life stage each group of houses covers.
export const AGE_MARKS = [
  ["Jupiter", 16, "Jupiter tends to wake between 16 and 21, often when you start your own work or job."],
  ["Sun", 22, "The Sun tends to wake after 22, often through government-related work or a steady job."],
  ["Moon", 24, "The Moon tends to wake after 24, often when you take up a new course of study."],
  ["Venus", 25, "Venus tends to wake after marriage, especially a marriage after 25."],
  ["Mars", 28, "Mars tends to wake after 28, often around marriage or a close partnership."],
  ["Mercury", 34, "Mercury tends to wake after 34, often when you start a business or help a sister or daughter settle."],
  ["Saturn", 36, "Saturn tends to wake after 36, often when you build a home of your own."],
  ["Rahu", 42, "Rahu tends to wake after 42, often through warmer ties with your in-laws."],
  ["Ketu", 48, "Ketu tends to wake after 48, often around the birth of a child in the family."],
  ["Mercury", 23, "Year 23 is often a lift in luck through Mercury."],
  ["Mars", 31, "Year 31 is often a lift in luck through Mars."],
];
export const HOUSE_STAGES = [[[1, 2, 3], "1-25", "childhood and youth"], [[4, 5, 6], "26-50", "the busy family and career years"],
  [[7, 8, 9], "51-75", "the mature years"], [[10, 11, 12], "76-100", "the later years"]];

// Tender chart: which house speaks for each of the first 12 years.
export const TENDER_YEARS = [7, 4, 9, 10, 11, 3, 2, 5, 6, 12, 1, 8];

// Planets that turn mild (religious planets).
export const RELIGIOUS = [
  { planet: "Rahu", cond: { in: ["Rahu", 4] }, why: "Rahu in house 4" },
  { planet: "Ketu", cond: { in: ["Ketu", 4] }, why: "Ketu in house 4" },
  { planet: "Rahu", cond: { with: ["Rahu", "Moon"] }, why: "Rahu sits with the Moon" },
  { planet: "Ketu", cond: { with: ["Ketu", "Moon"] }, why: "Ketu sits with the Moon" },
  { planet: "Saturn", cond: { in: ["Saturn", 11] }, why: "Saturn in house 11" },
  { planet: "Saturn", cond: { with: ["Saturn", "Jupiter"] }, why: "Saturn sits with Jupiter" },
];

// One planet lifting or pressing on another from a set house.
export const INFLUENCES = [
  { cond: { in: ["Rahu", 1] }, on: "Sun", good: false, plain: "Rahu in house 1 dims the Sun, a little like an eclipse." },
  { cond: { in: ["Ketu", 1] }, on: "Sun", good: true, plain: "Ketu in house 1 lifts the Sun so it acts almost like an exalted Sun." },
  { cond: { in: ["Mercury", 2] }, on: "Jupiter", good: false, plain: "Mercury in house 2 presses on Jupiter's matters." },
  { cond: { in: ["Mercury", 4] }, on: "Moon", good: false, plain: "Mercury in house 4 presses on the Moon, so peace of mind needs care." },
  { cond: { in: ["Mars", 6] }, on: "Sun", good: true, plain: "Mars in house 6 strengthens the Sun." },
  { cond: { in: ["Mars", 6] }, on: "Ketu", good: false, plain: "Mars in house 6 strains Ketu's matters." },
  { cond: { in: ["Rahu", 11] }, on: "Jupiter", good: false, plain: "Rahu in house 11 presses on Jupiter's matters." },
  { cond: { all: [{ in: ["Ketu", 11] }, { not: { in: ["Mercury", 9] } }] }, on: "Moon", good: false, plain: "Ketu in house 11 presses on the Moon unless Mercury sits in house 9." },
  { cond: { in: ["Jupiter", 11] }, on: "Rahu", good: false, plain: "Jupiter in house 11 unsettles Rahu, more so if Mercury is also weak." },
  { cond: { in: ["Moon", 12] }, on: "Ketu", good: false, plain: "The Moon in house 12 strains Ketu's matters." },
];

// A planet alone in its house that no planet looks at: houses where that works in its favour.
export const LONE_GOOD = { Sun: [1, 2, 3, 4, 5, 9, 11, 12], Moon: [1, 2, 3, 4, 5, 7, 9], Mars: [1, 2, 3, 5, 6, 7, 9, 10, 11, 12],
  Mercury: [1, 2, 4, 5, 6, 7], Jupiter: [1, 2, 3, 4, 5, 8, 9, 12], Venus: [2, 3, 4, 5, 7, 8, 10, 11], Saturn: [2, 3, 7, 8, 9, 10, 11, 12],
  Rahu: [3, 4, 6], Ketu: [1, 2, 7, 9, 10, 11, 12] };

// Father's debt (pitru rin). Each rule: any planet in `p` sitting in `h`, plus every `with` placement, unless `unless` holds.
const kendra = [1, 4, 7, 10];
export const PITRU_RULES = [
  { p: ["Mercury", "Venus", "Rahu"], h: [2, 5, 9, 12] },
  { p: ["Mercury"], h: [1, 8], with: [["Jupiter", [9]]] }, { p: ["Mercury"], h: [2, 7], with: [["Venus", [9]]] },
  { p: ["Mercury"], h: [3], with: [["Rahu", [9]]] }, { p: ["Mercury"], h: [4], with: [["Moon", [9]]] },
  { p: ["Mercury"], h: [5], with: [["Sun", [9]]] }, { p: ["Mercury"], h: [6], with: [["Ketu", [9]]] },
  { p: ["Mercury"], h: [11], with: [["Saturn", [9]]] }, { p: ["Mercury"], h: [12], with: [["Jupiter", [9]]] },
  { p: ["Jupiter"], h: kendra, with: [["Saturn", [2, 3, 6]]] }, { p: ["Jupiter"], h: kendra, with: [["Venus", [3, 5, 6]]] },
  { p: ["Jupiter"], h: kendra, with: [["Mercury", [3, 6]]] }, { p: ["Jupiter"], h: kendra, with: [["Rahu", [12]]] },
  { p: ["Rahu", "Ketu", "Venus", "Saturn"], h: [5], unless: ["Sun", [1, 11]] },
  { p: ["Mercury", "Venus", "Saturn"], h: [4], unless: ["Moon", [4]] },
  { p: ["Mercury", "Ketu"], h: [1, 8], unless: ["Mars", [7]] },
  { p: ["Moon"], h: [3, 6], unless: ["Mercury", [2, 12]] },
  { p: ["Sun", "Moon", "Rahu"], h: [2, 7], unless: ["Venus", [1, 8]] },
  { p: ["Sun", "Moon", "Mars"], h: [7, 10], unless: ["Saturn", [3, 4]] },
  { p: ["Sun"], h: [12], with: [["Venus", [12]], ["Mars", [12]]], unless: ["Rahu", [6]] },
  { p: ["Moon"], h: [6], with: [["Mars", [6]]], unless: ["Ketu", [2]] },
];

export const PRINCIPLES = [
  "Every chart is read with house 1 as Aries, so each house carries a fixed sign whatever the rising sign.",
  "Houses matter, but planets matter more. To judge a relative, look at the planet that stands for them.",
  "Only earlier houses look at later ones. A planet in house 8 is the one exception, looking back at house 2.",
  "A house with no planet and no planet looking at it is asleep and needs its waking planet's remedy.",
  "A planet that looks at no other planet keeps its results inside its own house.",
  "Two planets six and eight houses apart tend to clash, while planets five and nine apart support each other, even if they are enemies.",
  "Two planets that sit in each other's houses act as friends despite old rivalry.",
  "A planet in its own or permanent house with no enemy beside it or looking at it is fully established and its results hold firm.",
  "Two planets in one house can behave like a third, artificial planet.",
  "A troubled planet may pass its strain to another planet, the sacrificial goat, so the second planet's matters suffer instead.",
  "Rahu or Ketu in house 4, Rahu or Ketu with the Moon, Saturn in house 11, or Saturn with Jupiter make those planets mild.",
  "Remedies are simple, cheap and done in daylight, usually for 40 to 43 days. A wrong remedy can backfire, so remedy only planets that are truly troubled.",
  "Good conduct comes first. Remedies are said to work only alongside honest living and respect for elders.",
];
