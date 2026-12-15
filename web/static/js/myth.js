/* Mythology content + the animated "today's sky" wheel. All text goes through DOM.h/DOM.s (textContent only).
   Stories are short original retellings of widely told Puranic narratives (versions differ between texts).
   Verses are the public-domain Navagraha Stotram (traditionally attributed to Veda Vyasa); English lines are our own gist. */
(function () {
  "use strict";
  const { h, s } = window.DOM;
  const T = "\uFE0E"; // text (not emoji) presentation for astro glyphs

  const STOTRA_SOURCE = "Navagraha Stotram, traditionally attributed to Veda Vyasa (public-domain devotional text). " +
    "Spellings vary slightly between editions; the English line is our own plain gist, not a scholarly translation.";
  const STORY_NOTE = "A short retelling. These stories appear in several Puranas and regional traditions, and details differ between them.";

  const GRAHAS = [
    { name: "Sun", sa: "सूर्य", iast: "Sūrya", glyph: "☉", color: "#ffb347", core: "#fff2c4", day: "Sunday (Ravivara)",
      title: "The soul of the zodiac", karaka: "Self, vitality, father, authority, dharma",
      story: [
        "Surya is the son of the sage Kashyapa and Aditi, which is why he is called Aditya. He crosses the sky each day in a golden chariot drawn by seven horses, with Aruna, the charioteer of dawn, holding the reins.",
        "His wife Sanjna could not bear his blazing radiance. She left her shadow, Chhaya, in her place and went away to do penance. The Sun's children by them include Yama, lord of dharma and death, the river Yamuna, and Shani.",
        "In Jyotisha, Surya is the atma karaka, the significator of the soul. He gives confidence, a sense of purpose and the capacity to lead.",
      ],
      stotra: { deva: "जपाकुसुमसङ्काशं काश्यपेयं महाद्युतिम् ।\nतमोऽरिं सर्वपापघ्नं प्रणतोऽस्मि दिवाकरम् ॥",
        iast: "japākusuma saṅkāśaṃ kāśyapeyaṃ mahādyutim |\ntamo'riṃ sarvapāpaghnaṃ praṇato'smi divākaram ||",
        gist: "I bow to Divakara, maker of the day: radiant as the hibiscus flower, son of Kashyapa, of great brilliance, the foe of darkness who removes all wrongs." } },
    { name: "Moon", sa: "चन्द्र", iast: "Candra", glyph: "☽", color: "#dfe6ff", core: "#ffffff", day: "Monday (Somavara)",
      title: "The mind and its tides", karaka: "Mind, emotions, mother, nourishment, public",
      story: [
        "Chandra, also called Soma, rose from the churning of the ocean of milk. Some accounts make him the son of the sage Atri. He married the twenty-seven daughters of Daksha, who are the twenty-seven nakshatras, and spends one night with each as he travels the sky.",
        "He loved Rohini most of all. The other sisters complained, and Daksha cursed him to waste away. Shiva sheltered him by wearing the crescent in his hair, and the curse softened into a cycle: the Moon wanes and waxes again every month.",
        "In a chart, the Moon shows the mind, feelings and the instinct to care for others, which is why it is so central to dashas and transits.",
      ],
      stotra: { deva: "दधिशङ्खतुषाराभं क्षीरोदार्णवसम्भवम् ।\nनमामि शशिनं सोमं शम्भोर्मुकुटभूषणम् ॥",
        iast: "dadhiśaṅkha tuṣārābhaṃ kṣīrodārṇava sambhavam |\nnamāmi śaśinaṃ somaṃ śambhor mukuṭa bhūṣaṇam ||",
        gist: "I bow to Shashi, Soma: white as curd, conch and frost, born of the ocean of milk, the jewel on Shambhu's crown." } },
    { name: "Mars", sa: "मङ्गल", iast: "Maṅgala", glyph: "♂", color: "#ff5a4f", core: "#ffc2b8", day: "Tuesday (Mangalavara)",
      title: "The warrior born of Earth", karaka: "Courage, energy, siblings, land, technical skill",
      story: [
        "Mangala, also called Bhauma or Kuja, is the son of Bhumi Devi, the Earth. In one well-known telling he was born from a drop of Shiva's sweat that fell to the ground during deep meditation, and the Earth raised the child.",
        "He is red, young and fierce, and holds the shakti, a spear. He commands the gods' armies and protects what is right.",
        "In Jyotisha, Mars gives drive, the courage to act, and the discipline of a soldier or an engineer.",
      ],
      stotra: { deva: "धरणीगर्भसम्भूतं विद्युत्कान्तिसमप्रभम् ।\nकुमारं शक्तिहस्तं च मङ्गलं प्रणमाम्यहम् ॥",
        iast: "dharaṇīgarbha sambhūtaṃ vidyutkānti samaprabham |\nkumāraṃ śaktihastaṃ ca maṅgalaṃ praṇamāmyaham ||",
        gist: "I bow to Mangala: born of the Earth's womb, shining like lightning, the youthful one who holds the spear." } },
    { name: "Mercury", sa: "बुध", iast: "Budha", glyph: "☿", color: "#5ee0a0", core: "#d4ffe9", day: "Wednesday (Budhavara)",
      title: "The quick and clever prince", karaka: "Intellect, speech, learning, trade, humour",
      story: [
        "Budha is the son of Chandra and Tara, wife of Brihaspati, the gods' teacher. His birth caused a quarrel in heaven. Brahma settled it by asking Tara to name the father, and the child's brilliance led Brahma to call him Budha, 'the wise one'.",
        "Budha married Ila, and their son Pururavas founded the Lunar dynasty (Chandravamsha) of epic kings.",
        "In a chart, Mercury rules intellect, speech, writing, commerce and a playful, adaptable mind.",
      ],
      stotra: { deva: "प्रियङ्गुकलिकाश्यामं रूपेणाप्रतिमं बुधम् ।\nसौम्यं सौम्यगुणोपेतं तं बुधं प्रणमाम्यहम् ॥",
        iast: "priyaṅgu kalikā śyāmaṃ rūpeṇāpratimaṃ budham |\nsaumyaṃ saumya guṇopetaṃ taṃ budhaṃ praṇamāmyaham ||",
        gist: "I bow to Budha: dark like the priyangu bud, of unequalled form, gentle and full of gentle virtues." } },
    { name: "Jupiter", sa: "बृहस्पति", iast: "Bṛhaspati", glyph: "♃", color: "#ffd34d", core: "#fff4c2", day: "Thursday (Guruvara)",
      title: "Guru of the gods", karaka: "Wisdom, teachers, dharma, children, fortune",
      story: [
        "Brihaspati, son of the sage Angiras, is the guru of the devas. He is their priest and counsellor, keeper of mantra and sacred knowledge, and in the Rig Veda he is the lord of prayer.",
        "When the gods lose their way, it is Brihaspati's counsel that restores them. He stands for the steady light of wisdom over cleverness alone.",
        "In Jyotisha, Jupiter is the great benefic. It brings growth, ethics, teachers, children and grace.",
      ],
      stotra: { deva: "देवानां च ऋषीणां च गुरुं काञ्चनसन्निभम् ।\nबुद्धिभूतं त्रिलोकेशं तं नमामि बृहस्पतिम् ॥",
        iast: "devānāṃ ca ṛṣīṇāṃ ca guruṃ kāñcana sannibham |\nbuddhibhūtaṃ trilokeśaṃ taṃ namāmi bṛhaspatim ||",
        gist: "I bow to Brihaspati: teacher of the gods and the sages, golden in hue, wisdom itself, lord of the three worlds." } },
    { name: "Venus", sa: "शुक्र", iast: "Śukra", glyph: "♀", color: "#ff9ad5", core: "#fff0fa", day: "Friday (Shukravara)",
      title: "Guru of the asuras", karaka: "Love, beauty, art, comfort, marriage, refinement",
      story: [
        "Shukracharya, son of the sage Bhrigu (hence 'Bhargava'), is the teacher of the asuras. Through austerities offered to Shiva he won the Mrita-sanjivani vidya, the knowledge of bringing the dead back to life.",
        "When the dwarf Vamana asked King Bali for three steps of land, Shukra saw that he was really Vishnu and warned the king. Many tellings say he lost an eye trying to stop the gift.",
        "In a chart, Venus governs love, beauty, the arts, pleasure and the grace of relationships.",
      ],
      stotra: { deva: "हिमकुन्दमृणालाभं दैत्यानां परमं गुरुम् ।\nसर्वशास्त्रप्रवक्तारं भार्गवं प्रणमाम्यहम् ॥",
        iast: "himakunda mṛṇālābhaṃ daityānāṃ paramaṃ gurum |\nsarvaśāstra pravaktāraṃ bhārgavaṃ praṇamāmyaham ||",
        gist: "I bow to Bhargava: white as snow, jasmine and lotus stalk, the supreme teacher of the Daityas, expounder of every shastra." } },
    { name: "Saturn", sa: "शनि", iast: "Śani", glyph: "♄", color: "#7f95ff", core: "#d8deff", day: "Saturday (Shanivara)",
      title: "The slow teacher of karma", karaka: "Time, discipline, service, endurance, longevity",
      story: [
        "Shani is the son of Surya and Chhaya, and so the brother of Yama. He moves slowly; one story says his leg was hurt in a quarrel with Yama, and that is why he is called Shanaishchara, 'the slow-moving one'. His vehicle is the crow.",
        "His gaze is said to be very powerful. He is not cruel, though. He is the impartial judge who returns to each person the fruit of their own actions.",
        "In Jyotisha, Saturn teaches patience, humility, hard work and the long view, and his rewards come late but last.",
      ],
      stotra: { deva: "नीलाञ्जनसमाभासं रविपुत्रं यमाग्रजम् ।\nछायामार्तण्डसम्भूतं तं नमामि शनैश्चरम् ॥",
        iast: "nīlāñjana samābhāsaṃ raviputraṃ yamāgrajam |\nchāyā mārtaṇḍa sambhūtaṃ taṃ namāmi śanaiścaram ||",
        gist: "I bow to Shanaishchara: dark as blue collyrium, son of Ravi, elder brother of Yama, born of Chhaya and Martanda." } },
    { name: "Rahu", sa: "राहु", iast: "Rāhu", glyph: "☊", color: "#a58cff", core: "#e6dcff", day: "—",
      title: "The head that swallows light", karaka: "Desire, ambition, the foreign and unconventional, obsession",
      story: [
        "At the churning of the ocean the devas and asuras together drew out amrita, the nectar of immortality. Vishnu took the form of Mohini to share it among the gods. The asura Svarbhanu, son of Simhika, disguised himself and sat between the Sun and the Moon.",
        "He had just sipped the nectar when the Sun and Moon recognised him. Mohini's Sudarshana chakra cut off his head, but the amrita had already made him immortal. The head became Rahu and the body became Ketu.",
        "Eclipses are told as Rahu chasing the Sun and Moon to swallow them. In a chart, Rahu magnifies hunger, ambition and whatever is new or foreign.",
      ],
      stotra: { deva: "अर्धकायं महावीर्यं चन्द्रादित्यविमर्दनम् ।\nसिंहिकागर्भसम्भूतं तं राहुं प्रणमाम्यहम् ॥",
        iast: "ardhakāyaṃ mahāvīryaṃ candrāditya vimardanam |\nsiṃhikā garbha sambhūtaṃ taṃ rāhuṃ praṇamāmyaham ||",
        gist: "I bow to Rahu: the half-bodied one of great might, tormentor of the Moon and Sun, born of Simhika's womb." } },
    { name: "Ketu", sa: "केतु", iast: "Ketu", glyph: "☋", color: "#ffa36b", core: "#ffe1cc", day: "—",
      title: "The headless seeker", karaka: "Detachment, intuition, past-life skill, liberation (moksha)",
      story: [
        "Ketu is the body of Svarbhanu, which kept the gift of immortality after the head was severed. With no head, Ketu has no worldly appetite, only what remains: instinct, memory and an inward turn.",
        "Rahu always hungers for more. Ketu lets go. Together the two shadow planets, the chaya grahas, mark the axis of the eclipses.",
        "In Jyotisha, Ketu shows mastery carried from before, sudden insight, and the pull toward spirituality and liberation.",
      ],
      stotra: { deva: "पलाशपुष्पसङ्काशं तारकाग्रहमस्तकम् ।\nरौद्रं रौद्रात्मकं घोरं तं केतुं प्रणमाम्यहम् ॥",
        iast: "palāśa puṣpa saṅkāśaṃ tārakāgraha mastakam |\nraudraṃ raudrātmakaṃ ghoraṃ taṃ ketuṃ praṇamāmyaham ||",
        gist: "I bow to Ketu: hued like the palasha flower, crown of stars and planets, fierce and formidable." } },
  ];

  const GANESHA = {
    deva: "वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।\nनिर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥",
    iast: "vakratuṇḍa mahākāya sūryakoṭi samaprabha |\nnirvighnaṃ kuru me deva sarvakāryeṣu sarvadā ||",
    gist: "O curved-trunked Lord of mighty form, radiant as a million suns: make all my undertakings free of obstacles, always.",
    source: "Traditional Ganesha invocation recited at the start of any undertaking (public domain). English gist is our own.",
  };

  const ELEMENTS = ["fire", "earth", "air", "water"];
  const RASHIS = [
    ["Aries", "मेष", "Mesha", "♈", "Ram", "Mars"], ["Taurus", "वृषभ", "Vrishabha", "♉", "Bull", "Venus"],
    ["Gemini", "मिथुन", "Mithuna", "♊", "Couple", "Mercury"], ["Cancer", "कर्क", "Karka", "♋", "Crab", "Moon"],
    ["Leo", "सिंह", "Simha", "♌", "Lion", "Sun"], ["Virgo", "कन्या", "Kanya", "♍", "Maiden", "Mercury"],
    ["Libra", "तुला", "Tula", "♎", "Scales", "Venus"], ["Scorpio", "वृश्चिक", "Vrischika", "♏", "Scorpion", "Mars"],
    ["Sagittarius", "धनु", "Dhanu", "♐", "Bow", "Jupiter"], ["Capricorn", "मकर", "Makara", "♑", "Sea-creature", "Saturn"],
    ["Aquarius", "कुम्भ", "Kumbha", "♒", "Water-pot", "Saturn"], ["Pisces", "मीन", "Meena", "♓", "Fishes", "Jupiter"],
  ].map(([name, sa, iast, glyph, symbol, lord], i) => ({ name, sa, iast, glyph: glyph + T, symbol, lord, element: ELEMENTS[i % 4] }));

  const byName = Object.fromEntries(GRAHAS.map(g => [g.name, g]));
  const dms = deg => { const d = Math.floor(deg); const m = Math.floor((deg - d) * 60); return `${d}°${String(m).padStart(2, "0")}′`; };

  // Small glowing planet orb (HTML) used in lists and cards.
  function orb(name, big) {
    const g = byName[name];
    const el = h("span", { class: ["orb", big ? "big" : ""], "aria-hidden": "true" }, g.glyph + T);
    el.style.setProperty("--c", g.color); el.style.setProperty("--core", g.core);
    return el;
  }

  // ---- the sky wheel ---------------------------------------------------
  // Ecliptic longitude runs counter-clockwise from the left (east), as on a classical star wheel.
  const pt = (lon, r) => { const a = lon * Math.PI / 180; return [-r * Math.cos(a), r * Math.sin(a)]; };
  const arc = (l1, l2, r1, r2) => {
    const [a, b] = pt(l1, r2), [c, d] = pt(l2, r2), [e, f] = pt(l2, r1), [g, k] = pt(l1, r1);
    return `M${a.toFixed(2)},${b.toFixed(2)} A${r2},${r2} 0 0 0 ${c.toFixed(2)},${d.toFixed(2)} L${e.toFixed(2)},${f.toFixed(2)} A${r1},${r1} 0 0 1 ${g.toFixed(2)},${k.toFixed(2)}Z`;
  };

  function skyWheel(sky, { onPlanet, onSign } = {}) {
    const defs = s("defs", null,
      s("filter", { id: "sky-glow", x: "-80%", y: "-80%", width: "260%", height: "260%" },
        s("feGaussianBlur", { stdDeviation: "3", result: "b" }),
        s("feMerge", null, s("feMergeNode", { in: "b" }), s("feMergeNode", { in: "SourceGraphic" }))),
      s("radialGradient", { id: "sky-core" }, s("stop", { offset: "0", "stop-color": "#fff3c9" }),
        s("stop", { offset: ".35", "stop-color": "#ffb347", "stop-opacity": ".85" }), s("stop", { offset: "1", "stop-color": "#ff7a18", "stop-opacity": "0" })),
      ...GRAHAS.map(g => s("radialGradient", { id: "orb-" + g.name },
        s("stop", { offset: "0", "stop-color": g.core }), s("stop", { offset: "1", "stop-color": g.color }))));

    // decorative lotus ring (counter-rotating)
    const lotus = s("g", { class: "lotus" });
    for (let i = 0; i < 36; i++) lotus.appendChild(s("path", { transform: `rotate(${i * 10})`, d: "M0,-176 C7,-182 7,-190 0,-198 C-7,-190 -7,-182 0,-176Z" }));

    const spin = s("g", { class: "spin" });
    // rashi band
    RASHIS.forEach((r, i) => {
      const seg = s("path", { class: ["rashi-seg", r.element], d: arc(i * 30, i * 30 + 30, 132, 170) });
      const [x, y] = pt(i * 30 + 15, 151);
      const label = s("g", { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` },
        s("g", { class: "upright" }, s("rect", { class: "hit", x: -18, y: -18, width: 36, height: 36 }),
          s("text", { class: "rashi-glyph", y: -1 }, r.glyph), s("text", { class: "rashi-sa", y: 12 }, r.sa)));
      const grp = s("g", { class: "rashi", tabindex: 0, role: "button", "aria-label": `${r.name} (${r.iast})`,
        onclick: () => onSign && onSign(r.name), onkeydown: e => { if (e.key === "Enter" && onSign) onSign(r.name); } },
        s("title", null, `${r.name} · ${r.iast} · ruled by ${r.lord}`), seg, label);
      spin.appendChild(grp);
    });
    // nakshatra ring: 27 divisions
    const nak = s("g", { class: "nak-ring" }, s("circle", { r: 130 }), s("circle", { r: 116 }));
    for (let i = 0; i < 27; i++) {
      const [x1, y1] = pt(i * 360 / 27, 116), [x2, y2] = pt(i * 360 / 27, 130);
      nak.appendChild(s("line", { x1, y1, x2, y2 }));
    }
    spin.appendChild(nak);
    spin.appendChild(s("circle", { class: "orbit", r: 92 }));
    spin.appendChild(s("circle", { class: "orbit", r: 64 }));

    // planets — stagger radius when close together so labels don't collide
    const placed = [];
    [...sky.planets].sort((a, b) => a.lon - b.lon).forEach(p => {
      let r = 100;
      while (placed.some(q => q.r === r && Math.abs(((p.lon - q.lon + 540) % 360) - 180) < 9) && r > 52) r -= 22;
      placed.push({ lon: p.lon, r });
      const g = byName[p.name];
      const [x, y] = pt(p.lon, r);
      const [tx, ty] = pt(p.lon, 116);
      spin.appendChild(s("line", { class: "ray", x1: x.toFixed(1), y1: y.toFixed(1), x2: tx.toFixed(1), y2: ty.toFixed(1) }));
      const node = s("g", { class: "planet-node", tabindex: 0, role: "button", transform: `translate(${x.toFixed(1)},${y.toFixed(1)})`,
        "aria-label": `${p.name} in ${p.sign_name} ${dms(p.deg)}${p.retro ? ", retrograde" : ""}`,
        onclick: () => onPlanet && onPlanet(p.name), onkeydown: e => { if (e.key === "Enter" && onPlanet) onPlanet(p.name); } },
        s("title", null, `${g.iast} (${p.name}) · ${p.sign_name} ${dms(p.deg)} · ${p.nakshatra} ${p.pada}${p.retro ? " · retrograde" : ""}`),
        s("g", { class: "upright" },
          s("rect", { class: "hit", x: -18, y: -18, width: 36, height: 36 }),
          s("circle", { class: "halo", r: 12, fill: g.color }),
          s("circle", { r: 7, fill: `url(#orb-${p.name})`, filter: "url(#sky-glow)" }),
          s("text", { class: "planet-lbl", y: 19 }, g.glyph + T + (p.retro ? "ᴿ" : ""))));
      spin.appendChild(node);
    });

    const core = s("g", { class: "core" }, s("circle", { r: 40, fill: "url(#sky-core)", class: "core-glow" }),
      s("text", { class: "om", y: 11 }, "ॐ"));

    return h("div", { class: "sky" }, s("svg", { viewBox: "-205 -205 410 410", role: "img", "aria-label": "Today's sky: sidereal zodiac with current planet positions" },
      defs, lotus, s("circle", { class: "rim", r: 172 }), spin, core));
  }

  window.Myth = { GRAHAS, RASHIS, GANESHA, STOTRA_SOURCE, STORY_NOTE, byName, orb, skyWheel, dms };
})();
