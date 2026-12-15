"""Structured learning path for the Vedic astrology learning app.

Pure data, no logic. Placeholders in chart_steps and chart_quiz text are
filled by the engine with values from the user's chart. All examples in
worked_example are hypothetical. Content describes traditional Parashari
associations and is not presented as established science or as advice.
"""

LESSONS = [
    # ------------------------------------------------------------------ 1
    {
        "id": "signs-1",
        "level": "Beginner",
        "module": "Foundations",
        "title": "The 12 signs (rashis)",
        "minutes": 6,
        "sections": [
            {
                "heading": "A circle of twelve",
                "text": "The zodiac is a 360-degree circle along the Sun's apparent path. Vedic astrology divides it into twelve signs (rashis) of 30 degrees each, from Aries (Mesha) to Pisces (Meena).\n\nEvery planet in your chart sits in one of these signs, and the sign colours how that planet is traditionally described as expressing itself.",
            },
            {
                "heading": "Sidereal, not tropical",
                "text": "Vedic astrology uses the sidereal zodiac, which is aligned with the fixed stars. Western astrology usually uses the tropical zodiac, which is aligned with the seasons.\n\nThe difference between them, called the ayanamsha, is currently about 24 degrees. This is why your Vedic Sun sign is often one sign earlier than your Western Sun sign. This app uses the Lahiri ayanamsha by default, the standard adopted in India in 1955.",
            },
            {
                "heading": "Element, modality and lord",
                "text": "Each sign has an element (fire, earth, air or water), a modality (movable, fixed or dual) and an odd or even nature. Fire signs are Aries, Leo and Sagittarius. Earth signs are Taurus, Virgo and Capricorn, air signs are Gemini, Libra and Aquarius, and water signs are Cancer, Scorpio and Pisces.\n\nMost importantly, each sign has a ruling planet. Mars rules Aries and Scorpio, Venus rules Taurus and Libra, Mercury rules Gemini and Virgo, the Moon rules Cancer, the Sun rules Leo, Jupiter rules Sagittarius and Pisces, and Saturn rules Capricorn and Aquarius.",
            },
            {
                "heading": "Why lords matter",
                "text": "In Parashari astrology the lord of a sign carries the affairs of that sign wherever it goes. Learning the twelve sign lords by heart is the single most useful early step, because almost every later technique depends on it.\n\nRahu and Ketu are usually not given signs of their own, though conventions differ: some schools assign them co-lordship of Aquarius and Scorpio.",
            },
        ],
        "worked_example": {
            "title": "Reading a sign in a hypothetical chart",
            "text": "Imagine a hypothetical chart where Venus sits in Capricorn.\n\nStep 1: Capricorn is an earth sign, so its traditional tone is practical and grounded.\n\nStep 2: It is movable, linked with initiative and getting things started.\n\nStep 3: Its lord is Saturn, so Venus here depends partly on Saturn's condition. Venus and Saturn are natural friends, so Venus is traditionally described as reasonably comfortable.\n\nStep 4: Putting it together, a practitioner might describe this Venus as expressing affection and taste in a steady, responsible, practical way. This is a starting description, not a conclusion.",
        },
        "chart_steps": [
            {"text": "Your Lagna (rising sign) is {lagna_sign}. It is the 1st house of your chart and the most personal sign in it.", "highlight": ["lagna", "house:1"]},
            {"text": "Your Moon is in {moon_sign}, in house {moon_house}. In India, the Moon sign is often what people mean when they ask for your rashi.", "highlight": ["moon"]},
            {"text": "Your Sun is in {sun_sign}, in house {sun_house}. Because this is the sidereal sign, it may differ from the Sun sign you know from Western astrology.", "highlight": ["sun"]},
            {"text": "The lord of your Lagna sign {lagna_sign} is {lagna_lord}, which sits in {lagna_lord_sign}. Notice how one sign leads you to a planet, and that planet leads you to another sign.", "highlight": ["lagna", "lord:1"]},
        ],
        "quiz": [
            {"q": "How many degrees does each sign span?", "options": ["30", "12", "13°20′", "15"], "answer": 0, "explain": "The 360-degree zodiac divided into twelve signs gives 30 degrees per sign."},
            {"q": "Which planet rules both Gemini and Virgo?", "options": ["Venus", "Mercury", "Jupiter", "Moon"], "answer": 1, "explain": "Mercury rules Gemini and Virgo."},
            {"q": "Which zodiac does Vedic astrology use?", "options": ["Tropical", "Sidereal", "Heliocentric", "Draconic"], "answer": 1, "explain": "Vedic astrology uses the sidereal zodiac, aligned with the fixed stars, via an ayanamsha correction."},
            {"q": "Which of these is a fixed sign?", "options": ["Aries", "Gemini", "Leo", "Capricorn"], "answer": 2, "explain": "The fixed signs are Taurus, Leo, Scorpio and Aquarius."},
        ],
        "chart_quiz": [
            {"q": "In your chart, which sign is your Lagna?", "answer_key": "lagna_sign", "options_from": "signs", "explain": "Your Lagna is {lagna_sign}, the sign rising in the east at your birth time and place."},
            {"q": "Which sign is your Moon in?", "answer_key": "moon_sign", "options_from": "signs", "explain": "Your Moon is in {moon_sign}, which is your Moon sign or rashi."},
        ],
        "key_terms": ["rashi", "sidereal-zodiac", "tropical-zodiac", "ayanamsha", "lahiri"],
        "references": ["bphs", "knrao-learn", "sutton-essentials", "lahiri-icrc"],
    },
    # ------------------------------------------------------------------ 2
    {
        "id": "planets-1",
        "level": "Beginner",
        "module": "Foundations",
        "title": "The nine grahas",
        "minutes": 7,
        "sections": [
            {
                "heading": "Nine, not ten",
                "text": "Vedic astrology works with nine grahas: the Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu and Ketu. The outer planets Uranus, Neptune and Pluto are not part of classical Parashari astrology.\n\nGraha means one who grasps. Each graha is traditionally said to take hold of certain themes in life.",
            },
            {
                "heading": "What each graha signifies",
                "text": "The Sun is linked with self, vitality, father and authority. The Moon with mind, feelings and mother. Mars with energy, courage and siblings. Mercury with intellect, speech and trade. Jupiter with wisdom, teachers and growth. Venus with love, art and comfort. Saturn with discipline, time and hard work.\n\nThese are called karakatvas, the natural significations of each planet.",
            },
            {
                "heading": "Rahu and Ketu",
                "text": "Rahu and Ketu are the two lunar nodes: the points where the Moon's orbit crosses the Sun's apparent path. They have no physical body and are called shadow planets.\n\nThey are always exactly opposite each other. Rahu is traditionally linked with desire and the unfamiliar, Ketu with detachment and insight. Software may use the mean node or the true node. Conventions differ, and the two can be about a degree apart.",
            },
            {
                "heading": "Benefic and malefic by nature",
                "text": "Jupiter and Venus are natural benefics. The Moon is a benefic when bright, and Mercury when not joined by malefics. Saturn, Mars, Rahu and Ketu are natural malefics, and the Sun is a mild malefic.\n\nThese labels describe nature, not destiny. A natural malefic can be very helpful in the right houses, and later lessons show how house lordship changes a planet's role for each chart.",
            },
        ],
        "worked_example": {
            "title": "Describing a planet in a hypothetical chart",
            "text": "Take a hypothetical chart with Mars in Leo.\n\nStep 1: Mars signifies energy, courage and action.\n\nStep 2: Leo is a fire sign ruled by the Sun, and the Sun is a natural friend of Mars, so Mars is traditionally considered comfortable here.\n\nStep 3: Mars is a natural malefic, so its expression is described as assertive and direct.\n\nStep 4: A first description might be: confident, energetic action with a wish to lead. Later we will add the house, the lordship and the aspects before saying anything more specific.",
        },
        "chart_steps": [
            {"text": "Your Jupiter is in {jupiter_sign} (house {jupiter_house}) and your Saturn is in {saturn_sign} (house {saturn_house}). These two slow planets anchor many timing techniques.", "highlight": ["planet:Jupiter", "planet:Saturn"]},
            {"text": "Your Mars is in {mars_sign} (house {mars_house}) and your Venus is in {venus_sign} (house {venus_house}).", "highlight": ["planet:Mars", "planet:Venus"]},
            {"text": "Your Mercury is in {mercury_sign} (house {mercury_house}) and your Sun in {sun_sign} (house {sun_house}). Mercury always stays within about 28 degrees of the Sun, so they are often in the same or neighbouring signs.", "highlight": ["planet:Mercury", "sun"]},
            {"text": "Your Rahu is in {rahu_sign} (house {rahu_house}) and your Ketu is in {ketu_sign} (house {ketu_house}). Notice that they are always six signs apart.", "highlight": ["planet:Rahu", "planet:Ketu"]},
        ],
        "quiz": [
            {"q": "Which of these is NOT one of the nine grahas?", "options": ["Rahu", "Uranus", "Ketu", "Saturn"], "answer": 1, "explain": "Uranus is not used in classical Parashari astrology. The nine grahas are the seven visible planets plus Rahu and Ketu."},
            {"q": "Rahu and Ketu are best described as:", "options": ["Moons of Jupiter", "Lunar nodes", "Fixed stars", "Asteroids"], "answer": 1, "explain": "They are the north and south lunar nodes, mathematical points where the Moon's path crosses the ecliptic."},
            {"q": "Which planet is traditionally the karaka of wisdom and teachers?", "options": ["Mercury", "Saturn", "Jupiter", "Mars"], "answer": 2, "explain": "Jupiter (Guru) is the natural significator of wisdom, teachers and growth."},
            {"q": "Which planets are always exactly opposite each other?", "options": ["Sun and Moon", "Venus and Mars", "Rahu and Ketu", "Jupiter and Saturn"], "answer": 2, "explain": "Rahu and Ketu are 180 degrees apart by definition."},
        ],
        "chart_quiz": [
            {"q": "In which house is your Moon?", "answer_key": "moon_house", "options_from": "houses", "explain": "Your Moon is in house {moon_house}, in the sign {moon_sign}."},
            {"q": "Which sign holds your Saturn?", "answer_key": "saturn_sign", "options_from": "signs", "explain": "Your Saturn is in {saturn_sign}, in house {saturn_house}."},
        ],
        "key_terms": ["graha", "karaka", "rahu", "ketu", "natural-benefic", "natural-malefic"],
        "references": ["bphs", "phaladeepika", "knrao-learn", "light-on-life"],
    },
    # ------------------------------------------------------------------ 3
    {
        "id": "houses-1",
        "level": "Beginner",
        "module": "Foundations",
        "title": "The 12 houses (bhavas)",
        "minutes": 7,
        "sections": [
            {
                "heading": "Houses are areas of life",
                "text": "Signs describe how. Houses describe where in life. The twelve houses (bhavas) cover areas such as self, wealth, siblings, home, children, work, partnership, transformation, fortune, career, gains and letting go.\n\nIn the whole-sign system used by default in this app, the sign of your Lagna is the 1st house, the next sign is the 2nd, and so on around the circle.",
            },
            {
                "heading": "A quick tour",
                "text": "1st: self and body. 2nd: family, savings and speech. 3rd: courage, effort and siblings. 4th: home, mother and inner peace. 5th: children, creativity and intelligence. 6th: work routines, rivals and obstacles. 7th: partnerships. 8th: transformation and hidden matters. 9th: fortune, dharma and teachers. 10th: career and status. 11th: gains and friends. 12th: expenses, rest and spiritual life.",
            },
            {
                "heading": "House groupings",
                "text": "Kendras (1, 4, 7, 10) are the pillars of the chart and give planets prominence. Trikonas (1, 5, 9) are the most fortunate houses. Dusthanas (6, 8, 12) are traditionally houses of challenge, though modern readers also see service, research and spiritual depth there. Upachayas (3, 6, 10, 11) are houses that improve with time and effort.\n\nThe 1st house is both a kendra and a trikona, which is why it is so important.",
            },
            {
                "heading": "Reading houses calmly",
                "text": "No house is simply good or bad. A planet in a dusthana is read together with its sign, lordship and aspects, and natural malefics in upachaya houses are often described as helpful.\n\nThe 2nd and 7th houses also carry a technical classical label, maraka, used only in specialised longevity analysis. This app does not make such judgments, and beginners can safely set that label aside.",
            },
        ],
        "worked_example": {
            "title": "Numbering houses in a hypothetical chart",
            "text": "Suppose a hypothetical chart has Gemini rising.\n\nStep 1: Gemini is the 1st house.\n\nStep 2: Count forward: Cancer is the 2nd, Leo the 3rd, Virgo the 4th, Libra the 5th, Scorpio the 6th, Sagittarius the 7th, Capricorn the 8th, Aquarius the 9th, Pisces the 10th, Aries the 11th and Taurus the 12th.\n\nStep 3: If Jupiter sits in Pisces, it is in the 10th house, a kendra and an upachaya, linked with career.\n\nStep 4: The kendras for this chart are Gemini, Virgo, Sagittarius and Pisces, all dual signs. With a movable Lagna all kendras are movable, and with a fixed Lagna all are fixed.",
        },
        "chart_steps": [
            {"text": "Your 1st house is {h1_sign}. Planets in your 1st house: {h1_occupants}.", "highlight": ["house:1", "lagna"]},
            {"text": "Your kendras hold {h1_sign} (1st), {h4_sign} (4th), {h7_sign} (7th) and {h10_sign} (10th). Planets in the 10th house: {h10_occupants}.", "highlight": ["kendras"]},
            {"text": "Your trikonas are {h1_sign} (1st), {h5_sign} (5th) and {h9_sign} (9th). Planets in the 5th: {h5_occupants}. Planets in the 9th: {h9_occupants}.", "highlight": ["trikonas"]},
            {"text": "Your dusthanas are {h6_sign} (6th), {h8_sign} (8th) and {h12_sign} (12th). Occupants of the 6th: {h6_occupants}. Of the 8th: {h8_occupants}. Of the 12th: {h12_occupants}. Remember these are read with nuance, not alarm.", "highlight": ["dusthanas"]},
            {"text": "Your 7th house, the house of partnership, is {h7_sign}. Planets there: {h7_occupants}.", "highlight": ["house:7"]},
        ],
        "quiz": [
            {"q": "Which houses are the kendras?", "options": ["1, 5, 9", "1, 4, 7, 10", "6, 8, 12", "3, 6, 10, 11"], "answer": 1, "explain": "Kendras are the angular houses 1, 4, 7 and 10."},
            {"q": "Which house is both a kendra and a trikona?", "options": ["1st", "5th", "9th", "10th"], "answer": 0, "explain": "The 1st house belongs to both groups."},
            {"q": "Which house is traditionally linked with career and status?", "options": ["4th", "7th", "10th", "12th"], "answer": 2, "explain": "The 10th house (karma bhava) represents career, actions and public standing."},
            {"q": "Upachaya houses are those that:", "options": ["Never change", "Improve with time and effort", "Show only losses", "Are always empty"], "answer": 1, "explain": "Upachaya means increasing. Houses 3, 6, 10 and 11 are said to grow over time."},
        ],
        "chart_quiz": [
            {"q": "In your chart, which sign occupies the 7th house?", "answer_key": "h7_sign", "options_from": "signs", "explain": "Count 7 signs from your Lagna ({lagna_sign}), including the Lagna itself as the first: you arrive at {h7_sign}."},
            {"q": "Which sign occupies your 10th house?", "answer_key": "h10_sign", "options_from": "signs", "explain": "Counting 10 signs from {lagna_sign} gives {h10_sign}."},
        ],
        "key_terms": ["bhava", "whole-sign-houses", "kendra", "trikona", "dusthana", "upachaya", "maraka"],
        "references": ["bphs", "raman-judge", "knrao-learn"],
    },
    # ------------------------------------------------------------------ 4
    {
        "id": "nakshatras-1",
        "level": "Beginner",
        "module": "Foundations",
        "title": "Nakshatras and padas",
        "minutes": 7,
        "sections": [
            {
                "heading": "Twenty-seven lunar mansions",
                "text": "Alongside the twelve signs, Vedic astrology divides the zodiac into 27 nakshatras of 13 degrees 20 minutes each. The Moon spends roughly a day in each, so they are often called lunar mansions.\n\nThe series begins with Ashwini at 0 degrees Aries and ends with Revati at the end of Pisces. Each nakshatra has a presiding deity, a symbol, a gana (temperament) and a planetary lord.",
            },
            {
                "heading": "Nakshatra lords",
                "text": "The nakshatra lords follow a fixed repeating order: Ketu, Venus, Sun, Moon, Mars, Rahu, Jupiter, Saturn, Mercury. Ashwini is ruled by Ketu, Bharani by Venus, Krittika by the Sun, and the cycle repeats three times across the 27 nakshatras.\n\nThis same order is used for the Vimshottari dasha, which is why the Moon's nakshatra at birth sets your sequence of planetary periods.",
            },
            {
                "heading": "Padas",
                "text": "Each nakshatra is divided into four quarters called padas, of 3 degrees 20 minutes each. That gives 108 padas across the zodiac.\n\nEach pada corresponds to one navamsa (D9) sign, which is the bridge between nakshatras and the navamsa chart. Padas are also used for traditional naming syllables.",
            },
            {
                "heading": "Ganas",
                "text": "Each nakshatra belongs to one of three ganas: Deva (gentle, refined), Manushya (human, balanced) or Rakshasa (intense, independent). These are traditional temperament categories used especially in compatibility matching. They are not moral judgments: a Rakshasa nakshatra is not bad, simply described as more forceful.",
            },
        ],
        "worked_example": {
            "title": "Finding a nakshatra and pada in a hypothetical chart",
            "text": "Suppose a hypothetical Moon is at 18 degrees Taurus.\n\nStep 1: Taurus starts at 30 degrees of the zodiac, so the Moon is at 48 degrees overall.\n\nStep 2: Each nakshatra is 13 degrees 20 minutes. Three nakshatras cover 40 degrees, so 48 degrees falls in the fourth nakshatra, Rohini, which runs from 10 to 23 degrees 20 minutes of Taurus.\n\nStep 3: The Moon is 8 degrees into Rohini. Each pada is 3 degrees 20 minutes, so 8 degrees falls in the third pada.\n\nStep 4: Rohini is ruled by the Moon, so in this hypothetical chart the Vimshottari dasha at birth begins in a Moon period.",
        },
        "chart_steps": [
            {"text": "Your Moon is in {moon_nakshatra} nakshatra, pada {moon_pada}. Its nakshatra lord is {moon_nakshatra_lord}.", "highlight": ["moon"]},
            {"text": "Your Lagna is at {lagna_degree} in {lagna_sign}, which falls in {lagna_nakshatra} nakshatra.", "highlight": ["lagna"]},
            {"text": "Your Sun is in {sun_nakshatra} and your Jupiter is in {jupiter_nakshatra}. Every planet has a nakshatra, not only the Moon.", "highlight": ["sun", "planet:Jupiter"]},
            {"text": "Because your Moon was in {moon_nakshatra}, ruled by {moon_nakshatra_lord}, your Vimshottari sequence began with a {moon_nakshatra_lord} mahadasha.", "highlight": ["moon", "dasha"]},
        ],
        "quiz": [
            {"q": "How wide is each nakshatra?", "options": ["30°", "13°20′", "3°20′", "12°"], "answer": 1, "explain": "360 degrees divided by 27 gives 13 degrees 20 minutes."},
            {"q": "Which planet rules Ashwini, the first nakshatra?", "options": ["Sun", "Venus", "Ketu", "Mars"], "answer": 2, "explain": "The Vimshottari order starts with Ketu, which rules Ashwini, Magha and Mula."},
            {"q": "How many padas are there in total?", "options": ["27", "54", "108", "12"], "answer": 2, "explain": "27 nakshatras times 4 padas each gives 108."},
            {"q": "What comes after Venus in the nakshatra lord order?", "options": ["Moon", "Sun", "Mars", "Jupiter"], "answer": 1, "explain": "The order is Ketu, Venus, Sun, Moon, Mars, Rahu, Jupiter, Saturn, Mercury."},
        ],
        "chart_quiz": [
            {"q": "Which nakshatra is your Moon in?", "answer_key": "moon_nakshatra", "options_from": "nakshatras", "explain": "Your Moon is in {moon_nakshatra}, pada {moon_pada}."},
            {"q": "Which planet rules your Moon's nakshatra?", "answer_key": "moon_nakshatra_lord", "options_from": "planets", "explain": "{moon_nakshatra} is ruled by {moon_nakshatra_lord} in the Vimshottari order."},
        ],
        "key_terms": ["nakshatra", "pada", "vimshottari", "navamsa"],
        "references": ["bphs", "sutton-essentials", "pvr-integrated"],
    },
    # ------------------------------------------------------------------ 5
    {
        "id": "lagna-1",
        "level": "Beginner",
        "module": "Chart Structure",
        "title": "The ascendant (Lagna)",
        "minutes": 6,
        "sections": [
            {
                "heading": "The rising sign",
                "text": "The Lagna is the sign, and the exact degree, rising on the eastern horizon at the moment and place of birth. It is the anchor of the chart: the Lagna sign becomes the 1st house, and every other house is counted from it.\n\nBecause the Earth turns, a new sign rises roughly every two hours. Signs rise at different speeds depending on latitude, so some take noticeably less or more time.",
            },
            {
                "heading": "What the Lagna describes",
                "text": "Traditionally the Lagna describes the body, constitution, temperament and overall direction of life. The sign rising, planets in the 1st house, and planets aspecting it all colour this picture.\n\nIt is also the reference point for house lordships, which is why two people born on the same day but hours apart can have very different charts.",
            },
            {
                "heading": "The Lagna lord",
                "text": "The planet ruling the Lagna sign is the Lagna lord. Where it sits shows where the native's attention and vitality are traditionally said to flow. A Lagna lord in the 10th, for example, is often linked with a life oriented towards work and public roles.\n\nThe Lagna lord is generally treated as a functional benefic for the chart, even if it is a natural malefic like Mars or Saturn.",
            },
            {
                "heading": "Sensitivity to birth time",
                "text": "The Lagna is the most time-sensitive part of the chart. If the Lagna degree is very early or very late in its sign, a birth-time error of a few minutes could change the rising sign and therefore every house.\n\nIf you are unsure of your birth time, hold Lagna-based conclusions lightly and lean more on the Moon chart.",
            },
        ],
        "worked_example": {
            "title": "Judging a Lagna in a hypothetical chart",
            "text": "Consider a hypothetical chart with Cancer rising at 12 degrees, and the Moon in Taurus in the 11th house.\n\nStep 1: Cancer is a movable water sign, traditionally linked with care and sensitivity.\n\nStep 2: The Lagna lord is the Moon. In Taurus it is exalted, a strong dignity.\n\nStep 3: The 11th house is the house of gains and networks, so a practitioner might say the native's energy flows towards friends, groups and goals.\n\nStep 4: At 12 degrees, the Lagna is comfortably mid-sign, so a small birth-time error would not change the rising sign.",
        },
        "chart_steps": [
            {"text": "Your Lagna is {lagna_sign} at {lagna_degree}, in {lagna_nakshatra} nakshatra.", "highlight": ["lagna", "house:1"]},
            {"text": "Your Lagna lord is {lagna_lord}, placed in house {lagna_lord_house} ({lagna_lord_sign}). Its dignity there: {lagna_lord_dignity}.", "highlight": ["lord:1"]},
            {"text": "Planets in your 1st house: {h1_occupants}. These traditionally colour your temperament directly.", "highlight": ["house:1"]},
            {"text": "Your birth time accuracy is recorded as {birth_time_accuracy}. Check whether your Lagna degree {lagna_degree} is close to the start or end of {lagna_sign}. If it is, the rising sign may be uncertain.", "highlight": ["lagna"]},
        ],
        "quiz": [
            {"q": "Roughly how often does the rising sign change?", "options": ["Every 2 hours on average", "Every day", "Every month", "Every 10 minutes"], "answer": 0, "explain": "Twelve signs rise in about 24 hours, so about two hours each on average, varying by sign and latitude."},
            {"q": "If Leo is rising, what is the Lagna lord?", "options": ["Moon", "Mars", "Sun", "Jupiter"], "answer": 2, "explain": "The Sun rules Leo."},
            {"q": "Which part of the chart is most sensitive to birth-time errors?", "options": ["Saturn's sign", "The Lagna", "Jupiter's nakshatra", "The weekday"], "answer": 1, "explain": "The Lagna moves through the zodiac fastest of all chart points."},
        ],
        "chart_quiz": [
            {"q": "Which planet is your Lagna lord?", "answer_key": "lagna_lord", "options_from": "planets", "explain": "Your Lagna is {lagna_sign}, ruled by {lagna_lord}."},
            {"q": "In which house is your Lagna lord placed?", "answer_key": "lagna_lord_house", "options_from": "houses", "explain": "{lagna_lord} sits in house {lagna_lord_house}, in {lagna_lord_sign}."},
        ],
        "key_terms": ["lagna", "lagna-lord", "functional-benefic", "birth-time-rectification", "sandhi"],
        "references": ["bphs", "brihat-jataka", "knrao-learn"],
    },
    # ------------------------------------------------------------------ 6
    {
        "id": "lordship-1",
        "level": "Intermediate",
        "module": "Chart Structure",
        "title": "House lordships",
        "minutes": 8,
        "sections": [
            {
                "heading": "Every house has a lord",
                "text": "The lord of a house is the planet ruling the sign on that house. If Libra occupies your 10th house, Venus is your 10th lord.\n\nParashari astrology leans heavily on lordship. The lord carries the affairs of its house to wherever it sits, so a 10th lord in the 5th links career with creativity, learning or children.",
            },
            {
                "heading": "Double lordship",
                "text": "Five planets rule two signs each, so they usually rule two houses in a chart. Saturn, for example, might rule the 9th and 10th for a Taurus Lagna. Both houses' themes then travel together with that planet.\n\nThe Sun and Moon rule only one sign each, and Rahu and Ketu are usually not assigned lordships, although some schools give them co-lordship of Aquarius and Scorpio.",
            },
            {
                "heading": "Functional benefics and malefics",
                "text": "A planet's role in a chart depends on which houses it rules. Lords of trikonas (1, 5, 9) are generally functional benefics. Lords of 3, 6, 8, 11 and 12 are often treated as functional malefics unless they also rule a trikona or the Lagna.\n\nA planet that rules both a kendra and a trikona is a yogakaraka, traditionally the most helpful planet for that Lagna, for example Saturn for Taurus and Libra, Mars for Cancer and Leo, and Venus for Capricorn and Aquarius. Lists for each Lagna differ slightly between authors.",
            },
            {
                "heading": "Lords in houses",
                "text": "A useful method from classical and modern texts is to read each house lord by the house it occupies, counted from the house it rules. For instance, the 10th lord in the 9th is in the 12th from its own house, yet it also sits in a trikona of the chart.\n\nAlways weigh several factors: the house occupied, the lord's dignity, aspects on it, and the karaka of the theme.",
            },
        ],
        "worked_example": {
            "title": "Tracing lords in a hypothetical Aries Lagna",
            "text": "Take a hypothetical Aries Lagna chart.\n\nStep 1: Mars rules Aries (1st) and Scorpio (8th). It is the Lagna lord, so it is treated as functionally supportive despite also ruling the 8th.\n\nStep 2: Capricorn is the 10th house, ruled by Saturn, which also rules Aquarius, the 11th.\n\nStep 3: Suppose Saturn sits in Leo, the 5th house. The 10th and 11th lord in a trikona is traditionally read as connecting career and gains with intelligence, learning or creative work.\n\nStep 4: Jupiter rules Sagittarius (9th) and Pisces (12th). As 9th lord it is a key functional benefic for Aries Lagna.\n\nEach step is a starting point, and dignity and aspects would refine all of these.",
        },
        "chart_steps": [
            {"text": "Your 1st lord is {h1_lord}, placed in house {h1_lord_house} ({h1_lord_sign}).", "highlight": ["lord:1", "house:1"]},
            {"text": "Your 10th lord is {h10_lord}, placed in house {h10_lord_house} ({h10_lord_sign}). This links career themes with that house.", "highlight": ["lord:10", "house:10"]},
            {"text": "Your 7th lord is {h7_lord} in house {h7_lord_house} ({h7_lord_sign}), carrying partnership themes there.", "highlight": ["lord:7", "house:7"]},
            {"text": "Your trikona lords: 5th lord {h5_lord} is in house {h5_lord_house}, and 9th lord {h9_lord} is in house {h9_lord_house}.", "highlight": ["lord:5", "lord:9", "trikonas"]},
            {"text": "In your chart Saturn rules house(s) {saturn_owns} and Jupiter rules house(s) {jupiter_owns}. Double lordship ties those houses together.", "highlight": ["planet:Saturn", "planet:Jupiter"]},
        ],
        "quiz": [
            {"q": "If Libra is on the 10th house, which planet is the 10th lord?", "options": ["Mars", "Venus", "Mercury", "Saturn"], "answer": 1, "explain": "Venus rules Libra, so it is the 10th lord."},
            {"q": "A planet ruling both a kendra and a trikona is called a:", "options": ["Maraka", "Yogakaraka", "Badhaka", "Karaka"], "answer": 1, "explain": "Such a planet is a yogakaraka for that Lagna."},
            {"q": "Which planet is the yogakaraka for a Taurus Lagna?", "options": ["Saturn", "Jupiter", "Mars", "Moon"], "answer": 0, "explain": "For Taurus, Saturn rules Capricorn (9th, trikona) and Aquarius (10th, kendra)."},
            {"q": "Lords of which houses are generally treated as functional benefics?", "options": ["3, 6, 11", "6, 8, 12", "1, 5, 9", "2, 7"], "answer": 2, "explain": "Trikona lords are traditionally functional benefics."},
        ],
        "chart_quiz": [
            {"q": "Which planet is your 10th lord?", "answer_key": "h10_lord", "options_from": "planets", "explain": "Your 10th house is {h10_sign}, ruled by {h10_lord}."},
            {"q": "In which house is your 9th lord placed?", "answer_key": "h9_lord_house", "options_from": "houses", "explain": "Your 9th lord {h9_lord} sits in house {h9_lord_house} ({h9_lord_sign})."},
        ],
        "key_terms": ["house-lord", "functional-benefic", "functional-malefic", "yogakaraka", "trikona", "kendra"],
        "references": ["bphs", "raman-judge", "knrao-learn", "pvr-integrated"],
    },
    # ------------------------------------------------------------------ 7
    {
        "id": "drishti-1",
        "level": "Intermediate",
        "module": "Chart Structure",
        "title": "Aspects (graha drishti)",
        "minutes": 7,
        "sections": [
            {
                "heading": "Planets look at houses",
                "text": "In Parashari astrology a planet's influence reaches beyond its own house through aspects (drishti, literally sight). Every planet casts a full aspect on the 7th house counted from itself.\n\nAspects are counted sign to sign in whole-sign practice: a planet in the 2nd house aspects the 8th.",
            },
            {
                "heading": "Special aspects",
                "text": "Three planets have additional full aspects. Mars also aspects the 4th and 8th houses from itself. Jupiter also aspects the 5th and 9th. Saturn also aspects the 3rd and 10th.\n\nSo Jupiter in the 1st house aspects the 5th, 7th and 9th houses, the three houses beyond the Lagna that classical texts most value.",
            },
            {
                "heading": "Rahu and Ketu: conventions differ",
                "text": "There is no single agreed rule for the nodes. Many modern Parashari practitioners give Rahu and Ketu Jupiter-like aspects on the 5th, 7th and 9th. Some give them only the 7th, and others give them no aspects at all.\n\nThis app shows the convention selected in settings. When an interpretation depends on a nodal aspect, treat it as less certain.",
            },
            {
                "heading": "Benefic and malefic aspects",
                "text": "An aspect from a natural benefic such as Jupiter is traditionally described as protective and supportive. An aspect from a natural malefic adds pressure, effort or intensity.\n\nThe aspecting planet's functional role also matters: an aspect from your yogakaraka can be helpful even if the planet is a natural malefic.",
            },
        ],
        "worked_example": {
            "title": "Counting aspects in a hypothetical chart",
            "text": "Imagine a hypothetical chart with Saturn in the 4th house and Jupiter in the 11th.\n\nStep 1: Saturn's 7th aspect falls on the 10th house (4 + 6 = 10).\n\nStep 2: Its 3rd aspect falls on the 6th house, and its 10th aspect on the 1st house. Count the house Saturn is in as 1.\n\nStep 3: Jupiter in the 11th aspects the 5th house (7th from it), the 3rd house (5th from it) and the 7th house (9th from it).\n\nStep 4: So in this chart the 10th house receives Saturn's aspect, traditionally adding seriousness and effort to career themes, while the 5th and 7th houses receive Jupiter's supportive glance.",
        },
        "chart_steps": [
            {"text": "Your Sun is in house {sun_house} and aspects house(s) {sun_aspects_houses}, the 7th from itself.", "highlight": ["aspects:Sun", "sun"]},
            {"text": "Your Mars is in house {mars_house} and aspects house(s) {mars_aspects_houses}: the 4th, 7th and 8th from itself.", "highlight": ["aspects:Mars", "planet:Mars"]},
            {"text": "Your Jupiter is in house {jupiter_house} and aspects house(s) {jupiter_aspects_houses}: the 5th, 7th and 9th from itself.", "highlight": ["aspects:Jupiter", "planet:Jupiter"]},
            {"text": "Your Saturn is in house {saturn_house} and aspects house(s) {saturn_aspects_houses}: the 3rd, 7th and 10th from itself.", "highlight": ["aspects:Saturn", "planet:Saturn"]},
            {"text": "Your Rahu is in house {rahu_house}. Under the convention selected in this app, it aspects house(s) {rahu_aspects_houses}. Remember that schools differ on nodal aspects.", "highlight": ["aspects:Rahu", "planet:Rahu"]},
        ],
        "quiz": [
            {"q": "Which aspect do all planets share?", "options": ["5th", "7th", "9th", "3rd"], "answer": 1, "explain": "Every planet aspects the 7th house from itself."},
            {"q": "Which planet has special aspects on the 4th and 8th?", "options": ["Jupiter", "Saturn", "Mars", "Venus"], "answer": 2, "explain": "Mars aspects the 4th, 7th and 8th houses from itself."},
            {"q": "Saturn in the 1st house aspects which houses?", "options": ["3, 7, 10", "5, 7, 9", "4, 7, 8", "2, 6, 12"], "answer": 0, "explain": "Saturn aspects the 3rd, 7th and 10th from itself. From the 1st house those are houses 3, 7 and 10."},
            {"q": "What is the status of Rahu and Ketu aspects?", "options": ["Universally the same as Mars", "Conventions differ between schools", "They aspect every house", "Only Ketu aspects"], "answer": 1, "explain": "Schools variously give the nodes 5th, 7th and 9th aspects, only the 7th, or none."},
        ],
        "chart_quiz": [
            {"q": "In which house is your Saturn, the starting point for counting its aspects?", "answer_key": "saturn_house", "options_from": "houses", "explain": "Saturn is in house {saturn_house}, so it aspects house(s) {saturn_aspects_houses}."},
        ],
        "key_terms": ["drishti", "conjunction", "rahu", "ketu", "natural-benefic"],
        "references": ["bphs", "pvr-integrated", "light-on-life"],
    },
    # ------------------------------------------------------------------ 8
    {
        "id": "dignity-1",
        "level": "Intermediate",
        "module": "Strength & Relationships",
        "title": "Dignity: exaltation, own sign and friendship",
        "minutes": 9,
        "sections": [
            {
                "heading": "How comfortable is a planet?",
                "text": "Dignity describes how comfortable a planet is in the sign it occupies. A well-dignified planet is traditionally said to express its significations more freely, while a poorly dignified one may need more effort.\n\nFrom strongest to weakest, a common Parashari ranking is: exaltation, moolatrikona, own sign, great friend's sign, friend's sign, neutral sign, enemy's sign, great enemy's sign, debilitation.",
            },
            {
                "heading": "Exaltation and debilitation",
                "text": "Each planet has an exaltation sign: the Sun in Aries, Moon in Taurus, Mars in Capricorn, Mercury in Virgo, Jupiter in Cancer, Venus in Pisces and Saturn in Libra. The opposite sign is its debilitation.\n\nDebilitation is not a verdict. Classical texts describe neecha bhanga, cancellation of debilitation, under several conditions, such as the lord of the debilitation sign being in a kendra from the Lagna or Moon. Texts differ on exactly which conditions count.",
            },
            {
                "heading": "Moolatrikona and own sign",
                "text": "Moolatrikona is a special office sign: the Sun in Leo, Moon in Taurus, Mars in Aries, Mercury in Virgo, Jupiter in Sagittarius, Venus in Libra and Saturn in Aquarius, each within a commonly cited degree range. Exact ranges vary between sources.\n\nOwn sign simply means a planet in a sign it rules, such as Mars in Scorpio or Venus in Taurus.",
            },
            {
                "heading": "Friendship between planets",
                "text": "Planets have natural friendships. For example, the Sun's friends are the Moon, Mars and Jupiter, and Saturn's friends are Mercury and Venus. A planet in a friend's sign is more at ease than in an enemy's.\n\nParashari texts also define temporary friendship from placements in each chart, and combine the two into a five-fold compound relationship. Software varies in which version it uses for dignity labels.",
            },
        ],
        "worked_example": {
            "title": "Assessing dignity in a hypothetical chart",
            "text": "Consider a hypothetical chart with Jupiter in Capricorn and Saturn in Cancer.\n\nStep 1: Jupiter is debilitated in Capricorn.\n\nStep 2: Check one common cancellation condition: Saturn rules Capricorn. Is Saturn in a kendra from the Lagna or the Moon? Suppose this chart has a Libra Lagna, so Cancer is the 10th house. Saturn in the 10th is in a kendra.\n\nStep 3: Many texts would describe this as neecha bhanga for Jupiter, suggesting Jupiter's themes may develop strength after early effort.\n\nStep 4: Saturn itself is in Cancer, the Moon's sign. The Moon is a natural enemy of Saturn, so Saturn is in an enemy's sign. Weigh this with Saturn's role as yogakaraka for Libra Lagna before concluding anything.",
        },
        "chart_steps": [
            {"text": "Your Sun's dignity is {sun_dignity} and your Moon's dignity is {moon_dignity}.", "highlight": ["sun", "moon"]},
            {"text": "Your Mars is {mars_dignity}, your Mercury is {mercury_dignity} and your Jupiter is {jupiter_dignity}.", "highlight": ["planet:Mars", "planet:Mercury", "planet:Jupiter"]},
            {"text": "Your Venus is {venus_dignity} and your Saturn is {saturn_dignity}.", "highlight": ["planet:Venus", "planet:Saturn"]},
            {"text": "Your Lagna lord {lagna_lord} is in {lagna_lord_sign}, with dignity {lagna_lord_dignity}. The Lagna lord's comfort is traditionally one of the first things to check.", "highlight": ["lord:1"]},
        ],
        "quiz": [
            {"q": "Where is Saturn exalted?", "options": ["Capricorn", "Aries", "Libra", "Aquarius"], "answer": 2, "explain": "Saturn is exalted in Libra and debilitated in Aries."},
            {"q": "Debilitation is always in the sign:", "options": ["Next to exaltation", "Opposite exaltation", "Ruled by the Sun", "Ruled by Saturn"], "answer": 1, "explain": "Debilitation is the sign seven signs from exaltation."},
            {"q": "Neecha bhanga refers to:", "options": ["A planetary war", "Cancellation of debilitation", "Combustion", "A dasha period"], "answer": 1, "explain": "Neecha bhanga means the breaking of debilitation under certain classical conditions."},
            {"q": "Which planet's moolatrikona is in Leo?", "options": ["Sun", "Mars", "Jupiter", "Moon"], "answer": 0, "explain": "The Sun's moolatrikona is in Leo, commonly cited as 0 to 20 degrees."},
        ],
        "chart_quiz": [
            {"q": "Which sign is your Lagna lord in?", "answer_key": "lagna_lord_sign", "options_from": "signs", "explain": "Your Lagna lord {lagna_lord} is in {lagna_lord_sign}, giving the dignity {lagna_lord_dignity}."},
        ],
        "key_terms": ["exaltation", "debilitation", "moolatrikona", "own-sign", "friendly-sign", "enemy-sign", "natural-relationship", "temporal-relationship", "neecha-bhanga"],
        "references": ["bphs", "brihat-jataka", "phaladeepika", "pvr-integrated"],
    },
    # ------------------------------------------------------------------ 9
    {
        "id": "dignity-2",
        "level": "Intermediate",
        "module": "Strength & Relationships",
        "title": "Combustion and retrogression",
        "minutes": 6,
        "sections": [
            {
                "heading": "Combustion",
                "text": "A planet very close to the Sun is called combust (asta). Classical texts describe its significations as overshadowed by the Sun's brilliance, much as the planet becomes invisible in the Sun's glare.\n\nCommonly cited orbs are about 12 degrees for the Moon, 17 for Mars, 14 for Mercury, 11 for Jupiter, 10 for Venus and 15 for Saturn, with smaller orbs sometimes used for retrograde Mercury and Venus. Conventions differ, and Rahu and Ketu are not considered combust.",
            },
            {
                "heading": "How much weight to give combustion",
                "text": "Mercury is so often close to the Sun that many astrologers soften the effect for Mercury, or consider it only when very close. A combust planet in its own or exaltation sign is often said to retain much of its strength.\n\nCombustion is a modifier, not a final judgment. It is best combined with dignity, house and aspects.",
            },
            {
                "heading": "Retrogression",
                "text": "Mars, Mercury, Jupiter, Venus and Saturn periodically appear to move backwards against the stars. This apparent motion, retrogression (vakri), happens when Earth overtakes an outer planet or an inner planet overtakes Earth.\n\nThe Sun and Moon are never retrograde. Rahu and Ketu move backwards as their normal mean motion, so they are usually shown as retrograde all the time.",
            },
            {
                "heading": "Interpreting retrograde planets",
                "text": "Classical texts associate retrograde planets with strong motional strength (cheshta bala) and sometimes compare their effects to exaltation. Many modern practitioners describe retrograde planets as more internal, reflective or revisiting in their expression.\n\nInterpretations vary, so treat retrogression as a nuance that adds texture to a planet rather than reversing it.",
            },
        ],
        "worked_example": {
            "title": "Checking combustion in a hypothetical chart",
            "text": "In a hypothetical chart the Sun is at 15 degrees Gemini, Mercury at 22 degrees Gemini and Venus at 4 degrees Cancer.\n\nStep 1: Mercury is 7 degrees from the Sun, inside the common 14-degree orb, so it is combust.\n\nStep 2: Mercury is in Gemini, its own sign, so many authors would say it keeps much of its strength.\n\nStep 3: Venus is 19 degrees from the Sun, outside its common 10-degree orb, so it is not combust.\n\nStep 4: The Sun and Mercury together also form Budhaditya yoga. Because Mercury is combust, some authors would weigh that yoga more modestly.",
        },
        "chart_steps": [
            {"text": "Retrograde status in your chart: Mercury {mercury_retro}, Venus {venus_retro}, Mars {mars_retro}, Jupiter {jupiter_retro}, Saturn {saturn_retro}.", "highlight": ["planet:Mercury", "planet:Venus", "planet:Mars", "planet:Jupiter", "planet:Saturn"]},
            {"text": "Your Sun is at {sun_degree} in {sun_sign}. Your Mercury is at {mercury_degree} in {mercury_sign}, and your Venus is at {venus_degree} in {venus_sign}. Compare these to see how close each is to the Sun.", "highlight": ["sun", "planet:Mercury", "planet:Venus"]},
            {"text": "Your Mercury's dignity label reads {mercury_dignity} and your Venus's reads {venus_dignity}. Combustion, if flagged, modifies these labels rather than replacing them.", "highlight": ["planet:Mercury", "planet:Venus"]},
            {"text": "Your Rahu shows {rahu_retro} and Ketu shows {ketu_retro}. The nodes are normally treated as always moving backwards.", "highlight": ["planet:Rahu", "planet:Ketu"]},
        ],
        "quiz": [
            {"q": "Which two grahas are never retrograde?", "options": ["Mars and Saturn", "Sun and Moon", "Rahu and Ketu", "Venus and Mercury"], "answer": 1, "explain": "The Sun and Moon always move forward through the zodiac."},
            {"q": "A combust planet is one that is:", "options": ["In its debilitation sign", "Very close to the Sun", "Retrograde", "Opposite the Moon"], "answer": 1, "explain": "Combustion means proximity to the Sun within a traditional orb."},
            {"q": "Why do many astrologers soften Mercury's combustion?", "options": ["Mercury is a malefic", "Mercury is often near the Sun", "Mercury has no orb", "Mercury is a node"], "answer": 1, "explain": "Mercury never strays more than about 28 degrees from the Sun, so combustion is very common for it."},
        ],
        "chart_quiz": [],
        "key_terms": ["combustion", "retrograde", "budhaditya-yoga", "shadbala"],
        "references": ["bphs", "saravali", "pvr-integrated"],
    },
    # ------------------------------------------------------------------ 10
    {
        "id": "yogas-1",
        "level": "Intermediate",
        "module": "Yogas & Vargas",
        "title": "Yogas: Gajakesari, Mahapurusha and Raja yogas",
        "minutes": 10,
        "sections": [
            {
                "heading": "What is a yoga?",
                "text": "A yoga is a specific combination of planets, signs or houses that classical texts associate with particular results. Hundreds are described in works such as BPHS, Phaladeepika and Saravali, and modern collections such as B. V. Raman's.\n\nA yoga describes potential. Whether and how strongly it expresses depends on the dignity of its planets, their lordships, divisional-chart support and, crucially, whether the related dashas run during life.",
            },
            {
                "heading": "Gajakesari yoga",
                "text": "Gajakesari, the elephant and lion yoga, is classically formed when Jupiter is in a kendra (1, 4, 7 or 10) from the Moon. It is traditionally linked with good reputation, wisdom and resilience.\n\nBecause about one chart in three has Jupiter in a kendra from the Moon, many authors add conditions such as Jupiter being well dignified, not combust and not debilitated. Its strength varies widely.",
            },
            {
                "heading": "Pancha Mahapurusha yogas",
                "text": "These five yogas form when Mars, Mercury, Jupiter, Venus or Saturn is in its own or exaltation sign and also in a kendra from the Lagna: Ruchaka (Mars), Bhadra (Mercury), Hamsa (Jupiter), Malavya (Venus) and Sasa (Saturn).\n\nSome authors also count kendras from the Moon, and some require additional strength conditions. Each yoga is traditionally said to give a strong expression of its planet's qualities.",
            },
            {
                "heading": "Raja yogas",
                "text": "The Parashari raja yoga is a connection between a kendra lord and a trikona lord, by conjunction, mutual aspect or sign exchange. The 9th and 10th lords together are especially valued. Its traditional themes are rise, recognition and authority.\n\nRaja yogas are common, so it is more useful to judge their strength than to note their presence. Related ideas include viparita raja yoga (dusthana lords in dusthanas) and neecha bhanga raja yoga.",
            },
            {
                "heading": "Lunar yogas",
                "text": "Several yogas are read from the Moon: Sunapha (planets in the 2nd from the Moon), Anapha (12th from the Moon), Durudhara (both), and Kemadruma (neither, excluding the Sun and nodes). Classical texts list many cancellations of Kemadruma, so it should never be read alone.",
            },
        ],
        "worked_example": {
            "title": "Spotting yogas in a hypothetical chart",
            "text": "Take a hypothetical Cancer Lagna chart with the Moon in Scorpio, Jupiter in Aquarius and Mars in Aries.\n\nStep 1, Gajakesari: count from the Moon in Scorpio to Jupiter in Aquarius: Scorpio 1, Sagittarius 2, Capricorn 3, Aquarius 4. Jupiter is 4th from the Moon, a kendra, so Gajakesari is present. The Moon is debilitated in Scorpio, so many authors would treat the yoga as modest.\n\nStep 2, Mahapurusha: Mars in Aries is in its own sign. From Cancer Lagna, Aries is the 10th house, a kendra, so Ruchaka yoga forms.\n\nStep 3, Raja yoga: for Cancer Lagna Mars rules the 5th (Scorpio) and 10th (Aries), making it a yogakaraka. On its own in the 10th, it already links a trikona and a kendra.\n\nStep 4: Next, check when Mars and Jupiter dashas run, since that is when these yogas are traditionally said to show.",
        },
        "chart_steps": [
            {"text": "Yogas detected in your chart by this app: {yogas_present}. Treat each as a starting point to examine, not a conclusion.", "highlight": ["d1"]},
            {"text": "Gajakesari check: your Moon is in {moon_sign} (house {moon_house}) and your Jupiter is in {jupiter_sign} (house {jupiter_house}). Count from the Moon's sign to Jupiter's sign: a count of 1, 4, 7 or 10 forms the yoga.", "highlight": ["moon", "planet:Jupiter"]},
            {"text": "Mahapurusha check, kendras first: Mars {mars_sign} (house {mars_house}), Mercury {mercury_sign} (house {mercury_house}), Jupiter {jupiter_sign} (house {jupiter_house}), Venus {venus_sign} (house {venus_house}), Saturn {saturn_sign} (house {saturn_house}). Look for one in its own or exaltation sign in house 1, 4, 7 or 10.", "highlight": ["kendras"]},
            {"text": "Raja yoga building blocks: kendra lords are {h4_lord} (4th), {h7_lord} (7th) and {h10_lord} (10th). Trikona lords are {h5_lord} (5th) and {h9_lord} (9th), and your Lagna lord {h1_lord} counts as both. Look for these lords together, exchanging signs or aspecting each other.", "highlight": ["kendras", "trikonas", "lord:5", "lord:9", "lord:10"]},
        ],
        "quiz": [
            {"q": "Gajakesari yoga is classically formed by Jupiter in a kendra from:", "options": ["The Sun", "The Moon", "Saturn", "Rahu"], "answer": 1, "explain": "It is counted from the Moon."},
            {"q": "Malavya yoga involves which planet?", "options": ["Mars", "Mercury", "Venus", "Saturn"], "answer": 2, "explain": "Malavya is the Mahapurusha yoga of Venus."},
            {"q": "A Parashari raja yoga connects the lords of:", "options": ["6th and 8th", "Kendras and trikonas", "2nd and 7th", "3rd and 11th"], "answer": 1, "explain": "Kendra lords combining with trikona lords form raja yogas."},
            {"q": "Why can a yoga be present but seem quiet in life?", "options": ["Yogas never work", "Its planets may be weak or their dashas may not run", "Only one yoga can exist", "Yogas only apply to the Sun"], "answer": 1, "explain": "Strength and dasha activation determine how much a yoga traditionally expresses."},
        ],
        "chart_quiz": [
            {"q": "In which house is your Jupiter, the key planet for Gajakesari and Hamsa yogas?", "answer_key": "jupiter_house", "options_from": "houses", "explain": "Your Jupiter is in house {jupiter_house}, in {jupiter_sign}."},
        ],
        "key_terms": ["yoga", "gajakesari-yoga", "pancha-mahapurusha", "raja-yoga", "viparita-raja-yoga", "kemadruma-yoga", "sunapha", "anapha", "durudhara", "dhana-yoga"],
        "references": ["bphs", "phaladeepika", "saravali", "raman-300"],
    },
    # ------------------------------------------------------------------ 11
    {
        "id": "vargas-1",
        "level": "Intermediate",
        "module": "Yogas & Vargas",
        "title": "Divisional charts and the Navamsa",
        "minutes": 8,
        "sections": [
            {
                "heading": "Charts within the chart",
                "text": "Divisional charts (vargas) are made by dividing each sign into equal parts and mapping each part to a sign. BPHS describes sixteen main vargas, each traditionally associated with particular areas of life.\n\nThe rashi chart (D1) remains the foundation. Divisional charts refine and confirm what the D1 promises.",
            },
            {
                "heading": "The Navamsa (D9)",
                "text": "The navamsa divides each sign into nine parts of 3 degrees 20 minutes, the same size as a nakshatra pada. It is traditionally the most important varga, used to judge the inner strength of planets, marriage and partnership, and dharma.\n\nA planet strong in D1 but weak in D9 is often said to promise more than it delivers, while a planet weak in D1 but strong in D9 may improve over time.",
            },
            {
                "heading": "Vargottama",
                "text": "A planet is vargottama when it occupies the same sign in D1 and D9. This happens in the first navamsa of movable signs, the middle navamsa of fixed signs and the last navamsa of dual signs.\n\nVargottama planets are traditionally regarded as strengthened and consistent. The Lagna can also be vargottama.",
            },
            {
                "heading": "Birth time and other vargas",
                "text": "The D9 Lagna changes on average every 13 minutes or so, so the navamsa needs a reasonably accurate birth time. Planetary navamsa signs, except the Moon's, are far less time-sensitive.\n\nOther vargas such as the D10 (career), D7 (children) and D60 are on this app's roadmap. The higher the division, the more birth-time accuracy matters.",
            },
        ],
        "worked_example": {
            "title": "Finding a navamsa sign in a hypothetical chart",
            "text": "Suppose a hypothetical Venus is at 25 degrees Aries.\n\nStep 1: Divide by 3 degrees 20 minutes: 25 degrees falls in the 8th navamsa of the sign (23 degrees 20 minutes to 26 degrees 40 minutes).\n\nStep 2: Aries is a fire sign, and navamsas of fire signs start counting from Aries. The 8th sign from Aries is Scorpio.\n\nStep 3: So this Venus is in Aries in D1 and Scorpio in D9. Both are Mars-ruled signs, and Mars is neutral to Venus.\n\nStep 4: Had Venus been at 2 degrees Aries, it would be in the first navamsa, Aries, and therefore vargottama.",
        },
        "chart_steps": [
            {"text": "Your D1 Lagna is {lagna_sign} and your D9 (navamsa) Lagna is {d9_lagna_sign}.", "highlight": ["d1", "d9", "lagna"]},
            {"text": "Your Venus is in {venus_sign} in D1 and {d9_venus_sign} in D9. Your Jupiter is in {jupiter_sign} in D1 and {d9_jupiter_sign} in D9.", "highlight": ["d9", "planet:Venus", "planet:Jupiter"]},
            {"text": "Your Lagna lord {lagna_lord} is in {lagna_lord_sign} in D1. Your Moon is in {moon_sign} in D1 and {d9_moon_sign} in D9.", "highlight": ["d9", "lord:1", "moon"]},
            {"text": "Vargottama planets in your chart: {vargottama_planets}.", "highlight": ["d1", "d9"]},
            {"text": "Your birth time accuracy is {birth_time_accuracy}. The D9 Lagna {d9_lagna_sign} is the most time-sensitive part of the navamsa.", "highlight": ["d9"]},
        ],
        "quiz": [
            {"q": "How wide is each navamsa division?", "options": ["30°", "13°20′", "3°20′", "10°"], "answer": 2, "explain": "30 degrees divided by 9 gives 3 degrees 20 minutes."},
            {"q": "Vargottama means a planet is:", "options": ["Exalted", "In the same sign in D1 and D9", "Combust", "In a kendra"], "answer": 1, "explain": "Vargottama is the same sign in the rashi chart and the navamsa."},
            {"q": "Which navamsa of a fixed sign is vargottama?", "options": ["First", "Middle (5th)", "Last", "None"], "answer": 1, "explain": "Movable signs: first. Fixed signs: middle. Dual signs: last."},
            {"q": "Which chart remains the foundation of analysis?", "options": ["D9", "D60", "D1", "D10"], "answer": 2, "explain": "The rashi chart (D1) is primary, and vargas refine it."},
        ],
        "chart_quiz": [
            {"q": "Which sign is your navamsa (D9) Lagna?", "answer_key": "d9_lagna_sign", "options_from": "signs", "explain": "Your D9 Lagna is {d9_lagna_sign}, while your D1 Lagna is {lagna_sign}."},
        ],
        "key_terms": ["varga", "rashi-chart", "navamsa", "vargottama", "pada", "divisional-chart-d10"],
        "references": ["bphs", "pvr-integrated", "sutton-essentials"],
    },
    # ------------------------------------------------------------------ 12
    {
        "id": "reference-charts-1",
        "level": "Intermediate",
        "module": "Chart Structure",
        "title": "Moon chart, Sun chart and Bhava Chalit",
        "minutes": 7,
        "sections": [
            {
                "heading": "Three points of view",
                "text": "Parashari astrologers often read a chart from three starting points: the Lagna, the Moon (Chandra Lagna) and the Sun (Surya Lagna). Each is treated as the 1st house in turn.\n\nA theme that shows up from all three is traditionally given more weight than one seen from only one.",
            },
            {
                "heading": "The Moon chart",
                "text": "In the Chandra Lagna, the Moon's sign is the 1st house. It is traditionally used for the mind and emotional life, and it is the main reference for transits such as Sade Sati and for lunar yogas such as Gajakesari and Kemadruma.\n\nWhen the birth time is uncertain, the Moon chart is often more reliable than the Lagna chart, because the Moon's sign changes only every two and a half days or so.",
            },
            {
                "heading": "The Sun chart",
                "text": "In the Surya Lagna, the Sun's sign is the 1st house. It is traditionally read for soul, authority, vitality and career themes, and serves as a third confirmation point.",
            },
            {
                "heading": "Bhava Chalit",
                "text": "The Bhava Chalit chart places planets in houses by degree-based cusps rather than whole signs. A planet near the beginning or end of a sign may shift into the previous or next house.\n\nMethods differ: equal houses centred on the Lagna degree, Sripati houses, and others. Many astrologers read sign-based qualities from the rashi chart and use the Chalit to refine which house a planet's results mainly flow to. The Chalit is sensitive to birth time.",
            },
        ],
        "worked_example": {
            "title": "Comparing views in a hypothetical chart",
            "text": "In a hypothetical chart, the Lagna is Virgo at 27 degrees, the Moon is in Capricorn and the Sun is in Taurus. Jupiter is at 1 degree Gemini.\n\nStep 1: From the Lagna, Gemini is the 10th house, so Jupiter is in the 10th.\n\nStep 2: From the Moon in Capricorn, Gemini is the 6th. From the Sun in Taurus, Gemini is the 2nd.\n\nStep 3: In an equal-house Chalit centred on 27 degrees Virgo, the 10th house runs from about 12 degrees Gemini to 12 degrees Cancer, so Jupiter at 1 degree Gemini would shift to the 9th house.\n\nStep 4: A careful reader would note Jupiter's whole-sign 10th-house placement, its Chalit shift towards 9th-house themes, and its different roles from the Moon and Sun, and look for agreement among them.",
        },
        "chart_steps": [
            {"text": "Your Moon chart uses {moon_sign} as the 1st house. From your Lagna, the Moon sits in house {moon_house}.", "highlight": ["moon-chart", "moon"]},
            {"text": "Your Sun chart uses {sun_sign} as the 1st house. From your Lagna, the Sun sits in house {sun_house}.", "highlight": ["sun-chart", "sun"]},
            {"text": "Now open the Bhava Chalit view and compare it with the rashi chart. Planets very early or very late in their signs are the ones most likely to shift house.", "highlight": ["chalit", "d1"]},
            {"text": "For example, your Saturn is at {saturn_degree} in {saturn_sign} (house {saturn_house} by whole sign) and your Mars is at {mars_degree} in {mars_sign} (house {mars_house}). Check whether either moves in the Chalit.", "highlight": ["chalit", "planet:Saturn", "planet:Mars"]},
        ],
        "quiz": [
            {"q": "In a Chandra Lagna chart, which sign is the 1st house?", "options": ["The Sun's sign", "The Moon's sign", "Aries", "The 10th sign"], "answer": 1, "explain": "Chandra Lagna takes the Moon's sign as the 1st house."},
            {"q": "Why is the Moon chart helpful when birth time is uncertain?", "options": ["The Moon never moves", "The Moon's sign changes only every 2 to 2.5 days", "It ignores houses", "It uses the tropical zodiac"], "answer": 1, "explain": "The Moon stays in a sign for about two and a quarter days, far longer than the Lagna."},
            {"q": "In the Bhava Chalit, a planet may change house because:", "options": ["It changes sign", "House boundaries are set by degree", "Its dignity changes", "Of the ayanamsha"], "answer": 1, "explain": "Chalit houses use degree-based cusps, so planets near sign edges can shift."},
        ],
        "chart_quiz": [
            {"q": "Which sign becomes the 1st house in your Moon chart (Chandra Lagna)?", "answer_key": "moon_sign", "options_from": "signs", "explain": "Your Moon is in {moon_sign}, so that sign is the 1st house of your Moon chart."},
            {"q": "Which sign becomes the 1st house in your Sun chart (Surya Lagna)?", "answer_key": "sun_sign", "options_from": "signs", "explain": "Your Sun is in {sun_sign}, so that sign is the 1st house of your Sun chart."},
        ],
        "key_terms": ["chandra-lagna", "surya-lagna", "bhava-chalit", "house-system", "sripati", "whole-sign-houses"],
        "references": ["bphs", "pvr-integrated", "light-on-life", "raman-judge"],
    },
    # ------------------------------------------------------------------ 13
    {
        "id": "dasha-1",
        "level": "Intermediate",
        "module": "Timing",
        "title": "Vimshottari dasha",
        "minutes": 10,
        "sections": [
            {
                "heading": "Periods of life",
                "text": "A dasha system divides life into periods, each ruled by a planet. During a planet's period its natal promise is traditionally said to become active.\n\nVimshottari, a 120-year cycle described in BPHS, is the most widely used dasha in Parashari practice.",
            },
            {
                "heading": "The sequence and years",
                "text": "The order and lengths are fixed: Ketu 7 years, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17. Together they total 120 years.\n\nThe first period at birth belongs to the lord of the Moon's nakshatra. If your Moon was in Rohini, ruled by the Moon, you started in a Moon mahadasha, followed by Mars, Rahu, and so on.",
            },
            {
                "heading": "Balance at birth",
                "text": "You do not experience the whole of your first mahadasha. The remaining part, the dasha balance, is proportional to how much of the nakshatra the Moon still had to cover. If the Moon was three quarters of the way through its nakshatra, only a quarter of that lord's period remained.\n\nSoftware differs on the length of a dasha year, for example 365.25 days or a 360-day year, so dates may differ slightly between programs.",
            },
            {
                "heading": "Mahadasha and antardasha",
                "text": "Each mahadasha (MD) is divided into nine antardashas (AD) in the same order, starting with the mahadasha lord itself. An antardasha's length is the MD years times the AD lord's years divided by 120. These further divide into pratyantardashas.\n\nA period is read by asking which houses the dasha lord rules, where it sits, its dignity, and how the MD and AD lords relate to each other.",
            },
            {
                "heading": "Why birth time matters",
                "text": "The Moon moves about half a degree per hour. A one-hour birth-time error shifts the Moon by roughly 4 percent of a nakshatra, which can move dasha dates by several months, more for long periods like Venus. Sub-periods are affected proportionally.\n\nIf the Moon is near a nakshatra boundary, even the starting mahadasha could change, so treat precise dates with caution when birth time is uncertain.",
            },
        ],
        "worked_example": {
            "title": "Computing a dasha balance for a hypothetical birth",
            "text": "Suppose a hypothetical Moon is at 20 degrees Taurus.\n\nStep 1: Rohini spans 10 degrees to 23 degrees 20 minutes of Taurus and is ruled by the Moon.\n\nStep 2: The Moon has covered 10 degrees of the 13 degrees 20 minutes, which is 75 percent. So 25 percent remains.\n\nStep 3: The Moon's mahadasha is 10 years, so the balance at birth is about 2.5 years.\n\nStep 4: The sequence continues with Mars (7 years) from about age 2.5, Rahu (18 years) from about age 9.5, and Jupiter (16 years) from about age 27.5.\n\nStep 5: Inside the Rahu mahadasha, the first antardasha is Rahu-Rahu, lasting 18 times 18 divided by 120, about 2.7 years.",
        },
        "chart_steps": [
            {"text": "This app shows your current mahadasha as {md_lord}, running from {md_start} to {md_end}.", "highlight": ["dasha"]},
            {"text": "Within it, the current antardasha is {ad_lord}, ending on {ad_end}.", "highlight": ["dasha"]},
            {"text": "Your mahadasha lord {md_lord} rules house(s) {md_lord_owns} and sits in house {md_lord_house}. These houses are traditionally emphasised during this period.", "highlight": ["dasha"]},
            {"text": "Your antardasha lord {ad_lord} rules house(s) {ad_lord_owns} and sits in house {ad_lord_house}. Consider how its themes blend with the mahadasha lord's.", "highlight": ["dasha"]},
            {"text": "Your sequence began from your Moon's nakshatra {moon_nakshatra}, ruled by {moon_nakshatra_lord}. With birth time accuracy recorded as {birth_time_accuracy}, treat exact dates as approximate.", "highlight": ["moon", "dasha"]},
        ],
        "quiz": [
            {"q": "How long is Venus's Vimshottari mahadasha?", "options": ["7 years", "16 years", "20 years", "19 years"], "answer": 2, "explain": "Venus has the longest period at 20 years."},
            {"q": "What determines the first mahadasha at birth?", "options": ["The Lagna sign", "The Sun's sign", "The Moon's nakshatra lord", "The weekday"], "answer": 2, "explain": "The lord of the Moon's birth nakshatra starts the sequence."},
            {"q": "Which planet follows Rahu in the Vimshottari order?", "options": ["Saturn", "Jupiter", "Mercury", "Ketu"], "answer": 1, "explain": "The order is Ketu, Venus, Sun, Moon, Mars, Rahu, Jupiter, Saturn, Mercury."},
            {"q": "The first antardasha of any mahadasha belongs to:", "options": ["Ketu", "The mahadasha lord itself", "The Lagna lord", "Jupiter"], "answer": 1, "explain": "Each mahadasha begins with its own lord's antardasha."},
            {"q": "What is the total length of the Vimshottari cycle?", "options": ["108 years", "120 years", "100 years", "144 years"], "answer": 1, "explain": "Vimshottari means one hundred and twenty."},
        ],
        "chart_quiz": [
            {"q": "Which planet's mahadasha are you running now, according to this app?", "answer_key": "md_lord", "options_from": "planets", "explain": "Your current mahadasha lord is {md_lord}, from {md_start} to {md_end}."},
            {"q": "Which planet started your Vimshottari sequence at birth?", "answer_key": "moon_nakshatra_lord", "options_from": "planets", "explain": "Your Moon was in {moon_nakshatra}, ruled by {moon_nakshatra_lord}."},
        ],
        "key_terms": ["dasha", "vimshottari", "mahadasha", "antardasha", "pratyantardasha", "dasha-balance", "nakshatra"],
        "references": ["bphs", "knrao-learn", "pvr-integrated"],
    },
    # ------------------------------------------------------------------ 14
    {
        "id": "transits-1",
        "level": "Intermediate",
        "module": "Timing",
        "title": "Transits (gochara) and Sade Sati",
        "minutes": 9,
        "sections": [
            {
                "heading": "Planets keep moving",
                "text": "Gochara, transit, is the study of where planets are now relative to your birth chart. Slow planets carry the most weight: Saturn spends about two and a half years in a sign, Jupiter about a year, and Rahu and Ketu about eighteen months.\n\nThe Moon and Sun move quickly and are mostly used for short-term timing.",
            },
            {
                "heading": "From the Moon and from the Lagna",
                "text": "Classical transit rules are counted mainly from the natal Moon. Many practitioners also count from the Lagna, which shows which house a transit activates in the birth chart.\n\nFor example, Jupiter transiting the 2nd, 5th, 7th, 9th or 11th from the Moon is traditionally described as favourable, while Saturn is often described as favourable in the 3rd, 6th and 11th from the Moon. Refinements such as vedha (obstruction) and ashtakavarga modify these general rules.",
            },
            {
                "heading": "Sade Sati, calmly",
                "text": "Sade Sati is Saturn's transit through the 12th, 1st and 2nd signs from the natal Moon, about seven and a half years in total. It recurs roughly every 30 years, so most people experience it two or three times.\n\nIt is traditionally associated with responsibility, maturing, restructuring and patience. Many people do important, productive work during it. How it is felt depends on Saturn's natal strength, its role for your Lagna, the dasha running and ashtakavarga, so it is not a reason for worry on its own.",
            },
            {
                "heading": "Other Saturn transits",
                "text": "Saturn in the 8th from the Moon is called Ashtama Shani, and Saturn in the 4th, 7th or 10th from the Moon is called Kantaka Shani. Conventions differ on whether the 1st is included and whether to count from the Lagna as well. Both are traditionally read as times for care, patience and planning.\n\nIf you wish to engage with such periods culturally, traditional practices are simple: steady routines, service to others and quiet reflection. These are optional and carry no promised outcome.",
            },
            {
                "heading": "Transits trigger, natal charts promise",
                "text": "A widely shared Parashari principle is that transits trigger what the natal chart and the current dasha already indicate. A transit alone does not create a result that the birth chart does not support.",
            },
        ],
        "worked_example": {
            "title": "Reading a transit in a hypothetical chart",
            "text": "Consider a hypothetical chart with Leo Lagna and the Moon in Gemini.\n\nStep 1: Transiting Saturn enters Taurus. From the Moon in Gemini, Taurus is the 12th sign, so the first phase of Sade Sati begins.\n\nStep 2: From the Leo Lagna, Taurus is the 10th house, so the transit is traditionally read as emphasising career responsibilities.\n\nStep 3: For Leo Lagna, Saturn rules the 6th and 7th houses. Suppose the native is running a Jupiter mahadasha and Jupiter is well placed natally.\n\nStep 4: A balanced reading would describe a period of growing work responsibility and structure, supported by a helpful dasha, rather than anything to fear.",
        },
        "chart_steps": [
            {"text": "On {transit_date}, Saturn is transiting {t_saturn_sign}: house {t_saturn_house_from_lagna} from your Lagna and house {t_saturn_house_from_moon} from your Moon.", "highlight": ["transit", "planet:Saturn"]},
            {"text": "Jupiter is transiting {t_jupiter_sign}: house {t_jupiter_house_from_lagna} from your Lagna and house {t_jupiter_house_from_moon} from your Moon.", "highlight": ["transit", "planet:Jupiter"]},
            {"text": "Rahu is transiting {t_rahu_sign}, house {t_rahu_house_from_lagna} from your Lagna. Ketu is always in the opposite sign.", "highlight": ["transit", "planet:Rahu"]},
            {"text": "Sade Sati status: {sade_sati}. Your natal Moon is in {moon_sign}, and Sade Sati is counted from this sign.", "highlight": ["moon", "moon-chart", "transit"]},
            {"text": "Remember the dasha context: you are in a {md_lord} mahadasha with a {ad_lord} antardasha. Transits are read alongside these periods.", "highlight": ["dasha", "transit"]},
        ],
        "quiz": [
            {"q": "Sade Sati is Saturn's transit through which signs from the natal Moon?", "options": ["4th, 7th, 10th", "12th, 1st, 2nd", "6th, 8th, 12th", "5th, 9th, 1st"], "answer": 1, "explain": "Sade Sati covers the sign before the Moon, the Moon's sign and the sign after it."},
            {"q": "About how long does Saturn spend in one sign?", "options": ["1 month", "1 year", "2.5 years", "7 years"], "answer": 2, "explain": "Saturn takes about 29.5 years to circle the zodiac, so about 2.5 years per sign."},
            {"q": "According to a common Parashari principle, transits mainly:", "options": ["Override the natal chart", "Trigger what the natal chart and dasha indicate", "Only matter for the Sun", "Are irrelevant"], "answer": 1, "explain": "Transits are generally seen as timing triggers for natal and dasha indications."},
            {"q": "Which statement about Sade Sati is most balanced?", "options": ["It is always harmful", "Its effects vary with Saturn's natal role, dasha and other factors", "It happens once in a lifetime", "It only affects Aries Moons"], "answer": 1, "explain": "Experiences vary widely, so it is read in context, not as a fixed outcome."},
        ],
        "chart_quiz": [
            {"q": "Counting from your natal Moon, which house is Saturn transiting now?", "answer_key": "t_saturn_house_from_moon", "options_from": "houses", "explain": "Saturn in {t_saturn_sign} is house {t_saturn_house_from_moon} counted from your Moon in {moon_sign}."},
            {"q": "Which sign is Jupiter transiting now?", "answer_key": "t_jupiter_sign", "options_from": "signs", "explain": "On {transit_date}, Jupiter is in {t_jupiter_sign}."},
        ],
        "key_terms": ["gochara", "sade-sati", "ashtama-shani", "kantaka-shani", "chandra-lagna", "ashtakavarga"],
        "references": ["phaladeepika", "bphs", "sutton-essentials", "pvr-integrated"],
    },
    # ------------------------------------------------------------------ 15
    {
        "id": "panchanga-1",
        "level": "Intermediate",
        "module": "Timing",
        "title": "Panchanga basics",
        "minutes": 6,
        "sections": [
            {
                "heading": "Five limbs of time",
                "text": "The panchanga, the traditional Indian almanac, describes any moment by five elements: tithi (lunar day), vara (weekday), nakshatra (the Moon's lunar mansion), yoga (a soli-lunar combination) and karana (half a tithi).\n\nIt is used for festivals and for choosing auspicious times, and the panchanga at birth adds traditional colour to a natal chart.",
            },
            {
                "heading": "Tithi and paksha",
                "text": "A tithi is completed each time the Moon gains 12 degrees on the Sun, giving 30 tithis per lunar month. The first 15 make up the bright half (Shukla paksha), ending at the full Moon. The next 15 form the dark half (Krishna paksha), ending at the new Moon.\n\nTithis vary in length because the Moon's speed varies.",
            },
            {
                "heading": "Vara and nakshatra",
                "text": "Each weekday is ruled by a planet: Sunday the Sun, Monday the Moon, Tuesday Mars, Wednesday Mercury, Thursday Jupiter, Friday Venus and Saturday Saturn. Traditionally the day begins at local sunrise, so a birth before sunrise belongs to the previous vara, though software conventions differ.\n\nThe birth nakshatra is simply the Moon's nakshatra at birth.",
            },
            {
                "heading": "Yoga and karana",
                "text": "The nitya yoga comes from adding the sidereal longitudes of the Sun and Moon and dividing the total into 27 parts of 13 degrees 20 minutes, from Vishkambha to Vaidhriti. It is unrelated to planetary combinations, despite sharing the name yoga.\n\nThe karana is half a tithi. There are seven repeating karanas and four fixed ones, 60 karanas per lunar month in total.",
            },
        ],
        "worked_example": {
            "title": "Finding a tithi in a hypothetical moment",
            "text": "At a hypothetical moment, the Sun is at 100 degrees and the Moon at 160 degrees of the sidereal zodiac.\n\nStep 1: The Moon is 60 degrees ahead of the Sun.\n\nStep 2: 60 divided by 12 is 5, so five full tithis are complete and the sixth tithi of Shukla paksha (Shashthi) is running.\n\nStep 3: For the nitya yoga, add the longitudes: 100 plus 160 is 260 degrees. Divided by 13 degrees 20 minutes, that is 19.5, so the 20th nitya yoga, Shiva, is running.\n\nStep 4: For the karana, 60 degrees divided by 6 is 10, so the 11th karana of the month is running.",
        },
        "chart_steps": [
            {"text": "You were born on a {vara}, in the tithi {tithi}.", "highlight": ["moon", "sun"]},
            {"text": "Your birth nakshatra is {birth_nakshatra}, the nakshatra of your Moon.", "highlight": ["moon"]},
            {"text": "Your birth nitya yoga is {nitya_yoga} and your karana is {karana}.", "highlight": ["moon", "sun"]},
            {"text": "Notice that the tithi depends on the distance between your Sun in {sun_sign} and your Moon in {moon_sign}.", "highlight": ["sun", "moon"]},
        ],
        "quiz": [
            {"q": "How many degrees must the Moon gain on the Sun to complete one tithi?", "options": ["6", "12", "13°20′", "30"], "answer": 1, "explain": "Each tithi is 12 degrees of Moon-Sun separation."},
            {"q": "Which planet rules Thursday?", "options": ["Venus", "Saturn", "Jupiter", "Mercury"], "answer": 2, "explain": "Thursday (Guruvara) is ruled by Jupiter."},
            {"q": "The karana is:", "options": ["A full lunar day", "Half a tithi", "A weekday", "A planetary combination"], "answer": 1, "explain": "Each tithi contains two karanas."},
            {"q": "Shukla paksha is the:", "options": ["Waning fortnight", "Waxing fortnight", "Solar month", "Eclipse season"], "answer": 1, "explain": "Shukla paksha runs from new Moon to full Moon."},
        ],
        "chart_quiz": [
            {"q": "What is your birth nakshatra?", "answer_key": "birth_nakshatra", "options_from": "nakshatras", "explain": "Your birth nakshatra is {birth_nakshatra}, the Moon's nakshatra at birth."},
        ],
        "key_terms": ["panchanga", "tithi", "paksha", "vara", "karana", "nitya-yoga", "nakshatra"],
        "references": ["swiss-ephemeris", "lahiri-icrc", "sutton-essentials"],
    },
    # ------------------------------------------------------------------ 16
    {
        "id": "synthesis-1",
        "level": "Advanced",
        "module": "Synthesis",
        "title": "Combining factors into a coherent reading",
        "minutes": 12,
        "sections": [
            {
                "heading": "Promise, activation, timing",
                "text": "A widely taught Parashari approach works in three layers. First, the natal promise: what the D1 and supporting vargas show about a theme. Second, dasha activation: whether the planets connected to that theme are running as mahadasha or antardasha lords. Third, transit timing: whether slow transits are touching the relevant houses and lords.\n\nWhen all three agree, practitioners give an indication more weight. When only one is present, it is held lightly.",
            },
            {
                "heading": "Reading one theme at a time",
                "text": "Pick a single theme, such as career. Look at the house (10th), its occupants and aspects, the house lord and its placement and dignity, and the karakas (the Sun, Mercury, Jupiter and Saturn for career). Then check the same theme from the Moon chart, and in the D9 and, when available, D10.\n\nList each indication as supportive or challenging, and note how strong it is.",
            },
            {
                "heading": "Supporting and conflicting indications",
                "text": "Real charts mix strengths and challenges. An exalted 10th lord in a dusthana, or a raja yoga formed by combust planets, sends mixed signals. Rather than choosing one, describe the mixture: potential that needs effort, or results that arrive later or through an unusual route.\n\nThe classical principle of repetition is useful: an indication that appears through several independent factors is more reliable than one that appears once.",
            },
            {
                "heading": "Avoid single-factor conclusions",
                "text": "No single placement, yoga or transit should be read as a verdict. Labels like debilitated, dusthana, Kemadruma or Sade Sati are prompts to look deeper, not conclusions.\n\nAstrology is a traditional symbolic language, not a substitute for professional medical, legal, financial or psychological advice, and good readings describe tendencies and choices rather than fixed outcomes.",
            },
        ],
        "worked_example": {
            "title": "A career synthesis on a hypothetical chart",
            "text": "Hypothetical chart: Taurus Lagna. The 10th house is Aquarius, so Saturn is both 9th and 10th lord, the yogakaraka. Saturn sits in Libra, its exaltation sign, in the 6th house. Jupiter aspects the 10th. The native is currently in a Saturn mahadasha with a Mercury antardasha. Transiting Jupiter is in the 10th from the Lagna.\n\nStep 1, natal promise: an exalted yogakaraka is a strong supportive factor. Its placement in the 6th, an upachaya and dusthana, suggests success through service, competition or problem-solving work, with effort. Jupiter's aspect on the 10th is supportive.\n\nStep 2, dasha: the Saturn mahadasha activates the 9th and 10th lord directly. Mercury, the 2nd and 5th lord, is a trikona lord, so the antardasha is traditionally considered compatible.\n\nStep 3, transit: Jupiter transiting the 10th from the Lagna adds a timing trigger.\n\nStep 4, balance: several independent factors point the same way, so a practitioner would describe a period with good potential for career growth through sustained work, while noting that effort and the 6th-house setting remain part of the picture.",
        },
        "chart_steps": [
            {"text": "Choose career as your theme. Your 10th house is {h10_sign}, with occupants: {h10_occupants}. Your 10th lord {h10_lord} is in house {h10_lord_house} ({h10_lord_sign}).", "highlight": ["house:10", "lord:10"]},
            {"text": "Check the dasha layer: your mahadasha lord {md_lord} rules house(s) {md_lord_owns} and sits in house {md_lord_house}, and your antardasha lord {ad_lord} rules house(s) {ad_lord_owns} and sits in house {ad_lord_house}. Is either connected to the 10th house or its lord?", "highlight": ["dasha", "lord:10"]},
            {"text": "Check the transit layer: Saturn is in house {t_saturn_house_from_lagna} and Jupiter in house {t_jupiter_house_from_lagna} from your Lagna as of {transit_date}.", "highlight": ["transit"]},
            {"text": "Check supporting charts: your D9 Lagna is {d9_lagna_sign}, and your vargottama planets are {vargottama_planets}. Also note your Moon chart starts from {moon_sign}.", "highlight": ["d9", "moon-chart"]},
            {"text": "Check yogas: {yogas_present}. Now list which factors support the theme and which complicate it, and look for repetition.", "highlight": ["d1"]},
        ],
        "quiz": [
            {"q": "In the three-layer approach, what comes first?", "options": ["Transit timing", "Dasha activation", "Natal promise", "Panchanga"], "answer": 2, "explain": "The natal chart shows what is promised, and dashas and transits time it."},
            {"q": "An indication is generally considered more reliable when:", "options": ["It appears once, strongly", "It repeats through several independent factors", "It comes from a transit alone", "It involves Rahu"], "answer": 1, "explain": "Repetition across independent factors is a classic guide to reliability."},
            {"q": "How should a single challenging placement be treated?", "options": ["As a final verdict", "As a prompt to look deeper in context", "As irrelevant", "As a reason for alarm"], "answer": 1, "explain": "No single factor should determine a reading."},
        ],
        "chart_quiz": [
            {"q": "Which house holds your 10th lord?", "answer_key": "h10_lord_house", "options_from": "houses", "explain": "Your 10th lord {h10_lord} is in house {h10_lord_house}."},
        ],
        "key_terms": ["dasha", "gochara", "house-lord", "karaka", "yoga", "navamsa", "functional-benefic"],
        "references": ["raman-judge", "light-on-life", "pvr-integrated", "bphs"],
    },
    # ------------------------------------------------------------------ 17
    {
        "id": "birth-time-1",
        "level": "Advanced",
        "module": "Synthesis",
        "title": "Birth-time uncertainty and reliability",
        "minutes": 8,
        "sections": [
            {
                "heading": "Not all results are equally sensitive",
                "text": "Different parts of a chart change at very different speeds. Slow planets such as Saturn and Jupiter barely move in a day. The Moon moves about 13 degrees a day, roughly half a degree per hour. The Lagna moves through all twelve signs in about a day, roughly a degree every four minutes on average.\n\nSo a 30-minute birth-time error hardly affects outer planets, slightly affects the Moon, and can significantly affect the Lagna and everything built from it.",
            },
            {
                "heading": "What becomes unreliable first",
                "text": "Most sensitive: high divisional charts (D60, D30 and others), the D10 and D9 Lagnas, Bhava Chalit house placements, and the exact Lagna degree. Next: whole-sign houses if the Lagna is near a sign boundary, and fine dasha levels such as pratyantardashas.\n\nModerately sensitive: mahadasha and antardasha dates, which shift by weeks or months per hour of error, and the Moon's nakshatra or pada if the Moon is near a boundary. Least sensitive: planetary signs other than the Moon's, and natural planetary relationships.",
            },
            {
                "heading": "Working with uncertainty",
                "text": "When the birth time is approximate, lean on factors that do not depend on it: planetary signs, conjunctions, the Moon chart, and broad dasha periods. Check whether the Lagna or Moon is near a boundary, and if so consider both possibilities.\n\nRectification, refining the time using known life events, is a specialised skill and its results are interpretive rather than certain.",
            },
            {
                "heading": "Other sources of variation",
                "text": "Even with a perfect birth time, results can differ between programs because of the ayanamsha chosen, the house system, mean versus true nodes, and the dasha year length. These are conventions, not errors, and it helps to know which settings a chart uses.",
            },
        ],
        "worked_example": {
            "title": "Testing sensitivity in a hypothetical chart",
            "text": "A hypothetical person knows only that they were born around 6 in the morning, give or take 30 minutes. The calculated Lagna is Gemini at 28 degrees, and the Moon is at 10 degrees Leo.\n\nStep 1: The Lagna is 2 degrees from the end of Gemini. Gemini can rise fairly quickly at many latitudes, so a later birth by 10 minutes or less could make the Lagna Cancer. Both Gemini and Cancer Lagnas should be considered.\n\nStep 2: The D9 Lagna could fall in several different signs across the hour, so the navamsa Lagna is unreliable.\n\nStep 3: The Moon is well inside Magha (0 to 13 degrees 20 minutes of Leo). A 30-minute error moves it about a quarter of a degree, so the nakshatra is secure, but dasha dates could shift by a few months.\n\nStep 4: Planetary signs, conjunctions and the Moon chart remain dependable, so the reading should emphasise those.",
        },
        "chart_steps": [
            {"text": "Your birth time accuracy is recorded as {birth_time_accuracy}.", "highlight": ["lagna"]},
            {"text": "Your Lagna is {lagna_sign} at {lagna_degree}. If this is within a degree or two of the start or end of the sign, consider the neighbouring sign too.", "highlight": ["lagna", "house:1"]},
            {"text": "Your Moon is at {moon_degree} in {moon_sign}, in {moon_nakshatra} pada {moon_pada}. The closer it is to a nakshatra edge, the more a time error could change your starting dasha.", "highlight": ["moon", "dasha"]},
            {"text": "Your D9 Lagna is {d9_lagna_sign}. This is one of the most time-sensitive results in the app.", "highlight": ["d9"]},
            {"text": "Your current mahadasha {md_lord} runs from {md_start} to {md_end}. With an uncertain birth time, treat these dates as approximate by weeks or months.", "highlight": ["dasha"]},
        ],
        "quiz": [
            {"q": "Which of these is LEAST sensitive to a 30-minute birth-time error?", "options": ["D9 Lagna", "Saturn's sign", "Bhava Chalit placements", "Pratyantardasha dates"], "answer": 1, "explain": "Saturn moves very slowly, so its sign is almost never affected by a small time error."},
            {"q": "Roughly how fast does the Moon move?", "options": ["About 1 degree per day", "About half a degree per hour", "About 10 degrees per hour", "It does not move"], "answer": 1, "explain": "The Moon moves about 13 degrees per day."},
            {"q": "If the Lagna is at 29 degrees of a sign and the birth time is uncertain, a careful reader should:", "options": ["Ignore the issue", "Consider both the current and next sign", "Always choose the next sign", "Use the Sun chart only"], "answer": 1, "explain": "Near a boundary, both possibilities should be examined."},
            {"q": "Which of these is a convention rather than a birth-time issue?", "options": ["Choice of ayanamsha", "Lagna degree", "D9 Lagna", "Chalit cusps"], "answer": 0, "explain": "The ayanamsha is a methodological choice that differs between schools and programs."},
        ],
        "chart_quiz": [
            {"q": "Which nakshatra holds your Lagna degree?", "answer_key": "lagna_nakshatra", "options_from": "nakshatras", "explain": "Your Lagna at {lagna_degree} {lagna_sign} falls in {lagna_nakshatra}."},
        ],
        "key_terms": ["birth-time-rectification", "sandhi", "lagna", "navamsa", "dasha-balance", "ayanamsha", "mean-node", "true-node"],
        "references": ["swiss-ephemeris", "pvr-integrated", "bphs"],
    },
]
