// Lal Kitab combination rules for Saturn, Rahu and Ketu by house (paraphrased, gentle wording).
const S = (h) => ({ in: ["Saturn", h] })
const R = (h) => ({ in: ["Rahu", h] })
const K = (h) => ({ in: ["Ketu", h] })

export const LK_COMBOS_D = [
  // ---------- Saturn in 1 ----------
  { id: "saturn-1-3-7-10-empty", planet: "Saturn", house: 1, when: { all: [S(1), { empty: 3 }, { empty: 7 }, { empty: 10 }] }, tone: "good", text: "With houses 3, 7 and 10 left empty, Saturn here tends to give its best results." },
  { id: "saturn-1-nodes7", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Rahu", 7] }] }, tone: "good", text: "Rahu in house 7 tends to steady Saturn in house 1 and turn its results favourable." },
  { id: "saturn-1-ketu7", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Ketu", 7] }] }, tone: "good", text: "Ketu in house 7 tends to steady Saturn in house 1 and turn its results favourable." },
  { id: "saturn-1-7-other", planet: "Saturn", house: 1, when: { all: [S(1), { occupied: 7 }, { not: { in: ["Rahu", 7] } }, { not: { in: ["Ketu", 7] } }] }, tone: "watch", text: "A planet other than Rahu or Ketu in house 7 tends to weaken Saturn's support a good deal. Studies, mother, spouse and money may need extra care." },
  { id: "saturn-1-house48", planet: "Saturn", house: 1, when: S(1), tone: "watch", ages: [48], text: "Building your own house is better postponed until about age 48.", remedy: "Bury a little kajal (surma) in the earth." },
  { id: "saturn-1-enemy10", planet: "Saturn", house: 1, when: { all: [S(1), { any: [{ in: ["Sun", 10] }, { in: ["Moon", 10] }, { in: ["Mars", 10] }] }] }, tone: "watch", text: "With Sun, Moon or Mars in house 10, you may feel sluggish and money or health may need attention. Without such a planet there, a suspicious streak is more likely." },
  { id: "saturn-1-mars4", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Mars", 4] }] }, tone: "watch", text: "Mars in house 4 may slowly wear down inherited property. Look after family assets carefully." },
  { id: "saturn-1-mars6-12", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Mars", [6, 12]] }] }, tone: "good", text: "Mars in house 6 or 12 tends to bring good wealth." },
  { id: "saturn-1-sun7", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Sun", 7] }] }, tone: "watch", text: "Sun in house 7 may mean less support from government or people in authority." },
  { id: "saturn-1-h4-enemy", planet: "Saturn", house: 1, when: { all: [S(1), { any: [{ in: ["Sun", 4] }, { in: ["Moon", 4] }, { in: ["Mars", 4] }, { in: ["Rahu", 4] }] }] }, tone: "watch", text: "Sun, Moon, Mars or Rahu in house 4 tends to cut down the good Saturn can do here." },
  { id: "saturn-1-mercury8", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Mercury", 8] }] }, tone: "watch", text: "Mercury in house 8 may interrupt studies. Steady effort helps finish what you start." },
  { id: "saturn-1-mercury7", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Mercury", 7] }] }, tone: "neutral", text: "Mercury in house 7 acts somewhat like Ketu here, so younger siblings may be few. If Moon is well placed, parents tend not to lack money." },
  { id: "saturn-1-kendra-enemies", planet: "Saturn", house: 1, when: { all: [S(1), { any: [{ in: ["Sun", [4, 7, 10]] }, { in: ["Moon", [4, 7, 10]] }, { in: ["Mars", [4, 7, 10]] }] }] }, tone: "watch", text: "Saturn's rivals in the other angular houses may squeeze family finances in childhood, which can disturb education.", remedy: "Pour a little milk at the roots of a banyan tree and apply a dot of that soil on your forehead." },
  { id: "saturn-1-mercury8-12", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Mercury", [8, 12]] }] }, tone: "watch", text: "Mercury in house 8 or 12 suggests the family's traditional line of work may not suit you. A path of your own often works better." },
  { id: "saturn-1-sun10-11", planet: "Saturn", house: 1, when: { all: [S(1), { in: ["Sun", [10, 11]] }] }, tone: "watch", text: "Sun in house 10 or 11 may make luck feel slow to arrive. Patience and steady work help.", remedy: "Donate a pair of tongs, a flat iron pan or a small stove." },

  // ---------- Saturn in 2 ----------
  { id: "saturn-2-moon11", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Moon", 11] }] }, tone: "good", text: "Moon in house 11 tends to bring respect and good standing." },
  { id: "saturn-2-trine-occupied", planet: "Saturn", house: 2, when: { all: [S(2), { any: [{ occupied: 5 }, { occupied: 9 }, { occupied: 10 }, { occupied: 11 }] }] }, tone: "neutral", text: "Planets in houses 5, 9, 10 or 11 may give a reserved, sometimes low-spirited temperament." },
  { id: "saturn-2-jupiter4", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Jupiter", 4] }] }, tone: "good", text: "Jupiter in house 4 tends to make you sharp and thoughtful." },
  { id: "saturn-2-jupiter10", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Jupiter", 10] }] }, tone: "watch", text: "Jupiter in house 10 may bring a tendency toward envy and tight-fistedness. Generosity balances it." },
  { id: "saturn-2-sun-or-venmer", planet: "Saturn", house: 2, when: { all: [S(2), { any: [{ in: ["Sun", 2] }, { with: ["Venus", "Mercury"] }] }] }, tone: "watch", ages: [31], text: "Sun joining Saturn, or Venus and Mercury sitting together, may unsettle Mars. Health may need extra care until about age 31." },
  { id: "saturn-2-rahu8", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Rahu", 8] }] }, tone: "watch", text: "Rahu in house 8 may create friction with the in-laws' side. Keep those ties warm." },
  { id: "saturn-2-sun12", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Sun", 12] }] }, tone: "watch", text: "Sun in house 12 may bring a pull toward gambling. Best kept well away from betting." },
  { id: "saturn-2-oil-head", planet: "Saturn", house: 2, when: S(2), tone: "neutral", text: "Oiling the head is said to work against this Saturn, while a small mark of milk or curd on the forehead helps keep health and wits good.", remedy: "Apply a small dot of milk or curd on the forehead." },
  { id: "saturn-2-mercury12-girl", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Mercury", 12] }] }, tone: "neutral", text: "With Mercury in house 12, raising a girl of the household from your own pocket may feel heavy, yet she often brings great luck to the family she marries into." },
  { id: "saturn-2-venus7", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Venus", 7] }] }, tone: "good", text: "Venus in house 7 tends to give real strength and good sense, even if you do not look the part." },
  { id: "saturn-2-house", planet: "Saturn", house: 2, when: S(2), tone: "good", text: "Buying or building a home tends to work out well." },
  { id: "saturn-2-ketu8", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Ketu", 8] }] }, tone: "neutral", text: "Ketu in house 8 tends to give an innocent nature and soft, simple speech." },
  { id: "saturn-2-jupiter11", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Jupiter", 11] }] }, tone: "watch", text: "Jupiter in house 11 may make you easily swayed and a little passive. Firm decisions help." },
  { id: "saturn-2-h8-trio", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Sun", 8] }, { in: ["Mercury", 8] }, { in: ["Jupiter", 8] }] }, tone: "watch", text: "Sun, Mercury and Jupiter together in house 8 may bring a heavy, gloomy mood at times." },
  { id: "saturn-2-sun8-alone", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Sun", 8] }, { not: { in: ["Mercury", 8] } }, { not: { in: ["Jupiter", 8] } }] }, tone: "watch", text: "Sun alone in house 8 may expose you to unfair blame. Keep records and stay transparent." },
  { id: "saturn-2-rahu2", planet: "Saturn", house: 2, when: { all: [S(2), { in: ["Rahu", 2] }] }, tone: "good", text: "Rahu sharing house 2 with Saturn is counted as a lucky pairing.", remedy: "Visit a temple barefoot and pray there for 43 days." },

  // ---------- Saturn in 3 ----------
  { id: "saturn-3-ketu3", planet: "Saturn", house: 3, when: { all: [S(3), { in: ["Ketu", 3] }] }, tone: "good", text: "Ketu joining Saturn in house 3 tends to bring out Saturn's very best." },
  { id: "saturn-3-sun1-3-5", planet: "Saturn", house: 3, when: { all: [S(3), { in: ["Sun", [1, 3, 5]] }] }, tone: "watch", text: "Sun in house 1, 3 or 5 may sour both Saturn and Ketu. Ears, feet, back, vehicles and a paternal uncle may need care." },
  { id: "saturn-3-rahu3-moon11", planet: "Saturn", house: 3, when: { all: [S(3), { in: ["Rahu", 3] }, { in: ["Moon", 11] }] }, tone: "watch", text: "Rahu with Saturn and Moon in house 11 suggests mother's health needs gentle attention.", remedy: "Float a little rice in running water." },
  { id: "saturn-3-spending", planet: "Saturn", house: 3, when: S(3), tone: "neutral", text: "Health and learning tend to be good, but spending runs high. If Saturn's matters are neglected, favour from authorities and joy from children may feel less.", remedy: "Keep a dog, or keep a dark storeroom at the far end of the house." },
  { id: "saturn-3-ketu3-10-dog", planet: "Saturn", house: 3, when: { all: [S(3), { in: ["Ketu", [3, 10]] }] }, tone: "neutral", text: "With Ketu in house 3 or 10, keeping a brown and black dog is considered helpful.", remedy: "Care for a brown and black dog." },

  // ---------- Saturn in 4 ----------
  { id: "saturn-4-moon10", planet: "Saturn", house: 4, when: { all: [S(4), { in: ["Moon", 10] }] }, tone: "watch", text: "Moon in house 10 may leave mother feeling hurt, and drinking milk at night may not suit you. Avoid laying a foundation at night." },
  { id: "saturn-4-moon2-3", planet: "Saturn", house: 4, when: { all: [S(4), { in: ["Moon", [2, 3]] }] }, tone: "good", text: "Moon in house 2 or 3 tends to give a long time with your parents and a happy married life." },
  { id: "saturn-4-jupiter3", planet: "Saturn", house: 4, when: { all: [S(4), { in: ["Jupiter", 3] }] }, tone: "watch", text: "Jupiter in house 3 may tempt you toward money gained by trickery. Honest gains last longer." },
  { id: "saturn-4-conduct", planet: "Saturn", house: 4, when: S(4), tone: "watch", text: "Harming snakes, heavy drinking, or affairs outside marriage tend to dim this Saturn and drain money. Tablets often suit you better than syrups when unwell.", remedy: "Feed fish or crows, or help labourers. On a Saturday, donate black gram and mustard oil tied in a black cloth." },

  // ---------- Saturn in 5 ----------
  { id: "saturn-5-house48", planet: "Saturn", house: 5, when: S(5), tone: "watch", ages: [48], text: "Building a house in your own name is better postponed until about 48. Let children build with their own earnings.", remedy: "Offer some almonds at a place of worship, bring half home and keep them unopened." },
  { id: "saturn-5-salty", planet: "Saturn", house: 5, when: S(5), tone: "neutral", text: "Mark the birth of a son by sharing salty snacks rather than sweets." },
  { id: "saturn-5-venus-mars10", planet: "Saturn", house: 5, when: { all: [S(5), { in: ["Venus", [7, 8]] }, { in: ["Mars", 10] }] }, tone: "neutral", text: "Venus in house 7 or 8 with Mars in house 10 tends to keep children safe, though they may not fully meet your hopes." },
  { id: "saturn-5-11empty", planet: "Saturn", house: 5, when: { all: [S(5), { empty: 11 }] }, tone: "good", text: "With house 11 empty, this Saturn turns very kind and protective." },
  { id: "saturn-5-jupiter9", planet: "Saturn", house: 5, when: { all: [S(5), { in: ["Jupiter", 9] }] }, tone: "good", ages: [5, 17, 29, 41, 53, 65, 77, 89], text: "Jupiter in house 9 tends to make the 12-year cycle ages of 5, 17, 29, 41 and so on especially rewarding." },
  { id: "saturn-5-ketu4", planet: "Saturn", house: 5, when: { all: [S(5), { in: ["Ketu", 4] }] }, tone: "watch", text: "Ketu in house 4 is fine for children but may be unsettling for the family priest or teacher.", remedy: "Keep three dogs or care for them." },
  { id: "saturn-5-health-ages", planet: "Saturn", house: 5, when: S(5), tone: "watch", ages: [9, 18, 36], text: "Health may need a little extra care around ages 9, 18 and 36.", remedy: "Keep jaggery, a piece of silver and some fennel at home." },

  // ---------- Saturn in 6 ----------
  { id: "saturn-6-marry28", planet: "Saturn", house: 6, when: S(6), tone: "watch", ages: [28], text: "Marrying after about 28 tends to sit better. An early marriage may strain ties with sisters, mother and spouse." },
  { id: "saturn-6-siblings", planet: "Saturn", house: 6, when: S(6), tone: "neutral", text: "Enemies tend to fall away, though a younger brother may act like a rival. The elder son may seem distant but often comes through in the end." },
  { id: "saturn-6-ketu10", planet: "Saturn", house: 6, when: { all: [S(6), { in: ["Ketu", [6, 9, 10, 12]] }] }, tone: "good", text: "Ketu in house 6, 9, 10 or 12 tends to give real talent in sports." },
  { id: "saturn-6-sun12", planet: "Saturn", house: 6, when: { all: [S(6), { in: ["Sun", 12] }] }, tone: "good", text: "Sun in house 12 tends to bring a content, happy spouse." },
  { id: "saturn-6-work", planet: "Saturn", house: 6, when: S(6), tone: "watch", text: "Work or business may throw up needless hurdles, and shoes or machines may give trouble.", remedy: "Donate a pair of shoes. When installing a new machine, keep an old one running beside it." },
  { id: "saturn-6-mars12-rahu1", planet: "Saturn", house: 6, when: { all: [S(6), { in: ["Mars", 12] }, { in: ["Rahu", 1] }] }, tone: "watch", text: "Mars in house 12 with Rahu in house 1 may weigh on an elder brother, a paternal uncle or a maternal uncle. Their wellbeing deserves attention." },
  { id: "saturn-6-venmoon2-rahu8", planet: "Saturn", house: 6, when: { all: [S(6), { in: ["Rahu", 8] }, { any: [{ in: ["Venus", 2] }, { in: ["Moon", 2] }] }] }, tone: "watch", text: "Venus or Moon in house 2 with Rahu in house 8 suggests the health of spouse and mother needs care.", remedy: "When unwell, float a coconut in running water for six days." },

  // ---------- Saturn in 7 ----------
  { id: "saturn-7-jupiter1", planet: "Saturn", house: 7, when: { all: [S(7), { in: ["Jupiter", 1] }] }, tone: "good", text: "Jupiter in house 1 makes this Saturn very helpful, often with gains through government." },
  { id: "saturn-7-partnership", planet: "Saturn", house: 7, when: S(7), tone: "watch", text: "Partnership businesses tend not to suit you. Work in iron, leather or machinery often pays well, and a warm marriage helps wealth grow." },
  { id: "saturn-7-mercury11-marven", planet: "Saturn", house: 7, when: { all: [S(7), { in: ["Mercury", 11] }, { with: ["Mars", "Venus"] }] }, tone: "good", text: "Mercury in house 11 with Mars and Venus together tends to bring large wealth and property." },
  { id: "saturn-7-marry22", planet: "Saturn", house: 7, when: S(7), tone: "neutral", ages: [22], text: "Marriage around age 22 is favoured. A longer delay may bring some eye strain." },
  { id: "saturn-7-mvr-wealth", planet: "Saturn", house: 7, when: { all: [S(7), { in: ["Mercury", [3, 5, 7, 11]] }, { in: ["Venus", [3, 5, 7, 11]] }, { in: ["Rahu", [3, 5, 7, 11]] }] }, tone: "good", text: "Mercury, Venus and Rahu in houses 3, 5, 7 or 11 tend to be good for wealth." },
  { id: "saturn-7-mars-pairs", planet: "Saturn", house: 7, when: { all: [S(7), { any: [{ with: ["Mars", "Jupiter"] }, { with: ["Mars", "Venus"] }] }] }, tone: "good", text: "Mars joined with Jupiter, or Mars joined with Venus, tends to bring plenty of money and comforts." },
  { id: "saturn-7-affairs", planet: "Saturn", house: 7, when: S(7), tone: "watch", text: "If you stray from your marriage, both children's matters and savings may suffer.", remedy: "Keep honey in a brass vessel at home, or care for a black cow." },
  { id: "saturn-7-venus7", planet: "Saturn", house: 7, when: { all: [S(7), { in: ["Venus", 7] }] }, tone: "watch", text: "Venus with Saturn in house 7 may raise strong desires, and the spouse's health may need care." },
  { id: "saturn-7-1empty", planet: "Saturn", house: 7, when: { all: [S(7), { empty: 1 }] }, tone: "watch", text: "With house 1 empty, savings may drain around the time a grandson arrives.", remedy: "Keep a bottle filled with honey at home." },

  // ---------- Saturn in 8 ----------
  { id: "saturn-8-conduct", planet: "Saturn", house: 8, when: S(8), tone: "watch", text: "Meat, eggs and alcohol tend to turn this Saturn harsh. Clean habits keep it calmer, and keeping paperwork clean avoids official trouble.", remedy: "Keep a small square piece of silver with you." },
  { id: "saturn-8-jupiter", planet: "Saturn", house: 8, when: { all: [S(8), { not: { in: ["Jupiter", [6, 7, 10]] } }] }, tone: "good", text: "If Jupiter is strong in the chart, paternal property tends to come to you." },
  { id: "saturn-8-company", planet: "Saturn", house: 8, when: { all: [S(8), { any: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Rahu"].map((p) => ({ in: [p, 8] })) }] }, tone: "watch", text: "A planet sharing house 8 with Saturn may see its own matters suffer. Saturn alone here is far milder." },
  { id: "saturn-8-12empty", planet: "Saturn", house: 8, when: { all: [S(8), { empty: 12 }] }, tone: "watch", text: "With house 12 empty, money may stay tight for long stretches. Regular saving helps." },
  { id: "saturn-8-sun-moon-mars", planet: "Saturn", house: 8, when: { all: [S(8), { any: [{ in: ["Sun", 8] }, { in: ["Moon", 8] }, { in: ["Mars", 8] }] }] }, tone: "watch", text: "Sun, Moon or Mars joining Saturn here may bring a run of hard times in the family.", remedy: "Once a year, float black urad dal with a little mustard oil in running water." },
  { id: "saturn-8-ketu1", planet: "Saturn", house: 8, when: { all: [S(8), { in: ["Ketu", 1] }] }, tone: "good", text: "Ketu in house 1 keeps this Saturn from doing harm." },
  { id: "saturn-8-ketu8", planet: "Saturn", house: 8, when: { all: [S(8), { in: ["Ketu", 8] }] }, tone: "good", text: "Ketu joining Saturn in house 8 tends to make both very helpful." },
  { id: "saturn-8-bath", planet: "Saturn", house: 8, when: S(8), tone: "neutral", text: "Small daily habits are said to soothe this Saturn.", remedy: "Add a spoon of milk to bath water and stand on a wooden plank while bathing." },

  // ---------- Saturn in 9 ----------
  { id: "saturn-9-generous", planet: "Saturn", house: 9, when: S(9), tone: "good", text: "If you are generous to others, this Saturn tends to reward you well. Higher education often goes far, and debt is rarely needed." },
  { id: "saturn-9-three-houses", planet: "Saturn", house: 9, when: S(9), tone: "neutral", text: "If Jupiter is strong, up to three houses or a three-storey home tends to come. Owning more than three may bring trouble." },
  { id: "saturn-9-mercury6-7", planet: "Saturn", house: 9, when: { all: [S(9), { in: ["Mercury", [6, 7]] }] }, tone: "good", text: "Mercury in house 6 or 7 makes this Saturn very favourable." },
  { id: "saturn-9-build36", planet: "Saturn", house: 9, when: S(9), tone: "watch", ages: [36], text: "Avoid starting construction of a house around age 36, especially while a baby is on the way." },
  { id: "saturn-9-roof", planet: "Saturn", house: 9, when: S(9), tone: "watch", text: "Wood and broken timber piled on the roof is considered unlucky.", remedy: "Keep the roof clean and clear." },
  { id: "saturn-9-2empty", planet: "Saturn", house: 9, when: { all: [S(9), { empty: 2 }] }, tone: "watch", text: "With house 2 empty, this Saturn tends to give weaker results." },
  { id: "saturn-9-2empty-nodes", planet: "Saturn", house: 9, when: { all: [S(9), { empty: 2 }, { any: [{ in: ["Rahu", [3, 5]] }, { in: ["Ketu", [3, 5]] }] }] }, tone: "watch", text: "House 2 empty with a node influencing Saturn may make you crafty yet lucky. Avoid lending money." },
  { id: "saturn-9-moon4", planet: "Saturn", house: 9, when: { all: [S(9), { in: ["Moon", 4] }] }, tone: "good", text: "Moon in house 4 tends to give you better fortune than your parents had." },
  { id: "saturn-9-jupiter12", planet: "Saturn", house: 9, when: { all: [S(9), { in: ["Jupiter", 12] }] }, tone: "good", text: "Jupiter in house 12 tends to bring substantial wealth." },
  { id: "saturn-9-late-children", planet: "Saturn", house: 9, when: S(9), tone: "neutral", text: "Children often arrive a bit later in life.", remedy: "Float rice and almonds in running water." },
  { id: "saturn-9-rahu9-drink", planet: "Saturn", house: 9, when: { all: [S(9), { in: ["Rahu", 9] }] }, tone: "watch", text: "With Rahu here too, a drinking habit may undo the good of both planets." },

  // ---------- Saturn in 10 ----------
  { id: "saturn-10-honour-ages", planet: "Saturn", house: 10, when: S(10), tone: "good", ages: [3, 4, 15, 21, 33, 39, 45, 57], text: "Honour and money tend to rise around ages 15, 21, 33, 39, 45 and 57." },
  { id: "saturn-10-alone", planet: "Saturn", house: 10, when: { all: [S(10), { not: { any: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Rahu", "Ketu"].map((p) => ({ in: [p, 10] })) } }] }, tone: "good", text: "Saturn alone in house 10 tends to bring a lift every third year." },
  { id: "saturn-10-jup4-moon1", planet: "Saturn", house: 10, when: { all: [S(10), { in: ["Jupiter", 4] }, { in: ["Moon", 1] }] }, tone: "good", text: "Jupiter in house 4 with Moon in house 1 tends to bring many comforts in life." },
  { id: "saturn-10-2empty", planet: "Saturn", house: 10, when: { all: [S(10), { empty: 2 }] }, tone: "good", text: "With house 2 empty, this Saturn tends to work well." },
  { id: "saturn-10-enemy4", planet: "Saturn", house: 10, when: { all: [S(10), { in: ["Sun", 4] }] }, tone: "watch", ages: [27], text: "Sun in house 4 means harming animals may keep money tight until about 27.", remedy: "Keep Ganga water in a brass vessel at home." },
  { id: "saturn-10-moon4", planet: "Saturn", house: 10, when: { all: [S(10), { in: ["Moon", 4] }] }, tone: "watch", ages: [27], text: "Moon in house 4 means harming animals may keep money tight until about 27.", remedy: "Keep Ganga water in a brass vessel at home." },
  { id: "saturn-10-conduct", planet: "Saturn", house: 10, when: S(10), tone: "watch", text: "Staying away from alcohol and meat tends to wake up your luck. Money may come for a house, but finances can feel tight right after building it.", remedy: "Keep the head covered, avoid milk at night, and treat guests with respect." },

  // ---------- Saturn in 11 ----------
  { id: "saturn-11-ketu5", planet: "Saturn", house: 11, when: { all: [S(11), { in: ["Ketu", 5] }] }, tone: "good", text: "Ketu in house 5 is a classic sign of being blessed with a son." },
  { id: "saturn-11-build", planet: "Saturn", house: 11, when: S(11), tone: "watch", ages: [36, 39, 48, 55], text: "Building a house between 36 and 39 may strain health. Ages 48 to 55 are the better window, and luck tends to settle by 48.", remedy: "Place a pitcher of water at home before starting any important work." },
  { id: "saturn-11-mercury3", planet: "Saturn", house: 11, when: { all: [S(11), { in: ["Mercury", 3] }] }, tone: "good", text: "Mercury in house 3 tends to make both planets helpful." },
  { id: "saturn-11-jupiter11", planet: "Saturn", house: 11, when: { all: [S(11), { in: ["Jupiter", 11] }] }, tone: "good", text: "Jupiter with Saturn in house 11 makes the results even better." },
  { id: "saturn-11-govt", planet: "Saturn", house: 11, when: { all: [S(11), { any: [{ all: [{ in: ["Sun", 10] }, { in: ["Mars", 10] }, { in: ["Moon", 6] }] }, { all: [{ in: ["Sun", 1] }, { in: ["Moon", 2] }] }] }] }, tone: "good", text: "Sun and Mars in house 10 with Moon in 6, or Sun in 1 with Moon in 2, tends to bring government help and steady savings." },
  { id: "saturn-11-venus7", planet: "Saturn", house: 11, when: { all: [S(11), { in: ["Venus", 7] }] }, tone: "good", text: "Venus in house 7 means doing good for others tends to bring happiness back to you." },
  { id: "saturn-11-3empty", planet: "Saturn", house: 11, when: { all: [S(11), { empty: 3 }] }, tone: "watch", text: "With house 3 empty, this Saturn may feel asleep and slow to help." },
  { id: "saturn-11-ethics", planet: "Saturn", house: 11, when: S(11), tone: "watch", text: "Money earned by unfair means tends to backfire, and a south-facing main door may dim results. Do not deceive anyone." },

  // ---------- Saturn in 12 ----------
  { id: "saturn-12-build", planet: "Saturn", house: 12, when: S(12), tone: "neutral", text: "If you start building a house, try to finish it in one go." },
  { id: "saturn-12-sunmars2", planet: "Saturn", house: 12, when: { all: [S(12), { not: { in: ["Sun", 2] } }, { not: { in: ["Mars", 2] } }] }, tone: "good", text: "With neither Sun nor Mars in house 2, nights tend to be restful and pleasant." },
  { id: "saturn-12-darkroom", planet: "Saturn", house: 12, when: { all: [S(12), { any: [{ in: ["Rahu", [3, 6]] }, { in: ["Ketu", [9, 12]] }] }] }, tone: "good", text: "Rahu in house 3 or 6, or Ketu in 9 or 12, tends to bring prosperity as long as the dark inner room of the home is kept intact.", remedy: "Keep 12 almonds in a small tin box in a dark room of the house." },
  { id: "saturn-12-rahu12", planet: "Saturn", house: 12, when: { all: [S(12), { in: ["Rahu", 12] }] }, tone: "good", text: "Rahu with Saturn in house 12 tends to bring all-round prosperity and a shrewd, discreet nature." },
  { id: "saturn-12-conduct", planet: "Saturn", house: 12, when: S(12), tone: "watch", text: "Lying, loose conduct or drinking tends to spoil this Saturn, with eyes and health feeling it first. Business acumen is strong, so keep it honest." },
  { id: "saturn-12-sun12", planet: "Saturn", house: 12, when: { all: [S(12), { in: ["Sun", 12] }] }, tone: "watch", text: "Sun joining Saturn here, especially with a weak Mercury, may bring a quick temper." },
  { id: "saturn-12-parents", planet: "Saturn", house: 12, when: S(12), tone: "watch", text: "Mother's comfort and father's finances may need some looking after." },

  // ---------- Rahu in 1 ----------
  { id: "rahu-1-sun42", planet: "Rahu", house: 1, when: R(1), tone: "watch", ages: [42], text: "Rahu here tends to cloud the Sun's matters wherever Sun sits, easing after about 42." },
  { id: "rahu-1-inlaw-gifts", planet: "Rahu", house: 1, when: R(1), tone: "watch", ages: [40], text: "Avoid taking blue or black clothes or electrical items from in-laws. Rahu-related people and things tend to be unhelpful until about 40." },
  { id: "rahu-1-merket", planet: "Rahu", house: 1, when: { all: [R(1), { with: ["Mercury", "Ketu"] }] }, tone: "watch", text: "Mercury and Ketu together may make this Rahu harsher, and family harmony may need effort." },
  { id: "rahu-1-mars12", planet: "Rahu", house: 1, when: { all: [R(1), { in: ["Mars", 12] }] }, tone: "good", text: "Mars in house 12 keeps this Rahu in check, much like a driver controlling an elephant." },
  { id: "rahu-1-sun9", planet: "Rahu", house: 1, when: { all: [R(1), { in: ["Sun", 9] }] }, tone: "watch", text: "Sun in house 9 may test honesty and religious faith. Idle talk is worth curbing.", remedy: "Keep some rice in a small silver box." },
  { id: "rahu-1-work", planet: "Rahu", house: 1, when: R(1), tone: "neutral", text: "Wealth often comes but expenses run high, and you may switch jobs often.", remedy: "Keep fennel under your pillow at night, or wear silver around the neck." },

  // ---------- Rahu in 2 ----------
  { id: "rahu-2-venus25", planet: "Rahu", house: 2, when: R(2), tone: "neutral", ages: [25], text: "If Rahu is well supported, Venus matters like spouse and comforts tend to go well until about 25." },
  { id: "rahu-2-theft", planet: "Rahu", house: 2, when: R(2), tone: "watch", text: "Keep the home secure during the day, as small thefts are a risk. Savings need guarding." },
  { id: "rahu-2-nature", planet: "Rahu", house: 2, when: R(2), tone: "neutral", text: "You may like giving orders and leaning on others' money while being slow to spend on them. Small careless mistakes are common even for clever people." },
  { id: "rahu-2-inlaws", planet: "Rahu", house: 2, when: R(2), tone: "watch", text: "Avoid accepting electrical gifts from in-laws, and keep a good bond with your mother.", remedy: "Keep a solid silver ball with you, or some saffron in a small silver box." },

  // ---------- Rahu in 3 ----------
  { id: "rahu-3-fearless", planet: "Rahu", house: 3, when: R(3), tone: "good", text: "You tend to be fearless with strong intuition and a gift for writing. Dreams may hint at future events." },
  { id: "rahu-3-loans", planet: "Rahu", house: 3, when: R(3), tone: "watch", text: "Relatives may borrow and not return it. Keep your own debts in check.", remedy: "Keep rice in a small silver box. Avoid keeping a silver elephant." },
  { id: "rahu-3-vsm", planet: "Rahu", house: 3, when: { all: [R(3), { any: [{ in: ["Venus", 3] }, { in: ["Sun", 3] }, { in: ["Mars", 3] }] }] }, tone: "good", text: "Venus, Sun or Mars with Rahu here tends to bring joy from spouse and money, and well-off children." },
  { id: "rahu-3-12occ", planet: "Rahu", house: 3, when: { all: [R(3), { occupied: 12 }] }, tone: "watch", text: "A planet in house 12 may dim the matters of Mercury and Ketu." },
  { id: "rahu-3-mercury3", planet: "Rahu", house: 3, when: { all: [R(3), { in: ["Mercury", 3] }] }, tone: "watch", ages: [22, 23, 34, 35], text: "Mercury with Rahu here may bring a sister some family-life strain around your ages 22-23 or 34-35." },

  // ---------- Rahu in 4 ----------
  { id: "rahu-4-moon1", planet: "Rahu", house: 4, when: { all: [R(4), { in: ["Moon", 1] }] }, tone: "good", text: "Moon in house 1 tends to bring wealth." },
  { id: "rahu-4-sunmars2", planet: "Rahu", house: 4, when: { all: [R(4), { any: [{ in: ["Sun", 2] }, { in: ["Mars", 2] }] }] }, tone: "good", text: "Sun or Mars in house 2 tends to support you here." },
  { id: "rahu-4-moon4", planet: "Rahu", house: 4, when: { all: [R(4), { in: ["Moon", 4] }] }, tone: "neutral", text: "Moon with Rahu in house 4 tends to give a religious bent." },
  { id: "rahu-4-h10", planet: "Rahu", house: 4, when: { all: [R(4), { any: [{ in: ["Sun", 10] }, { in: ["Mars", 10] }, { in: ["Jupiter", 10] }] }] }, tone: "neutral", ages: [24], text: "Sun, Mars or Jupiter in house 10 may mean early money struggles, with a strong turn for the better after about 24." },
  { id: "rahu-4-home", planet: "Rahu", house: 4, when: R(4), tone: "watch", text: "Avoid storing coal, building an underground furnace or tank, or replacing the old roof. If the roof must change, mix some old material into the new.", remedy: "Float barley, coriander or almonds in running water." },

  // ---------- Rahu in 5 ----------
  { id: "rahu-5-mars", planet: "Rahu", house: 5, when: { all: [R(5), { not: { in: ["Mars", [4, 8]] } }] }, tone: "good", text: "If Mars is strong, sons may come one after another." },
  { id: "rahu-5-study", planet: "Rahu", house: 5, when: R(5), tone: "watch", text: "Studies may face hurdles, and big celebrations right after a child's birth are better kept modest.", remedy: "Keep a small silver elephant at home." },
  { id: "rahu-5-brothers", planet: "Rahu", house: 5, when: { all: [R(5), { any: [{ in: ["Sun", [4, 6, 12]] }, { in: ["Moon", [4, 6, 12]] }, { in: ["Mars", [4, 6, 12]] }, { all: [{ in: ["Saturn", 9] }, { in: ["Mars", 9] }] }] }] }, tone: "good", text: "Sun, Moon or Mars in house 4, 6 or 12, or Saturn and Mars in house 9, tends to give more brothers." },
  { id: "rahu-5-moon-sun", planet: "Rahu", house: 5, when: { all: [R(5), { in: ["Moon", 5] }, { in: ["Sun", [1, 5, 11]] }] }, tone: "good", text: "Moon with Rahu and Sun in house 1, 5 or 11 tends to give a spiritual leaning." },
  { id: "rahu-5-children", planet: "Rahu", house: 5, when: R(5), tone: "watch", text: "If there are worries around children, steady small offerings are said to help.", remedy: "Offer almonds at a place of worship for 43 days, or keep five radishes by your wife's pillow overnight and donate them next morning." },

  // ---------- Rahu in 6 ----------
  { id: "rahu-6-dogs", planet: "Rahu", house: 6, when: R(6), tone: "good", text: "Keeping a dog and staying close to an elder brother tends to bring good results. Troubles that come usually pass quickly.", remedy: "Care for a black dog." },
  { id: "rahu-6-venket12", planet: "Rahu", house: 6, when: { all: [R(6), { in: ["Venus", 12] }, { in: ["Ketu", 12] }] }, tone: "watch", text: "For a woman, Venus and Ketu together in house 12 may bring friction with the in-laws." },
  { id: "rahu-6-mars", planet: "Rahu", house: 6, when: { all: [R(6), { in: ["Mars", [4, 8]] }] }, tone: "watch", text: "A weak Mars may bring blood-related health concerns worth checking.", remedy: "Keep a small ball made of coins painted red." },
  { id: "rahu-6-mm12", planet: "Rahu", house: 6, when: { all: [R(6), { any: [{ in: ["Mercury", 12] }, { in: ["Mars", 12] }] }] }, tone: "watch", text: "Mercury or Mars in house 12 may turn this Rahu troublesome, with health dips and money leaks." },
  { id: "rahu-6-company", planet: "Rahu", house: 6, when: R(6), tone: "neutral", text: "Links with foreign lands are likely. Be choosy about company, as shady people may seek you out.", remedy: "Offer blue flowers before Goddess Saraswati for six days." },

  // ---------- Rahu in 7 ----------
  { id: "rahu-7-marry21", planet: "Rahu", house: 7, when: R(7), tone: "watch", ages: [21], text: "Marriage at 21 or earlier tends to be less favourable.", remedy: "Keep Ganga water with a piece of silver in a round silver pot." },
  { id: "rahu-7-mv2-11", planet: "Rahu", house: 7, when: { all: [R(7), { in: ["Mercury", [2, 11]] }, { in: ["Venus", [2, 11]] }] }, tone: "good", text: "Mercury and Venus in house 2 or 11 tend to make this Rahu very helpful." },
  { id: "rahu-7-venus1", planet: "Rahu", house: 7, when: { all: [R(7), { in: ["Venus", 1] }] }, tone: "watch", text: "Venus in house 1 may bring strain to the spouse and to savings.", remedy: "Give your wife a small silver brick to keep." },
  { id: "rahu-7-business", planet: "Rahu", house: 7, when: R(7), tone: "watch", text: "Trading in electrical goods may bring losses, and friends may end up enjoying your wealth. Keeping a dog is not advised here.", remedy: "In times of stress, wash barley in milk and float it in running water." },
  { id: "rahu-7-h11", planet: "Rahu", house: 7, when: { all: [R(7), { in: ["Mercury", 11] }, { in: ["Ketu", 11] }, { in: ["Saturn", 11] }] }, tone: "watch", text: "Mercury, Ketu and Saturn in house 11 suggest avoiding trades tied to these planets." },
  { id: "rahu-7-son42", planet: "Rahu", house: 7, when: { all: [R(7), { in: ["Mars", 5] }, { in: ["Saturn", 5] }] }, tone: "neutral", ages: [42], text: "Mars and Saturn in house 5 may bring a son later, around 42." },

  // ---------- Rahu in 8 ----------
  { id: "rahu-8-mars12", planet: "Rahu", house: 8, when: { all: [R(8), { in: ["Mars", 12] }] }, tone: "good", text: "Mars in house 12 keeps this Rahu from causing harm." },
  { id: "rahu-8-sat2-3", planet: "Rahu", house: 8, when: { all: [R(8), { in: ["Saturn", [2, 3]] }] }, tone: "watch", text: "Saturn in house 2 or 3 may squeeze an uncle's finances and touch children's matters, especially when buying shoes, machines or property." },
  { id: "rahu-8-sun4", planet: "Rahu", house: 8, when: { all: [R(8), { in: ["Sun", 4] }] }, tone: "watch", text: "With Sun in house 4, skip the remedy of floating coins in water." },
  { id: "rahu-8-general", planet: "Rahu", house: 8, when: R(8), tone: "watch", text: "Work may stall, quarrels and needless spending may rise. Gentle routines help.", remedy: "Keep a square piece of silver with you, or offer almonds at a place of worship." },

  // ---------- Rahu in 9 ----------
  { id: "rahu-9-jupiter5", planet: "Rahu", house: 9, when: { all: [R(9), { in: ["Jupiter", 5] }] }, tone: "good", text: "Jupiter in house 5 keeps this Rahu from doing harm." },
  { id: "rahu-9-jupiter11", planet: "Rahu", house: 9, when: { all: [R(9), { in: ["Jupiter", 11] }] }, tone: "watch", text: "Jupiter in house 11 may give less support than expected." },
  { id: "rahu-9-elders", planet: "Rahu", house: 9, when: R(9), tone: "neutral", text: "Good ties with siblings, in-laws and elders and their blessings keep this Rahu kind. Saturn-type trades rarely disappoint.", remedy: "Seek blessings of father, grandfather or elders of that age." },
  { id: "rahu-9-saturn5", planet: "Rahu", house: 9, when: { all: [R(9), { in: ["Saturn", 5] }] }, tone: "watch", text: "Saturn in house 5 may delay children. Patience and care help." },
  { id: "rahu-9-home", planet: "Rahu", house: 9, when: R(9), tone: "watch", text: "An underground furnace or tank, or dirty water running under the doorstep, may sour this Rahu. Spending a lot on holy men tends not to pay off.", remedy: "Keep a dog, avoid blue and black clothes, and apply a saffron tilak." },

  // ---------- Rahu in 10 ----------
  { id: "rahu-10-head", planet: "Rahu", house: 10, when: R(10), tone: "watch", text: "Going bare-headed tends to weaken this Rahu.", remedy: "Wear a cap or keep the head covered, and avoid milk at night." },
  { id: "rahu-10-saturn10", planet: "Rahu", house: 10, when: { all: [R(10), { in: ["Saturn", 10] }] }, tone: "good", text: "Saturn with Rahu in house 10 tends to give the best results." },
  { id: "rahu-10-mars", planet: "Rahu", house: 10, when: { all: [R(10), { in: ["Mars", [4, 8]] }] }, tone: "watch", text: "A weak Mars may turn this Rahu unhelpful. A strong Mars does the opposite." },
  { id: "rahu-10-moon4", planet: "Rahu", house: 10, when: { all: [R(10), { in: ["Moon", 4] }] }, tone: "watch", text: "Moon in house 4 may bring eye strain and headaches." },
  { id: "rahu-10-parents", planet: "Rahu", house: 10, when: R(10), tone: "neutral", text: "Tends to support father and your reputation, while mother's health may need care. Stinginess may create enemies.", remedy: "Feed a blind person with your own hands, or donate jaggery at a temple." },

  // ---------- Rahu in 11 ----------
  { id: "rahu-11-father", planet: "Rahu", house: 11, when: R(11), tone: "watch", ages: [11, 21], text: "Father's or grandfather's finances may tighten after your birth, and gold or Jupiter matters may suffer up to about 11 or 21.", remedy: "Wear gold and give coins to sanitation workers." },
  { id: "rahu-11-saturn3-5", planet: "Rahu", house: 11, when: { all: [R(11), { in: ["Saturn", [3, 5]] }] }, tone: "good", text: "Saturn in house 3 or 5 tends to give a saintly, detached nature." },
  { id: "rahu-11-jupiter3", planet: "Rahu", house: 11, when: { all: [R(11), { in: ["Jupiter", 3] }] }, tone: "neutral", text: "With Jupiter in house 3, wear iron instead of gold as the remedy.", remedy: "Wear a seamless iron ring." },
  { id: "rahu-11-mars3", planet: "Rahu", house: 11, when: { all: [R(11), { in: ["Mars", 3] }] }, tone: "watch", text: "Mars in house 3 may bring a brother neck troubles or affect father's elder brother." },
  { id: "rahu-11-mars-weak", planet: "Rahu", house: 11, when: { all: [R(11), { in: ["Mars", [4, 8]] }] }, tone: "watch", text: "A weak Mars may mean comforts the family had before your birth thin out. Guard against waste and theft.", remedy: "Drink water from a silver glass." },

  // ---------- Rahu in 12 ----------
  { id: "rahu-12-sleep", planet: "Rahu", house: 12, when: R(12), tone: "watch", text: "Sleep may be poor, and lying or dishonesty makes it worse.", remedy: "Keep fennel and sugar under your pillow, and eat meals in the kitchen." },
  { id: "rahu-12-mars", planet: "Rahu", house: 12, when: { all: [R(12), { not: { in: ["Mars", [4, 8]] } }] }, tone: "good", text: "A strong Mars tends to clear away this Rahu's troubles." },
  { id: "rahu-12-sisters", planet: "Rahu", house: 12, when: R(12), tone: "neutral", text: "Much money may go on daughters or sisters.", remedy: "Regularly give a small share of income to a daughter or sister." },
  { id: "rahu-12-yoga", planet: "Rahu", house: 12, when: R(12), tone: "watch", text: "If Saturn is weak, avoid extreme austerities or harsh yoga practices. Keep spiritual practice gentle." },
  { id: "rahu-12-venus", planet: "Rahu", house: 12, when: { all: [R(12), { in: ["Venus", [10, 11]] }] }, tone: "good", text: "Venus in house 10 or 11 may bring more daughters along with good wealth." },
  { id: "rahu-12-sneeze", planet: "Rahu", house: 12, when: R(12), tone: "neutral", text: "Avoid starting new ventures in a rush.", remedy: "If someone sneezes as you leave for work, pause a moment before going." },

  // ---------- Ketu in 1 ----------
  { id: "ketu-1-son", planet: "Ketu", house: 1, when: K(1), tone: "neutral", text: "If a son is hoped for, self-restraint in desires is said to help. Planned trips may get cancelled at the last minute." },
  { id: "ketu-1-sun6-7", planet: "Ketu", house: 1, when: { all: [K(1), { in: ["Sun", [6, 7]] }] }, tone: "neutral", text: "Sun in house 6 or 7 does well, but Ketu may turn testing after marriage. Saturn remedies help." },
  { id: "ketu-1-sun7", planet: "Ketu", house: 1, when: { all: [K(1), { in: ["Sun", 7] }] }, tone: "watch", text: "Sun in house 7 suggests health needs care." },
  { id: "ketu-1-2-7empty", planet: "Ketu", house: 1, when: { all: [K(1), { any: [{ empty: 2 }, { empty: 7 }] }] }, tone: "watch", text: "An empty house 2 or 7 may weaken Venus and Mercury matters like marriage and trade.", remedy: "Offer a coconut at a place of worship, or keep a red-painted iron ball." },
  { id: "ketu-1-sweets", planet: "Ketu", house: 1, when: K(1), tone: "neutral", text: "A traditional custom for this placement.", remedy: "Avoid handing sweets to your son in the evening or your daughter in the morning." },

  // ---------- Ketu in 2 ----------
  { id: "ketu-2-sun12", planet: "Ketu", house: 2, when: { all: [K(2), { in: ["Sun", 12] }] }, tone: "good", ages: [24], text: "Sun in house 12 tends to start earnings around 24 and give a happy life." },
  { id: "ketu-2-moonmars8", planet: "Ketu", house: 2, when: { all: [K(2), { any: [{ in: ["Moon", 8] }, { in: ["Mars", 8] }] }] }, tone: "watch", ages: [16, 22], text: "Moon or Mars in house 8 may bring their matters under strain around 16 and 22." },
  { id: "ketu-2-travel", planet: "Ketu", house: 2, when: K(2), tone: "neutral", text: "Work often keeps you moving within your own country. Earnings may be good but saving takes effort.", remedy: "Apply a saffron tilak, or offer saffron and sesame at a place of worship." },

  // ---------- Ketu in 3 ----------
  { id: "ketu-3-south", planet: "Ketu", house: 3, when: K(3), tone: "watch", text: "A south-facing home entrance may bring worries around sons. Holding grudges against brothers tends to backfire.", remedy: "Wear gold in the ears, and avoid green clothes." },
  { id: "ketu-3-mars12", planet: "Ketu", house: 3, when: { all: [K(3), { in: ["Mars", 12] }] }, tone: "good", text: "Mars in house 12 tends to make Ketu helpful once a son is born." },
  { id: "ketu-3-mars4-moon3", planet: "Ketu", house: 3, when: { all: [K(3), { in: ["Mars", 4] }, { in: ["Moon", 3] }] }, tone: "watch", text: "Mars in house 4 with Moon in house 3 may keep money tight. Careful budgeting helps." },
  { id: "ketu-3-moonmars8", planet: "Ketu", house: 3, when: { all: [K(3), { in: ["Moon", 8] }, { in: ["Mars", 8] }] }, tone: "watch", text: "Moon and Mars together in house 8 with a south entrance may bring concerns for children every few years.", remedy: "Float jaggery, rice or wheat in running water." },

  // ---------- Ketu in 4 ----------
  { id: "ketu-4-mother", planet: "Ketu", house: 4, when: K(4), tone: "watch", text: "Mother's wellbeing and money may need care, and joy from a maternal uncle may be less.", remedy: "Float a yellow lemon in running water." },
  { id: "ketu-4-jupiter", planet: "Ketu", house: 4, when: { all: [K(4), { not: { in: ["Jupiter", [6, 7, 10]] } }] }, tone: "neutral", text: "A strong Jupiter is good for father. A son may come with the blessings of a family priest or teacher.", remedy: "Give yellow clothes to the family priest and take his blessings." },

  // ---------- Ketu in 5 ----------
  { id: "ketu-5-pitru", planet: "Ketu", house: 5, when: { all: [K(5), { any: [{ in: ["Mercury", [2, 9, 12]] }, { in: ["Venus", [2, 9, 12]] }, { in: ["Rahu", [2, 9, 12]] }, { in: ["Jupiter", [6, 7, 8, 10]] }] }] }, tone: "watch", text: "Jupiter's rivals in houses 2, 9 or 12, or a weak Jupiter, call for honouring ancestors.", remedy: "Perform the annual shraddh for ancestors." },
  { id: "ketu-5-character", planet: "Ketu", house: 5, when: K(5), tone: "good", text: "Good conduct in youth tends to make this Ketu kind.", remedy: "Float fennel, jaggery and rice in running water." },
  { id: "ketu-5-smj", planet: "Ketu", house: 5, when: { all: [K(5), { in: ["Sun", [4, 6, 12]] }, { in: ["Moon", [4, 6, 12]] }, { in: ["Jupiter", [4, 6, 12]] }] }, tone: "good", text: "Sun, Moon and Jupiter in houses 4, 6 or 12 tend to bring several sons and good finances." },
  { id: "ketu-5-sat9-ven4", planet: "Ketu", house: 5, when: { all: [K(5), { in: ["Saturn", 9] }, { in: ["Venus", 4] }] }, tone: "good", text: "Saturn in house 9 with Venus in house 4 tends to keep children well and marriage happy." },
  { id: "ketu-5-moonmars3-4", planet: "Ketu", house: 5, when: { all: [K(5), { any: [{ in: ["Moon", [3, 4]] }, { in: ["Mars", [3, 4]] }] }] }, tone: "watch", text: "Moon or Mars in house 3 or 4 may weaken finances and cloud thinking.", remedy: "Donate items of Moon and Mars, such as rice or red lentils." },

  // ---------- Ketu in 6 ----------
  { id: "ketu-6-moon2", planet: "Ketu", house: 6, when: { all: [K(6), { in: ["Moon", 2] }] }, tone: "watch", text: "Moon in house 2 tends to weaken this Ketu." },
  { id: "ketu-6-alone", planet: "Ketu", house: 6, when: { all: [K(6), { not: { any: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].map((p) => ({ in: [p, 6] })) } }] }, tone: "good", text: "Ketu alone here tends to be good for you and helpful to father, though less so for other relatives." },
  { id: "ketu-6-jupiter2", planet: "Ketu", house: 6, when: { all: [K(6), { in: ["Jupiter", 2] }] }, tone: "good", text: "Jupiter in house 2 tends to support your overall wellbeing." },
  { id: "ketu-6-venus6", planet: "Ketu", house: 6, when: { all: [K(6), { in: ["Venus", 6] }] }, tone: "watch", text: "Venus with Ketu in house 6 may weaken both and bring timidity." },
  { id: "ketu-6-company", planet: "Ketu", house: 6, when: { all: [K(6), { any: ["Sun", "Moon", "Mars", "Jupiter", "Venus", "Saturn"].map((p) => ({ in: [p, 6] })) }] }, tone: "watch", text: "Any planet other than Mercury sharing house 6 with Ketu may see its own matters suffer.", remedy: "Wear a gold bracelet on the left hand, or drink milk with a pinch of saffron." },
  { id: "ketu-6-feet", planet: "Ketu", house: 6, when: K(6), tone: "watch", text: "If Jupiter or Venus is weak, feet and the spouse's health may need care. Lower-belly complaints can be hard to pin down, so get them checked.", remedy: "Offer three bananas at a temple for 43 days." },

  // ---------- Ketu in 7 ----------
  { id: "ketu-7-speech", planet: "Ketu", house: 7, when: K(7), tone: "watch", text: "Harsh words, pride or broken promises tend to turn this Ketu against you. Enemies usually fade on their own.", remedy: "Donate Saturn items such as black sesame at a place of worship." },
  { id: "ketu-7-wealth24", planet: "Ketu", house: 7, when: K(7), tone: "good", ages: [24], text: "A well placed Ketu here often builds solid savings by about 24 that last a long time." },
  { id: "ketu-7-mercury2", planet: "Ketu", house: 7, when: { all: [K(7), { in: ["Mercury", 2] }] }, tone: "watch", text: "Mercury in house 2 may dim Ketu's results." },
  { id: "ketu-7-mercury7", planet: "Ketu", house: 7, when: { all: [K(7), { in: ["Mercury", 7] }] }, tone: "good", ages: [34], text: "Mercury with Ketu here, with work in Mercury trades like computers or stationery, tends to turn favourable after 34." },

  // ---------- Ketu in 8 ----------
  { id: "ketu-8-mv", planet: "Ketu", house: 8, when: { all: [K(8), { not: { in: ["Mercury", [3, 12]] } }, { not: { in: ["Venus", [1, 6, 9]] } }] }, tone: "neutral", text: "Strong Mercury and Venus tend to soften this Ketu a lot." },
  { id: "ketu-8-mercury6", planet: "Ketu", house: 8, when: { all: [K(8), { in: ["Mercury", 6] }] }, tone: "good", ages: [34], text: "Mercury in house 6 tends to favour a son around 34." },
  { id: "ketu-8-no-remedy", planet: "Ketu", house: 8, when: { all: [K(8), { any: [{ with: ["Sun", "Mercury"] }, { in: ["Jupiter", [1, 2]] }, { in: ["Moon", 2] }] }] }, tone: "good", text: "Sun with Mercury, Jupiter in house 1 or 2, or Moon in house 2 makes this Ketu benign, with no remedy needed." },
  { id: "ketu-8-2empty", planet: "Ketu", house: 8, when: { all: [K(8), { empty: 2 }] }, tone: "watch", text: "An empty house 2 suggests children's matters need care.", remedy: "Feed dogs regularly." },
  { id: "ketu-8-company", planet: "Ketu", house: 8, when: { all: [K(8), { any: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].map((p) => ({ in: [p, 8] })) }] }, tone: "watch", text: "Another planet with Ketu in house 8 tends to make Ketu harsher." },
  { id: "ketu-8-mars4", planet: "Ketu", house: 8, when: { all: [K(8), { in: ["Mars", 4] }, { in: ["Jupiter", [6, 12]] }] }, tone: "watch", text: "Mars in house 4 with Jupiter in 6 or 12 may weigh on children and money." },
  { id: "ketu-8-h7", planet: "Ketu", house: 8, when: { all: [K(8), { in: ["Saturn", 7] }] }, tone: "watch", text: "Saturn in house 7 may strain married life and home." },
  { id: "ketu-8-mars7", planet: "Ketu", house: 8, when: { all: [K(8), { in: ["Mars", 7] }] }, tone: "watch", text: "Mars in house 7 may strain married life and home.", remedy: "Donate a black and white blanket at a place of worship." },

  // ---------- Ketu in 9 ----------
  { id: "ketu-9-mars3", planet: "Ketu", house: 9, when: { all: [K(9), { in: ["Mars", 3] }] }, tone: "watch", text: "Mars in house 3 may dim Ketu, so joints, ears and the urinary system deserve care." },
  { id: "ketu-9-gifts", planet: "Ketu", house: 9, when: K(9), tone: "good", text: "Giving small gifts to a daughter's son, a sister's son or a wife's brother tends to strengthen this Ketu.", remedy: "Keep some gold at home." },
  { id: "ketu-9-sun7", planet: "Ketu", house: 9, when: { all: [K(9), { in: ["Sun", 7] }] }, tone: "neutral", ages: [22], text: "Sun in house 7 means Ketu's good results tend to open up after about 22." },
  { id: "ketu-9-jupiter7", planet: "Ketu", house: 9, when: { all: [K(9), { in: ["Jupiter", 7] }] }, tone: "neutral", ages: [16], text: "Jupiter in house 7 means Ketu's good results tend to open up after about 16." },
  { id: "ketu-9-father", planet: "Ketu", house: 9, when: K(9), tone: "good", ages: [12, 24, 48], text: "Father's finances often improve after your birth, growing firm by your 12th, 24th or 48th year. Life often takes you to another city or country." },
  { id: "ketu-9-jupiter2", planet: "Ketu", house: 9, when: { all: [K(9), { in: ["Jupiter", 2] }] }, tone: "good", text: "Jupiter in house 2 tends to bless the father's side and may bring a high post." },

  // ---------- Ketu in 10 ----------
  { id: "ketu-10-brothers", planet: "Ketu", house: 10, when: K(10), tone: "good", text: "Treating brothers well, even forgiving their mistakes, tends to keep crises away. Staying faithful in marriage matters a lot.", remedy: "Keep honey in a silver pot." },
  { id: "ketu-10-saturn6", planet: "Ketu", house: 10, when: { all: [K(10), { in: ["Saturn", 6] }] }, tone: "good", text: "Saturn in house 6 tends to give talent for sports and a name in it." },
  { id: "ketu-10-saturn-weak", planet: "Ketu", house: 10, when: { all: [K(10), { in: ["Saturn", [1, 4, 5]] }] }, tone: "watch", ages: [48], text: "A troubled Saturn may make Ketu harsh too, easing after about 48. Build a house and keep a dog only after 48." },
  { id: "ketu-10-mars10", planet: "Ketu", house: 10, when: { all: [K(10), { in: ["Mars", 10] }] }, tone: "watch", text: "Mars with Ketu in house 10 may test character and bring hurdles in marriage and business." },

  // ---------- Ketu in 11 ----------
  { id: "ketu-11-saturn3", planet: "Ketu", house: 11, when: { all: [K(11), { in: ["Saturn", 3] }] }, tone: "good", text: "Saturn in house 3 keeps this Ketu harmless." },
  { id: "ketu-11-mercury3", planet: "Ketu", house: 11, when: { all: [K(11), { in: ["Mercury", 3] }] }, tone: "watch", text: "Mercury in house 3 may cancel out Ketu's support." },
  { id: "ketu-11-mother", planet: "Ketu", house: 11, when: K(11), tone: "watch", text: "Your mother's eyes and heart may need care around the birth of a son or grandson. You tend to earn your own wealth.", remedy: "Wear gold or yellow, or drink milk with a pinch of saffron." },
  { id: "ketu-11-radish", planet: "Ketu", house: 11, when: K(11), tone: "neutral", text: "A custom for a smooth first pregnancy is followed with this placement.", remedy: "The wife keeps a radish by her pillow overnight and donates it at a temple next morning." },

  // ---------- Ketu in 12 ----------
  { id: "ketu-12-6enemy", planet: "Ketu", house: 12, when: { all: [K(12), { any: [{ in: ["Moon", 6] }, { in: ["Mars", 6] }] }] }, tone: "watch", text: "Moon or Mars in house 6 may delay a son." },
  { id: "ketu-12-6empty", planet: "Ketu", house: 12, when: { all: [K(12), { empty: 6 }] }, tone: "good", text: "With house 6 empty, wealth, ancestral property and a happy married life tend to come." },
  { id: "ketu-12-marsrahu6", planet: "Ketu", house: 12, when: { all: [K(12), { in: ["Mars", 6] }, { in: ["Rahu", 6] }] }, tone: "neutral", ages: [21], text: "Mars and Rahu together in house 6 may delay children until after about 21." },
  { id: "ketu-12-moon6", planet: "Ketu", house: 12, when: { all: [K(12), { in: ["Moon", 6] }] }, tone: "neutral", ages: [32], text: "Moon in house 6 may delay children until after about 32." },
  { id: "ketu-12-sun6", planet: "Ketu", house: 12, when: { all: [K(12), { in: ["Sun", 6] }] }, tone: "neutral", ages: [42], text: "Sun in house 6 may delay children until after about 42." },
  { id: "ketu-12-venus6", planet: "Ketu", house: 12, when: { all: [K(12), { in: ["Venus", 6] }] }, tone: "neutral", ages: [25], text: "Venus in house 6 may delay children until after about 25." },
  { id: "ketu-12-moon2", planet: "Ketu", house: 12, when: { all: [K(12), { in: ["Moon", 2] }] }, tone: "watch", text: "Moon in house 2 may mean that mother's matters and a son's matters do not both flourish at once. Give both balanced attention." },
  { id: "ketu-12-dogs", planet: "Ketu", house: 12, when: K(12), tone: "neutral", text: "Building a house tends to go well, and a son is often a pillar of life. Harming dogs may cloud children's matters.", remedy: "Keep and care for a dog." },
]
