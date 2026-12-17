// Lal Kitab rules that the book gives for a female or a male native specifically. Paraphrased in our own words.
//
// Rule shape: { id, gender: "female"|"male", planet?, house?, when, tone: "good"|"watch"|"neutral", text, remedy? }
//   when  condition on the birth chart's H in the lal_kitab_cond.js DSL.
//   planet/house  optional, for grouping the rule under a planet's placement.
//
// Rules about pregnancy, childbirth, fertility or a spouse's lifespan were left out on purpose, as were rules that
// treat one gender's chart as ruling the other's.

export const LK_GENDER_RULES = [
  { id: "gender-f-jupiter-2", gender: "female", planet: "Jupiter", house: 2, when: { in: ["Jupiter", 2] }, tone: "good",
    text: "In a woman's chart house 2 also stands for the home of her in-laws. Jupiter here supports learning and study." },
  { id: "gender-f-jupiter-7", gender: "female", planet: "Jupiter", house: 7, when: { in: ["Jupiter", 7] }, tone: "good",
    text: "For a woman, Jupiter in house 7 tends to be helpful for children and money." },
  { id: "gender-m-jupiter-7", gender: "male", planet: "Jupiter", house: 7, when: { in: ["Jupiter", 7] }, tone: "watch",
    text: "For a man, Jupiter in house 7 is less comfortable. Family duties may feel heavy at times, so share them openly." },
  { id: "gender-f-jupiter-mercury-7", gender: "female", planet: "Jupiter", house: 7, when: { all: [{ with: ["Jupiter", "Mercury"] }, { in: ["Jupiter", 7] }] }, tone: "good",
    text: "For a woman, Jupiter and Mercury together in house 7 is a good pairing." },
  { id: "gender-m-jupiter-mercury-7", gender: "male", planet: "Jupiter", house: 7, when: { all: [{ with: ["Jupiter", "Mercury"] }, { in: ["Jupiter", 7] }] }, tone: "watch",
    text: "For a man, Jupiter and Mercury together in house 7 may strain money matters. Plan spending carefully." },
  { id: "gender-f-rahu6-venus-ketu12", gender: "female", planet: "Rahu", house: 6, when: { all: [{ in: ["Rahu", 6] }, { with: ["Venus", "Ketu"] }, { in: ["Venus", 12] }] }, tone: "watch",
    text: "For a woman, Rahu in house 6 with Venus and Ketu together in house 12 may bring friction with the in-laws. Patience and clear talk help." },
  { id: "gender-f-venus-6", gender: "female", planet: "Venus", house: 6, when: { in: ["Venus", 6] }, tone: "watch",
    text: "Venus is weak in house 6. For a woman, the book suggests a simple remedy to strengthen it.",
    remedy: "Feed a cow some potatoes coloured with turmeric, and offer a little ghee at a temple." },
  { id: "gender-m-venus-6-match", gender: "male", planet: "Venus", house: 6, when: { in: ["Venus", 6] }, tone: "neutral",
    text: "With Venus in house 6, the book suggests a man marry someone who has no elder brother." },
  { id: "gender-f-venus-6-match", gender: "female", planet: "Venus", house: 6, when: { in: ["Venus", 6] }, tone: "neutral",
    text: "With Venus in house 6, the book suggests a woman marry someone who has no elder sister." },
  { id: "gender-m-venus-1-remedy", gender: "male", planet: "Venus", house: 1, when: { in: ["Venus", 1] }, tone: "neutral",
    text: "With Venus in house 1, a small act of help steadies Venus.",
    remedy: "Contribute a little towards the wedding of a girl from a family in need." },
  { id: "gender-f-venus-1-remedy", gender: "female", planet: "Venus", house: 1, when: { in: ["Venus", 1] }, tone: "neutral",
    text: "With Venus in house 1, a small act of care steadies Venus.",
    remedy: "Help with the care of a cow, for example by feeding one." },
  { id: "gender-m-rahu-7", gender: "male", planet: "Rahu", house: 7, when: { in: ["Rahu", 7] }, tone: "neutral",
    text: "For a man, Rahu in house 7 makes it more likely that his spouse is older than him." },
];
