/* Interface translation. The app builds its DOM in English; when Hindi is chosen this layer rewrites
   visible text and a few attributes in place, using a meaning-based dictionary (static/i18n/hi.js).
   Names, numbers and dates inside sentences are swapped for placeholders so one template covers every
   chart. Anything without a translation stays in English. User-written text is never touched. */
(function () {
  "use strict";
  const LANG = (() => { try { return localStorage.getItem("lang") === "hi" ? "hi" : "en"; } catch { return "en"; } })();
  document.documentElement.lang = LANG;

  const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
  const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
  const SIGNS_SA = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena"];
  const NAKS = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha",
    "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha",
    "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const HI = {
    planets: ["सूर्य", "चंद्र", "मंगल", "बुध", "गुरु", "शुक्र", "शनि", "राहु", "केतु"],
    signs: ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"],
    naks: ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्व फाल्गुनी",
      "उत्तर फाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण",
      "धनिष्ठा", "शतभिषा", "पूर्व भाद्रपद", "उत्तर भाद्रपद", "रेवती"],
    months: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
    days: ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
    ord: ["", "पहला", "दूसरा", "तीसरा", "चौथा", "पाँचवाँ", "छठा", "सातवाँ", "आठवाँ", "नौवाँ", "दसवाँ", "ग्यारहवाँ", "बारहवाँ"],
    glyph: { Su: "सू", Mo: "चं", Ma: "मं", Me: "बु", Ju: "गु", Ve: "शु", Sa: "श", Ra: "रा", Ke: "के", As: "ल", Asc: "लग्न" },
  };

  // Words that become a {n} placeholder, mapped to their Hindi form.
  const WORDS = new Map();
  const addWords = (en, hi) => en.forEach((w, i) => WORDS.set(w, hi[i]));
  addWords(PLANETS, HI.planets); addWords(SIGNS, HI.signs); addWords(SIGNS_SA, HI.signs); addWords(NAKS, HI.naks);
  addWords(MONTHS, HI.months); addWords(MONTHS.map(m => m.slice(0, 3)), HI.months); addWords(["Sept"], [HI.months[8]]);
  addWords(DAYS, HI.days);
  // Short weekdays, minus "Sun" which always means the planet in this app.
  DAYS.forEach((d, i) => { if (i) WORDS.set(d.slice(0, 3), HI.days[i]); });
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let TOKEN_RE = null;
  function tokenRe() {
    if (TOKEN_RE) return TOKEN_RE;
    const words = [...WORDS.keys()].sort((a, b) => b.length - a.length).map(esc).join("|");
    // Order matters: house refs and ordinals before bare numbers.
    TOKEN_RE = new RegExp(`\\b(?:H(\\d{1,2})|(\\d{1,2})(?:st|nd|rd|th)|(${words}))\\b|([-+−]?\\d+(?:[.,:/]\\d+)*(?:°|′|″|%|'|")?)`, "g");
    return TOKEN_RE;
  }

  function tokenValue(m) {
    const [whole, house, ord, word] = m;
    if (house) return { hi: `भाव ${house}` };
    if (ord) return { hi: HI.ord[+ord] || `${ord}वाँ` };
    if (word) return { hi: WORDS.get(word) ?? word };
    return { hi: whole };
  }

  // "Mars in Aries, H6" -> { key: "{0} in {1}, {2}", vals: ["मंगल", "मेष", "भाव 6"] }
  function templatize(text) {
    const vals = [];
    const key = text.replace(tokenRe(), (...m) => {
      const t = tokenValue(m);
      vals.push(t.hi);
      return `{${vals.length - 1}}`;
    });
    return { key, vals };
  }
  // "Friday (Shukravara)" fills to "शुक्रवार (शुक्रवार)", so drop an exact echo in brackets.
  const fill = (tpl, vals) => tpl.replace(/\{(\d+)\}/g, (_, i) => vals[+i] ?? "").replace(/(?<!\S)(\S+) \(\1\)/gu, "$1");

  let DICT = null;          // exact strings and templates: English -> Hindi
  const cache = new Map();
  const miss = new Set();

  function lookup(s) {
    if (!s) return s;
    if (DICT[s] != null) return DICT[s];
    if (WORDS.has(s)) return WORDS.get(s);
    const { key, vals } = templatize(s);
    if (!vals.length) return null;
    if (key.replace(/\{\d+\}/g, "").trim().replace(/[\s,.:;·•|/()\-–—+×→←↑↓%]/g, "") === "") return fill(key, vals);
    const tpl = DICT[key];
    return tpl != null ? fill(tpl, vals) : null;
  }

  // Long passages are split into sentences so each sentence can match on its own.
  function translate(text) {
    const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
    const core = text.trim();
    if (!core || !/[A-Za-z]/.test(core)) return null;
    if (cache.has(core)) { const c = cache.get(core); return c == null ? null : lead + c + trail; }
    let out = lookup(core);
    if (out == null) {
      const parts = core.split(/(?<!\b(?:Pt|Dr|Mr|Mrs|Ms|St|e\.g|i\.e|vs|approx)\.)(?<=[.!?])\s+(?=[A-Z"(])/);
      if (parts.length > 1) {
        const tr = parts.map(p => lookup(p));
        if (tr.every(x => x != null)) out = tr.join(" ");
        else parts.forEach((p, i) => { if (tr[i] == null) miss.add(templatize(p).key); });
      } else miss.add(templatize(core).key);
    }
    cache.set(core, out);
    return out == null ? null : lead + out + trail;
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "NOSCRIPT"]);
  const SKIP_SEL = '[translate="no"], .notranslate, [lang="sa"], [lang="en"]';
  const ATTRS = ["placeholder", "aria-label", "title"];
  const done = new WeakMap(); // node -> text we wrote, so our own edits are not translated twice

  function skipped(el) {
    for (let e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP_TAGS.has(e.tagName)) return true;
      if (e.matches(SKIP_SEL)) return true;
    }
    return false;
  }

  function doText(node) {
    const data = node.data;
    if (done.get(node) === data) return;
    const parent = node.parentNode;
    if (!parent || skipped(parent)) return;
    let out;
    if (parent.namespaceURI === "http://www.w3.org/2000/svg") out = HI.glyph[data.trim()] ?? translate(data);
    else out = translate(data);
    if (out != null && out !== data) { done.set(node, out); node.data = out; }
    else done.set(node, data);
  }

  // Form fields are skipped so typed values stay as typed, but their placeholder and labels are still UI text.
  const FIELDS = new Set(["INPUT", "TEXTAREA"]);
  function doAttrs(el) {
    if (FIELDS.has(el.tagName) ? el.matches(SKIP_SEL) || skipped(el.parentNode) : skipped(el)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v || el.getAttribute(`data-i18n-${a}`) === v) continue;
      const out = translate(v);
      if (out != null) { el.setAttribute(`data-i18n-${a}`, out); el.setAttribute(a, out); }
    }
  }

  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    if (FIELDS.has(root.tagName)) { doAttrs(root); return; }
    if (skipped(root)) return;
    doAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        if (n.nodeType !== 1 || !skipped(n)) return NodeFilter.FILTER_ACCEPT;
        if (FIELDS.has(n.tagName)) doAttrs(n);
        return NodeFilter.FILTER_REJECT;
      },
    });
    for (let n = tw.nextNode(); n; n = tw.nextNode()) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }

  function start() {
    walk(document.body);
    if (document.title) document.title = translate(document.title) ?? document.title;
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === "childList") m.addedNodes.forEach(walk);
        else if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doAttrs(m.target);
      }
    }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });
  }

  function setLang(l) {
    try { localStorage.setItem("lang", l === "hi" ? "hi" : "en"); } catch { /* storage off */ }
    location.reload();
  }

  // Names (profiles, astrologer personas) act as placeholders inside sentences. pairs: [[english, shown], ...]
  function addNames(pairs) {
    let changed = false;
    for (const [n, shown] of pairs) {
      if (!n || WORDS.has(n) || !/^[\p{L} .'-]{2,40}$/u.test(n)) continue;
      WORDS.set(n, shown || n); changed = true;
    }
    if (changed) { TOKEN_RE = null; cache.clear(); }
  }

  window.I18N = {
    lang: LANG, setLang, addNames, templatize, fill,
    misses: () => [...miss],
    t: s => (LANG === "hi" && DICT ? translate(s) ?? s : s),
    _load(dict) { DICT = dict; cache.clear(); },
    _translate: s => translate(s),
  };

  if (LANG === "hi") {
    const go = () => {
      DICT = window.I18N_HI || {};
      if (document.body) start(); else document.addEventListener("DOMContentLoaded", start, { once: true });
    };
    if (window.I18N_HI) go();
    else {
      const sc = document.createElement("script");
      sc.src = "/static/i18n/hi.js";
      sc.onload = go; sc.onerror = () => { DICT = {}; };
      document.head.append(sc);
    }
  }
})();
