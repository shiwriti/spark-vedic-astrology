// Lal Kitab remedies, paraphrased. Only optional, low-cost, harmless items are kept.
// Gemstones, costly rituals, alcohol, anything involving harm to animals and anything unsafe are left out on purpose.

export const HOUSE_REMEDIES = {
  1: ["Keep your conduct clean, since remedies are said to work only alongside good character.", "Touch the feet of elders or simply greet them warmly and take their blessings.", "Pick a good day before starting something new."],
  2: ["Avoid taking gifts or free food from others for a while, especially silver.", "Stay out of quarrels and keep your dealings fair.", "Offer milk to holy people or the needy instead of curd."],
  3: ["Keep a simple vegetarian diet at home.", "Respect elders and keep away from bad company.", "Share almonds, dry fruit and sugar sweets with young girls on a festive day.", "Give items linked to the Moon such as rice or milk."],
  4: ["Feed and clothe people in need.", "Take your mother's blessings morning and evening.", "Keep a tulsi plant and care for it.", "Avoid making or selling silver jewellery for a while.", "Avoid bringing new iron goods into the home or giving them away."],
  5: ["Keep your promises and avoid lies.", "Look after small children and birds.", "Feed jaggery to a cow, or barley bread to dogs.", "Keep up family customs instead of dropping them."],
  6: ["Feed ants a little sugar.", "Feed dogs millet bread.", "Keep a pot of water near your pillow at night.", "Respect your father and grandfather and take their blessings.", "Avoid accepting gifts for a while."],
  7: ["Before heading out for work, eat a small piece of jaggery and drink some water.", "Go easy on salt.", "Speak gently and keep relations sweet with everyone.", "Care for a cow or feed a calf a sweet."],
  8: ["Care for a white cow if you can.", "Avoid selling old family utensils or jewellery.", "Neither lend nor borrow money if you can avoid it.", "Give rice, milk or curd to those in need.", "Keep calm and avoid mocking others."],
  9: ["Keep your conduct high and your temper cool.", "Eat a little sweet before starting a task.", "Avoid bringing home gifts or items from places of worship.", "Respect your elder brother and take his blessings."],
  10: ["Keep your head covered with a cap or scarf.", "Avoid wearing black often.", "Keep your worries to yourself rather than sharing them with outsiders.", "Release a copper coin into running water daily for 43 days."],
  11: ["Stay honest and never act as a false witness.", "Keep some dry fruit near your pillow at night and share it at a temple the next day.", "Plant a flowering tree or care for an animal at home."],
  12: ["Hold a simple prayer at home from time to time.", "Open windows early in the morning to let light and air in.", "Keep a tulsi plant at home.", "Stay well away from shady or dishonest dealings."],
};

export const WEAK_PLANET_REMEDIES = {
  Sun: ["Eat something sweet and drink water before leaving home for work.", "Release a little jaggery into running water.", "Give wheat or a copper item to someone in need."],
  Moon: ["Keep a pot of water or milk by your bed at night and pour it at the root of a tree in the morning.", "Take the blessings of your mother and elders.", "Give rice or milk to those in need."],
  Mars: ["Share sweets with others.", "Give red lentils (masoor) to someone in need.", "Release sesame and jaggery sweets (rewari) into running water."],
  Mercury: ["Keep your teeth clean.", "Give whole green moong to someone in need.", "Release a copper coin with a hole into running water.", "Get stopped clocks repaired or give them away."],
  Jupiter: ["Wear a cap or keep your head covered.", "Put a small turmeric or saffron mark on your forehead.", "Give gram lentils at a temple.", "Care for a peepal tree."],
  Venus: ["Set aside the first bite of your meal for a cow.", "Feed a cow green fodder.", "Wear clean, neat clothes."],
  Saturn: ["Look at your face in a pot of mustard oil and give it away.", "Feed crows a piece of bread.", "Brush with a neem or babool twig.", "Give black urad lentils to someone in need."],
  Rahu: ["Keep good relations with your in-laws.", "Keep your head covered.", "Wash some barley in milk and release it into running water.", "Give radish to someone in need."],
  Ketu: ["Feed dogs a piece of bread.", "Look after a dog if you can.", "Give sesame seeds to someone in need."],
};

// Precautions. `when` is a chart condition (lal_kitab_cond.js) or { weak: planet }. Items without it always apply.
export const GENERAL_PRECAUTIONS = [
  { text: "Do one remedy at a time, in daylight, for 40 to 43 days in a row." },
  { text: "Remedy only planets that are clearly troubled. Remedying a planet that is doing fine can upset it." },
  { text: "Remedies work best alongside honest conduct and respect for elders." },
  { text: "While Saturn is troubled, avoid giving away iron goods or utensils.", when: { weak: "Saturn" } },
  { text: "With Venus in house 10, think twice before taking on a new pet.", when: { in: ["Venus", 10] } },
  { text: "With Jupiter in house 7, give help in other ways than handing out grain.", when: { in: ["Jupiter", 7] } },
  { text: "With Saturn in house 9, prefer home-cooked food over meals cooked in others' homes.", when: { in: ["Saturn", 9] } },
  { text: "With the Moon in house 7, avoid funding the building of shelters or temples.", when: { in: ["Moon", 7] } },
  { text: "With Rahu in house 5, avoid lending money.", when: { in: ["Rahu", 5] } },
];

// Moving a troubled planet's influence to a kinder house, by what you do with its items.
// The tradition warns this only works where the planet already has a path (an aspect) to that house.
export const DISPLACEMENT = {
  summary: "A planet's influence can be steered towards a kinder house by what you do with the items it rules. It only works where the planet already looks at that house.",
  houses: { 1: "give its items away", 2: "keep its items at home with devotion", 3: "wear a metal item of the planet around the neck",
    4: "release its items into running water", 5: "share its items with people in need", 6: "give away an animal linked to it",
    7: "release its items into running water", 8: "bury its items in a quiet open spot", 9: "wear or carry its items",
    10: "offer its items at a temple", 11: "gift its items to your mother or her sister", 12: "bury its items near the left side of the main door" },
};
