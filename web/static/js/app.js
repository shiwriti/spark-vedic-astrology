/* Spark Vedic Astrology: single-page app. All user/chart data is rendered via textContent (DOM.h). */
(function () {
  "use strict";
  const { h, clear, paras } = window.DOM;
  const { SIGNS } = window.Charts;
  const view = document.getElementById("view");
  const drawer = document.getElementById("drawer");
  const drawerBody = document.getElementById("drawer-body");

  const state = {
    meta: null, profiles: [], pid: null, cache: {}, sens: {},
    style: localStorage.getItem("chartStyle") || "north",
    readMode: localStorage.getItem("readMode") === "detailed" ? "detailed" : "simple",
    chartView: null, overlay: true, journalDraft: null,
    viewAs: (() => { try { return JSON.parse(sessionStorage.getItem("viewAs") || "null"); } catch (e) { return null; } })(),
  };
  const VIEW_AS_PATHS = /^\/api\/(profiles|progress|cards)(\/|$)/;

  // ------------------------------------------------------------------ API --
  // Calculations (charts, dashas, transits, lessons…) run in the browser via window.LocalAPI;
  // only storage + auth requests go to the server.
  const localReady = new Promise(resolve => {
    if (window.LocalAPIReady) return resolve();
    window.addEventListener("localapi-ready", () => resolve(), { once: true });
    document.addEventListener("localapi-ready", () => resolve(), { once: true });
  });
  const localCtx = {
    async getProfile(pid) {
      const hit = state.profiles.find(p => p.id === +pid);
      if (hit) return hit;
      try { return await remote(`/api/profiles/${+pid}`); } catch (e) { return null; }
    },
    async getProgress() { return (await remote("/api/progress")).progress; },
    async getCards() { return (await remote("/api/cards")).cards; },
  };
  async function api(path, opts = {}) {
    const method = opts.method || "GET";
    if (path.startsWith("/api/") && !path.startsWith("/api/auth/")) {
      await localReady;
      const res = await window.LocalAPI.handle(method, path, opts.body, localCtx);
      if (res !== undefined) return res;
    }
    return remote(path, opts);
  }
  // Browser-side scrypt (the server's free tier only allows ~10 ms CPU per request); see functions/api.
  async function scryptB64(password, saltB64, kdf) {
    const { scrypt } = await import("/static/vendor/noble-hashes/scrypt.js");
    const salt = Uint8Array.from(atob(saltB64), c => c.charCodeAt(0));
    const dk = scrypt(new TextEncoder().encode(password.normalize("NFC")), salt, { N: kdf.N, r: kdf.r, p: kdf.p, dkLen: 32 });
    return btoa(String.fromCharCode(...dk));
  }
  const KDF = { N: 2 ** 15, r: 8, p: 1 };
  const newSalt = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  // A new credential for the server: a random salt plus the scrypt proof. The password itself is never sent.
  async function newCredential(password) {
    if (password.length < 10 || password.length > 256) throw new Error("Use 10 to 256 characters for the password.");
    const salt = newSalt();
    return { ...KDF, salt, proof: await scryptB64(password, salt, KDF) };
  }
  async function remote(path, opts = {}) {
    const init = { method: opts.method || "GET", headers: { "Accept": "application/json" }, credentials: "same-origin" };
    if (opts.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    if (init.method !== "GET") init.headers["X-CSRF-Token"] = state.meta.csrf;
    if (state.viewAs && !path.startsWith("/api/auth/")) {
      if (init.method !== "GET") throw new Error(`You are viewing ${state.viewAs.username}'s account read-only. Exit the view to make changes.`);
      if (VIEW_AS_PATHS.test(path)) init.headers["X-View-As"] = String(state.viewAs.id);
    }
    const r = await fetch(path, init);
    let data = null;
    try { data = await r.json(); } catch (e) { data = null; }
    if (r.status === 401 && !path.startsWith("/api/auth/")) { showAuth(false); throw new Error("Please sign in."); }
    if (!r.ok) throw new Error((data && data.error) || "Request failed");
    if (data && data.csrf && path.startsWith("/api/auth/")) state.meta.csrf = data.csrf;
    return data;
  }

  // -------------------------------------------------------------- helpers --
  const fmtOrd = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"));
  const pad2 = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const badge = (cls, text) => h("span", { class: ["badge", cls] }, text || cls);
  const notice = (kind, ...kids) => h("div", { class: ["notice", kind] }, ...kids);
  const loading = () => h("p", { class: "muted" }, "Loading…");
  const errBox = e => notice("bad", "⚠ " + (e && e.message ? e.message : "Something went wrong"));
  const card = (title, ...kids) => h("section", { class: "card" }, title ? h("h2", null, title) : null, ...kids);
  const kv = pairs => h("dl", { class: "kv" }, pairs.filter(Boolean).flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)]));
  const profile = () => state.profiles.find(p => p.id === state.pid);
  const termLink = (id, text) => h("span", { class: "term", tabindex: 0, role: "button", onclick: () => explain("term", id) }, text);
  let tipEl = null;
  const tipShow = e => {
    const t = e.currentTarget;
    if (!tipEl) { tipEl = h("div", { class: "tip-bubble", role: "tooltip" }); document.body.append(tipEl); }
    tipEl.textContent = t.getAttribute("aria-label");
    tipEl.style.cssText = "visibility:hidden;left:0;top:0";
    tipEl.classList.add("on");
    const r = t.getBoundingClientRect(), w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const y = r.bottom + 8 + hh > window.innerHeight ? r.top - hh - 8 : r.bottom + 8;
    tipEl.style.cssText = `left:${x}px;top:${y}px`;
  };
  const tipHide = () => tipEl && tipEl.classList.remove("on");
  window.addEventListener("scroll", tipHide, { passive: true });
  const tip = text => h("span", { class: "tip", tabindex: 0, role: "img", "aria-label": text,
    onmouseenter: tipShow, onfocus: tipShow, onmouseleave: tipHide, onblur: tipHide }, "i");
  const chip = (label, on, onclick, extra = {}) => h("button", { class: ["chip", on ? "on" : ""], onclick, ...extra }, label);

  // ---------------------------------------------------------- date picker --
  // Custom picker (replaces <input type=date>): unambiguous "Tue, 1 Dec 2026" display, month/year jump
  // selects for birth years, themed popover. Value is always ISO "YYYY-MM-DD" or "" via el.value.
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const parseISO = s => { const m = ISO_RE.exec(s || ""); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  const toISO = (y, m, d) => `${String(y).padStart(4, "0")}-${pad2(m + 1)}-${pad2(d)}`;
  const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const fmtDate = s => { const p = parseISO(s); if (!p) return ""; const wd = new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay();
    return `${WDAYS[wd]}, ${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}`; };

  function datePicker({ value = "", min = "1800-01-01", max = "2399-12-31", onchange, placeholder = "Select a date", clearable = false, ariaLabel } = {}) {
    let val = parseISO(value) ? value : "";
    const lo = parseISO(min), hi = parseISO(max);
    const start = parseISO(val) || parseISO(today());
    let vy = start.y, vm = start.m;
    const txt = h("span", { class: "dp-text" });
    const btn = h("button", { type: "button", class: "dp-btn", "aria-haspopup": "dialog", "aria-expanded": "false" },
      h("span", { class: "dp-ico", "aria-hidden": "true" }), txt, h("span", { class: "dp-caret", "aria-hidden": "true" }));
    if (ariaLabel) btn.setAttribute("aria-label", ariaLabel);
    const monthSel = h("select", { class: "dp-month", "aria-label": "Month" }, MONTHS.map((n, i) => h("option", { value: i }, n)));
    const yearSel = h("select", { class: "dp-year", "aria-label": "Year" });
    for (let y = lo.y; y <= hi.y; y++) yearSel.appendChild(h("option", { value: y }, String(y)));
    const grid = h("div", { class: "dp-grid", role: "grid" });
    const pop = h("div", { class: "dp-pop", role: "dialog", "aria-label": "Choose date", hidden: true },
      h("div", { class: "dp-head" },
        h("button", { type: "button", class: "dp-nav", "aria-label": "Previous month", onclick: () => step(-1) }, "‹"),
        monthSel, yearSel,
        h("button", { type: "button", class: "dp-nav", "aria-label": "Next month", onclick: () => step(1) }, "›")),
      h("div", { class: "dp-wd" }, WDAYS.map(w => h("span", null, w.slice(0, 2)))),
      grid,
      h("div", { class: "dp-foot" },
        clearable ? h("button", { type: "button", class: "dp-link", onclick: () => pick("") }, "Clear") : h("span"),
        h("button", { type: "button", class: "dp-link", onclick: () => pick(today()) }, "Today")));
    // A click inside a <label> would otherwise re-trigger the trigger button.
    pop.addEventListener("click", e => { if (e.target.tagName !== "SELECT" && e.target.tagName !== "OPTION") e.preventDefault(); });
    const el = h("div", { class: "dp" }, btn, pop);
    const inRange = iso => iso >= min && iso <= max;

    function paint() {
      txt.textContent = val ? fmtDate(val) : placeholder;
      btn.classList.toggle("empty", !val);
    }
    function render(focusIso) {
      monthSel.value = String(vm); yearSel.value = String(vy);
      clear(grid);
      const first = new Date(Date.UTC(vy, vm, 1)).getUTCDay(), n = daysIn(vy, vm), t = today();
      for (let i = 0; i < first; i++) grid.appendChild(h("span"));
      for (let d = 1; d <= n; d++) {
        const iso = toISO(vy, vm, d);
        const b = h("button", { type: "button", class: ["dp-day", iso === val ? "sel" : "", iso === t ? "today" : ""], "data-iso": iso,
          tabindex: -1, disabled: !inRange(iso), "aria-label": fmtDate(iso), "aria-pressed": iso === val ? "true" : "false",
          onclick: () => pick(iso) }, String(d));
        grid.appendChild(b);
      }
      const target = grid.querySelector(`[data-iso="${focusIso}"]`) || grid.querySelector(".sel") || grid.querySelector(".today") || grid.querySelector(".dp-day:not(:disabled)");
      if (target) { target.tabIndex = 0; if (focusIso) target.focus(); }
    }
    function step(k) { vm += k; if (vm < 0) { vm = 11; vy--; } if (vm > 11) { vm = 0; vy++; } vy = Math.min(hi.y, Math.max(lo.y, vy)); render(); }
    function pick(iso) {
      close(true);
      if (iso && !inRange(iso)) return;
      if (iso === val) return;
      val = iso; paint();
      el.dispatchEvent(new Event("change"));
      if (onchange) onchange(iso);
    }
    const onDoc = e => { if (!el.contains(e.target)) close(false); };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(true); } };
    function open() {
      const p = parseISO(val) || parseISO(today());
      vy = Math.min(hi.y, Math.max(lo.y, p.y)); vm = p.m;
      pop.hidden = false; btn.setAttribute("aria-expanded", "true");
      el.classList.remove("dp-right");
      if (pop.getBoundingClientRect().right > document.documentElement.clientWidth - 8) el.classList.add("dp-right");
      render(val || today());
      document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey, true);
    }
    function close(refocus) {
      if (pop.hidden) return;
      pop.hidden = true; btn.setAttribute("aria-expanded", "false");
      document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey, true);
      if (refocus) btn.focus();
    }
    btn.addEventListener("click", () => (pop.hidden ? open() : close(true)));
    monthSel.addEventListener("change", () => { vm = +monthSel.value; render(); });
    yearSel.addEventListener("change", () => { vy = +yearSel.value; render(); });
    grid.addEventListener("keydown", e => {
      const cur = document.activeElement && document.activeElement.dataset.iso;
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!cur || !delta) return;
      e.preventDefault();
      const p = parseISO(cur), nd = new Date(Date.UTC(p.y, p.m, p.d + delta));
      const iso = nd.toISOString().slice(0, 10);
      if (!inRange(iso)) return;
      vy = nd.getUTCFullYear(); vm = nd.getUTCMonth(); render(iso);
    });
    Object.defineProperty(el, "value", { get: () => val, set: v => { val = parseISO(v) ? v : ""; paint(); } });
    paint();
    return el;
  }

  async function getChart(date) {
    const key = `${state.pid}|${date || "now"}`;
    if (!state.cache[key]) {
      const q = date ? `?date=${encodeURIComponent(date)}` : "";
      state.cache[key] = await api(`/api/profiles/${state.pid}/chart${q}`);
    }
    return state.cache[key];
  }
  async function getSens() {
    if (!state.sens[state.pid]) state.sens[state.pid] = await api(`/api/profiles/${state.pid}/sensitivity`);
    return state.sens[state.pid];
  }
  function invalidate() { state.cache = {}; state.sens = {}; }

  // ------------------------------------------------------------ highlights --
  function tokensToHighlight(tokens, chart, ref) {
    const houses = new Set(), planets = new Set();
    let chartView = null, transit = false;
    const P = Object.fromEntries(chart.planets.map(p => [p.name, p]));
    const refSign = ref === "moon" ? P.Moon.sign : chart.lagna.sign;
    const hOf = sign => ((sign - refSign + 12) % 12) + 1;
    const lordOf = n => ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"][(refSign + n - 1) % 12];
    for (const t of tokens || []) {
      const [k, v] = t.split(":");
      if (k === "lagna") houses.add(1);
      else if (k === "moon" || k === "sun") { const nm = k === "moon" ? "Moon" : "Sun"; planets.add(nm); houses.add(hOf(P[nm].sign)); }
      else if (k === "house") houses.add(+v);
      else if (k === "planet" && P[v]) { planets.add(v); houses.add(hOf(P[v].sign)); }
      else if (k === "lord") { const l = lordOf(+v); planets.add(l); houses.add(hOf(P[l].sign)); }
      else if (k === "aspects" && P[v]) { planets.add(v); P[v].aspects_houses.forEach(x => houses.add(((x - 1 + chart.lagna.sign - refSign + 12) % 12) + 1)); }
      else if (k === "kendras") [1, 4, 7, 10].forEach(x => houses.add(x));
      else if (k === "trikonas") [1, 5, 9].forEach(x => houses.add(x));
      else if (k === "dusthanas") [6, 8, 12].forEach(x => houses.add(x));
      else if (k === "d9") chartView = "D9";
      else if (k === "d1") chartView = "D1";
      else if (k === "moon-chart") chartView = "MOON";
      else if (k === "sun-chart") chartView = "SUN";
      else if (k === "chalit") chartView = "CHALIT";
      else if (k === "transit") transit = true;
      else if (k === "dasha" && chart.dasha.current.md) { const l = chart.dasha.current.md.lord; planets.add(l); houses.add(hOf(P[l].sign)); }
    }
    return { houses, planets, chartView, transit };
  }

  /* Chart widget. opts: {view, highlight, transits, title} */
  function chartWidget(data, opts = {}) {
    const chart = data.chart;
    const v = opts.view || "D1";
    const c = chart.charts[v];
    let bodies, lagnaSign = c.lagna_sign;
    if (v === "CHALIT") bodies = Object.fromEntries(Object.entries(c.bhava).map(([p, hs]) => [p, (chart.lagna.sign + hs - 1) % 12]));
    else bodies = c.bodies;
    const meta = {};
    if (v === "D1" || v === "MOON" || v === "SUN" || v === "CHALIT") {
      chart.planets.forEach(p => { meta[p.name] = { deg: p.deg, retro: p.retro && !["Rahu", "Ketu"].includes(p.name), combust: p.combustion && p.combustion.combust }; });
    }
    let transits = null;
    if (opts.transits && data.transits && ["D1", "MOON", "SUN", "CHALIT"].includes(v)) {
      transits = Object.fromEntries(data.transits.rows.map(r => [r.planet, SIGNS.indexOf(r.sign)]));
    }
    const names = { D1: "Rashi D1", D9: "Navamsa D9", MOON: "Moon chart", SUN: "Sun chart", CHALIT: "Bhava Chalit" };
    if (!names[v] && chart.vargas[v]) names[v] = `${v} ${chart.vargas[v].name.split(" (")[0]}`;
    const svg = window.Charts.render({
      style: state.style, lagnaSign, bodies, meta, transits, highlight: opts.highlight,
      centerTitle: (opts.title || names[v]) + (transits ? "\n+ transits " + data.transits.date : ""),
      ariaLabel: names[v],
      onPlanet: p => explain("planet", p),
      onHouse: (house, sg) => (v === "D1" ? explain("house", String(house)) : explain("sign", SIGNS[sg])),
    });
    const unreliable = !chart.lagna.reliable && !["MOON", "SUN"].includes(v);
    return h("div", { class: "chart-box" }, svg,
      opts.noLegend ? "" : h("div", { class: "legend" },
        v === "D1" || v === "MOON" || v === "SUN" ? "Degrees within sign · ᴿ retrograde · ᶜ combust" : "",
        transits ? " · t· = current transit" : "",
        v === "CHALIT" ? "Cells are bhavas (Chalit houses), not signs" : "",
        " · tap a planet or house to learn more"),
      unreliable ? notice("warn", "Birth time unknown, so the ascendant and houses of this chart are not valid. Use the Moon chart.") : null);
  }

  // ---------------------------------------------------------------- drawer --
  async function explain(kind, key) {
    drawer.hidden = false;
    clear(drawerBody).appendChild(loading());
    try {
      const d = await api(`/api/explain?kind=${encodeURIComponent(kind)}&key=${encodeURIComponent(key)}`);
      clear(drawerBody);
      drawerBody.appendChild(h("h2", null, d.title));
      const kids = [];
      if (d.short) kids.push(h("p", null, h("strong", null, d.short)));
      if (d.summary) kids.push(h("p", null, d.summary));
      if (d.beginner) kids.push(h("h3", null, "Beginner"), ...paras(d.beginner));
      const facts = [];
      if (d.nature) facts.push(["Nature", d.nature]);
      if (d.lord) facts.push(["Lord", d.lord]);
      if (d.element) facts.push(["Element", d.element]);
      if (d.modality) facts.push(["Modality", d.modality]);
      if (d.deity) facts.push(["Deity", d.deity]);
      if (d.symbol) facts.push(["Symbol", d.symbol]);
      if (d.gana) facts.push(["Gana", d.gana]);
      if (d.span) facts.push(["Span", d.span]);
      if (d.groups) facts.push(["Groups", d.groups.join(", ")]);
      if (d.karaka) facts.push(["Karaka", Array.isArray(d.karaka) ? d.karaka.join(", ") : d.karaka]);
      if (d.karakas) facts.push(["Significations", d.karakas.join(", ")]);
      if (d.significations) facts.push(["Significations", d.significations.join(", ")]);
      if (d.keywords) facts.push(["Keywords", d.keywords.join(", ")]);
      if (d.aliases && d.aliases.length) facts.push(["Also called", d.aliases.join(", ")]);
      if (facts.length) kids.push(kv(facts));
      if (d.long) kids.push(...paras(d.long));
      if (d.advanced) kids.push(h("details", null, h("summary", null, "Advanced notes"), ...paras(d.advanced)));
      const mine = await inMyChart(kind, key);
      if (mine) kids.push(h("h3", null, "In your chart (calculated)"), mine);
      if (d.see_also && d.see_also.length) kids.push(h("p", { class: "small" }, "See also: ", d.see_also.map((t, i) => [i ? ", " : "", termLink(t, t.replace(/-/g, " "))])));
      kids.push(h("p", { class: "small muted" }, "Source: curated knowledge base (traditional Parashari meanings). Interpretive, not scientific fact."));
      kids.forEach(k => drawerBody.appendChild(k));
    } catch (e) {
      clear(drawerBody).appendChild(errBox(e));
    }
  }
  async function inMyChart(kind, key) {
    if (!state.pid) return null;
    const { chart } = await getChart();
    if (kind === "planet") {
      const p = chart.planets.find(x => x.name === key);
      if (!p) return null;
      return kv([["Position", `${p.deg_fmt} ${p.sign_name}`], ["House", chart.lagna.reliable ? fmtOrd(p.house) : "unknown (birth time)"],
        ["Nakshatra", `${p.nakshatra} pada ${p.pada} (lord ${p.nak_lord})`], ["Dignity", p.dignity.label + (p.dignity.compound ? ` · ${p.dignity.compound}` : "")],
        ["Motion", p.name === "Rahu" || p.name === "Ketu" ? "always retrograde (nodes)" : p.retro ? "retrograde" : "direct"],
        p.combustion && p.combustion.combust ? ["Combust", `${p.combustion.distance}° from Sun (orb ${p.combustion.orb}°)`] : null,
        ["Rules houses", p.owns_houses.join(", ") || "none"], ["Aspects houses", p.aspects_houses.join(", ") || "none"],
        ["Navamsa", p.d9_sign_name + (p.vargottama ? " (vargottama)" : "")]]);
    }
    if (kind === "house") {
      const x = chart.houses[+key - 1];
      if (!x) return null;
      return h("div", null, chart.lagna.reliable ? null : notice("warn", "Birth time unknown: houses are not valid."),
        kv([["Sign", x.sign_name], ["Lord", `${x.lord} in the ${fmtOrd(x.lord_house)} (${x.lord_sign})`],
          ["Occupants", x.occupants.join(", ") || "none"], ["Aspected by", x.aspected_by.join(", ") || "none"]]));
    }
    if (kind === "sign") {
      const inSign = chart.planets.filter(p => p.sign_name === key).map(p => p.name);
      return kv([["Planets here (D1)", inSign.join(", ") || "none"], chart.lagna.sign_name === key ? ["", "This is your ascendant sign"] : null]);
    }
    return null;
  }
  document.getElementById("drawer-close").addEventListener("click", () => { drawer.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") drawer.hidden = true; });

  // ------------------------------------------------------------------ nav --
  // Priority nav: links that don't fit move, from the end, into a "More" menu.
  const navList = document.getElementById("nav-list"), navMore = document.getElementById("nav-more"), navPop = document.getElementById("nav-more-pop");
  const navLinks = [...navList.querySelectorAll("a")];
  function fitNav() {
    navLinks.forEach(a => navList.appendChild(a));
    navMore.hidden = true;
    if (navList.scrollWidth > navList.clientWidth + 1) {
      navMore.hidden = false;
      const moved = [];
      while (navList.children.length > 1 && navList.scrollWidth > navList.clientWidth + 1) moved.unshift(navList.lastElementChild), navList.lastElementChild.remove();
      navPop.replaceChildren(...moved);
    }
    navMore.classList.toggle("has-active", !!navPop.querySelector("a.active"));
  }
  if (window.ResizeObserver) new ResizeObserver(() => fitNav()).observe(document.getElementById("nav")); else window.addEventListener("resize", fitNav);
  navMore.addEventListener("click", e => { if (e.target.closest(".menu-pop a")) navMore.open = false; });
  document.addEventListener("click", e => { if (navMore.open && !navMore.contains(e.target)) navMore.open = false; });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && navMore.open) { navMore.open = false; navMore.querySelector("summary").focus(); } });

  // --------------------------------------------------------------- router --
  const routes = { dashboard, life: lifePage, graha: grahaPage, about, contact, panchang: panchangPage, profiles: profilesPage, charts, learn, journal, privacy, methods, accounts, match: matchPage, lalkitab: lalKitabPage };
  const SCENES = {
    charts: ["charts", "A jyotishi's desk with a hand-drawn kundali"],
    panchang: ["panchang", "Temple gopuram beneath an arc of moon phases"],
    graha: ["navagraha", "The nine grahas above a navagraha shrine"],
    journal: ["journal", "A journal open on a desk beside a moonlit window"],
    lalkitab: ["lalkitab", "An open red book glowing between oil lamps under the night sky"],
    match: ["matching", "Two birth charts meeting above a wedding mandap and sacred fire"],
  };
  async function route() {
    const parts = (location.hash.replace(/^#\//, "") || "dashboard").split("/");
    if (parts[0] === "predictions") parts[0] = "life";  // old links
    const name = routes[parts[0]] ? parts[0] : "dashboard";
    document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("active", a.dataset.route === name));
    view.classList.toggle("wide", name === "dashboard" || name === "life");
    navMore.open = false; fitNav();
    clear(view).appendChild(loading());
    try {
      const out = await routes[name](parts.slice(1));
      if (document.body.classList.contains("locked")) return;
      clear(view);
      [].concat(out).forEach(n => n && view.appendChild(n));
      if (SCENES[name]) {
        const sc = h("div", { class: "scene scene-" + SCENES[name][0], role: "img", "aria-label": SCENES[name][1] });
        const title = name !== "dashboard" && view.querySelector("h1");
        if (title) { title.classList.add("page-title"); title.after(sc); } else view.prepend(sc);
      }
    } catch (e) {
      if (document.body.classList.contains("locked")) return;  // sign-in screen already shown
      clear(view).appendChild(errBox(e));
    }
    view.focus({ preventScroll: true });
  }
  function needProfile() {
    return card("No profile yet", h("p", null, "Create a birth profile to see charts, life-period readings and chart-based lessons."),
      h("a", { class: "btn primary", href: "#/profiles/new" }, "Create profile"));
  }
  function timeBanner(chart) {
    const t = chart.time;
    const out = [];
    if (t.accuracy === "unknown") out.push(notice("warn", h("strong", null, "Birth time unknown. "),
      "Planet signs, nakshatras (mostly) and the Moon chart are usable. The ascendant, houses, house lordships, Bhava Chalit, ",
      "D9 ascendant and exact dasha dates are not reliable. 12:00 local time is only a labelled reference, not your birth time."));
    else if (t.accuracy === "approximate") out.push(notice("info", h("strong", null, "Approximate birth time. "),
      "Check the birth-time sensitivity panel in Charts to see which results change within your uncertainty window."));
    (t.warnings || []).forEach(w => out.push(notice("warn", w)));
    return out;
  }

  // ------------------------------------------------------------- dashboard --
  async function dashboard() {
    const skyCard = await skySection();
    if (!state.pid) return h("div", { class: "home" }, invocation(), homeHero(null, null, null), skyCard, panchCard(), learnTeaser());
    const data = await getChart();
    const { chart, transits } = data;
    const p = profile();
    const area = (name, el) => { el.classList.add("ha-" + name); return el; };
    return h("div", { class: "home" },
      invocation(),
      homeHero(p, chart, transits),
      ...timeBanner(chart),
      h("div", { class: "home-grid" },
        area("panch", panchCard()),
        area("sky", skyCard),
        area("trans", card(`Transits today (${dmy(transits.date)})`, transitTable(transits),
          notice(transits.sade_sati.active ? "info" : "", h("strong", null, "Sade Sati / Saturn from Moon: "), transits.sade_sati.status))),
        area("learn", learnTeaser())));
  }
  // ------------------------------------------------------------ home hero --
  // Dark "kundali band": who/when/where, key chart facts, and the running dasha periods with progress.
  const dmy = d => new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  function dashaRow(label, per) {
    const t0 = Date.parse(per.start), t1 = Date.parse(per.end), pct = Math.max(0, Math.min(100, (Date.now() - t0) / (t1 - t0) * 100));
    return h("li", { class: "hd-row" },
      M.orb(per.lord),
      h("div", { class: "hd-main" },
        h("div", { class: "hd-top" }, h("span", { class: "hd-kind" }, label), h("strong", null, per.lord)),
        h("div", { class: "hd-bar", role: "progressbar", "aria-valuenow": Math.round(pct), "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": `${label} ${per.lord} elapsed` },
          h("span", { style: `width:${pct.toFixed(1)}%` })),
        h("div", { class: "hd-dates" }, h("span", null, dmy(per.start)), h("span", null, dmy(per.end)))));
  }
  function homeHero(p, chart, transits) {
    const band = (...kids) => h("section", { class: "home-hero", role: "region", "aria-label": "Saptarishi over a riverside ashram at twilight" }, ...kids);
    if (!chart) return band(h("div", { class: "hero-id hero-empty" },
      h("p", { class: "hero-eyebrow" }, "Vedic astrology, made simple"),
      h("p", { class: "hero-sub" }, "Add your birth details to see your chart, current periods and today's planets, each explained simply."),
      h("div", { class: "hero-cta" }, h("a", { class: "hero-btn primary", href: "#/profiles/new" }, "Create a profile"), h("a", { class: "hero-btn", href: "#/learn" }, "Start learning"))));
    const P = Object.fromEntries(chart.planets.map(x => [x.name, x]));
    const cur = chart.dasha.current;
    const time = p.time_accuracy === "unknown" ? "time unknown" : p.birth_time + (p.time_accuracy === "approximate" ? ` ±${p.uncertainty_minutes}m` : "");
    const stats = [
      ["Lagna", chart.lagna.reliable ? chart.lagna.sign_name : "-", chart.lagna.reliable ? chart.lagna.nakshatra : "needs birth time"],
      ["Moon sign", P.Moon.sign_name, `${P.Moon.nakshatra} · pada ${P.Moon.pada}`],
      ["Sun sign", P.Sun.sign_name, P.Sun.dignity && P.Sun.dignity.label ? P.Sun.dignity.label : P.Sun.nakshatra],
      (() => { const tn = String(chart.panchanga.tithi.name || ""), m = tn.match(/^(Shukla|Krishna)\s+(.+)$/), y = chart.panchanga.yoga ? chart.panchanga.yoga.name + " yoga" : "";
        return ["Birth tithi", m ? m[2] : tn, [m ? `${m[1]} paksha` : "", y].filter(Boolean).join(" · ")]; })(),
    ];
    return band(
      h("div", { class: "hero-id" },
        h("p", { class: "hero-eyebrow" }, "Birth Chart"),
        h("h1", { class: "hero-title" }, p.name),
        h("p", { class: "hero-meta" }, h("span", null, dmy(p.birth_date)), h("span", null, time), h("span", null, p.place)),
        h("ul", { class: "hero-stats" }, stats.map(([k, v, sub]) => h("li", null, h("span", { class: "hs-k" }, k), h("strong", null, v), sub ? h("span", { class: "hs-sub" }, sub) : null))),
        h("div", { class: "hero-cta" },
          h("a", { class: "hero-btn primary", href: "#/life" }, "River of Life"),
          h("a", { class: "hero-btn", href: "#/charts" }, "Open my chart"),
          h("a", { class: "hero-btn", href: "#/journal" }, "Journal"))),
      h("div", { class: "hero-dasha" },
        h("h2", null, "Running now"),
        h("ul", null, [["Mahadasha", cur.md], ["Antardasha", cur.ad], ["Pratyantar", cur.pd]].filter(([, x]) => x).map(([k, x]) => dashaRow(k, x))),
        transits ? h("p", { class: "hero-sade" }, h("span", null, "Saturn from Moon"), transits.sade_sati.status) : null,
        h("a", { class: "hero-link", href: "#/life" }, "What this period means →")));
  }
  // ------------------------------------------------------- mythic layer --
  const M = window.Myth;
  function verse(v, cls, opts = {}) {
    return h("figure", { class: ["verse", cls] },
      h("p", { class: "deva", lang: "sa" }, v.deva.split("\n").map((l, i) => [i ? h("br") : null, l])),
      opts.noIast ? null : h("p", { class: "iast", lang: "sa-Latn" }, v.iast.split("\n").map((l, i) => [i ? h("br") : null, l])),
      h("figcaption", null, v.gist));
  }
  function invocation() {
    return h("section", { class: "invocation inv-strip" },
      h("div", { class: "ganesha-art" },
        h("picture", { class: "ganesha-aura" },
          h("source", { srcset: "/static/img/ganesha-aura-still.svg", media: "(prefers-reduced-motion: reduce)" }),
          h("img", { src: "/static/img/ganesha-aura.svg", alt: "", width: "400", height: "400" })),
        h("img", { class: "ganesha-fig", src: "/static/img/ganesha.webp", alt: "Lord Ganesha", width: "517", height: "560" })),
      h("div", { class: "inv-text" },
        h("p", { class: "invoke-title", lang: "sa" }, "॥ श्री गणेशाय नमः ॥"),
        h("p", { class: "deva", lang: "sa" }, M.GANESHA.deva.split("\n").map((l, i) => [i ? " " : null, l])),
        h("p", { class: "inv-gist" }, M.GANESHA.gist)));
  }
  async function getSky() {
    if (state.sky && Date.now() - state.skyAt < 5 * 60e3) return state.sky;
    state.sky = await api("/api/sky"); state.skyAt = Date.now();
    return state.sky;
  }
  async function skySection() {
    let sky;
    try { sky = await getSky(); } catch (e) { return card("Today's sky", errBox(e)); }
    const when = new Date(sky.utc);
    const list = h("ul", { class: "sky-list" }, sky.planets.map(p => {
      const g = M.byName[p.name];
      return h("li", null, h("button", { class: "sky-row", onclick: () => grahaDrawer(p.name) },
        M.orb(p.name), h("span", { class: "sky-name" }, h("strong", null, g.iast), h("span", { class: "muted small" }, " " + p.name)),
        h("span", { class: "sky-pos" }, `${p.sign_name} ${M.dms(p.deg)}`, p.retro ? badge("mixed", "retro") : null),
        h("span", { class: "sky-nak muted small" }, `${p.nakshatra} · pada ${p.pada}`)));
    }));
    return h("section", { class: "card sky-card" },
      h("div", { class: "sky-head" }, h("h2", null, "Today's sky"),
        h("span", { class: "small muted" }, when.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }))),
      h("div", { class: "sky-grid" },
        M.skyWheel(sky, { onPlanet: grahaDrawer, onSign: n => explain("sign", n) }),
        h("div", null, list,
          h("p", { class: "small muted" }, "Real sidereal positions right now (", sky.settings, "). The wheel turns slowly just for looks. Hover or tap to pause it, or tap a graha for its story."))));
  }
  function grahaDrawer(name) {
    const g = M.byName[name];
    const now = state.sky && state.sky.planets.find(p => p.name === name);
    drawer.hidden = false;
    clear(drawerBody).append(...[
      h("div", { class: "graha-head" }, M.orb(name, true),
        h("div", null, h("h2", null, g.iast, " ", h("span", { class: "deva-inline", lang: "sa" }, g.sa)), h("p", { class: "muted small" }, `${name} · ${g.title}`))),
      now ? notice("info", h("strong", null, "Now: "), `${now.sign_name} ${M.dms(now.deg)} · ${now.nakshatra} pada ${now.pada}${now.retro ? " · retrograde" : ""}`) : null,
      h("h3", null, "The story"), ...g.story.map(t => h("p", null, t)),
      h("p", { class: "small muted" }, M.STORY_NOTE),
      h("h3", null, "Navagraha Stotram"), verse(g.stotra),
      h("p", { class: "small muted" }, M.STOTRA_SOURCE),
      kv([["Signifies (karaka)", g.karaka], ["Day", g.day]]),
      h("div", { class: "row" }, h("button", { class: "primary", onclick: () => explain("planet", name) }, "Astrological meaning →")),
      h("p", { class: "small muted" }, "Mythology is shared as cultural context, not as a claim about astronomical or scientific fact.")].filter(Boolean));
  }
  async function grahaPage() {
    let sky = null;
    try { sky = await getSky(); } catch (e) { /* page still works without live positions */ }
    const pos = n => sky && sky.planets.find(p => p.name === n);
    return [
      h("section", { class: "graha-hero" },
        h("h1", null, "The Navagraha"),
        h("p", { class: "tagline" }, "Nine celestial powers who shape time: their stories, their verses, and where they stand today."),
        h("p", { class: "muted small" }, "In Jyotisha the grahas are “seizers”: forces that grasp the mind and the moment. Tap any graha to read its tale and its verse from the Navagraha Stotram.")),
      h("div", { class: "graha-grid" }, M.GRAHAS.map((g, i) => {
        const p = pos(g.name);
        const el = h("button", { class: "graha-card", onclick: () => grahaDrawer(g.name) },
          M.orb(g.name, true),
          h("span", { class: "graha-sa", lang: "sa" }, g.sa),
          h("strong", { class: "graha-name" }, g.iast), h("span", { class: "muted small" }, h("span", { class: "graha-en" }, `${g.name} · `), g.title),
          p ? h("span", { class: "graha-now small" }, `Now in ${p.sign_name} ${M.dms(p.deg)}${p.retro ? " ᴿ" : ""}`) : null);
        el.style.setProperty("--c", g.color); el.style.setProperty("--i", i);
        return el;
      })),
      h("h2", { class: "section-title" }, "The Rashi Chakra"),
      h("div", { class: "rashi-grid" }, M.RASHIS.map((r, i) => {
        const el = h("button", { class: ["rashi-card", r.element], onclick: () => explain("sign", r.name) },
          h("span", { class: "rashi-big", "aria-hidden": "true" }, r.glyph),
          h("span", { class: "graha-sa", lang: "sa" }, r.sa), h("strong", { class: "graha-name" }, r.iast),
          h("span", { class: "muted small" }, h("span", { class: "graha-en" }, `${r.name} · `), `${r.symbol} · lord ${r.lord}`));
        el.style.setProperty("--i", i);
        return el;
      })),
      h("p", { class: "small muted center-note" }, "Stories are brief retellings of Puranic narratives that vary between sources. The verses are traditional public-domain texts with our own English gist."),
    ];
  }

  function learnTeaser() {
    return card("Keep learning", h("p", null, "Structured lessons use your own chart as the worked example."),
      h("div", { class: "row" }, h("a", { class: "btn", href: "#/learn" }, "Learning path"), h("a", { class: "btn", href: "#/learn/practice" }, "Practice")));
  }
  function transitTable(t) {
    return h("div", { class: "table-wrap tight" }, h("table", null,
      h("thead", null, h("tr", null, ["Planet", "Sign", "°", "From Moon", "From Lagna", "Gochara (classical)", "Over natal"].map(x => h("th", null, x)))),
      h("tbody", null, t.rows.map(r => h("tr", { class: "click", onclick: () => explain("planet", r.planet) },
        h("td", null, r.planet + (r.retro ? " ᴿ" : "")), h("td", null, r.sign), h("td", null, r.deg.toFixed(1)),
        h("td", null, fmtOrd(r.house_from_moon)), h("td", null, r.house_from_lagna ? fmtOrd(r.house_from_lagna) : "-"),
        h("td", null, badge(r.gochara.includes("favourable") ? "supportive" : "challenging", r.gochara.replace("traditionally ", ""))),
        h("td", null, r.conjunct_natal.map(c => `${c.planet} (${c.orb}°)`).join(", ")))))),
      h("p", { class: "small muted" }, "Gochara is counted from the natal Moon using the classical table. Vedha (obstruction) is not applied in this version."));
  }

  // -------------------------------------------------------------- panchang --
  // Place for the daily panchang: saved in this browser, else the active profile's birthplace.
  const LOC_KEY = "panchangLoc";
  function panchLoc() {
    try {
      const s = JSON.parse(localStorage.getItem(LOC_KEY) || "null");
      if (s && typeof s.name === "string" && Number.isFinite(s.lat) && Number.isFinite(s.lon) && typeof s.tz === "string") return s;
    } catch (_) { /* ignore corrupt value */ }
    const p = profile();
    return p ? { name: p.place, lat: p.lat, lon: p.lon, tz: p.tz_name, fromProfile: true } : null;
  }
  const panchApi = (loc, date) => api(`/api/panchang?lat=${encodeURIComponent(loc.lat)}&lon=${encodeURIComponent(loc.lon)}&tz=${encodeURIComponent(loc.tz)}${date ? "&date=" + date : ""}`);
  const QUAL = { auspicious: "supportive", good: "supportive", inauspicious: "challenging", avoid: "challenging", neutral: "mixed", mixed: "mixed" };
  const hm = (s, day) => !s ? "-" : s.slice(11, 16) + (day && s.slice(0, 10) !== day ? (s.slice(0, 10) > day ? " (next day)" : " (prev day)") : "");
  const span = (x, day) => day && x.start.slice(0, 10) === x.end.slice(0, 10) && x.start.slice(0, 10) !== day
    ? `${hm(x.start)} – ${hm(x.end, day)}` : `${hm(x.start, day)} – ${hm(x.end, day)}`;

  function locationControl(loc, onpick) {
    const q = h("input", { type: "search", placeholder: "Search a city, e.g. Hyderabad", "aria-label": "Search location", maxlength: 100 });
    const results = h("div", { class: "geo-results", hidden: true });
    const box = h("div", { class: "loc-box", hidden: true }, q, results);
    const p = profile();
    if (p) box.appendChild(h("button", { type: "button", class: "dp-link", onclick: () => { localStorage.removeItem(LOC_KEY); onpick(); } }, `Use ${p.name}'s birthplace (${p.place})`));
    let timer = null;
    q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const s = q.value.trim();
        if (s.length < 2) { results.hidden = true; return; }
        try {
          const { results: rs } = await api(`/api/geo?q=${encodeURIComponent(s)}`);
          clear(results); results.hidden = !rs.length;
          rs.forEach(r => results.appendChild(h("button", { type: "button", onclick: () => {
            localStorage.setItem(LOC_KEY, JSON.stringify({ name: `${r.name}${r.admin ? ", " + r.admin : ""}, ${r.country}`, lat: r.lat, lon: r.lon, tz: r.tz }));
            onpick();
          } }, `${r.name}${r.admin ? ", " + r.admin : ""}, ${r.country} · ${r.tz}`)));
        } catch (e) { clear(results).appendChild(errBox(e)); results.hidden = false; }
      }, 250);
    });
    const btn = h("button", { type: "button", class: "chip loc-chip", "aria-expanded": "false", onclick: () => {
      box.hidden = !box.hidden; btn.setAttribute("aria-expanded", String(!box.hidden)); if (!box.hidden) q.focus();
    } }, "📍 ", loc ? loc.name : "Choose location", loc && loc.fromProfile ? h("span", { class: "muted" }, " (birthplace)") : null, " · change");
    return h("div", { class: "loc" }, btn, box);
  }

  function panchCard() {
    const loc = panchLoc();
    const body = h("div", null, loc ? loading() : h("p", { class: "muted" }, "Choose a location to see today's panchang."));
    const c = card(null, h("div", { class: "spread" }, h("h2", null, "Today's Panchang"), h("a", { class: "small", href: "#/panchang" }, "Full panchang →")),
      locationControl(loc, route), body);
    c.classList.add("panch-card");
    if (loc) panchApi(loc).then(d => {
      const now = (lst) => lst.find(x => x.current);
      const ch = now(d.choghadiya), hr = now(d.hora);
      const L = d.limbs, rk = d.periods[0];
      clear(body).append(
        h("p", { class: "panch-date" }, `${fmtDate(d.date)} · ${d.vara.name}`),
        h("div", { class: "panch-limbs" }, [
          ["tithi", "Tithi", L.tithi[0]], ["nakshatra", "Nakshatra", L.nakshatra[0]],
          ["nitya-yoga", "Yoga", L.yoga[0]], ["karana", "Karana", L.karana[0]],
        ].map(([t, label, x]) => h("div", { class: "limb" }, termLink(t, label), h("strong", null, x.name), h("small", { class: "muted" }, `till ${hm(x.end, d.date)}`)))),
        kv([
          ["Sunrise / sunset", `${hm(d.sunrise)} / ${hm(d.sunset)}`],
          ["Moon sign", `${L.moon_sign[0].name}${L.moon_sign[0].after_next_sunrise ? "" : " till " + hm(L.moon_sign[0].end, d.date)}`],
          [termLink("rahu-kaal", "Rahu Kaal"), h("span", null, span(rk), rk.current ? [" ", badge("challenging", "now")] : null)],
          [termLink("abhijit-muhurta", "Abhijit"), span(d.periods[3])],
          d.is_today && ch ? [termLink("choghadiya", "Choghadiya now"), h("span", null, badge(QUAL[ch.quality], ch.name), ` till ${hm(ch.end)}`)] : null,
          d.is_today && hr ? [termLink("hora", "Hora now"), `${hr.lord} till ${hm(hr.end)}`] : null,
        ]));
    }).catch(e => clear(body).appendChild(errBox(e)));
    return c;
  }

  async function panchangPage() {
    const loc = panchLoc();
    const date = state.panchDate || null;
    const setDate = v => { state.panchDate = v; route(); };
    const head = [h("h1", null, "Panchang"), h("p", { class: "muted" }, "Daily Vedic almanac for a place: the five limbs, sunrise-based muhurta periods, Choghadiya and Hora. Calculated, not interpreted.")];
    if (!loc) return [...head, card("Location", locationControl(null, route))];
    const d = await panchApi(loc, date);
    const shift = k => { const x = new Date(d.date + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + k); setDate(x.toISOString().slice(0, 10)); };
    const picker = datePicker({ value: d.date, ariaLabel: "Panchang date", onchange: v => v && setDate(v) });
    const row = (x, cells) => h("tr", { class: x.current ? "hl" : "" }, cells.map(c => h("td", null, c)));
    const limbRows = [["tithi", "Tithi"], ["nakshatra", "Nakshatra"], ["nitya-yoga", "Yoga", "yoga"], ["karana", "Karana"], ["rashi", "Moon sign", "moon_sign"]]
      .flatMap(([t, label, key]) => d.limbs[key || t].map((x, i) => h("tr", null,
        h("td", null, i ? "" : termLink(t, label)), h("td", null, h("strong", null, x.name)),
        h("td", null, x.after_next_sunrise ? `till ${hm(x.end, d.date)} (beyond next sunrise)` : `till ${hm(x.end, d.date)}`))));
    const chogTable = night => h("div", { class: "table-wrap tight" }, h("table", null,
      h("thead", null, h("tr", null, h("th", null, night ? "Night" : "Day"), h("th", null, "Time"), h("th", null, "Quality"))),
      h("tbody", null, d.choghadiya.filter(c => c.night === night).map(c => row(c, [c.name, span(c, d.date), badge(QUAL[c.quality], c.quality)])))));
    const horaTable = night => h("div", { class: "table-wrap tight" }, h("table", null,
      h("thead", null, h("tr", null, h("th", null, night ? "Night hora" : "Day hora"), h("th", null, "Time"))),
      h("tbody", null, d.hora.filter(x => x.night === night).map(x => row(x, [h("span", { class: "term", tabindex: 0, role: "button", onclick: () => explain("planet", x.lord) }, x.lord), span(x, d.date)])))));
    return [
      ...head,
      h("div", { class: "panch-controls" },
        h("div", { class: "date-steps" },
          h("button", { type: "button", class: "btn", onclick: () => shift(-1), "aria-label": "Previous day" }, "‹ Prev"), picker,
          h("button", { type: "button", class: "btn", onclick: () => shift(1), "aria-label": "Next day" }, "Next ›"),
          d.is_today ? null : h("button", { type: "button", class: "btn", onclick: () => setDate(null) }, "Today")),
        locationControl(loc, route)),
      h("p", { class: "small muted" }, `${d.vara.name} · ${loc.name} · ${d.tz_name} · ${d.ayanamsa}` + (d.is_today ? ` · now ${hm(d.now_local)}` : "")),
      h("div", { class: "grid" },
        card("Five limbs (sunrise to next sunrise)", h("div", { class: "table-wrap" }, h("table", null, h("tbody", null,
          h("tr", null, h("td", null, termLink("vara", "Vara")), h("td", null, h("strong", null, d.vara.name)), h("td", null, `lord ${d.vara.lord}`)), ...limbRows)))),
        card("Sun and Moon", kv([
          ["Sunrise", hm(d.sunrise)], ["Sunset", hm(d.sunset)], ["Next sunrise", hm(d.next_sunrise, d.date)],
          ["Moonrise", d.moonrise ? hm(d.moonrise) : "none this civil day"], ["Moonset", d.moonset ? hm(d.moonset) : "none this civil day"],
          ["Day / night length", `${Math.floor(d.day_length_min / 60)}h ${d.day_length_min % 60}m / ${Math.floor(d.night_length_min / 60)}h ${d.night_length_min % 60}m`],
          ["Sun sign (sidereal)", d.sun_sign],
        ]))),
      card("Muhurta periods", h("div", { class: "table-wrap" }, h("table", null,
        h("thead", null, h("tr", null, ["Period", "Time", "", "Tradition says"].map(x => h("th", null, x)))),
        h("tbody", null, d.periods.map(x => row(x, [termLink({ "Rahu Kaal": "rahu-kaal", "Yamaganda": "yamaganda", "Gulika Kaal": "gulika-kaal", "Abhijit muhurta": "abhijit-muhurta", "Brahma muhurta": "brahma-muhurta" }[x.name], x.name),
          h("span", { class: "nowrap" }, span(x, d.date)), badge(QUAL[x.quality], x.quality === "avoid" ? "avoid" : x.quality), h("span", { class: "small" }, x.note)])))))),
      card(null, h("h2", null, termLink("choghadiya", "Choghadiya")), h("div", { class: "chog" }, chogTable(false), chogTable(true))),
      card(null, h("h2", null, termLink("hora", "Hora")), h("div", { class: "chog" }, horaTable(false), horaTable(true))),
      h("details", { class: "card" }, h("summary", null, "Method and limits"), kv(Object.entries(d.method)),
        h("p", { class: "small" }, "Not included yet: " + d.not_included.join(", ") + "."),
        h("p", { class: "small muted" }, "Times are rounded to the minute. Almanacs that use the Sun's centre or a different refraction can differ by 1–2 minutes. Traditional notes describe customs, not proven effects.")),
    ];
  }

  // -------------------------------------------------------------- profiles --
  async function profilesPage(args) {
    const editing = args[0] === "new" ? {} : args[0] === "edit" ? state.profiles.find(p => p.id === +args[1]) : null;
    if (editing) return profileForm(editing);
    const list = state.profiles.length ? state.profiles.map(p => h("div", { class: "card" },
      h("div", { class: "spread" },
        h("div", null, h("strong", null, p.name), " ", p.id === state.pid ? badge("rule", "active") : null,
          h("div", { class: "small muted" }, `${dmy(p.birth_date)} · ${p.time_accuracy === "unknown" ? "time unknown" : p.birth_time + (p.time_accuracy === "approximate" ? ` ±${p.uncertainty_minutes} min` : "")} · ${p.place} · ${p.tz_name}`)),
        h("div", { class: "row" },
          p.id !== state.pid ? h("button", { onclick: () => selectProfile(p.id) }, "Use") : null,
          h("a", { class: "btn", href: `#/profiles/edit/${p.id}` }, "Edit"),
          h("button", { class: "danger", onclick: async () => {
            if (!confirm(`Delete profile “${p.name}” and its journal entries? This cannot be undone.`)) return;
            await api(`/api/profiles/${p.id}`, { method: "DELETE" });
            await loadProfiles(); route();
          } }, "Delete"))))) : [h("p", { class: "empty" }, "No profiles yet.")];
    return [h("div", { class: "spread" }, h("h1", null, "Profiles"), h("a", { class: "btn primary", href: "#/profiles/new" }, "+ New profile")), ...list,
      notice("info", "Profiles are saved in this site's private database and only your account can see them. See ", h("a", { href: "#/privacy" }, "Privacy & data"), ".")];
  }

  function profileForm(p) {
    const opts = state.meta.options;
    const settings = Object.assign({}, state.meta.defaults, p.settings || {});
    const f = {};
    const inp = (name, attrs) => (f[name] = h("input", { name, ...attrs }));
    const field = (label, el, help) => h("label", { class: "field" }, h("span", null, label), el, help ? h("small", { class: "muted" }, help) : null);
    inp("name", { value: p.name || "", maxlength: 80, required: true });
    f.gender = h("select", { name: "gender", required: true },
      [["", "Select"], ["female", "Female"], ["male", "Male"]].map(([v, t]) => h("option", { value: v, selected: (p.gender || "") === v, disabled: !v }, t)));
    f.birth_date = datePicker({ value: p.birth_date || "", min: "1800-01-01", max: "2399-12-31", placeholder: "Select birth date", ariaLabel: "Birth date" });
    inp("birth_time", { type: "time", value: p.birth_time || "" });
    f.time_accuracy = h("select", { name: "time_accuracy" },
      [["exact", "Exact (from a birth record)"], ["approximate", "Approximate"], ["unknown", "Unknown"]].map(([v, t]) => h("option", { value: v, selected: (p.time_accuracy || "exact") === v }, t)));
    inp("uncertainty_minutes", { type: "number", min: 1, max: 720, value: p.uncertainty_minutes || 30 });
    inp("place", { value: p.place || "", maxlength: 160, autocomplete: "off", placeholder: "Start typing a city, e.g. Hyderabad" });
    inp("lat", { type: "number", step: "0.00001", min: -90, max: 90, value: p.lat ?? "" });
    inp("lon", { type: "number", step: "0.00001", min: -180, max: 180, value: p.lon ?? "" });
    inp("tz_name", { value: p.tz_name || "", placeholder: "e.g. Asia/Kolkata" });
    inp("manual_offset", { type: "number", step: "0.01", min: -14, max: 14, value: p.manual_offset ?? "", placeholder: "leave blank to use tz database" });
    f.notes = h("textarea", { name: "notes", maxlength: 2000 }, p.notes || "");
    const geoBox = h("div", { class: "geo-results", hidden: true });
    let timer = null;
    f.place.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = f.place.value.trim();
        if (q.length < 2) { geoBox.hidden = true; return; }
        const { results } = await api(`/api/geo?q=${encodeURIComponent(q)}`);
        clear(geoBox);
        geoBox.hidden = !results.length;
        results.forEach(r => geoBox.appendChild(h("button", { type: "button", onclick: () => {
          f.place.value = `${r.name}${r.admin ? ", " + r.admin : ""}, ${r.country}`;
          f.lat.value = r.lat; f.lon.value = r.lon; f.tz_name.value = r.tz; geoBox.hidden = true;
        } }, `${r.name}${r.admin ? ", " + r.admin : ""}, ${r.country} (${r.lat.toFixed(3)}, ${r.lon.toFixed(3)}) · ${r.tz}`)));
      }, 250);
    });
    const tzBtn = h("button", { type: "button", onclick: async () => {
      try { const r = await api(`/api/tz?lat=${encodeURIComponent(f.lat.value)}&lon=${encodeURIComponent(f.lon.value)}`); if (r.tz) f.tz_name.value = r.tz; } catch (e) { alert(e.message); }
    } }, "Find time zone from coordinates");
    const sel = {};
    const settingsFields = Object.entries(opts).map(([k, choices]) => field(
      { ayanamsa: "Ayanamsha", node_type: "Lunar nodes", chalit: "Bhava Chalit method", dasha_year_days: "Dasha year length", node_aspects: "Rahu/Ketu aspects", node_dignity: "Rahu/Ketu dignity" }[k] || k,
      (sel[k] = h("select", null, Object.entries(choices).map(([v, t]) => h("option", { value: v, selected: String(settings[k]) === v }, t))))));
    const accHelp = h("div");
    const unc = field("Uncertainty (± minutes)", f.uncertainty_minutes);
    const timeField = field("Local birth time (24-hour, as on the clock at birth)", f.birth_time);
    const syncAcc = () => {
      const a = f.time_accuracy.value;
      unc.hidden = a !== "approximate";
      timeField.hidden = a === "unknown";
      clear(accHelp).appendChild({
        exact: notice("good", "Exact: all calculations are shown. Even a few minutes' error can shift the D9 ascendant and dasha dates slightly."),
        approximate: notice("info", "Approximate: the app recomputes the chart across your window and flags anything that changes (ascendant, D9, Moon pada, dasha dates)."),
        unknown: notice("warn", "Unknown: no birth time is invented. Ascendant, houses, lordships, Chalit and D9 ascendant are marked unreliable, and readings use the Moon chart."),
      }[a]);
    };
    f.time_accuracy.addEventListener("change", syncAcc);
    syncAcc();
    const err = h("div");
    const form = h("form", { onsubmit: async e => {
      e.preventDefault();
      clear(err);
      if (!f.birth_date.value) { err.appendChild(notice("warn", "Please choose a birth date.")); f.birth_date.querySelector(".dp-btn").focus(); return; }
      const body = {
        name: f.name.value, gender: f.gender.value, birth_date: f.birth_date.value, birth_time: f.birth_time.value || null, time_accuracy: f.time_accuracy.value,
        uncertainty_minutes: +f.uncertainty_minutes.value || 0, place: f.place.value, lat: f.lat.value, lon: f.lon.value,
        tz_name: f.tz_name.value.trim(), manual_offset: f.manual_offset.value === "" ? null : f.manual_offset.value, notes: f.notes.value,
        settings: Object.fromEntries(Object.entries(sel).map(([k, s]) => [k, s.value])),
      };
      try {
        const r = p.id ? await api(`/api/profiles/${p.id}`, { method: "PUT", body }) : await api("/api/profiles", { method: "POST", body });
        invalidate();
        await loadProfiles();
        selectProfile(r.id, "#/dashboard");
      } catch (ex) { err.appendChild(errBox(ex)); }
    } },
      card("Person", h("div", { class: "form-grid" }, field("Name", f.name), field("Gender", f.gender, "Used to pair a bride and groom in Kundali matching."), field("Birth date", f.birth_date))),
      card("Birth time", h("div", { class: "form-grid" }, field("How sure are you of the time?", f.time_accuracy), timeField, unc), accHelp),
      card("Birthplace", field("Place", f.place), geoBox,
        h("div", { class: "form-grid" }, field("Latitude (° N +)", f.lat), field("Longitude (° E +)", f.lon), field("Time zone (IANA)", f.tz_name, "Historical offsets & DST come from the tz database.")),
        tzBtn,
        h("details", null, h("summary", null, "Manual UTC offset (advanced)"),
          notice("info", "Use only if you know the official clock offset at birth differed from the tz database, for example pre-1955 Bombay Time (UTC+4:51) in parts of western India, or war time. Value in hours, e.g. 5.5 or 4.85."),
          field("UTC offset at birth (hours)", f.manual_offset))),
      card("Calculation settings (saved with this profile)", h("div", { class: "form-grid" }, settingsFields),
        h("p", { class: "small muted" }, "Fixed: sidereal zodiac, whole-sign Rashi houses, Parashari Navamsa. Lahiri is the default ayanamsha.")),
      card("Notes", f.notes),
      err,
      h("div", { class: "row" }, h("button", { class: "primary", type: "submit" }, p.id ? "Save changes" : "Create profile"), h("a", { class: "btn", href: "#/profiles" }, "Cancel")));
    return [h("h1", null, p.id ? "Edit profile" : "New profile"), form];
  }

  // ---------------------------------------------------------------- charts --
  async function charts() {
    if (!state.pid) return needProfile();
    const data = await getChart(state.overlay ? state.transitDate : undefined);
    const { chart } = data;
    if (!state.chartView) state.chartView = chart.lagna.reliable ? "D1" : "MOON";
    const hl = state.chartHL || { houses: new Set(), planets: new Set() };
    let live = data;
    const chartSlot = h("div"), dashaSlot = h("div"), trSlot = h("div"), readSlot = h("div");
    const synCache = new Map();
    let synTok = 0, synTimer = null;
    const draw = () => clear(chartSlot).appendChild(chartWidget(live, { view: state.chartView, highlight: state.chartHL, transits: state.overlay }));
    const paintLive = () => {
      draw();
      clear(dashaSlot).appendChild(dashaTree(live.chart));
      if (live.transits) {
        const d = live.transits.date, cached = synCache.get(d);
        clear(readSlot).appendChild(transitReading(chart, live, cached));
        if (!cached) {
          const tok = ++synTok;
          clearTimeout(synTimer);
          // The slider fires often, so wait for it to settle before resolving the synthesis for this date.
          synTimer = setTimeout(() => api(`/api/profiles/${state.pid}/synthesis?date=${d}`).then(S => {
            synCache.set(d, S);
            if (tok === synTok && live.transits && live.transits.date === d) clear(readSlot).appendChild(transitReading(chart, live, S));
          }).catch(() => {}), 150);
        }
      }
      clear(trSlot);
      if (live.transits && state.overlay) trSlot.appendChild(card(`Transits on ${dmy(live.transits.date)}`, transitTable(live.transits)));
    };
    paintLive();
    const scrubber = state.overlay ? transitScrubber(chart, () => live, d => { live = d; paintLive(); }) : null;
    const views = [["D1", "Rashi D1"], ["D9", "Navamsa D9"], ["MOON", "Moon"], ["SUN", "Sun"], ["CHALIT", "Chalit"]];
    const seg = (label, on, onclick) => h("button", { type: "button", class: ["seg-btn", on ? "on" : ""], "aria-pressed": String(on), onclick }, label);
    const moreKeys = Object.entries(chart.vargas).filter(([k]) => /^D\d+$/.test(k) && !["D1", "D9"].includes(k)).sort((a, b) => +a[0].slice(1) - +b[0].slice(1));
    const moreOn = moreKeys.some(([k]) => k === state.chartView);
    const setStyle = st => { state.style = st; localStorage.setItem("chartStyle", st); route(); };
    const toolbar = h("div", { class: "chart-toolbar" },
      h("div", { class: "seg", role: "group", "aria-label": "Chart" },
        views.map(([k, t]) => seg(t, state.chartView === k, () => { state.chartView = k; route(); }))),
      h("div", { class: "seg seg-more" }, h("select", { class: ["seg-select", moreOn ? "on" : ""], "aria-label": "More divisional charts", onchange: e => { if (e.target.value) { state.chartView = e.target.value; route(); } } },
          h("option", { value: "" }, "More vargas"),
          moreKeys.map(([k, v]) => h("option", { value: k, selected: state.chartView === k }, `${k} ${v.name}: ${v.area}`)))),
      h("div", { class: "seg seg-style", role: "group", "aria-label": "Chart style" },
        seg("North", state.style === "north", () => setStyle("north")),
        seg("South", state.style === "south", () => setStyle("south"))));

    const setHL = tokens => { state.chartHL = tokensToHighlight(tokens, chart, "lagna"); draw(); };
    const planetRows = chart.planets.map(p => h("tr", { class: ["click", hl.planets.has(p.name) ? "hl" : ""], onclick: () => { setHL([`planet:${p.name}`, `aspects:${p.name}`]); explain("planet", p.name); } },
      h("td", null, p.name), h("td", null, p.sign_name), h("td", null, p.deg_fmt),
      h("td", null, chart.lagna.reliable ? String(p.house) : "-"), h("td", null, `${p.nakshatra} ${p.pada}`), h("td", null, p.nak_lord),
      h("td", null, p.dignity.label), h("td", null, ["Rahu", "Ketu"].includes(p.name) ? "(node)" : p.retro ? "R" : ""),
      h("td", null, p.combustion && p.combustion.combust ? `yes (${p.combustion.distance}°)` : ""),
      h("td", null, p.d9_sign_name + (p.vargottama ? " ★" : ""))));
    const houseRows = chart.houses.map(x => h("tr", { class: "click", onclick: () => { setHL([`house:${x.house}`, `lord:${x.house}`]); explain("house", String(x.house)); } },
      h("td", null, String(x.house)), h("td", null, x.sign_name), h("td", null, x.lord), h("td", null, `${fmtOrd(x.lord_house)} (${x.lord_sign})`),
      h("td", null, x.occupants.join(", ") || "-"), h("td", null, x.aspected_by.join(", ") || "-")));

    const present = chart.yogas.filter(y => y.present), absent = chart.yogas.filter(y => !y.present);
    const yogaEl = y => h("details", { class: "yoga-x" },
      h("summary", null, h("strong", null, y.name), " ", badge("", y.category)),
      h("div", { class: "yoga-x-body" }, y.facts.map(t => h("div", { class: "small" }, "• " + t)),
        y.notes ? h("div", { class: "basis" }, y.notes) : "", h("div", { class: "row small" }, badge("rule", y.convention),
          y.glossary ? h("button", { class: "linkish", onclick: () => explain("term", y.glossary) }, "What is this?") : "")));

    const sensSlot = h("div", null, chart.time.accuracy === "exact" ? h("p", { class: "small muted" }, "Birth time marked exact. Checking ±2 minutes.") : null);
    getSens().then(sn => {
      clear(sensSlot).appendChild(h("div", null,
        h("p", { class: "small muted" }, `Window ${sn.window_local[0]} → ${sn.window_local[1]} (step ${sn.step_minutes} min). ${sn.method}`),
        h("table", null, h("tbody", null, sn.items.map(i => h("tr", null, h("td", null, i.item), h("td", null, badge(i.stable ? "supportive" : "challenging", i.stable ? "stable" : "changes")),
          h("td", { class: "small" }, i.values.join(" / ")))))),
        sn.notes.map(n => h("p", { class: "small" }, "• " + n))));
    }).catch(e => clear(sensSlot).appendChild(errBox(e)));

    // Ashtakavarga bindus (local engine, BPHS tables). Columns follow the zodiac; the Lagna sign column is marked.
    const avSlot = h("div", null, h("p", { class: "small muted" }, "Calculating…"));
    api(`/api/profiles/${state.pid}/ashtakavarga`).then(av => {
      const L = chart.lagna.sign, cls = (v, sav) => sav ? (v >= 30 ? "av-hi" : v <= 25 ? "av-lo" : "") : (v >= 5 ? "av-hi" : v <= 3 ? "av-lo" : "");
      const row = (name, vals, total, sav) => h("tr", { class: sav ? "av-sav" : "" }, h("th", null, name),
        vals.map((v, i) => h("td", { class: [cls(v, sav), i === L ? "av-lag" : ""].filter(Boolean).join(" ") }, String(v))), h("td", { class: "small muted" }, String(total)));
      clear(avSlot).appendChild(h("div", null,
        av.note ? notice("warn", av.note) : "",
        h("div", { class: "table-wrap" }, h("table", { class: "av-table" },
          h("thead", null, h("tr", null, h("th", null, ""), av.signs.map((s, i) => h("th", { class: i === L ? "av-lag" : "", title: s }, s.slice(0, 3))), h("th", null, "Total"))),
          h("tbody", null, ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].map(p => row(p, av.bav[p], av.totals[p], false)), row("SAV", av.sav, 337, true)))),
        h("p", { class: "small muted" }, "Green: 5+ bindus (30+ for SAV). Grey: 3 or fewer (25 or fewer for SAV). Underlined: your Lagna sign. Transit and dasha readings use these numbers."),
        h("p", { class: "small muted" }, av.method)));
    }).catch(e => clear(avSlot).appendChild(errBox(e)));

    const more = (title, ...body) => h("details", { class: "card ch-more" }, h("summary", null, title), ...body);
    const moreWide = (title, ...body) => h("details", { class: "card ch-more ch-wide" }, h("summary", null, title), ...body);
    return [
      h("h1", null, "Charts"), ...timeBanner(chart), toolbar,
      h("div", { class: "ch-split", style: "margin-top:1rem" },
        h("div", { class: "ch-col" },
          h("div", { class: "ch-o1" }, card(null, chartSlot, scrubber ? scrubber.el : null)),
          h("div", { class: "ch-o3" }, trSlot)),
        h("div", { class: "ch-col" },
          h("div", { class: "ch-o2" }, readSlot),
          h("div", { class: "ch-o4" }, card(`Yogas (${present.length})`, present.length ? h("div", { class: "yoga-list" }, present.map(yogaEl)) : h("p", null, "None of the supported yogas were found."),
            h("p", { class: "small muted" }, `Tap a yoga for its conditions. ${absent.length} more checked and not present.`))))),
      h("div", { class: "ch-more-grid" },
        more("Planet details (birth chart)", h("div", { class: "table-wrap tight" }, h("table", null,
            h("thead", null, h("tr", null, ["Planet", "Sign", "Degree", "House", "Nakshatra·pada", "Nak lord", "Dignity", "R", "Combust", "D9"].map(x => h("th", null, x)))),
            h("tbody", null, planetRows))),
          h("p", { class: "small muted" }, `Lagna ${chart.lagna.sign_name} ${chart.lagna.deg_fmt} · D9 Lagna ${chart.lagna.d9_sign_name}`,
            chart.lagna.reliable ? "" : " (not reliable)", " · ★ vargottama · tap a row to highlight")),
        more("Houses & lordships", chart.lagna.reliable ? "" : notice("warn", "Not valid without a birth time."),
          h("div", { class: "table-wrap tight" }, h("table", null, h("thead", null, h("tr", null, ["House", "Sign", "Lord", "Lord placed", "Occupants", "Aspected by"].map(x => h("th", null, x)))),
            h("tbody", null, houseRows)))),
        more("Vimshottari dasha", dashaSlot),
        more("Birth panchanga", kv([["Tithi", `${chart.panchanga.tithi.name} (${chart.panchanga.tithi.paksha})`], ["Vara", chart.panchanga.vara.name],
          ["Nakshatra", chart.panchanga.nakshatra.name], ["Yoga", chart.panchanga.yoga.name], ["Karana", chart.panchanga.karana.name],
          ["Sunrise / sunset", `${chart.panchanga.sunrise_local.slice(-5)} / ${chart.panchanga.sunset_local.slice(-5)}`]])),
        more("Birth-time sensitivity", sensSlot),
        more(`Bhava Chalit shifts (${chart.chalit.shifted.length})`, chart.chalit.shifted.length ? h("ul", null, chart.chalit.shifted.map(sh => h("li", null, `${sh.planet}: rashi house ${sh.rashi_house} → bhava ${sh.bhava}`)))
            : h("p", null, "No planet changes house between the Rashi and Chalit charts."),
          h("p", { class: "small muted" }, "Cusps: ", chart.chalit.cusps.map(c => `${c.house}: ${c.deg_fmt} ${c.sign_name}`).join(" · "))),
        more("Calculation details", kv([...Object.entries(chart.settings_described), ["Ayanamsha value", chart.engine.ayanamsa_value.toFixed(6) + "°"],
            ["Ephemeris", chart.engine.ephemeris], ["Engine", chart.engine.version], ["Time used", `${chart.time.local_used} local · ${chart.time.offset_label} · ${chart.time.utc}`],
            ["Time basis", chart.time.basis]]), state.me?.is_admin ? h("a", { class: "small", href: "#/methods" }, "All methods →") : null),
        moreWide("Ashtakavarga (bindus)", avSlot)),
    ];
  }

  // Drag through dates and watch transits move over the natal chart. Charts are computed locally (~4 ms each).
  // Plain reading of the selected date: running dasha + slow-planet transits, each with its reason.
  // Deterministic: built only from calculated positions and named traditional rules.
  const AREA = { 1: "self, health & direction", 2: "family, speech & savings", 3: "courage, skills & initiative",
    4: "home, mother & peace of mind", 5: "learning, creativity & children", 6: "daily work, health habits & competition",
    7: "partnership & marriage", 8: "change, research & shared money", 9: "fortune, teachers & beliefs",
    10: "career & public role", 11: "gains, friends & networks", 12: "expenses, rest & distant places" };
  const TR_DOES = { Jupiter: "expands and protects", Saturn: "tests, slows and builds structure in", Rahu: "amplifies and unsettles", Ketu: "detaches you from" };
  const SYN_TONE = { supported: "well supported", mixed: "mixed", effort: "asks effort" };
  // Plain-language labels for Simple mode. Detailed mode keeps the technical wording.
  const STATE_PLAIN = { "in focus": "big theme now", building: "slowly growing", stirring: "brief activity", quiet: "quiet" };
  const TONE_PLAIN = { supported: "looks good", mixed: "ups and downs", effort: "needs patience" };
  const PROMISE_PLAIN = { strong: "strong base", "strong with effort": "good base, needs effort", mixed: "mixed base", "slow to build": "builds slowly" };
  const simpleMode = () => state.readMode !== "detailed";
  // One Simple / Detailed switch in the top bar drives every reading in the app. Sections that depend on it
  // register a redraw with onReadMode(); redraws for sections no longer on the page are dropped.
  const readSubs = new Map();
  function onReadMode(el, redraw) {
    for (const k of readSubs.keys()) if (!k.isConnected) readSubs.delete(k);
    readSubs.set(el, redraw);
  }
  function setReadMode(m) {
    if (state.readMode === m) return;
    state.readMode = m; localStorage.setItem("readMode", m); syncReadToggle();
    [...readSubs].forEach(([el, redraw]) => { readSubs.delete(el); if (el.isConnected) redraw(); });
    if (tutor.el) tutorRender();
  }
  function syncReadToggle() {
    const b = document.getElementById("read-toggle");
    if (!b) return;
    b.dataset.cur = state.readMode;
    b.setAttribute("aria-label", simpleMode() ? "Reading style: Simple. Switch to Detailed" : "Reading style: Detailed. Switch to Simple");
  }
  function transitReading(natal, live, S) {
    const t = live.transits, cur = live.chart.dasha.current || {}, useLagna = natal.lagna.reliable;
    const P = Object.fromEntries(natal.planets.map(p => [p.name, p]));
    const ref = useLagna ? "house_from_lagna" : "house_from_moon", from = useLagna ? "" : " from the Moon";
    const natalH = p => useLagna ? P[p].house : ((SIGNS.indexOf(P[p].sign_name) - SIGNS.indexOf(P.Moon.sign_name) + 12) % 12) + 1;
    const ownsH = p => useLagna ? P[p].owns_houses : [];
    const lords = [cur.md && cur.md.lord, cur.ad && cur.ad.lord].filter(Boolean);
    const lordHouses = new Set(lords.flatMap(l => [natalH(l), ...ownsH(l)]));
    const area = n => `${fmtOrd(n)}${from} (${AREA[n]})`;
    const and = xs => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
    const dig = d => !d || d === "-" ? "" : /sign$/.test(d) ? `, in ${/^own/.test(d) ? "its" : "a"} ${d}` : `, ${d}`;
    const SP = S && S.planets ? S.planets : {};
    const simple = simpleMode();
    const dashaItems = lords.map((l, i) => {
      const hs = [...new Set([natalH(l), ...ownsH(l)])], sp = SP[l];
      return h("li", null, h("strong", null, `${l} ${i ? "antardasha" : "mahadasha"}: `),
        sp && !simple ? [badge(/benefic|yogakaraka/.test(sp.role) ? "supportive" : /malefic/.test(sp.role) ? "challenging" : "", sp.role), " ", badge("", sp.strength && sp.strength.label || sp.strength), " "] : "",
        `brings ${hs.map(x => AREA[x]).join("; ")} to the front. `,
        simple ? "" : h("span", { class: "muted" }, `Why: ${l} sits in your ${fmtOrd(natalH(l))}${from}` + (ownsH(l).length ? ` and rules the ${ownsH(l).map(fmtOrd).join(" and ")}` : "") + dig(P[l].dignity.label) + "."));
    });
    const trItems = ["Jupiter", "Saturn", "Rahu", "Ketu"].map(p => {
      const r = t.rows.find(x => x.planet === p);
      if (!r) return null;
      const hN = r[ref], fav = r.gochara.includes("favourable");
      const why = [`${fmtOrd(r.house_from_moon)} from your Moon, which tradition counts as ${fav ? "favourable" : "difficult"} for ${p}`];
      if (r.conjunct_natal.length) why.push(`it passes over your natal ${and(r.conjunct_natal.map(c => c.planet))}`);
      const linked = lordHouses.has(hN);
      if (linked) why.push(`this house is tied to your running ${lords.join("/")} period, so it is more likely to be felt`);
      return h("li", null, h("strong", null, `${p} in ${r.sign}${r.retro && !["Rahu", "Ketu"].includes(p) ? " (retrograde)" : ""}: `),
        hN ? `${TR_DOES[p]} your ${area(hN)}. ` : "",
        badge(fav ? "supportive" : "challenging", fav ? "favourable" : "testing"), linked ? [" ", badge("rule", simple ? "linked to your period" : "linked to dasha")] : "",
        simple ? "" : h("div", { class: "small muted" }, "Why: " + why.join("; ") + "."));
    });
    const ss = t.sade_sati;
    // Resolved per-area view from the engine. Only areas the dasha or a double transit actually touches are listed.
    const order = { "in focus": 0, building: 1, stirring: 2, quiet: 3 };
    const live_areas = S ? [...S.areas].filter(a => a.state !== "quiet").sort((x, y) => order[x.state] - order[y.state]) : [];
    const areaList = S ? (live_areas.length ? h("ul", { class: "rd-list" }, live_areas.map(a => h("li", null,
        h("strong", null, a.title, " "), h("span", { class: "lr-st" }, simple ? STATE_PLAIN[a.state] : a.state), " ",
        a.tone !== "background" ? h("span", { class: ["lr-tn", a.tone] }, simple ? TONE_PLAIN[a.tone] : SYN_TONE[a.tone]) : "",
        h("div", { class: "small" }, simple ? a.simple || a.text : a.text))))
      : h("p", { class: "small muted" }, "No life area is strongly switched on by the dasha or a double transit on this date."))
      : h("p", { class: "small muted" }, "Working out which areas are active…");
    const el = card(`What ${dmy(t.date)} brings`,
      S ? h("p", null, simple && S.simple_summary ? S.simple_summary : S.summary) : h("p", { class: "small muted" }, "From the dasha you are running and where the slow planets are on this date."),
      h("h4", { class: "rd-h" }, "Active areas"), areaList,
      lords.length ? [h("h4", { class: "rd-h" }, "Your period"), h("ul", { class: "rd-list" }, dashaItems)] : "",
      h("h4", { class: "rd-h" }, "Slow planets"), h("ul", { class: "rd-list" }, trItems),
      ss && ss.active ? notice("warn", `${ss.status}. Tradition reads this as a stretch of pressure and responsibility that tends to build maturity. It isn't a prediction of misfortune.`) : "",
      useLagna ? "" : notice("info", "Birth time unknown, so houses are counted from the Moon."),
      h("p", { class: "small muted" }, "These are traditional readings, not certainties. Faster planets (Sun to Mars) move within weeks. See the transit table below and Planet details for the birth chart."));
    onReadMode(el, () => el.replaceWith(transitReading(natal, live, S)));
    return el;
  }

  // Transit range: the birth date to the same day 100 years later.
  function lifeSpan(natal) {
    const born = ((natal.time && natal.time.local_used) || "").slice(0, 10);
    if (!parseISO(born)) return ["1900-01-01", "2100-12-31"];
    const y = +born.slice(0, 4) + 100, leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const md = born.slice(5) === "02-29" && !leap ? "02-28" : born.slice(5);
    return [born, `${y}-${md}`];
  }

  function transitScrubber(natal, getLive, onData) {
    const DAY = 864e5, SLOW = ["Saturn", "Jupiter", "Rahu", "Ketu"];
    const toDay = iso => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
    const toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
    const t0 = toDay(today());
    const [lo, hi] = lifeSpan(natal).map(toDay);
    let cur = Math.max(lo, Math.min(hi, toDay(state.transitDate || today())));
    const ref = natal.lagna.reliable ? "house_from_lagna" : "house_from_moon", refName = natal.lagna.reliable ? "" : " from the Moon";
    const range = h("input", { type: "range", class: "ts-range", min: lo, max: hi, step: 1, "aria-label": "Transit date" });
    range.value = cur;
    const dateLbl = h("strong", { class: "ts-date" }), info = h("div", { class: "ts-info" }), news = h("ul", { class: "ts-news small", "aria-live": "polite" });
    const yr = n => toIso(n).slice(0, 4);
    let tok = 0, shown = cur;
    // Dasha and antardasha start days, for Previous/Next jumps.
    const dashaMarks = [];
    (natal.dasha.mahadashas || []).forEach(m => (m.sub && m.sub.length ? m.sub : [m]).forEach((ad, i) => {
      const d = parseISO(ad.start) && toDay(ad.start);
      if (d) dashaMarks.push([d, i === 0 ? `${m.lord} mahadasha begins` : `${m.lord} / ${ad.lord} antardasha begins`]);
    }));
    dashaMarks.sort((x, y) => x[0] - y[0]);
    const rowsAt = async day => (await api(`/api/profiles/${state.pid}/transits?date=${toIso(day)}`)).rows;
    const sigOf = rows => SLOW.map(p => rows.find(r => r.planet === p).sign).join("|");
    // Nearest slow-planet sign change strictly after (dir 1) or before (dir -1) cur, searched up to `limit`.
    async function findIngress(cur, dir, limit) {
      const STEP = 4, base = sigOf(await rowsAt(dir > 0 ? cur : cur - 1));
      let same = dir > 0 ? cur : cur - 1, diff = null;
      for (let d = same + dir * STEP; dir > 0 ? d < limit + STEP : d > limit - STEP; d += dir * STEP) {
        const x = Math.max(lo, Math.min(hi, d));
        if (sigOf(await rowsAt(x)) !== base) { diff = x; break; }
        same = x;
        if (x === lo || x === hi) break;
      }
      if (diff === null) return null;
      while (Math.abs(diff - same) > 1) {
        const m = Math.floor((diff + same) / 2);
        if (sigOf(await rowsAt(m)) === base) same = m; else diff = m;
      }
      const day = dir > 0 ? diff : same;
      const [now, before] = [await rowsAt(day), await rowsAt(day - 1)];
      const texts = SLOW.filter(p => now.find(r => r.planet === p).sign !== before.find(r => r.planet === p).sign).map(p => {
        const t = now.find(r => r.planet === p);
        return `${p} enters ${t.sign}${t[ref] ? `, your ${fmtOrd(t[ref])} house${refName}` : ""}`;
      });
      return { day, texts };
    }
    // Nearest transit or dasha change before/after `from`, or null.
    async function findChange(from, dir) {
      const dm = dir > 0 ? dashaMarks.find(([d]) => d > from) : [...dashaMarks].reverse().find(([d]) => d < from);
      const limit = dm ? dm[0] : dir > 0 ? hi : lo;
      const ing = await findIngress(from, dir, limit);
      if (ing && (!dm || (dir > 0 ? ing.day <= dm[0] : ing.day >= dm[0]))) {
        const texts = ing.texts.slice();
        if (dm && dm[0] === ing.day) texts.push(dm[1]);
        return { day: ing.day, texts };
      }
      if (dm && dm[0] >= lo && dm[0] <= hi) return { day: dm[0], texts: [dm[1]] };
      return null;
    }
    // Look up both neighbours for the current date and show their dates on the buttons.
    const near = { at: null, prev: null, next: null };
    let navTok = 0, navTimer = null;
    function setBtn(btn, dir, hit, busy) {
      btn.disabled = busy || !hit;
      const d = hit ? fmtDate(toIso(hit.day)).slice(5) : "";
      const val = busy ? "…" : hit ? d : "None";
      clear(btn).append(h("small", { class: "ts-step-l" }, dir < 0 ? "Previous change" : "Next change"), h("span", null, val));
      btn.title = hit ? hit.texts.join("; ") : "";
    }
    function refreshNav(delay) {
      const my = ++navTok, at = cur;
      clearTimeout(navTimer);
      setBtn(prevBtn, -1, null, true); setBtn(nextBtn, 1, null, true);
      navTimer = setTimeout(async () => {
        try {
          const [p, n] = await Promise.all([findChange(at, -1), findChange(at, 1)]);
          if (my !== navTok || !range.isConnected) return;
          Object.assign(near, { at, prev: p, next: n });
          setBtn(prevBtn, -1, p, false); setBtn(nextBtn, 1, n, false);
        } catch (_) { if (my === navTok) { setBtn(prevBtn, -1, null, false); setBtn(nextBtn, 1, null, false); } }
      }, delay || 0);
    }
    async function jumpChange(dir) {
      const hit = near.at === cur ? (dir > 0 ? near.next : near.prev) : null;
      if (!hit) return;
      await go(hit.day);
      if (dir < 0) clear(news);
      hit.texts.forEach(t => addNews(hit.day, t));
    }
    const prevBtn = h("button", { type: "button", class: "ts-step prev", "aria-label": "Previous transit change", onclick: () => jumpChange(-1) }, "‹");
    const nextBtn = h("button", { type: "button", class: "ts-step next", "aria-label": "Next transit change", onclick: () => jumpChange(1) }, "›");
    const api_ = { el: null, onDate: null, jump: iso => { const d = toDay(iso); if (d < lo || d > hi) return false; go(d); return true; } };

    function paintInfo(prev) {
      const d = getLive(), rows = d.transits.rows, c = d.chart.dasha.current, by = p => rows.find(r => r.planet === p);
      clear(info).append(
        h("span", { class: "ts-chip" }, "Dasha ", h("strong", null, [c.md && c.md.lord, c.ad && c.ad.lord].filter(Boolean).join(" / ") || "-")),
        ...SLOW.map(p => { const r = by(p); return h("span", { class: "ts-chip" }, `${p} `, h("strong", null, r[ref] ? fmtOrd(r[ref]) : r.sign), r.retro ? " ᴿ" : ""); }),
        h("span", { class: ["ts-chip", d.transits.sade_sati.active ? "warn" : ""] }, d.transits.sade_sati.active ? d.transits.sade_sati.status.split(" (")[0] : "No Sade Sati"));
      // Log events only when moving forward, dated to the actual day (not the day the slider landed on).
      if (!prev || prev.to <= prev.from || prev.to - prev.from > 800) return;
      if (c.md && prev.md !== c.md.lord && parseISO(c.md.start)) addNews(toDay(c.md.start), `${c.md.lord} mahadasha begins`);
      SLOW.forEach(async p => {
        const was = prev.rows.find(r => r.planet === p).sign;
        if (by(p).sign === was) return;
        let a = prev.from, b = prev.to;
        try {
          while (b - a > 1) {
            const m = Math.floor((a + b) / 2);
            const t = await api(`/api/profiles/${state.pid}/transits?date=${toIso(m)}`);
            if (t.rows.find(r => r.planet === p).sign === was) a = m; else b = m;
          }
          const t = b === prev.to ? by(p) : (await api(`/api/profiles/${state.pid}/transits?date=${toIso(b)}`)).rows.find(r => r.planet === p);
          addNews(b, `${p} enters ${t.sign}${t[ref] ? `, your ${fmtOrd(t[ref])} house${refName}` : ""}`);
        } catch (_) { /* best-effort note */ }
      });
    }
    function addNews(day, text) {
      const key = day + text;
      if ([...news.children].some(li => li.dataset.key === key)) return;
      const li = h("li", { "data-key": key, "data-day": day }, h("span", { class: "ts-when" }, fmtDate(toIso(day)).slice(5)), " ", text);
      const after = [...news.children].find(x => +x.dataset.day < day);
      news.insertBefore(li, after || null);
      while (news.children.length > 4) news.lastChild.remove();
    }
    async function go(day) {
      cur = Math.max(lo, Math.min(hi, day));
      range.value = cur;
      const iso = toIso(cur);
      paintDate();
      state.transitDate = iso;
      refreshNav(250);
      if (api_.onDate) api_.onDate(iso);
      const my = ++tok, prevD = getLive(), from = shown, to = cur;
      try {
        const d = await api(`/api/profiles/${state.pid}/chart?date=${iso}`);
        if (my !== tok || !range.isConnected) return;
        onData(d); shown = to;
        const pc = prevD.chart.dasha.current;
        paintInfo({ rows: prevD.transits.rows, md: pc.md && pc.md.lord, from, to });
      } catch (e) { if (my === tok) clear(info).appendChild(errBox(e)); }
    }
    range.addEventListener("input", () => go(+range.value));
    const todayBtn = h("button", { type: "button", class: "linkish", onclick: () => go(t0) }, "Today");
    function paintDate() { dateLbl.textContent = fmtDate(toIso(cur)); todayBtn.style.visibility = cur === t0 ? "hidden" : ""; }

    api_.el = h("div", { class: "ts" },
      h("div", { class: "ts-head" }, h("span", { class: "ts-lbl" }, "Transits on"), dateLbl,
        todayBtn),
      h("div", { class: "ts-track" }, h("span", { class: "small muted" }, yr(lo)), range, h("span", { class: "small muted" }, yr(hi))),
      h("div", { class: "ts-ctrl" }, prevBtn, nextBtn),
      info, news,
      h("p", { class: "small muted" }, "Arrows jump to the previous or next sign change of a slow planet, or a new dasha."
        + (natal.lagna.reliable ? "" : " Houses are counted from your Moon.")));
    paintDate();
    paintInfo(null);
    refreshNav(0);
    return api_;
  }

  function dashaTree(chart) {
    const cur = chart.dasha.current;
    const node = (n, depth) => {
      const isCur = depth === 0 ? cur.md && cur.md.lord === n.lord && cur.md.start === n.start
        : depth === 1 ? cur.ad && cur.ad.start === n.start && cur.ad.lord === n.lord : cur.pd && cur.pd.start === n.start && cur.pd.lord === n.lord;
      const label = `${n.lord} · ${n.start} → ${n.end}`;
      if (!n.sub) return h("div", { class: ["small", isCur ? "cur" : ""], style: "margin-left:1.6rem" }, (isCur ? "▶ " : "") + label);
      return h("details", { class: isCur ? "cur" : "", open: isCur }, h("summary", null, label), n.sub.map(x => node(x, depth + 1)));
    };
    return h("div", { class: "dasha-tree" },
      h("p", { class: "small muted" }, `From ${chart.dasha.birth_nakshatra} nakshatra · ${chart.dasha.first_lord} balance ${chart.dasha.balance_years.toFixed(2)} yrs at birth`),
      chart.time.accuracy !== "exact" ? notice("warn", "Dasha dates depend on the Moon's exact degree and shift with birth time.") : null,
      chart.dasha.mahadashas.map(m => node(m, 0)),
      "");
  }

  // ------------------------------------------------------------ life river --
  // Whole-life map of Vimshottari periods and slow-planet cycles (all dates calculated in engine/life.js).
  let lifeKeyStep = null, lifeKeyBound = false;
  // Life area -> divisional chart traditionally consulted for it.
  const LR_VARGA = { career: ["D10", "Dashamsha D10", "career and public role"], money: ["D2", "Hora D2", "wealth"],
    home: ["D4", "Chaturthamsha D4", "home, property, fixed assets"], spirit: ["D20", "Vimshamsha D20", "spiritual practice"],
    love: ["D9", "Navamsa D9", "marriage and partnership"] };
  // Life River area -> reading theme (rules.THEMES).
  const LR_THEME = { career: "career", love: "relationships", money: "finances", home: "education", wellbeing: "personality", spirit: "growth" };
  // One vocabulary for life areas on this page: the focus-chip names.
  const LR_NAME = { career: ["💼", "Career"], love: ["💞", "Love"], money: ["🪙", "Money"], home: ["🏡", "Home"], wellbeing: ["🌿", "Wellbeing"], spirit: ["🕉", "Spirit"] };
  // Optional, low-cost traditional practices per planet (popular Parashari/folk custom; no purchase, no promised outcome).
  const UPAYA = {
    Sun: ["Offer water to the rising Sun, or read the Aditya Hridayam", "Sundays: eat simply or keep a light fast", "Donate wheat or jaggery; help your father or an elder"],
    Moon: ["Pray to Shiva or the Divine Mother on Mondays", "Mondays: a light fast or simple meal", "Give milk, rice or water to people in need; spend time with your mother"],
    Mars: ["Read the Hanuman Chalisa on Tuesdays", "Tuesdays: a light fast", "Donate red lentils; help a sibling; put the energy into exercise"],
    Mercury: ["Pray to Vishnu or Ganesha on Wednesdays", "Wednesdays: a light fast", "Feed green fodder to cows or donate green moong; pay for a student's books"],
    Jupiter: ["Honour your teachers; pray to Vishnu or Dakshinamurthy on Thursdays", "Thursdays: a light fast", "Donate books, turmeric or chana dal; teach someone what you know"],
    Venus: ["Pray to Lakshmi on Fridays", "Fridays: a light fast", "Give white sweets, rice or clothes; be generous with the women in your life"],
    Saturn: ["Read the Hanuman Chalisa or light a sesame-oil lamp on Saturdays", "Saturdays: a light fast", "Feed the poor; help elderly people and labourers; donate blankets or black sesame"],
    Rahu: ["Pray to Goddess Durga", "Saturdays: a light fast", "Feed birds or stray animals; avoid shortcuts and intoxicants"],
    Ketu: ["Pray to Ganesha; sit in quiet meditation", "Tuesdays: a light fast", "Feed stray dogs; give to a spiritual or charitable cause"] };
  const UPAYA_LEAD = { challenging: "To ease this period", "lean-challenging": "To ease this period", supportive: "To make the most of it", "lean-supportive": "To make the most of it" };
  const UPAYA_NOTE = "Optional traditional practices for this planet, low cost and nothing to buy. They are for reflection and devotion and do not guarantee any outcome. Skip fasting if you are pregnant, unwell, diabetic or on medication.";
  const areaOfTheme = t => Object.keys(LR_THEME).find(a => LR_THEME[a] === t || (state.meta.themes || {})[LR_THEME[a]] === t);
  const areaName = (t, icon) => { const a = areaOfTheme(t); return a ? (icon ? LR_NAME[a].join(" ") : LR_NAME[a][1]) : t; };
  const LR_THEME_NOTE = { home: "There is no separate home theme yet, so this uses the closest one, Education & learning (4th and 5th houses).",
    wellbeing: "Uses the Personality & temperament theme (1st house), which covers vitality and outlook, not health." };
  // Lal Kitab: a separate school. Built by the deterministic engine in local/engine/lal_kitab.js.
  async function lalKitabPage() {
    if (!state.pid) return needProfile();
    const LK = await api(`/api/profiles/${state.pid}/lalkitab`);
    const P = Object.fromEntries(LK.planets.map(p => [p.name, p]));
    const STATE_TXT = { exalted: "exalted", debilitated: "debilitated", pucca: "in its permanent house", own: "in its own house",
      friendly: "in a friend's house", unfriendly: "in an unfriendly house", neutral: "in a neutral house" };
    const STR_CLS = { strong: "supportive", weak: "challenging", average: "" };
    const slot = h("div");
    let view = localStorage.getItem("lkView") === "year" ? "year" : "birth", year = LK.varsh.current, Y = null;
    const years = new Map();
    const loadYear = async (y) => {
      year = Math.min(LK.varsh.max, Math.max(1, y));
      if (!years.has(year)) years.set(year, await api(`/api/profiles/${state.pid}/lalkitab?year=${year}`));
      if (Y && Y.year !== year && view === "year") { Y = years.get(year); paint(); } else Y = years.get(year);
    };
    const viewSeg = () => h("div", { class: "seg", role: "group", "aria-label": "Lal Kitab view" },
      [["birth", "Birth chart"], ["year", "Year by year"]].map(([v, t]) => h("button", { type: "button", class: ["seg-btn", view === v && "on"], "aria-pressed": String(view === v),
        onclick: async () => { if (view === v) return; view = v; localStorage.setItem("lkView", v); if (v === "year" && !Y) await loadYear(year); paint(); } }, t)));
    const fmtD = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const paint = () => {
      const simple = simpleMode();
      const svg = window.Charts.render({
        style: state.style, lagnaSign: 0, bodies: Object.fromEntries(LK.planets.map(p => [p.name, p.house - 1])), meta: {},
        centerTitle: "Lal Kitab", ariaLabel: "Lal Kitab chart", onPlanet: n => explain("planet", n), onHouse: () => {},
      });
      const ag = LK.age, agP = P[ag.planet];
      const remList = (items) => items.length ? h("div", { class: "lk-rem" },
        h("div", { class: "small muted" }, "Optional traditional remedies. Pick one, if you like, and keep it up for 40 to 43 days."),
        h("ul", { lang: "en" }, items.map(r => h("li", null, r)))) : "";
      const TONE = { good: "supportive", watch: "challenging", neutral: "" }, TONE_TXT = { good: "helps", watch: "watch", neutral: "note" };
      const ruleEl = r => h("li", { class: "lk-rule" }, badge(TONE[r.tone], TONE_TXT[r.tone]), " ", h("span", { lang: "en" }, r.text),
        simple ? "" : [r.why ? h("div", { class: "small muted" }, "When: " + r.why + ".") : "",
          r.ages ? h("div", { class: "small muted" }, "Ages the book points to: " + r.ages.join(", ") + ".") : ""]);
      const planetEl = (p, D = LK) => {
        const given = D.aspects.filter(a => a.from === p.name), got = D.aspects.filter(a => a.to === p.name);
        return h("details", { class: "lk-planet" },
          h("summary", null, h("strong", null, `${p.name} in house ${p.house}`), " ", badge(STR_CLS[p.strength], simple ? p.strength : STATE_TXT[p.state]),
            p.asleep && !simple ? [" ", badge("", "asleep")] : ""),
          h("div", { class: "lk-body" },
            h("p", { class: "small muted" }, `House ${p.house} is about ${D.houses[p.house - 1].area}.`),
            p.note ? [h("p", null, h("strong", null, "Tends to help: "), p.note.good), h("p", null, h("strong", null, "Worth watching: "), p.note.watch)] : "",
            simple ? "" : h("ul", { class: "small lk-why" },
              h("li", null, `Lal Kitab sign: ${p.lk_sign}. House owner: ${p.house_lord} (${p.relation_to_lord === "own" ? "itself" : p.relation_to_lord}).`),
              h("li", null, `Condition: ${STATE_TXT[p.state]}${p.pucca && p.state !== "pucca" ? ", also a permanent house" : ""}.`),
              p.with.length ? h("li", null, `Shares the house with ${p.with.join(", ")}.`) : "",
              h("li", null, given.length ? `Looks at ${given.map(a => `${a.to} (house ${a.to_house}, ${a.pct}%)`).join(", ")}.` : "Looks at no other planet, so Lal Kitab calls it asleep unless it sits in a permanent house."),
              got.length ? h("li", null, `Looked at by ${got.map(a => `${a.from} (${a.pct}%)`).join(", ")}.`) : ""),
            p.rules.length ? h("div", { class: "lk-rules" }, h("strong", null, simple ? "More from the book" : `Book rules that apply (${p.rules.length})`),
              h("ul", null, (simple ? p.rules.filter(r => r.tone !== "neutral" || r.combo) : p.rules).map(ruleEl))) : "",
            p.signs && p.signs.length ? h("div", { class: "lk-signs" }, h("strong", null, "Early signs it may need care: "), p.signs.join(", ") + ".") : "",
            simple ? "" : h("ul", { class: "small lk-why" },
              h("li", null, `Stands for: ${p.relatives.join(", ")}.`),
              h("li", null, `Gives ${p.phal === "grahphal" ? "fixed results (grahphal) that are hard to change" : "changeable results (rashiphal) that respond to effort and remedies"}.`),
              p.exalt_blocked ? h("li", null, "Exalted, but an enemy sits opposite, so the book says the boost is held back.") : "",
              p.lone ? h("li", null, `Sits alone with nobody looking at it, which the book reads as ${p.lone}.`) : ""),
            remList([...((p.note && p.note.remedies) || []), ...p.rules.filter(r => r.remedy).map(r => r.remedy)])));
      };
      const sleepy = LK.houses.filter(x => x.asleep);
      onReadMode(slot, paint);
      const top = h("div", { class: "row lk-top" }, viewSeg());
      if (view === "year" && Y) { clear(slot).append(top, ...yearView(simple, planetEl, ruleEl, remList).filter(Boolean)); return; }
      clear(slot).append(
        top,
        h("div", { class: "grid two ch-grid", style: "margin-top:1rem" },
          h("div", null,
            card(null, h("div", { class: "chart-box" }, svg), h("p", { class: "small muted" },
              "House 1 is always Aries here and the signs run in order. Each planet keeps the house it has in your Rashi chart.")),
            card("This year of life", h("p", null, `You are in year ${ag.running_year} of your life. In Lal Kitab's 35-year cycle, ages ${ag.from_age} to ${ag.to_age} belong to ${ag.planet}. `,
                `Your ${ag.planet} sits in house ${agP.house}, so ${LK.houses[agP.house - 1].area} tends to come up more in these years.`),
              agP.note ? h("p", null, agP.note.good) : "",
              simple ? "" : h("p", { class: "small muted" }, `${ag.planet} is ${STATE_TXT[agP.state]} (${agP.strength}). Cycle year ${ag.cycle_year} of 35.`))),
          h("div", null,
            card("Chart patterns", LK.special.length ? LK.special.map(s => h("div", { class: "lk-item" }, h("strong", null, s.name), h("p", null, s.plain),
                simple ? "" : h("p", { class: "small muted" }, "Why: " + s.why.join(", ") + ".")))
              : h("p", null, "None of the special Lal Kitab chart types (religious, blind, half-blind, tender) apply.")),
            card(`Karmic debts (${LK.debts.length})`, LK.debts.length ? LK.debts.map(d => h("div", { class: "lk-item" }, h("strong", null, d.name), h("p", null, d.plain),
                simple ? "" : h("p", { class: "small muted" }, "Why: " + d.why.join(", ") + "."), h("p", { class: "small" }, "Optional remedy: " + d.remedy)))
              : h("p", null, "None of the usual debt (rin) patterns show up.")),
            LK.birth_planets && LK.birth_planets.day ? card("Your birth planets", h("p", null, LK.birth_planets.plain)) : "",
            LK.masnui.length ? card("Planets acting together", h("p", { class: "small" }, "When certain planets share a house, Lal Kitab says they behave like a third planet."),
              LK.masnui.map(m => h("div", { class: "lk-item" }, h("strong", null, `${m.by.join(" + ")} in house ${m.house} act like ${m.forms}`), h("p", null, m.plain)))) : "",
            LK.kayam.length ? card("Settled planets", LK.kayam.map(k => h("div", { class: "lk-item" }, h("strong", null, k.planet), h("p", null, k.plain),
              simple ? "" : h("p", { class: "small muted" }, "Why: " + k.why + ".")))) : "",
            LK.influences.length ? card("Planets lifting or pressing others", h("ul", null, LK.influences.map(x => h("li", null, badge(x.good ? "supportive" : "challenging", x.good ? "lifts" : "presses"), " ", x.plain)))) : "",
            LK.sacrificial.length ? card("Who carries the strain", h("p", { class: "small" }, "In Lal Kitab a planet under pressure can pass its trouble to another planet, so that planet's people and areas may need care."),
              h("ul", null, LK.sacrificial.map(x => h("li", null, x.plain, simple ? "" : h("span", { class: "muted small" }, ` (${x.why})`))))) : "",
            LK.religious.length ? card("Gentle planets", LK.religious.map(x => h("div", { class: "lk-item" }, h("strong", null, x.planet), h("p", null, x.plain),
              simple ? "" : h("p", { class: "small muted" }, "Why: " + x.why.join(", ") + ".")))) : "",
            card("Sleeping houses", sleepy.length ? [h("p", { class: "small" }, "A house with no planet and nobody looking at it is called asleep. Its area of life may need a nudge from you."),
                h("ul", null, sleepy.map(x => h("li", null, `House ${x.house} (${x.area})`, simple ? "" : h("span", { class: "muted" }, `, woken by ${x.waker}`))))]
              : h("p", null, "Every house has a planet in it or one looking at it.")))),
        card("Planets, the Lal Kitab way", h("div", { class: "lk-planets" }, LK.planets.map(p => planetEl(p)))),
        LK.gender_rules.length ? card(LK.gender === "female" ? "For a woman's chart" : "For a man's chart",
          h("p", { class: "small muted" }, "Lal Kitab reads some placements differently for women and men."), h("ul", null, LK.gender_rules.map(ruleEl)),
          remList(LK.gender_rules.filter(r => r.remedy).map(r => r.remedy))) : "",
        LK.gender ? "" : h("p", { class: "small muted" }, "Add a gender to this profile to see the book's rules that differ for women and men."),
        card("Ages that matter", h("p", { class: "small" }, "Lal Kitab says each planet wakes up around a certain age, and some years carry extra luck."),
          h("ul", null, LK.age_marks.filter(m => simple ? m.planet : true).map(m => h("li", { class: typeof m.age === "number" && Math.abs(m.age - ag.running_year) <= 2 ? "lk-now" : "" },
            h("strong", null, `Age ${m.age}: `), m.plain)))),
        card("Remedies for your chart", h("p", { class: "small" }, "All optional. Pick one or two that feel right, not all of them."),
          LK.remedies.weak.length ? [h("h3", null, "For planets under strain"), LK.remedies.weak.map(w => h("details", { class: "lk-planet" }, h("summary", null, w.planet), h("ul", null, w.items.map(i => h("li", null, i)))))] : "",
          simple ? "" : LK.remedies.houses.length ? [h("h3", null, "For the houses those planets sit in"), LK.remedies.houses.map(x => h("details", { class: "lk-planet" }, h("summary", null, `House ${x.house}`), h("ul", null, x.items.map(i => h("li", null, i)))))] : "",
          h("details", { class: "small" }, h("summary", null, "How to do remedies"), h("ul", null, LK.remedies.precautions.map(i => h("li", null, i))),
            simple || !LK.remedies.displacement ? "" : h("p", null, typeof LK.remedies.displacement === "string" ? LK.remedies.displacement : LK.remedies.displacement.summary || ""))),
        simple ? "" : card("Lal Kitab principles", h("ol", { class: "small" }, LK.principles.map(x => h("li", null, x)))),
        simple ? "" : card("Planet pairs", LK.pairs.length ? h("ul", null, LK.pairs.map(x => h("li", null,
            x.kind === "colliding" ? `${x.from} (house ${x.houses[0]}) and ${x.to} (house ${x.houses[1]}) collide. ${x.from} can make things harder for ${x.to}.`
              : x.kind === "exchange" ? `${x.from} (house ${x.houses[0]}) and ${x.to} (house ${x.houses[1]}) sit in each other's houses, so they act as friends.`
              : `${x.from} (house ${x.houses[0]}) and ${x.to} (house ${x.houses[1]}) support each other.`)))
            : h("p", null, "No colliding or supporting pairs."),
          h("details", { class: "small" }, h("summary", null, "Conventions used"), kv(Object.entries(LK.conventions)))));
    };
    const yearView = (simple, planetEl, ruleEl, remList) => {
      const max = LK.varsh.max, cur = LK.varsh.current;
      const label = h("div", { class: "lk-year-label", "aria-live": "polite" });
      const setLabel = (y, d) => { clear(label).append(h("strong", null, `Year ${y} of life`), d ? ` · age ${d.age_from} to ${d.age_to} · ${fmtD(d.from)} to ${fmtD(d.to)}` : ` · age ${y - 1} to ${y}`,
        ...(y === cur ? [" ", badge("supportive", "this year")] : [])); };
      setLabel(year, Y);
      const go = (y) => loadYear(y).then(() => { if (Y.year === y) paint(); });
      const slider = h("input", { type: "range", min: 1, max, step: 1, value: year, class: "lk-slider", "aria-label": "Year of life",
        oninput: e => setLabel(+e.target.value, years.get(+e.target.value)), onchange: e => go(+e.target.value) });
      const svg = window.Charts.render({
        style: state.style, lagnaSign: 0, bodies: Object.fromEntries(Y.moves.map(m => [m.name, m.house - 1])), meta: {},
        centerTitle: `Year ${Y.year}`, ariaLabel: `Lal Kitab annual chart for year ${Y.year}`, onPlanet: n => explain("planet", n), onHouse: () => {},
      });
      const moved = Y.moves.filter(m => m.house !== m.natal_house), YP = Object.fromEntries(Y.planets.map(p => [p.name, p]));
      const good = Y.rules.filter(r => r.tone === "good"), watch = Y.rules.filter(r => r.tone === "watch"), other = Y.rules.filter(r => r.tone === "neutral");
      const AP = YP[Y.age.planet];
      return [
        card(null, h("div", { class: "lk-year-bar" },
          h("button", { type: "button", class: "lk-step prev", disabled: year <= 1, onclick: () => go(year - 1) }, h("span", { class: "ts-step-l" }, "Previous year"), year > 1 ? `Year ${year - 1}` : "Start"),
          h("div", { class: "lk-year-mid" }, label, slider,
            h("div", { class: "lk-year-ends small muted" }, h("span", null, "1"), year !== cur ? h("button", { type: "button", class: "linklike", onclick: () => go(cur) }, "Back to this year") : "", h("span", null, String(max)))),
          h("button", { type: "button", class: "lk-step next", disabled: year >= max, onclick: () => go(year + 1) }, h("span", { class: "ts-step-l" }, "Next year"), year < max ? `Year ${year + 1}` : "End")),
          h("p", { class: "small muted" }, "Lal Kitab moves every planet to a new house each year by a fixed table (the Varshphal). Read the year on top of your birth chart, not instead of it.")),
        h("div", { class: "grid two ch-grid", style: "margin-top:1rem" },
          card(null, h("div", { class: "chart-box" }, svg), h("p", { class: "small muted" }, `Your planets as they sit in year ${Y.year}. Houses keep their fixed signs, house 1 is Aries.`)),
          h("div", null,
            card("The year's ruling planet", h("p", null, `${Y.age.planet} leads ages ${Y.age.from_age} to ${Y.age.to_age} in Lal Kitab's 35-year cycle. This year it sits in house ${AP.house} and looks `,
              badge(STR_CLS[AP.strength], AP.strength), ".")),
            card("Where your planets go this year", h("ul", null, Y.moves.map(m => h("li", null, h("strong", null, m.name), m.house === m.natal_house ? ` stays in house ${m.house}` : ` moves from house ${m.natal_house} to house ${m.house}`,
              simple ? ` (${Y.houses[m.house - 1].area})` : "", " ", badge(STR_CLS[YP[m.name].strength], YP[m.name].strength)))),
              moved.length === 9 ? "" : h("p", { class: "small muted" }, "Planets that stay put this year keep their birth-chart results.")))),
        card("What the book says about this year", Y.rules.length ? [
            good.length ? [h("h3", null, "Helping you"), h("ul", null, good.map(ruleEl))] : "",
            watch.length ? [h("h3", null, "Worth watching"), h("ul", null, watch.map(ruleEl))] : "",
            other.length && !simple ? [h("h3", null, "Notes"), h("ul", null, other.map(ruleEl))] : "",
            remList(Y.rules.filter(r => r.remedy).map(r => r.remedy))]
          : h("p", null, "None of the book's annual-chart rules are triggered this year. The planet notes below still apply.")),
        card("Planets this year", h("p", { class: "small muted" }, "The same Lal Kitab rules, read on this year's positions."),
          h("div", { class: "lk-planets" }, Y.planets.map(p => planetEl(p, Y)))),
        simple ? "" : card("How to read a year", h("ol", { class: "small" }, Y.principles.map(x => h("li", null, x))),
          h("details", { class: "small" }, h("summary", null, "About the table"), h("p", null,
            "Years 1 to 100 as printed in the original Lal Kitab. Checked against two separate transcriptions from different editions. They agree on all but 4 cells, and the table's own 12-year pattern settles those. Year 1 runs from birth to the first birthday."))),
      ];
    };
    if (view === "year") await loadYear(year);
    paint();
    return [
      h("h1", null, "Lal Kitab"),
      notice("info", h("strong", null, "A different school. "), "Lal Kitab has its own rules, so its reading can differ from the Parashari readings in Charts and River of Life. ",
        "Astrology is not proven science. Remedies are traditional, optional and low cost, and nothing here is a guarantee."),
      LK.reliable ? "" : notice("warn", "Lal Kitab depends on houses, so it needs a reliable birth time. Treat this page as a rough sketch."),
      slot,
    ];
  }

  async function lifePage() {
    if (!state.pid) return needProfile();
    const L = await api(`/api/profiles/${state.pid}/life`);
    const p = profile();
    const s = window.DOM.s;
    const G = window.Myth.byName;
    const YR = 365.25 * 864e5;
    const ms = d => Date.parse(d + "T00:00:00Z");
    const B = ms(L.birth), END = ms(L.end), NOW = ms(L.now);
    const ageAt = t => (t - B) / YR;
    const yr = d => d.slice(0, 4);
    const span = (a, b) => `${dmy(a)} → ${dmy(b)}`;
    const MD = L.mahadashas;
    const mdAt = t => MD.findIndex(m => ms(m.start) <= t && t < ms(m.end));
    const adAt = (i, t) => i < 0 ? -1 : MD[i].ads.findIndex(a => ms(a.start) <= t && t < ms(a.end));
    const curMd = Math.max(0, mdAt(NOW)), curAd = Math.max(0, adAt(curMd, NOW));
    const st = state.life && state.life.pid === state.pid ? state.life
      : (state.life = { pid: state.pid, zoom: "life", center: NOW, sel: { k: "ad", i: curMd, j: curAd }, area: "all" });

    const ZOOM = { life: null, decade: 10 * YR, year: 1 * YR };
    const win = () => {
      if (st.zoom === "life") return [B, END];
      const w = ZOOM[st.zoom];
      let a = Math.max(B, st.center - w / 2);
      a = Math.min(a, END - w);
      return [a, a + w];
    };
    const W = 1200, X0 = 118, X1 = 1186;
    const LANE = { axis: 26, md: [48, 124], ad: [138, 162], sat: [184, 214], jup: [234, 258], rah: [278, 302] };
    const BOT = LANE.rah[1] + 14, H = BOT + 28;

    const selRange = sel => {
      if (sel.k === "md") return [ms(MD[sel.i].start), ms(MD[sel.i].end)];
      if (sel.k === "ad") { const a = MD[sel.i].ads[sel.j]; return [ms(a.start), ms(a.end)]; }
      if (sel.k === "sat") { const w = L.saturn[sel.t][sel.i]; return [ms(w.start), ms(w.end)]; }
      const r = L[sel.planet].returns[sel.i]; return [ms(r.date), ms(r.date)];
    };
    // Every change point on the river, in date order: Mahadasha starts, antardasha starts, Saturn cycles, returns.
    const CAP = w => w[0].toUpperCase() + w.slice(1);
    const EV = [];
    MD.forEach((m, i) => {
      EV.push({ t: ms(m.start), r: 0, sel: { k: "md", i }, label: `${m.lord} Mahadasha` });
      m.ads.forEach((d, j) => { if (j) EV.push({ t: ms(d.start), r: 1, sel: { k: "ad", i, j }, label: `${m.lord}–${d.lord}` }); });
    });
    Object.entries({ sade_sati: "Sade Sati", ashtama: "Ashtama Shani", kantaka: "Kantaka Shani" }).forEach(([t, nm]) =>
      L.saturn[t].forEach((w, i) => EV.push({ t: ms(w.start), r: 2, sel: { k: "sat", t, i }, label: nm })));
    ["saturn", "jupiter", "rahu"].forEach(pl => L[pl].returns.forEach((x, i) => EV.push({ t: ms(x.date), r: 3, sel: { k: "ret", planet: pl, i }, label: `${CAP(pl)} return` })));
    EV.sort((x, y) => x.t - y.t || x.r - y.r);
    const sameSel = (x, y) => x.k === y.k && x.i === y.i && x.j === y.j && x.t === y.t && x.planet === y.planet;
    const neighbours = sel => {
      const k = EV.findIndex(e => sameSel(e.sel, sel));
      if (k >= 0) return [EV[k - 1], EV[k + 1]];
      const t = selRange(sel)[0];
      return [[...EV].reverse().find(e => e.t < t), EV.find(e => e.t > t)];
    };
    const selKey = sel => JSON.stringify({ ...sel, scroll: undefined, now: undefined });
    // keepBack: an overlap chip was clicked, so the period we came from stays in the overlap row for swapping back.
    const select = (sel, keepBack) => {
      if (!keepBack) st.ovBack = null;
      st.sel = sel; st.tokens = null;
      const [a, b] = selRange(sel);
      st.center = (a + b) / 2;
      st.jumpNow = !!sel.now;
      render();
      if (sel.scroll) detailSlot.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const act = (label, sel, cls = "") => ({ tabindex: 0, role: "button", "aria-label": label, class: ("lr-hit " + cls).trim(),
      onclick: () => select(sel), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(sel); } } });

    // ---- the river (SVG) ----
    function river() {
      const [a, b] = win();
      const x = t => X0 + (t - a) / (b - a) * (X1 - X0);
      const cx = t => Math.max(X0, Math.min(X1, x(t)));
      const inView = (t1, t2) => t2 > a && t1 < b;
      const kids = [];
      const uid = "lr" + st.pid;
      const grad = s("linearGradient", { id: uid + "-g", gradientUnits: "userSpaceOnUse", x1: X0, x2: X1, y1: 0, y2: 0 });
      MD.forEach(m => {
        const c = G[m.lord].color, s1 = (cx(ms(m.start)) - X0) / (X1 - X0), s2 = (cx(ms(m.end)) - X0) / (X1 - X0);
        grad.appendChild(s("stop", { offset: Math.min(1, s1 + 0.004), "stop-color": c }));
        grad.appendChild(s("stop", { offset: Math.max(0, s2 - 0.004), "stop-color": c }));
      });
      const clip = s("clipPath", { id: uid + "-c" }, s("rect", { x: X0, y: 0, width: X1 - X0, height: H }));
      kids.push(s("defs", null, grad, clip));

      // lane labels: drawn last and shifted by the scroll offset (pinLanes) so they stay on the left while the timeline scrolls
      const lanes = s("g", { class: "lr-lanes" });
      [["Mahadasha", LANE.md], ["Antardasha", LANE.ad], ["Saturn", LANE.sat], ["Jupiter", LANE.jup], ["Rahu–Ketu", LANE.rah]].forEach(([t, [y1, y2]]) =>
        lanes.append(s("rect", { x: 4, y: (y1 + y2) / 2 - 11, width: X0 - 14, height: 22, rx: 11, class: "lr-lane-pill" }),
          s("text", { x: (X0 - 10) / 2, y: (y1 + y2) / 2 + 4, "text-anchor": "middle", class: "lr-lane" }, t)));

      // axis ticks
      const ticks = [];
      if (st.zoom === "life") for (let ag = 0; ag <= L.years; ag += 10) ticks.push([B + ag * YR, `${ag}`, `${new Date(B + ag * YR).getUTCFullYear()}`]);
      else if (st.zoom === "decade") for (let y = new Date(a).getUTCFullYear() + 1; ms(`${y}-01-01`) < b; y++) ticks.push([ms(`${y}-01-01`), `${y}`, ""]);
      else { const d0 = new Date(a); for (let k = 1; k < 15; k++) { const t = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + k, 1); if (t >= b) break;
        const m = new Date(t).getUTCMonth(), mon = new Date(t).toLocaleString("en", { month: "short", timeZone: "UTC" });
        ticks.push([t, m === 0 || k === 1 ? `${mon} ${new Date(t).getUTCFullYear()}` : mon, ""]); } }
      const g = s("g", { "clip-path": `url(#${uid}-c)` });
      ticks.forEach(([t, l1, l2]) => {
        g.appendChild(s("line", { x1: x(t), x2: x(t), y1: LANE.axis + 6, y2: BOT, class: "lr-grid" }));
        g.appendChild(s("line", { x1: x(t), x2: x(t), y1: LANE.axis - 20, y2: LANE.axis + 6, class: "lr-grid-tick" }));
        if (st.zoom === "life") {
          g.appendChild(s("text", { x: x(t) + 5, y: LANE.axis - 7, class: "lr-tick yr" }, l2));
          g.appendChild(s("text", { x: x(t) + 5, y: LANE.axis + 6, class: "lr-tick age" }, `age ${l1}`));
        } else g.appendChild(s("text", { x: x(t) + 5, y: LANE.axis, class: ["lr-tick", st.zoom === "decade" ? "yr" : "mo"].join(" ") }, l1));
      });

      // selected band
      const [sa, sb] = selRange(st.sel);
      if (sb > sa) g.appendChild(s("rect", { x: x(sa), y: LANE.md[0] - 6, width: Math.max(2, x(sb) - x(sa)), height: BOT - LANE.md[0] + 6, class: "lr-selband", rx: 6 }));
      else g.appendChild(s("line", { x1: x(sa), x2: x(sa), y1: LANE.md[0] - 6, y2: BOT, class: "lr-selline" }));

      // the river: wavy band coloured by mahadasha
      const [y1, y2] = LANE.md, amp = 3.5, wl = 70, N = 120;
      const top = [], bot = [];
      for (let k = 0; k <= N; k++) { const px = X0 + (X1 - X0) * k / N, ph = (px + (a / YR) * 37) / wl * 2 * Math.PI;
        top.push(`${px.toFixed(1)},${(y1 + amp * Math.sin(ph)).toFixed(1)}`); bot.push(`${px.toFixed(1)},${(y2 + amp * Math.sin(ph + 1.3)).toFixed(1)}`); }
      g.appendChild(s("path", { d: `M${top.join(" L")} L${bot.reverse().join(" L")}Z`, fill: `url(#${uid}-g)`, class: "lr-river" }));
      g.appendChild(s("path", { d: `M${top.slice(0).join(" L")}`, class: "lr-shine" }));
      MD.forEach((m, i) => {
        const t1 = ms(m.start), t2 = ms(m.end);
        if (!inView(t1, t2)) return;
        const w = x(t2) - x(t1), mid = (cx(t1) + cx(t2)) / 2;
        const hit = s("rect", { x: x(t1), y: y1 - 4, width: w, height: y2 - y1 + 8, fill: "transparent",
          ...act(`${m.lord} Mahadasha ${m.start} to ${m.end}`, { k: "md", i }) });
        g.appendChild(hit);
        const vis = cx(t2) - cx(t1);
        if (vis > 34) g.appendChild(s("text", { x: mid, y: (y1 + y2) / 2 + (vis > 92 ? -2 : 6), class: "lr-md-g" }, G[m.lord].glyph + "\uFE0E"));
        if (vis > 92) g.appendChild(s("text", { x: mid, y: (y1 + y2) / 2 + 17, class: "lr-md-l" }, `${m.lord} · ${yr(m.start)}–${yr(m.end)}`));
        if (i > 0) g.appendChild(s("circle", { cx: x(t1), cy: (y1 + y2) / 2, r: 8, ...act(`Change to ${m.lord} Mahadasha on ${m.start}`, { k: "md", i }, "lr-ring") }));
      });

      // antardashas
      MD.forEach((m, i) => m.ads.forEach((d, j) => {
        const t1 = ms(d.start), t2 = ms(d.end);
        if (!inView(t1, t2)) return;
        const on = st.sel.k === "ad" && st.sel.i === i && st.sel.j === j;
        g.appendChild(s("rect", { x: x(t1) + 0.5, y: LANE.ad[0], width: Math.max(1, x(t2) - x(t1) - 1), height: LANE.ad[1] - LANE.ad[0], rx: 3,
          fill: G[d.lord].color, ...act(`${m.lord}–${d.lord} period ${d.start} to ${d.end}`, { k: "ad", i, j }, on ? "lr-ad on" : "lr-ad") }));
        const vis = cx(t2) - cx(t1);
        if (vis > 22) g.appendChild(s("text", { x: (cx(t1) + cx(t2)) / 2, y: LANE.ad[1] - 5, class: "lr-ad-l" }, vis > 70 ? d.lord : G[d.lord].glyph + "\uFE0E"));
      }));

      // Saturn cycles
      const [s1, s2] = LANE.sat;
      L.saturn.kantaka.forEach((w, i) => inView(ms(w.start), ms(w.end)) && g.appendChild(s("rect", { x: x(ms(w.start)), y: s1 + 6, width: x(ms(w.end)) - x(ms(w.start)), height: s2 - s1 - 12, rx: 4, ...act(`Kantaka Shani ${w.start} to ${w.end}`, { k: "sat", t: "kantaka", i }, "lr-kantaka") })));
      L.saturn.ashtama.forEach((w, i) => inView(ms(w.start), ms(w.end)) && g.appendChild(s("rect", { x: x(ms(w.start)), y: s1 + 3, width: x(ms(w.end)) - x(ms(w.start)), height: s2 - s1 - 6, rx: 4, ...act(`Ashtama Shani ${w.start} to ${w.end}`, { k: "sat", t: "ashtama", i }, "lr-ashtama") })));
      L.saturn.sade_sati.forEach((w, i) => {
        if (!inView(ms(w.start), ms(w.end))) return;
        const grp = s("g", act(`Sade Sati ${w.start} to ${w.end}`, { k: "sat", t: "sade_sati", i }));
        w.phases.forEach(ph => grp.appendChild(s("rect", { x: x(ms(ph.start)), y: s1, width: Math.max(1, x(ms(ph.end)) - x(ms(ph.start))), height: s2 - s1, class: "lr-sade " + ph.phase })));
        const vis = cx(ms(w.end)) - cx(ms(w.start));
        if (vis > 60) grp.appendChild(s("text", { x: (cx(ms(w.start)) + cx(ms(w.end))) / 2, y: (s1 + s2) / 2 + 4, class: "lr-sat-l" }, vis > 150 ? "Sade Sati · rising › peak › setting" : "Sade Sati"));
        g.appendChild(grp);
      });
      const mark = (shape, t, y, label, sel) => {
        if (t < a || t > b) return;
        const px = x(t), r = 7;
        const d = shape === "tri" ? `M${px},${y - r} L${px + r},${y + r * .8} L${px - r},${y + r * .8}Z`
          : shape === "dia" ? `M${px},${y - r} L${px + r},${y} L${px},${y + r} L${px - r},${y}Z` : null;
        g.appendChild(d ? s("path", { d, ...act(label, sel, "lr-mark " + shape) }) : s("circle", { cx: px, cy: y, r: r - 1.5, ...act(label, sel, "lr-mark dot") }));
      };
      L.saturn.returns.forEach((r, i) => mark("tri", ms(r.date), s1 - 2, `Saturn return ${r.date}`, { k: "ret", planet: "saturn", i }));
      L.jupiter.returns.forEach((r, i) => mark("dia", ms(r.date), (LANE.jup[0] + LANE.jup[1]) / 2, `Jupiter return ${r.date}`, { k: "ret", planet: "jupiter", i }));
      L.rahu.returns.forEach((r, i) => mark("dot", ms(r.date), (LANE.rah[0] + LANE.rah[1]) / 2, `Rahu return ${r.date}`, { k: "ret", planet: "rahu", i }));
      g.appendChild(s("line", { x1: X0, x2: X1, y1: (LANE.jup[0] + LANE.jup[1]) / 2, y2: (LANE.jup[0] + LANE.jup[1]) / 2, class: "lr-track" }));
      g.appendChild(s("line", { x1: X0, x2: X1, y1: (LANE.rah[0] + LANE.rah[1]) / 2, y2: (LANE.rah[0] + LANE.rah[1]) / 2, class: "lr-track" }));
      // tracks under the marks
      [...g.querySelectorAll(".lr-track")].forEach(t => g.insertBefore(t, g.firstChild));

      // you are here
      if (NOW >= a && NOW <= b) {
        const nx = x(NOW), half = 66;
        g.appendChild(s("line", { x1: nx, x2: nx, y1: LANE.md[0] - 10, y2: BOT + 6, class: "lr-now" }));
        const anchor = nx - half < X0 ? "start" : nx + half > X1 ? "end" : "middle";
        const lx = anchor === "start" ? Math.max(X0, nx - 8) : anchor === "end" ? Math.min(X1, nx + 8) : nx;
        g.appendChild(s("text", { x: lx, y: H - 6, class: "lr-now-l", "text-anchor": anchor }, `You are here · ${ageAt(NOW).toFixed(1)}`));
      }
      kids.push(g, lanes);
      return s("svg", { viewBox: `0 0 ${W} ${H}`, class: "lr-svg", role: "img", "aria-label": "River of Life timeline of dashas and slow-planet cycles" }, ...kids);
    }

    // ---- detail + areas ----
    const TRANSIT_NOTE = {
      sade_sati: "Sade Sati (Saturn passing the 12th, 1st and 2nd signs from the natal Moon) is traditionally read as a 7½-year phase of maturing, with more responsibility, restructuring and patience. Results depend strongly on natal Saturn and on the running dasha, and many people build lasting things in it.",
      ashtama: "Saturn 8th from the Moon (Ashtama Shani) is traditionally read as a phase that asks for a slower pace, care with commitments and steady routines. It is not a prediction of harm.",
      kantaka: "Saturn 4th from the Moon (Kantaka Shani) is traditionally linked with home, comfort and peace of mind needing steady attention.",
      saturn: "Saturn returning to its natal sign (≈29.5 years) is traditionally a review of commitments, structure and responsibility.",
      jupiter: "Jupiter returning to its natal sign (≈12 years) is traditionally a renewal of learning, faith, guidance and growth themes.",
      rahu: "Rahu returning to its natal sign (≈18.6 years) is traditionally a shift in ambitions, desires and direction.",
    };
    const SAT_NAME = { sade_sati: "Sade Sati", ashtama: "Ashtama Shani", kantaka: "Kantaka Shani" };
    const overlaps = (a, b) => {
      const out = [];
      const pt = b === a;
      for (const t of ["sade_sati", "ashtama", "kantaka"]) L.saturn[t].forEach((w, i) => {
        if (ms(w.start) <= (pt ? a : b) && ms(w.end) >= a) {
          let phase = "";
          if (t === "sade_sati") { const ph = w.phases.filter(x => ms(x.start) <= b && ms(x.end) >= a).map(x => x.phase); phase = ph.length ? ` (${ph.join(" › ")})` : ""; }
          out.push({ label: `${SAT_NAME[t]}${phase} ${yr(w.start)}–${yr(w.end)}`, sel: { k: "sat", t, i }, note: TRANSIT_NOTE[t] });
        }
      });
      for (const pl of ["saturn", "jupiter", "rahu"]) L[pl].returns.forEach((r, i) => {
        const t = ms(r.date);
        if (t >= a && t <= b && !pt) out.push({ label: `${pl[0].toUpperCase() + pl.slice(1)} return ${r.date.slice(0, 7)}`, sel: { k: "ret", planet: pl, i }, note: TRANSIT_NOTE[pl] });
      });
      return out;
    };

    function describe(sel) {
      const [a, b] = selRange(sel);
      const ages = b > a ? `age ${ageAt(a).toFixed(1)}–${ageAt(b).toFixed(1)}` : `age ${ageAt(a).toFixed(1)}`;
      let title, lead, mdI, adJ, teach = "dasha-1", kind;
      if (sel.k === "md") {
        const m = MD[sel.i], prev = MD[sel.i - 1];
        mdI = sel.i; adJ = null; kind = "Major change";
        title = prev ? `${prev.lord} → ${m.lord} Mahadasha` : `${m.lord} Mahadasha (running at birth)`;
        lead = (prev ? `The background period shifts from ${prev.lord} to ${m.lord}. ` : `You were born during ${m.lord} Mahadasha${m.partial ? ` (it began ${m.true_start}, before birth)` : ""}. `) +
          `For ${((b - a) / YR).toFixed(1)} years ${m.lord} colours the backdrop. Its ${m.ads.length} antardashas set the shorter chapters, starting with ${m.ads[0].lord}.`;
      } else if (sel.k === "ad") {
        const m = MD[sel.i], d = m.ads[sel.j];
        mdI = sel.i; adJ = sel.j; kind = "Minor change";
        title = `${m.lord} – ${d.lord} period`;
        lead = `Within ${m.lord} Mahadasha, the ${d.lord} antardasha runs for ${((b - a) / YR * 12).toFixed(0)} months. ` +
          (d.lord === m.lord ? `It is the Mahadasha lord's own sub-period, so ${m.lord}'s themes are at their most concentrated.` : `${d.lord} adds its own houses and significations on top of ${m.lord}'s backdrop.`);
      } else {
        mdI = mdAt(a); adJ = adAt(mdI, a); teach = "transits-1"; kind = sel.k === "sat" ? "Saturn cycle" : "Return";
        if (sel.k === "sat") { const w = L.saturn[sel.t][sel.i]; title = `${SAT_NAME[sel.t]} · ${yr(w.start)}–${yr(w.end)}`; lead = TRANSIT_NOTE[sel.t];
          if (sel.t === "sade_sati") lead += " Phases: " + w.phases.map(ph => `${ph.phase} ${yr(ph.start)}–${yr(ph.end)}`).join(", ") + ".";
        } else { const r = L[sel.planet].returns[sel.i]; const nm = sel.planet[0].toUpperCase() + sel.planet.slice(1);
          title = `${nm} return · ${r.date.slice(0, 7)}`; lead = TRANSIT_NOTE[sel.planet] + (r.reentries ? ` Retrograde motion brings it back into the sign ${r.reentries} more time(s) in this pass.` : ""); }
        if (mdI >= 0) lead += ` It falls in ${MD[mdI].lord} Mahadasha${adJ >= 0 ? `, ${MD[mdI].ads[adJ].lord} antardasha` : ""}.`;
      }
      return { title, lead, kind, ages, a, b, mdI, adJ, teach };
    }

    const R = L.readings.by_lord;
    const toneOrder = { supported: 0, mixed: 1, effort: 2, background: 3 };
    const and = xs => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
    function synthesis(md, ad) {
      const rm = R[md], act = rm.filter(r => r.tone !== "background").sort((x, y) => toneOrder[x.tone] - toneOrder[y.tone]);
      const name = id => L.areas.find(a => a.id === id).title.split(" ")[0].replace("&", "").toLowerCase();
      let t = act.length ? `${md} activates ${and(act.map(r => name(r.area)))} in this chart` : `${md} has no direct links to the six life areas, so transits and sub-periods matter more`;
      const bg = rm.filter(r => r.tone === "background").map(r => name(r.area));
      if (act.length && bg.length) t += `, while ${and(bg)} ${bg.length === 1 ? "sits" : "sit"} more in the background`;
      t += ".";
      if (ad && ad !== md) {
        const ra = R[ad].filter(r => r.tone !== "background").map(r => name(r.area));
        t += ra.length ? ` The ${ad} sub-period brings ${and(ra)} forward.` : ` The ${ad} sub-period has few direct links, so it is a quieter chapter.`;
      }
      return t;
    }

    const detailSlot = h("div"), focusSlot = h("div"), chartsSlot = h("div"), readSlot = h("div"), areaSlot = h("div"), riverSlot = h("div", { class: "lr-scroll" }), zoomSlot = h("div", { class: "lr-zoom" });

    function pinLanes() {
      const svg = riverSlot.querySelector(".lr-svg"), lanes = svg && svg.querySelector(".lr-lanes");
      if (!lanes) return;
      const k = W / (svg.getBoundingClientRect().width || 1200);
      const off = riverSlot.scrollLeft * k, clip = svg.querySelector("clipPath rect");
      lanes.setAttribute("transform", `translate(${off} 0)`);
      // the timeline is clipped at the label column, so it never slides under the (transparent) labels
      if (clip) clip.setAttribute("x", X0 + off);
      lanes.classList.toggle("pinned", riverSlot.scrollLeft > 4);
    }
    riverSlot.addEventListener("scroll", pinLanes, { passive: true });

    function render() {
      const keep = riverSlot.scrollLeft;
      clear(riverSlot).appendChild(river());
      requestAnimationFrame(() => {
        if (riverSlot.scrollWidth > riverSlot.clientWidth) {
          const now = riverSlot.querySelector(".lr-now");
          if (now && (st.jumpNow || !keep)) {
            // centre "you are here" in the part of the strip not covered by the frozen lane labels
            const svg = riverSlot.querySelector(".lr-svg"), k = svg.getBoundingClientRect().width / W;
            const r = now.getBoundingClientRect(), box = riverSlot.getBoundingClientRect(), labels = X0 * k;
            riverSlot.scrollLeft += r.left - box.left - (labels + (riverSlot.clientWidth - labels) / 2);
          } else riverSlot.scrollLeft = keep;
          st.jumpNow = false;
        }
        pinLanes();
      });
      const [a, b] = win();
      const life = st.zoom === "life", yA = new Date(a).getUTCFullYear(), yB = new Date(b).getUTCFullYear();
      const nowIn = st.sel.k === "ad" && st.sel.i === curMd && st.sel.j === curAd;
      const pan = d => { st.center += d * ZOOM[st.zoom] / 2; render(); };
      clear(zoomSlot).append(
        h("div", { class: "lr-seg", role: "group", "aria-label": "Zoom" },
          ...[["life", "Whole life", "100 yrs"], ["decade", "Decade", "10 yrs"], ["year", "Year", "1 yr"]].map(([k, t, sub]) =>
            h("button", { class: ["lr-seg-b", st.zoom === k ? "on" : ""], "aria-pressed": st.zoom === k ? "true" : "false",
              onclick: () => { st.zoom = k; render(); } }, h("b", null, t), h("small", null, sub)))),
        h("div", { class: ["lr-panbox", life ? "off" : ""], role: "group", "aria-label": "Move along the timeline" },
          h("button", { class: "lr-pb", "aria-label": "Earlier", title: "Earlier", disabled: life || a <= B, onclick: () => pan(-1) }, "‹"),
          h("span", { class: "lr-win" }, h("b", null, `${yA} – ${yB}`), h("small", null, `age ${Math.max(0, ageAt(a)).toFixed(0)} – ${ageAt(b).toFixed(0)}`)),
          h("button", { class: "lr-pb", "aria-label": "Later", title: "Later", disabled: life || b >= END, onclick: () => pan(1) }, "›")),
        h("button", { class: ["lr-now-b", nowIn ? "here" : ""], title: "Jump to the period running today",
          onclick: () => select({ k: "ad", i: curMd, j: curAd, now: true }) }, h("span", { class: "lr-now-dot", "aria-hidden": "true" }), nowIn ? "Today" : "Back to today"));

      const D = describe(st.sel);
      const isoD = t => new Date(t).toISOString().slice(0, 10);
      const rA = isoD(Math.max(B, D.a)), rB = isoD(Math.max(D.b, D.a + 864e5) - 864e5);
      // The reading follows the chosen period: today if the period includes today, otherwise its start.
      const live = D.a <= NOW && NOW < Math.max(D.b, D.a + 1);
      const rd = live ? isoD(NOW) : rA;
      st.theme = st.theme || LR_THEME[st.area] || "career";
      st.ref = L.lagna_reliable ? (st.ref || "lagna") : "moon";
      const toWb = () => readSlot.scrollIntoView({ behavior: "smooth", block: "start" });
      const md = D.mdI >= 0 ? MD[D.mdI] : null, ad = md && D.adJ !== null && D.adJ >= 0 ? md.ads[D.adJ] : null;
      const curKey = selKey(st.sel);
      if (st.ovBack && selKey(st.ovBack.sel) === curKey) st.ovBack = null;
      const ovRaw = overlaps(D.a, D.b);
      const back = st.ovBack && (ovRaw.find(o => selKey(o.sel) === selKey(st.ovBack.sel)) || st.ovBack);
      const ov = [...(back ? [back] : []), ...ovRaw]
        .filter((o, i, arr) => selKey(o.sel) !== curKey && arr.findIndex(x => selKey(x.sel) === selKey(o.sel)) === i);
      const swapTo = o => { st.ovBack = { sel: { ...st.sel, scroll: false }, label: D.title }; select({ ...o.sel, scroll: false }, true); };
      // Resolved per-area signals from the engine (chart state -> natal promise -> dasha AND transit timing).
      st.deep = st.deep || {};
      const sk = md ? `s|${md.lord}|${ad ? ad.lord : ""}|${rd}` : null;
      const synOf = () => (sk && st.deep && st.deep[sk]) || null;
      const syn = md ? (synOf() ? synOf().summary : synthesis(md.lord, ad ? ad.lord : null)) : "";
      const synP = h("p", null, syn), synList = h("div", { class: "lr-syn" });
      const fillSyn = S => {
        if (!S) return;
        const simple = simpleMode();
        synP.textContent = simple && S.simple_summary ? S.simple_summary : S.summary;
        const order = { "in focus": 0, building: 1, stirring: 2, quiet: 3 };
        const li = (xs, cls) => xs.map(x => h("li", { class: cls }, x.text, h("span", { class: "lr-w" }, x.w >= 1.5 ? "strong" : x.w >= 1 ? "moderate" : "minor")));
        // Simple mode: the top three reasons each way, in everyday words, without weights.
        const sli = (xs, cls) => xs.filter(x => x.plain).slice(0, 3).map(x => h("li", { class: cls }, x.plain));
        onReadMode(synList, () => fillSyn(S));
        if (simple) {
          clear(synList).append(...[...S.areas].sort((x, y) => order[x.state] - order[y.state]).map(a => h("details", { class: ["lr-sa", a.state.replace(" ", "-")] },
            h("summary", null, h("b", null, a.title), h("span", { class: "lr-st" }, STATE_PLAIN[a.state]), a.tone !== "background" ? h("span", { class: ["lr-tn", a.tone] }, TONE_PLAIN[a.tone]) : "",
              h("span", { class: "lr-pr" }, PROMISE_PLAIN[a.promise.signal])),
            h("p", null, a.simple || a.text),
            h("div", { class: "lr-sa-cols" },
              h("div", null, h("h4", null, "Working for you"), a.promise.plus.length ? h("ul", null, sli(a.promise.plus, "plus")) : h("p", { class: "muted small" }, "Nothing stands out.")),
              h("div", null, h("h4", null, "Worth watching"), a.promise.minus.length ? h("ul", null, sli(a.promise.minus, "minus")) : h("p", { class: "muted small" }, "Nothing stands out."))),
            a.note ? h("p", { class: "small muted" }, a.note) : "")),
            h("p", { class: "small muted" }, "These are traditional readings to reflect on, not certainties. Switch to Detailed at the top of the page to see the exact chart factors behind each line."));
          return;
        }
        clear(synList).append(...[...S.areas].sort((x, y) => order[x.state] - order[y.state]).map(a => h("details", { class: ["lr-sa", a.state.replace(" ", "-")] },
          h("summary", null, h("b", null, a.title), h("span", { class: "lr-st" }, a.state), a.tone !== "background" ? h("span", { class: ["lr-tn", a.tone] }, { supported: "well supported", mixed: "mixed", effort: "asks effort" }[a.tone]) : "",
            h("span", { class: "lr-pr" }, "Natal: ", a.promise.signal)),
          h("p", null, a.text),
          h("div", { class: "lr-sa-cols" },
            h("div", null, h("h4", null, "Supports"), a.promise.plus.length ? h("ul", null, li(a.promise.plus, "plus")) : h("p", { class: "muted small" }, "None found.")),
            h("div", null, h("h4", null, "Holds back"), a.promise.minus.length ? h("ul", null, li(a.promise.minus, "minus")) : h("p", { class: "muted small" }, "None found."))),
          h("p", { class: "small muted" }, a.dasha.map(d => `${d.level === "md" ? "Mahadasha" : "Antardasha"} ${d.lord} (${d.role}, ${d.strength}): ${d.via.length ? d.via.join(", ") : "no link"}`).join(" · ")),
          a.note ? h("p", { class: "small muted" }, a.note) : "")),
          h("details", { class: "lr-sa method" }, h("summary", null, h("b", null, "How this is worked out")), h("ol", null, S.method.map(m => h("li", null, m.replace(/^\d\. /, ""))))));
      };
      const synPr = !sk ? Promise.resolve(null) : st.deep[sk] ? Promise.resolve(st.deep[sk])
        : api(`/api/profiles/${state.pid}/synthesis?md=${md.lord}&ad=${ad ? ad.lord : md.lord}&date=${rd}`).then(r => (st.deep[sk] = r)).catch(() => null);
      synPr.then(S => { if (selKey(st.sel) === curKey) fillSyn(S); });
      const journal = () => {
        state.journalDraft = { title: `River of Life: ${D.title}`,
          prediction: [D.lead, synOf() ? synOf().summary : syn, ...(synOf() ? synOf().areas.filter(a => a.state === "in focus" || a.state === "building").map(a => `${a.title}: ${a.text}`) : []), ...ov.map(o => o.label)].join("\n"), source: "app-rules",
          basis: md ? [md.lord, ad && ad.lord].filter(Boolean).flatMap(l => R[l].filter(r => r.tone !== "background").flatMap(r => r.facts)).filter((v, i, arr) => arr.indexOf(v) === i).join("\n") : "",
          window_start: new Date(D.a).toISOString().slice(0, 10), window_end: D.b > D.a ? new Date(D.b).toISOString().slice(0, 10) : "" };
        location.hash = "#/journal";
      };
      const [pv, nx] = neighbours(st.sel);
      const mon = e => new Date(e.t).toISOString().slice(0, 7);
      const step = (e, dir) => h("button", { class: ["lr-step", dir], disabled: !e,
        "aria-label": e ? `${dir === "prev" ? "Previous" : "Next"} change: ${e.label}, ${mon(e)}` : "No more changes",
        onclick: () => e && select(e.sel) },
        dir === "prev" ? h("span", { class: "lr-step-arrow", "aria-hidden": "true" }, "◀") : null,
        h("span", { class: "lr-step-txt" }, h("small", null, dir === "prev" ? "Previous" : "Next", h("span", { class: "lr-step-w" }, " change")),
          h("b", null, e ? e.label : "-"), h("em", null, e ? `${new Date(e.t).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" })} · age ${ageAt(e.t).toFixed(1)}` : "")),
        dir === "next" ? h("span", { class: "lr-step-arrow", "aria-hidden": "true" }, "▶") : null);
      clear(detailSlot).appendChild(h("section", { class: "lr-detail" },
        h("nav", { class: "lr-steps", "aria-label": "Step through changes" }, step(pv, "prev"),
          h("div", { class: ["lr-cur", D.a <= NOW && NOW < Math.max(D.b, D.a + 1) ? "is-now" : ""], "aria-live": "polite" },
            h("div", { class: "lr-d-orbs" }, md ? window.Myth.orb(md.lord, true) : "", ad && ad.lord !== md.lord ? window.Myth.orb(ad.lord) : ""),
            h("div", { class: "lr-cur-txt" },
              h("small", null, D.kind, D.a <= NOW && NOW < Math.max(D.b, D.a + 1) ? " · includes today" : ""),
              h("h2", null, D.title),
              h("em", null, D.b > D.a ? span(new Date(D.a).toISOString().slice(0, 10), new Date(D.b).toISOString().slice(0, 10)) : dmy(new Date(D.a).toISOString().slice(0, 10)), " · ", D.ages),
              ov.length ? h("div", { class: "lr-ov" }, h("span", null, "Overlaps"),
                ov.map(o => h("button", { class: "chip", onclick: () => swapTo(o) }, o.label))) : "")),
          step(nx, "next")),
        h("div", { class: "lr-notes" },
          h("div", { class: "lr-note timing" },
            h("span", { class: "lr-note-ico", "aria-hidden": "true" }, "⏳"),
            h("div", null, h("div", { class: "lr-note-l" }, "The timing", tip("Worked out from your birth data with the Vimshottari dasha system. These dates are calculated, not interpreted.")),
              h("p", null, D.lead))),
          syn ? h("div", { class: "lr-note reading" },
            h("span", { class: "lr-note-ico", "aria-hidden": "true" }, "✦"),
            h("div", null, h("div", { class: "lr-note-l" }, "What it suggests", tip("An interpretation that combines the period lords with how each life area is placed in your chart. Treat it as a lens for reflection, not a certainty.")),
              synP)) : null),
        md ? synList : null,
        h("div", { class: "row lr-d-act" },
          h("button", { class: "primary", onclick: journal }, "✍︎ Record in journal"),
          h("a", { class: "btn", href: `#/learn/lesson/${D.teach}` }, "Teach me this"),
          h("button", { onclick: toWb }, "Charts & full reading ↓"))));

      const show = L.areas.filter(x => st.area === "all" || st.area === x.id);

      // Reading workbench: everything the old Predictions page offered, scoped to the selected change.
      // Facts come from the engine (chart, rules.interpret, rules.timeline); nothing here is AI-generated.
      st.deep = st.deep || {};
      const months = Math.max(1, Math.min(240, Math.ceil((Math.max(D.b, D.a + 864e5) - Math.max(B, D.a)) / (30.44 * 864e5))));
      const q = `theme=${st.theme}&ref=${st.ref}`;
      const kI = `i|${q}|${rd}`, kT = `t|${q}|${rA}|${months}`;
      const tok = (st.chartTok = (st.chartTok || 0) + 1);
      Promise.all([getChart(rd),
        st.deep[kI] || api(`/api/profiles/${state.pid}/interpret?${q}&date=${rd}`).then(r => (st.deep[kI] = r)),
        st.deep[kT] || api(`/api/profiles/${state.pid}/timeline?${q}&date=${rA}&months=${months}&pd=1`).then(r => (st.deep[kT] = r)), synPr])
      .then(([data, r, tl, S]) => {
        // The resolved synthesis for the focus area leads; the rule-by-rule notes stay available underneath.
        const sa = S && S.areas.find(x => x.id === focusArea);
        const combText = sa ? [sa.text] : r.combined.text;
        if (tok !== st.chartTok) return;
        const C = data.chart;
        const lords = ["md", "ad", "pd"].filter(k => r.period[k]).map(k => r.period[k].lord);
        const lordHL = { houses: new Set(), planets: new Set(lords) };
        const vopts = [r.varga, "D9", (LR_VARGA[st.area] || [])[0]].filter((k, i, a) => k && a.indexOf(k) === i && C.charts[k]);
        if (!vopts.includes(st.chart2)) st.chart2 = vopts[0];
        const left = st.ref === "moon" ? "MOON" : "D1";
        const d1Slot = h("figure"), vSlot = h("figure");
        const vInfo = k => C.vargas[k] || { name: k, area: "" };
        const draw = () => {
          const t = st.tokens || [];
          const hx = t.length ? tokensToHighlight(t, C, st.ref) : lordHL;
          clear(d1Slot).append(chartWidget(data, { view: left, highlight: hx, transits: true, noLegend: true }),
            h("figcaption", { class: "small muted" }, `${left === "D1" ? "Rashi D1" : "Moon chart"} + transits ${live ? "today" : "at period start"}`,
              tip(`Transits as of ${dmy(rd)}. Degrees within sign · ᴿ retrograde · ᶜ combust · t· = transit. Tap a planet or house to learn more.`)));
          const vh = { houses: new Set(), planets: new Set() };
          if (st.chart2 === r.varga) t.forEach(x => { const [k, v] = x.split(":"); if (k === "vplanet") vh.planets.add(v); if (k === "vhouse") vh.houses.add(+v); });
          clear(vSlot).append(chartWidget(data, { view: st.chart2, highlight: vh.planets.size || vh.houses.size ? vh : lordHL, noLegend: true }),
            h("figcaption", { class: "small muted" }, `${st.chart2} ${vInfo(st.chart2).name.split(" (")[0]}`,
              tip(`${vInfo(st.chart2).area}. Natal divisional chart with the period lords highlighted. Tap a planet or sign to learn more.`)));
        };
        draw();
        const pick = (el, f) => {
          readSlot.querySelectorAll(".lr-f.on").forEach(e => e.classList.remove("on"));
          const same = st.tokens === f.highlight; st.tokens = same ? null : f.highlight;
          if (!same) el.classList.add("on");
          draw();
          const g = readSlot.querySelector(".lr-charts-grid");
          if (g && g.getBoundingClientRect().bottom < 80) g.scrollIntoView({ behavior: "smooth", block: "start" });
        };
        const factorRow = f => { const el = h("li", { class: "lr-f", tabindex: 0, role: "button", title: "Show on the charts" },
          badge(f.kind), f.polarity && f.polarity !== "neutral" ? badge(f.polarity) : "", f.convention ? badge("", f.convention) : "",
          " ", f.text, f.basis ? h("span", { class: "lr-f-basis" }, f.basis) : "");
          el.addEventListener("click", () => pick(el, f));
          el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(el, f); } });
          return el; };
        const layer = (title, list, open, empty) => h("details", { class: "lr-layer", open },
          h("summary", null, `${title} (${list.length})`), list.length ? h("ul", null, list.map(factorRow)) : h("p", { class: "small muted" }, empty || "None."));
        const lvl = { md: "Mahadasha", ad: "Antardasha", pd: "Pratyantar" };
        const inRow = x => live && x.start <= rd && (!x.end || rd < x.end);
        const inWin = tl.rows.filter(x => x.start <= rB && (!x.end || x.end > rA));
        // With a focus area chosen, show only events tagged with that area, so the filter and the tags always agree.
        const focused = st.area !== "all";
        const rows = focused && !st.allEv ? inWin.filter(x => (x.themes || []).includes(r.title)) : inWin;
        const save = () => {
          state.journalDraft = { title: `${r.title} (as of ${r.as_of})`, prediction: combText.join("\n"), source: "app-rules",
            basis: [...r.dasha, ...r.transit].filter(f => f.kind === "fact").map(f => f.text).join("\n"), window_start: rA, window_end: rB };
          location.hash = "#/journal";
        };
        // Rule-based reasoning for one timeline row (interpret/insight.js): calculated positions + named traditional rules.
        const TONE = { supportive: "Mostly supportive", challenging: "More challenging", mixed: "Mixed", neutral: "Few strong signals", "lean-supportive": "Leans supportive", "lean-challenging": "Leans challenging" };
        const whyBox = x => {
          const I = x.insight, mk = { supportive: "↑", challenging: "↓", mixed: "↕", neutral: "•" };
          const wt = w => w == null ? "" : h("span", { class: "lr-w", title: "Traditional weight of this factor" }, w >= 1.5 ? "strong" : w >= 1 ? "moderate" : "minor");
          const li = (pol, t, w) => h("li", { class: `p-${pol}` }, h("i", { "aria-hidden": "true" }, mk[pol]), t, wt(w));
          const sec = (title, items, empty) => h("div", { class: "lr-why-sec" }, h("h4", null, title),
            items.length ? h("ul", null, items) : h("p", { class: "small muted" }, empty));
          const isT = x.type === "transit";
          return h("details", { class: "lr-why" },
            h("summary", null, `Why · ${I.plus.length} supporting · ${I.minus.length} challenging`),
            sec(isT ? "This transit" : `${x.lord} as period lord`, [...I.plus.map((t, i) => li("supportive", t, I.pw?.[i])), ...I.minus.map((t, i) => li("challenging", t, I.mw?.[i]))],
              "No strong dignity, placement or lordship factors either way."),
            isT ? (I.natal.length ? sec("Natal planets touched", [h("li", { class: "p-neutral" }, h("i", null, "•"), `${x.lord} ${I.natal.join(", ")}.`)]) : "")
              : I.pairs.length ? sec("How the period lords combine", I.pairs.map(p => li(p.polarity, p.text))) : "",
            sec(h("span", null, "Double transit", tip(I.rule_dt)), I.double.map(d => li("supportive", d.text)),
              isT ? "This move does not complete a Jupiter–Saturn double transit." : "Jupiter and Saturn do not jointly reach this lord's houses during this period."),
            sec(isT ? "Link to your running dasha" : "Transits during this period", I.overlap.map(o => li(o.planet == null ? "neutral" : o.reinforce ? "supportive" : "mixed", o.text)), "-"),
            h("p", { class: "small muted lr-why-note" }, "Calculated positions read with traditional Parashari rules. These describe tendencies to watch, not certain events."));
        };
        const buildShifts = () => {
          const t0 = ms(rA), t1 = ms(rB) + 864e5, span = t1 - t0;
          const pct = d => Math.max(0, Math.min(100, ((d == null ? t1 : ms(d)) - t0) / span * 100));
          const simple = simpleMode();
          const kindOf = x => simple ? (x.type === "transit" ? "Planet move" : x.type === "dasha" ? "Chapter" : "Short phase")
            : x.type === "transit" ? "Transit" : x.type === "dasha" ? "Antardasha" : "Pratyantar";
          const pl = x => simple && x.insight && x.insight.plain;
          const yrs = [], ys = Math.max(1, Math.ceil(span / (365.25 * 864e5) / 10));
          for (let y = new Date(t0).getUTCFullYear() + 1; Date.UTC(y, 0, 1) < t1; y++)
            if (y % ys === 0 && pct(y + "-01-01") > 7 && pct(y + "-01-01") < 93) yrs.push(y);
          const lanes = [["Antardasha", rows.filter(x => x.type === "dasha")], ["Pratyantar", rows.filter(x => x.type === "sub-period")],
            ...["Saturn", "Jupiter", "Rahu"].map(pl => [pl, rows.filter(x => x.type === "transit" && x.lord === pl)])].filter(([, l]) => l.length);
          const signOf = x => x.title.split(" (")[0].replace(/^\w+ enters /, "");
          const seg = x => h("button", { class: ["lr-sh-seg", `t-${x.type}`, x.type === "transit" ? `sg-${signOf(x)}` : /^[A-Z][a-z]+$/.test(x.lord || "") ? `pl-${x.lord}` : "", inRow(x) ? "on" : ""],
            style: `left:${pct(x.start)}%;width:${Math.max(.8, pct(x.end) - pct(x.start))}%`,
            title: `${x.title} · ${dmy(x.start)}${x.end ? " → " + dmy(x.end) : ""}`, onclick: () => {
              const el = chartsSlot.querySelector(`[data-ev="${rows.indexOf(x)}"]`);
              if (el) { el.scrollIntoView({ behavior: "smooth", block: "nearest" }); el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); } } },
            x.type === "transit" ? signOf(x) : x.lord);
          const mark = (d, cls, label) => d >= rA && d <= rB ? h("span", { class: ["lr-sh-mark", cls], style: `left:${pct(d)}%` }, h("i", null, label)) : "";
          const today = isoD(NOW);
          const evRow = (x, i) => {
            const now = inRow(x), past = x.end && x.end <= isoD(NOW) && !now;
            return h("li", { class: ["lr-ev", `t-${x.type}`, now ? "now" : "", past ? "past" : ""], "data-ev": String(i) },
              h("div", { class: "lr-ev-when" }, h("b", null, dmy(x.start < rA ? rA : x.start)), h("span", null, x.end ? `→ ${dmy(x.end)}` : "onward")),
              h("div", { class: "lr-ev-body" },
                h("div", { class: "lr-ev-title" }, h("span", { class: "lr-ev-kind" }, kindOf(x)),
                  h("b", null, x.type === "transit" ? x.title : x.title.replace(/ period$/, "")), now ? h("span", { class: "lr-sh-now" }, "Now") : ""),
                x.insight ? h("p", { class: "lr-ev-head" }, h("span", { class: ["lr-ev-tone", `t-${x.insight.tone}`] }, TONE[x.insight.tone]), pl(x) ? pl(x).head : x.insight.headline) : "",
                pl(x) ? h("p", { class: "lr-ev-basis" }, pl(x).why, pl(x).varga ? ` ${pl(x).varga}` : "")
                  : h("p", { class: "lr-ev-basis" }, x.basis, x.varga ? h("span", { class: "lr-ev-varga" }, ` · ${x.varga}`) : ""),
                h("div", { class: "lr-sh-themes" }, x.themes.map(t => h("span", { class: t === r.title ? "on" : "", title: t }, areaName(t, true)))),
                x.insight && !simple ? whyBox(x) : ""),
              UPAYA[x.lord] ? h("div", { class: "lr-ev-do" },
                h("span", { class: "lr-ev-kind" }, "What you can do", tip(UPAYA_NOTE)),
                h("p", { class: "lr-ev-do-lead" }, (x.insight && UPAYA_LEAD[x.insight.tone]) || "Optional practices", ` · ${x.lord}`),
                h("ul", null, UPAYA[x.lord].map((t, k) => h("li", null, h("i", { "aria-hidden": "true" }, ["🙏", "🍃", "🤲"][k]), t)))) : "");
          };
          const nD = rows.filter(x => x.type !== "transit").length;
          return h("section", { class: "lr-sh" },
            h("div", { class: "lr-sh-head" },
              h("div", null, h("h3", null, "Key events", tip("Dates are calculated: Vimshottari sub-periods and Saturn, Jupiter and Rahu/Ketu sign changes. Themes are traditional house associations. Tap a bar to find its event.")),
                focused ? "" : h("p", { class: "small muted" }, `${rows.length} change${rows.length === 1 ? "" : "s"}`, tip(`${nD} dasha · ${rows.length - nD} transit`),
                  months >= 240 && D.b - D.a > 240 * 30.44 * 864e5 ? " · first 20 years shown" : ""))),
            "",
            rows.length ? h("div", { class: "lr-sh-lanes" },
              h("div", { class: "lr-sh-axis" }, h("span", null, dmy(rA)), yrs.map(y => h("b", { style: `left:${pct(y + "-01-01")}%` }, String(y))), h("span", null, dmy(rB))),
              lanes.map(([name, l]) => h("div", { class: "lr-sh-lane" }, h("span", { class: "lr-sh-ln" }, name), h("div", { class: "lr-sh-track" }, l.map(seg)))),
              h("div", { class: "lr-sh-marks" }, mark(today, "today", "Today"))) : "",
            h("div", { class: "lr-ev-focus" }, h("div", { class: "lr-ev-focus-top" }, focusChips(), refChips()), focused ? h("div", { class: "lr-ev-filter" },
              h("span", { class: "small muted" }, st.allEv ? `All ${inWin.length} events` : `${rows.length} of ${inWin.length} events relevant to ${areaName(r.title)}`,
                tip(`Shows events tagged ${areaName(r.title)}: a dasha whose lord rules or sits in the ${areaName(r.title)} houses or is its significator, or a transit that moves through or aspects those houses.`)),
              chip(st.allEv ? "Only relevant" : "Show all", false, () => { st.allEv = !st.allEv; render(); })) : ""),
            rows.length ? h("ol", { class: "lr-ev-list" }, rows.map(evRow))
              : h("p", { class: "muted" }, focused && inWin.length ? `None of the ${inWin.length} changes in this window touch ${areaName(r.title)} directly.` : "No dasha or slow-planet changes in this window."),
            "");
        };
        clear(chartsSlot).append(h("section", { class: "card lr-wb lr-evp" },
          h("div", { class: "lr-charts-head" },
            h("div", null, h("h2", null, "Events in this period"), h("p", { class: "small muted lr-wb-span" }, `${dmy(rA)} → ${dmy(rB)}`,
              tip(`The period selected on the river. Dasha cards show what runs ${live ? "today" : "at its start"}. Key events cover the whole window.`)))),
          h("div", { class: "lr-wb-period" },
            ["md", "ad", "pd"].filter(k => r.period[k]).map(k => h("span", { class: "lr-wb-pl" }, h("small", null, lvl[k]), h("b", null, r.period[k].lord),
              h("em", null, `${dmy(r.period[k].start)} → ${dmy(r.period[k].end)}`))))));
        clear(readSlot).append(h("section", { class: "card lr-wb" },
          h("div", { class: "lr-charts-head" }, h("div", null, h("h2", null, "Charts & reading", tip(`${areaName(r.title)} · ${D.title} · houses from ${st.ref === "moon" ? "Moon" : "Lagna"}`)))),
          h("div", { class: "row lr-wb-vopts" }, h("span", { class: "small muted" }, "Divisional chart", tip("★ = the chart traditionally used for this theme. Tap any factor in the reading to light it up on the charts. Tap again to return to the period lords.")),
            vopts.map(k => chip(`${k} ${vInfo(k).name.split(" (")[0]}${k === r.varga ? " ★" : ""}`, st.chart2 === k, () => { st.chart2 = k; draw(); readSlot.querySelectorAll(".lr-wb-vopts .chip").forEach((c, i) => c.classList.toggle("on", vopts[i] === k)); })),
            h("a", { class: "btn small", href: "#/charts", onclick: () => { state.chartView = st.chart2; state.chartHL = lordHL; } }, "All charts →")),
          h("div", { class: "lr-charts-grid" }, d1Slot, vSlot),
          L.lagna_reliable ? "" : notice("warn", "Birth time is not exact, so the ascendant, houses and divisional charts may be wrong."),
          h("div", { class: "lr-wb-read" },
            h("div", { class: "lr-wb-comb" }, h("h3", null, "Combined reading ", h("span", { class: "badge prov synthesis" }, "Synthesis")),
              sa ? h("p", { class: "lr-comb-chips" }, h("span", { class: "lr-st" }, sa.state),
                sa.tone !== "background" ? h("span", { class: ["lr-tn", sa.tone] }, { supported: "well supported", mixed: "mixed", effort: "asks effort" }[sa.tone]) : "",
                h("span", { class: "lr-pr" }, "Natal: ", sa.promise.signal), tip("Resolved from chart state, natal promise and dasha plus double transit timing. See How this is worked out above.")) : "",
              combText.map(t => h("p", null, t)),
              sa ? h("details", { class: "lr-comb-rules" }, h("summary", null, "Rule-by-rule notes"), r.combined.text.map(t => h("p", { class: "small" }, t))) : "",
              (r.warnings || []).map(w => notice("warn", w)),
              h("button", { onclick: save }, "✍︎ Record this reading")),
            h("div", { class: "lr-wb-layers" },
              layer("Dasha themes", r.dasha, true),
              layer("Transit timing", r.transit, true, "No slow transit touches these houses on this date."),
              r.varga ? layer(`Divisional chart ${r.varga} ${r.varga_info.name}`, r.varga_factors, false) : "",
              layer(`Natal tendencies (D1, from ${r.frame})`, r.natal, false)))));
        // "What shifts inside this period": visual lanes + cards, built from rules.timeline (calculated dates).
        const placeShifts = old => {
          const sh = buildShifts();
          if (old) old.replaceWith(sh); else chartsSlot.querySelector(".lr-wb-period").after(sh);
          onReadMode(sh, () => placeShifts(sh));
        };
        placeShifts();
      }).catch(() => { if (tok === st.chartTok) { clear(readSlot); clear(chartsSlot).append(notice("warn", "Could not load the reading for this period.")); } });

      // One focus selector (shown above the Key events list) drives the event filter, life-area cards and reading theme.
      const focusArea = st.area !== "all" ? st.area : Object.keys(LR_THEME).find(a => LR_THEME[a] === st.theme);
      function focusChips() {
        return h("div", { class: "row lr-focus-chips", role: "group", "aria-label": "Focus" },
          h("span", { class: "lr-focus-l" }, "Focus", tip(st.area !== "all" && LR_THEME_NOTE[st.area] ? LR_THEME_NOTE[st.area]
            : `Filters these events, the life-area cards and the reading. With All areas, the reading follows ${focusArea ? LR_NAME[focusArea][1] : "the main theme"}.`)),
          chip("All areas", st.area === "all", () => { st.area = "all"; render(); }),
          L.areas.map(x => chip(LR_NAME[x.id].join(" "), st.area === x.id, () => { st.area = x.id; st.theme = LR_THEME[x.id]; st.tokens = null; st.allEv = false; render(); })));
      }
      function refChips() {
        return h("div", { class: "row lr-focus-chips lr-ref-chips", role: "group", "aria-label": "Houses from" },
          h("span", { class: "lr-focus-l" }, "Houses from", tip("Lagna is the default with an exact birth time. Moon (Chandra Lagna) is steadier when birth time is uncertain and is the traditional frame for transits. Applies to these events, the life-area cards and the reading.")),
          chip("Lagna", st.ref === "lagna", () => { st.ref = "lagna"; render(); }, { disabled: !L.lagna_reliable }),
          chip("Moon", st.ref === "moon", () => { st.ref = "moon"; render(); }));
      }
      clear(focusSlot);
      clear(areaSlot).append(
        h("div", { class: "lr-areas-head" }, h("h2", null, st.area === "all" ? "How each life area fares" : "How this area fares",
          md ? tip(`${md.lord}${ad && ad.lord !== md.lord ? " – " + ad.lord : ""} period. Tap “Why?” on a card to see the charts and reasoning.`) : "")),
        md ? h("div", { class: "lr-areas" }, show.map(x => {
          const rm = R[md.lord].find(r => r.area === x.id), ra = ad && ad.lord !== md.lord ? R[ad.lord].find(r => r.area === x.id) : null;
          return h("article", { class: ["lr-area", "tone-" + rm.tone] },
            h("div", { class: "lr-a-head" }, h("span", { class: "lr-a-ic", "aria-hidden": "true" }, x.icon),
              h("div", null, h("h3", null, LR_NAME[x.id][1], tip(`${x.title}: ${x.words}.${x.note ? " " + x.note : ""}`)), h("span", { class: "lr-tone" }, rm.tone_label, ra ? ` · ${ad.lord}: ${ra.tone_label.toLowerCase()}` : ""))),
            h("p", null, rm.text),
            ra && ra.tone !== "background" ? h("p", { class: "small" }, h("strong", null, `${ad.lord} sub-period: `), ra.text) : null,
            h("button", { class: "lr-deep-b", onclick: () => { st.theme = LR_THEME[x.id]; st.tokens = null; render(); toWb(); } }, "Why? ↓"));
        })) : h("p", { class: "muted" }, "No dasha period at this date."));
    }
    render();
    lifeKeyStep = dir => { const e = neighbours(st.sel)[dir > 0 ? 1 : 0]; if (e) select(e.sel); };
    if (!lifeKeyBound) {
      lifeKeyBound = true;
      document.addEventListener("keydown", e => {
        if (!location.hash.startsWith("#/life") || e.altKey || e.ctrlKey || e.metaKey || !lifeKeyStep) return;
        if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); lifeKeyStep(e.key === "ArrowRight" ? 1 : -1); }
      });
    }

    return h("div", { class: "life" },
      h("h1", { class: "page-title" }, "River of Life"),
      h("section", { class: "lr-band" },
        h("div", { class: "lr-top" }, zoomSlot),
        riverSlot,
        h("div", { class: "lr-legend" },
          h("span", null, h("i", { class: "lg ring" }), "Mahadasha change (major)"), h("span", null, h("i", { class: "lg ad" }), "Antardasha (minor)"),
          h("span", null, h("i", { class: "lg sade" }), "Sade Sati"), h("span", null, h("i", { class: "lg asht" }), "Ashtama Shani"),
          h("span", null, h("i", { class: "lg kant" }), "Kantaka Shani"), h("span", null, h("i", { class: "lg tri" }), "Saturn return"),
          h("span", null, h("i", { class: "lg dia" }), "Jupiter return"), h("span", null, h("i", { class: "lg dot" }), "Rahu return"),
          tip("Tap any band, ring or marker to read what changes. Use ← → keys to step between changes."))),
      L.lagna_reliable ? null : notice("warn", "Birth time is unknown: life-area readings count houses from the Moon. Dasha dates depend on the Moon's exact position and may shift by months."),
      detailSlot,
      focusSlot,
      chartsSlot,
      areaSlot,
      readSlot,
      h("details", { class: "card lr-method" }, h("summary", null, "How this is calculated"), h("ul", null, L.method.map(m => h("li", { class: "small" }, m)))),
      h("p", { class: "lr-disclaimer small muted" }, "Guidance for reflection, not prediction. Your choices shape your path."));
  }

  // ------------------------------------------------------------------ learn --
  async function learn(args) {
    const sub = args[0] || "path";
    const tabs = h("div", { class: "row", style: "margin-bottom:1rem" },
      [["path", "Learning path"], ["cards", "Flashcards"], ["glossary", "Glossary"], ["practice", "Practice"]].map(([k, t]) =>
        chip(t, sub === k || (sub === "lesson" && k === "path"), () => { location.hash = `#/learn/${k}`; })));
    if (sub === "lesson") return [tabs, await lessonPage(args[1])];
    if (sub === "cards") return [h("h1", null, "Flashcards"), tabs, await flashcards()];
    if (sub === "glossary") return [h("h1", null, "Glossary"), tabs, glossaryPage()];
    if (sub === "practice") return [h("h1", null, "Practice: interpret before you peek"), tabs, await practicePage()];
    const { lessons } = await api("/api/lessons");
    const done = lessons.filter(l => l.progress && l.progress.completed_at).length;
    const groups = {};
    lessons.forEach(l => { (groups[l.level] = groups[l.level] || []).push(l); });
    return [h("h1", null, "Learn Vedic astrology"), tabs,
      card("Your progress", h("div", { class: "progress-bar" }, h("div", { style: `width:${Math.round(100 * done / lessons.length)}%` })),
        h("p", { class: "small muted" }, `${done} of ${lessons.length} lessons completed`),
        state.pid ? null : notice("info", "Create a profile to turn on “Teach me using my chart” steps.")),
      ...["Beginner", "Intermediate", "Advanced"].filter(lv => groups[lv]).map(lv => card(lv, groups[lv].map((l, i) => h("div", { class: "factor", onclick: () => { location.hash = `#/learn/lesson/${l.id}`; } },
        h("div", { class: "spread lesson-row" }, h("span", null, `${i + 1}. ${l.title}`),
          h("span", { class: "lesson-tags" }, badge("", l.module), badge("", `${l.minutes} min`), l.progress && l.progress.completed_at ? badge("supportive", l.progress.quiz_total ? `✓ ${l.progress.quiz_score}/${l.progress.quiz_total}` : "✓ done") : null))))))];
  }

  async function lessonPage(id) {
    const l = await api(`/api/lessons/${encodeURIComponent(id)}${state.pid ? "?profile=" + state.pid : ""}`);
    let score = 0, answered = 0;
    const total = l.quiz.length + l.chart_quiz.length;
    const scoreEl = h("p", { class: "small muted" });
    const updScore = () => { scoreEl.textContent = `Quiz: ${score} correct of ${answered} answered (${total} total)`; };
    updScore();
    const quizQ = (q, idx) => {
      const exp = h("div");
      let locked = false;
      const btns = q.options.map((o, i) => h("button", { class: "quiz-opt", onclick: () => {
        if (locked) return;
        locked = true; answered++;
        if (i === q.answer) score++;
        btns.forEach((b, j) => b.classList.add(j === q.answer ? "right" : j === i ? "wrong" : "x"));
        exp.appendChild(notice(i === q.answer ? "good" : "warn", (i === q.answer ? "Correct. " : "Not quite. ") + q.explain));
        updScore();
      } }, o));
      return h("div", { class: "card" }, h("p", null, h("strong", null, `${idx}. `), q.q), btns, exp);
    };
    let blocks = [];
    if (state.pid && l.chart_steps.length) {
      const data = await getChart();
      const slot = h("div");
      let at = 0;
      const stepEls = l.chart_steps.map((st, i) => h("div", { class: "step", onclick: () => go(i) }, h("strong", null, `Step ${i + 1}. `), st.text,
        st.uncertain ? h("div", { class: "small" }, badge("mixed", "uncertain"), "Depends on the ascendant, which is not reliable for this profile.") : null));
      const go = i => {
        at = Math.max(0, Math.min(l.chart_steps.length - 1, i));
        stepEls.forEach((e, j) => e.classList.toggle("on", j === at));
        const hx = tokensToHighlight(l.chart_steps[at].highlight, data.chart, "lagna");
        clear(slot).appendChild(chartWidget(data, { view: hx.chartView || (data.chart.lagna.reliable ? "D1" : "MOON"), highlight: hx, transits: hx.transit }));
      };
      go(0);
      blocks.push(card("Teach me using my chart", h("div", { class: "grid two" }, slot,
        h("div", { class: "steps" }, stepEls, h("div", { class: "row" }, h("button", { onclick: () => go(at - 1) }, "← Previous"), h("button", { class: "primary", onclick: () => go(at + 1) }, "Next →"))))));
    }
    return h("div", null,
      h("p", { class: "small muted" }, `${l.level} · ${l.module} · ${l.minutes} min`), h("h1", null, l.title),
      card(null, h("div", { class: "lesson-text" }, l.sections.map(s => [h("h3", null, s.heading), ...paras(s.text)]))),
      card("Worked example: " + l.worked_example.title, h("div", { class: "lesson-text" }, paras(l.worked_example.text))),
      ...blocks,
      l.quiz.length ? h("h2", null, "Quiz") : null, l.quiz.map((q, i) => quizQ(q, i + 1)),
      l.chart_quiz.length ? h("h2", null, "Questions about your chart") : null, l.chart_quiz.map((q, i) => quizQ(q, l.quiz.length + i + 1)),
      scoreEl,
      card("Key terms", h("div", { class: "row" }, l.glossary.map(g => h("button", { class: "chip", onclick: () => explain("term", g.id) }, g.term)))),
      l.references_full.length ? card("Further reading (book-level references)", h("ul", null, l.references_full.map(r => h("li", null, h("strong", null, r.title), `, ${r.author}. `, h("span", { class: "small muted" }, r.edition_note || ""))))) : null,
      h("div", { class: "row" }, h("button", { class: "primary", onclick: async () => {
        await api("/api/progress", { method: "POST", body: { lesson_id: l.id, score: answered ? score : null, total: answered ? total : null } });
        location.hash = "#/learn";
      } }, "Mark lesson complete"), h("a", { class: "btn", href: "#/learn" }, "Back to path")));
  }

  async function flashcards() {
    const deck = state.deck || "";
    const d = await api(`/api/flashcards${deck ? "?deck=" + encodeURIComponent(deck) : ""}`);
    let due = d.cards.filter(c => c.due <= d.today);
    if (!due.length) due = d.cards;
    let i = 0, flipped = false;
    const face = h("div", { class: "card flash", tabindex: 0 });
    const meta = h("p", { class: "small muted" });
    const show = () => {
      const c = due[i % due.length];
      clear(face).appendChild(h("div", null, flipped ? c.back : c.front, h("div", { class: "small muted", style: "margin-top:.6rem" }, flipped ? "" : "tap to reveal")));
      meta.textContent = `Card ${(i % due.length) + 1} of ${due.length} · ${c.deck} · box ${c.box} (Leitner spaced repetition)`;
    };
    face.addEventListener("click", () => { flipped = !flipped; show(); });
    const grade = async ok => { await api("/api/flashcards/review", { method: "POST", body: { card_id: due[i % due.length].id, correct: ok } }); i++; flipped = false; show(); };
    show();
    return h("div", null, h("div", { class: "row" }, chip("All", !deck, () => { state.deck = ""; route(); }), d.decks.map(k => chip(k, deck === k, () => { state.deck = k; route(); }))),
      h("div", { style: "max-width:560px;margin:1rem auto" }, face, meta,
        h("div", { class: "row" }, h("button", { onclick: () => grade(false) }, "Again"), h("button", { class: "primary", onclick: () => grade(true) }, "Got it"))));
  }

  function glossaryPage() {
    const input = h("input", { type: "search", placeholder: "Search terms, e.g. dasha, kendra, vargottama", value: state.gq || "" });
    const out = h("div");
    const run = async () => {
      state.gq = input.value;
      const { results } = await api(`/api/glossary?q=${encodeURIComponent(input.value)}`);
      clear(out);
      if (!results.length) out.appendChild(h("p", { class: "empty" }, "No matching terms."));
      results.forEach(g => out.appendChild(h("div", { class: "card" }, h("strong", null, g.term), g.aliases && g.aliases.length ? h("span", { class: "muted" }, ` (${g.aliases.join(", ")})`) : null,
        " ", badge("", g.category), h("p", null, g.short), h("details", null, h("summary", { class: "small" }, "More"), ...paras(g.long),
          g.see_also && g.see_also.length ? h("p", { class: "small" }, "See also: ", g.see_also.map((t, i) => [i ? ", " : "", termLink(t, t.replace(/-/g, " "))])) : null))));
    };
    let t;
    input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(run, 200); });
    run();
    return h("div", null, input, out);
  }

  async function practicePage() {
    if (!state.pid) return needProfile();
    const data = await getChart();
    const seed = state.practiceSeed ?? Math.floor(Math.random() * 1e6);
    const pr = await api(`/api/profiles/${state.pid}/practice?seed=${seed}`);
    const hx = tokensToHighlight(pr.highlight, data.chart, data.chart.lagna.reliable ? "lagna" : "moon");
    const ta = h("textarea", { placeholder: "Write your interpretation first: which house does the lord occupy, what is its dignity, which planets aspect it, and what might that mean?" });
    const fb = h("div");
    const submit = async () => {
      clear(fb);
      try {
        const r = await api(`/api/profiles/${state.pid}/practice`, { method: "POST", body: { house: pr.house, answer: ta.value } });
        fb.appendChild(card("Guided feedback",
          r.uncertainty ? notice("warn", r.uncertainty) : null,
          h("p", null, h("strong", null, "You considered: "), r.covered.join(", ") || "-"),
          h("p", null, h("strong", null, "Also worth considering: "), r.missed.join(", ") || "nothing obvious. Nice work."),
          h("h3", null, "What the rule engine lists for this house"),
          r.factors.map(f => h("div", { class: "factor" }, badge(f.kind), f.polarity !== "neutral" ? badge(f.polarity) : null, h("div", null, f.text), f.basis ? h("div", { class: "basis" }, f.basis) : null)),
          h("h3", null, "Alternative readings & uncertainty"), h("ul", null, r.alternatives.map(a => h("li", null, a))),
          h("p", { class: "small muted" }, r.note)));
      } catch (e) { fb.appendChild(errBox(e)); }
    };
    return h("div", null, h("div", { class: "grid two" }, card(null, chartWidget(data, { view: data.chart.lagna.reliable ? "D1" : "MOON", highlight: hx })),
      card("Your task", h("p", null, pr.prompt), ta, h("div", { class: "row", style: "margin-top:.6rem" },
        h("button", { class: "primary", onclick: submit }, "Check my reading"),
        h("button", { onclick: () => { state.practiceSeed = Math.floor(Math.random() * 1e6); route(); } }, "Another placement")))), fb);
  }

  // ---------------------------------------------------------------- journal --
  async function journal() {
    if (!state.pid) return needProfile();
    const { entries } = await api(`/api/profiles/${state.pid}/journal`);
    const dr = state.journalDraft || {};
    state.journalDraft = null;
    const f = { title: h("input", { maxlength: 160, value: dr.title || "" }), prediction: h("textarea", { maxlength: 8000 }, dr.prediction || ""),
      basis: h("textarea", { maxlength: 4000, style: "min-height:3rem" }, dr.basis || ""), ws: datePicker({ value: dr.window_start || "", clearable: true, placeholder: "Optional", ariaLabel: "Expected from" }), we: datePicker({ value: dr.window_end || "", clearable: true, placeholder: "Optional", ariaLabel: "Expected until" }) };
    const err = h("div");
    const latest = e => e.outcomes.length ? e.outcomes[e.outcomes.length - 1].verdict : "open";
    const counts = {};
    entries.forEach(e => { counts[latest(e)] = (counts[latest(e)] || 0) + 1; });
    const entryEl = e => {
      const note = h("input", { placeholder: "What actually happened? (optional)", maxlength: 4000 });
      const add = async v => { await api(`/api/journal/${e.id}/outcomes`, { method: "POST", body: { verdict: v, note: note.value } }); route(); };
      return h("div", { class: "card entry" },
        h("div", { class: "spread" }, h("strong", { translate: "no" }, e.title), h("span", null, badge(e.source === "me" ? "" : e.source === "ai" ? "ai" : "rule", e.source === "me" ? "my reading" : e.source), badge(latest(e)))),
        h("p", { class: "small muted" }, `Recorded ${e.created_at}` + (e.window_start ? ` · window ${e.window_start} → ${e.window_end || "?"}` : "") +
          (e.chart_snapshot.dasha_current && e.chart_snapshot.dasha_current.md ? ` · dasha then: ${e.chart_snapshot.dasha_current.md.lord}/${(e.chart_snapshot.dasha_current.ad || {}).lord || ""}` : "")),
        h("div", { class: "prediction", translate: "no" }, e.prediction), e.basis ? h("p", { class: "small" }, h("strong", null, "Basis: "), h("span", { translate: "no" }, e.basis)) : null,
        h("p", { class: "small muted" }, "🔒 The original prediction can't be edited. Outcomes you record below are appended, never overwritten."),
        e.outcomes.map(o => h("div", { class: "small" }, badge(o.verdict), h("span", { translate: "no" }, `${o.created_at}: ${o.note || ""}`))),
        state.viewAs ? null : h("div", { class: "row verdicts", style: "margin-top:.5rem" }, note,
          [["match", "Seemed to match"], ["partial", "Partly"], ["miss", "Missed"], ["ambiguous", "Ambiguous"], ["too-early", "Too early to tell"]].map(([v, t]) => h("button", { onclick: () => add(v) }, t)),
          h("button", { class: "danger", onclick: async () => { if (confirm("Delete this entry and its outcomes?")) { await api(`/api/journal/${e.id}`, { method: "DELETE" }); route(); } } }, "Delete")));
    };
    return [h("h1", null, "Journal"),
      notice("info", "Write down readings before events happen, then record what happened. Misses and ambiguous outcomes teach you as much as matches do."),
      state.viewAs ? null : card("New entry", h("label", { class: "field" }, h("span", null, "Title"), f.title), h("label", { class: "field" }, h("span", null, "Prediction / reading (cannot be edited after saving)"), f.prediction),
        h("label", { class: "field" }, h("span", null, "Astrological basis (optional)"), f.basis),
        h("div", { class: "form-grid" }, h("label", { class: "field" }, h("span", null, "Expected from"), f.ws), h("label", { class: "field" }, h("span", null, "Expected until"), f.we)), err,
        h("button", { class: "primary", onclick: async () => {
          clear(err);
          try { await localReady; const prof = await localCtx.getProfile(state.pid);
            const chart_snapshot = prof ? await window.LocalAPI.chartSnapshot(prof) : null;
            await api(`/api/profiles/${state.pid}/journal`, { method: "POST", body: { chart_snapshot, title: f.title.value, prediction: f.prediction.value, basis: f.basis.value, source: dr.source || "me", window_start: f.ws.value || null, window_end: f.we.value || null } }); route(); }
          catch (ex) { err.appendChild(errBox(ex)); }
        } }, "Save entry")),
      entries.length ? card("Tally (latest outcome per entry)", h("div", { class: "row" }, ["open", "match", "partial", "miss", "ambiguous", "too-early"].map(k => badge(k, `${k}: ${counts[k] || 0}`))),
        h("p", { class: "small muted" }, "A small personal sample can't validate astrology. Treat this as a learning record.")) : null,
      ...entries.map(entryEl)];
  }

  // ---------------------------------------------------------------- privacy --
  async function privacy() {
    const confirmIn = h("input", { placeholder: "Type DELETE to confirm", style: "max-width:240px" });
    const msg = h("div");
    return [h("h1", null, "Privacy & data"),
      card("What is stored, and where", h("ul", null,
        h("li", null, `Chart calculations run entirely in your browser${state.me && state.me.is_admin ? " (Swiss Ephemeris compiled to WebAssembly)" : ""}. Birth details are not sent anywhere for calculation.`),
        h("li", null, "Profiles (birth details), journal entries, lesson progress and flashcard state are saved in a private Cloudflare D1 (SQLite) database that only this site can read. Each account sees only its own data, and only after signing in."),
        h("li", null, "Your password never leaves the browser: it is stretched with scrypt locally and the server keeps only a SHA-256 of that result. Sessions use a secure, HttpOnly cookie. The password is never included in exports."),
        h("li", null, "Place search is offline (bundled GeoNames data). The app uses no third-party map or analytics services."),
        h("li", null, "The browser stores only your chart-style preference, the selected profile number and the Panchang location you picked (not part of the export, and cleared by delete-all)."),
        h("li", null, "Cloudflare encrypts D1 data at rest. Cloudflare, as the host, can technically access stored data. Export and delete are available below."))),
      card("AI provider disclosure", h("p", null, "This app does not send anything to an AI provider. Charts, predictions and lessons are all computed by rules in your browser.")),
      card("Export", h("p", null, "Download everything in your account (profiles, journal, progress, flashcards) as JSON."), h("button", { onclick: async () => {
        const data = await api("/api/export");
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        const a = h("a", { href: url, download: `spark-vedic-export-${today()}.json` });
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      } }, "Export my data")),
      importCard(),
      passwordCard(),
      card("Delete everything", h("p", null, "Permanently removes your profiles, journal entries, progress and flashcard state. Your account and password are kept, and other accounts are not touched."),
        h("div", { class: "row" }, confirmIn, h("button", { class: "danger", onclick: async () => {
          clear(msg);
          try { await api("/api/delete-all", { method: "POST", body: { confirm: confirmIn.value } }); invalidate(); state.pid = null; localStorage.removeItem("pid"); localStorage.removeItem("panchangLoc"); await loadProfiles(); msg.appendChild(notice("good", "All data deleted.")); }
          catch (e) { msg.appendChild(errBox(e)); }
        } }, "Delete all data")), msg),
      !(state.me && state.me.is_admin) ? null : card("Licences & credits", h("ul", { class: "small" },
        h("li", null, "Swiss Ephemeris © Astrodienst AG, via swisseph-wasm (AGPL-3.0). This app's full source code is public under AGPL-3.0."),
        h("li", null, "Place data © GeoNames (CC BY 4.0). Time-zone lookup via tz-lookup (CC0) and the IANA tz database. Password hashing via @noble/hashes (MIT)."),
        h("li", null, "Knowledge-base text is original summary writing. References point to books, not quoted verses."))),
    ];
  }

  function importCard() {
    const file = h("input", { type: "file", accept: "application/json,.json" });
    const msg = h("div");
    return card("Import", h("p", null, "Add profiles, journal entries, progress and flashcards from a previous export (including the old desktop version). Imported items are added alongside existing ones."),
      h("div", { class: "row" }, file, h("button", { onclick: async () => {
        clear(msg);
        const f = file.files && file.files[0];
        if (!f) return msg.appendChild(notice("bad", "Choose an export file first."));
        if (f.size > 4 * 1024 * 1024) return msg.appendChild(notice("bad", "That file is too large (4 MB max)."));
        try {
          let data;
          try { data = JSON.parse(await f.text()); } catch (e) { throw new Error("That file is not valid JSON."); }
          const r = await api("/api/import", { method: "POST", body: data });
          invalidate(); await loadProfiles();
          msg.appendChild(notice("good", `Imported ${r.profiles} profile(s) and ${r.journal_entries} journal entr${r.journal_entries === 1 ? "y" : "ies"}.`));
        } catch (e) { msg.appendChild(errBox(e)); }
      } }, "Import file")), msg);
  }

  // ------------------------------------------------------------ matching --
  // Ashtakoota Guna Milan from the two Moons, plus a Mangal dosha check. Computed in the browser engine.
  async function matchPage(args) {
    const head = [h("h1", null, "Kundali matching"),
      h("p", { class: "muted" }, "The traditional Guna Milan compares two birth Moons across eight factors (kootas) for a score out of 36. It is one old tool for starting a conversation about a match. It does not read either full chart, and nothing here decides whether two people belong together.")];
    const ps = state.profiles;
    const brides = ps.filter(p => p.gender === "female"), grooms = ps.filter(p => p.gender === "male");
    const unset = ps.filter(p => !p.gender);
    const unsetNote = unset.length ? notice("info", `${unset.length === 1 ? "1 profile has" : unset.length + " profiles have"} no gender set (${unset.map(p => p.name).join(", ")}). `,
      "Edit ", unset.length === 1 ? "it" : "them", " under ", h("a", { href: "#/profiles" }, "Profiles"), " to use in matching.") : null;
    if (!brides.length || !grooms.length) return [...head, card(null,
      h("p", null, "Matching pairs a female profile (bride) with a male profile (groom). ", !brides.length && !grooms.length ? "You need one of each." : `You don't have a ${!brides.length ? "female" : "male"} profile yet.`),
      h("a", { class: "btn primary", href: "#/profiles/new" }, "Add a profile")), unsetNote];
    const okIn = (list, id) => list.some(p => p.id === id);
    const a = okIn(brides, +args[0]) ? +args[0] : null, b = okIn(grooms, +args[1]) ? +args[1] : null;
    const go = (x, y) => { location.hash = `#/match/${x ?? "-"}/${y ?? "-"}`; };
    const pick = (list, cur, onch) => h("select", { onchange: e => onch(+e.target.value) },
      h("option", { value: "", selected: cur == null, disabled: true }, "Choose a profile"),
      list.map(p => h("option", { value: p.id, selected: p.id === cur }, p.name)));
    const picker = h("section", { class: "card match-pick" },
      h("label", { class: "field" }, h("span", null, "Bride"), pick(brides, a, v => go(v, b))),
      h("span", { class: "match-swap", "aria-hidden": "true" }, "⚭"),
      h("label", { class: "field" }, h("span", null, "Groom"), pick(grooms, b, v => go(a, v))),
      h("p", { class: "small muted match-pick-note" }, "Only female profiles are listed as bride and male profiles as groom. ", h("a", { href: "#/profiles/new" }, "Add someone new")));
    if (a == null || b == null) return [...head, picker, unsetNote,
      h("p", { class: "empty" }, "Choose a bride and a groom to see the Guna Milan.")];

    const M = await api(`/api/match?a=${a}&b=${b}`);
    const K = M.ashtakoota;
    const fmt = n => (Number.isInteger(n) ? String(n) : n.toFixed(1));
    const pct = n => Math.round((n / 36) * 100);

    const hero = h("section", { class: ["card", "match-hero", "band-" + K.band.id] },
      h("div", { class: "match-names" },
        h("span", null, M.bride.name), h("span", { class: "match-amp", "aria-hidden": "true" }, "⚭"), h("span", null, M.groom.name)),
      h("div", { class: "match-score" }, h("strong", null, fmt(K.total)), h("span", null, " / 36")),
      h("div", { class: "match-meter", role: "img", "aria-label": `${fmt(K.total)} of 36` },
        h("span", { class: ["match-fill", "mw" + Math.round(pct(K.total) / 5) * 5] })),
      h("p", { class: "match-band" }, h("strong", null, K.band.label), ". ", K.band.text),
      h("p", { class: "small muted" }, `Bride's Moon in ${K.bride_moon.nakshatra} pada ${K.bride_moon.pada}, ${K.bride_moon.sign_name}. Groom's Moon in ${K.groom_moon.nakshatra} pada ${K.groom_moon.pada}, ${K.groom_moon.sign_name}.`));

    const warn = [];
    for (const [who, c] of [["bride", M.certainty.bride], ["groom", M.certainty.groom]]) {
      const name = M[who].name;
      if (c.sign_may_change) warn.push(notice("warn", `${name}'s birth time is uncertain by about ${fmt(c.hours)} hours. The Moon could have been in a different sign, so most of this score could change.`));
      else if (c.nakshatra_may_change) warn.push(notice("warn", `${name}'s birth time is uncertain by about ${fmt(c.hours)} hours. The Moon is only ${c.margin_deg}° from a nakshatra edge and could move ${c.reach_deg}° in that time, so Tara, Yoni, Gana and Nadi might be different.`));
      else if (c.hours > 0) warn.push(notice("info", `${name}'s birth time is not exact, but the Moon stays in the same nakshatra across the whole range, so the score holds.`));
    }

    const rows = K.rows.map(r => h("div", { class: ["koota", r.score === 0 ? "k-zero" : r.score === r.max ? "k-full" : "k-part"] },
      h("div", { class: "k-head" },
        h("span", { class: "k-name" }, r.name), tip(r.looks_at),
        h("span", { class: "k-score" }, h("strong", null, fmt(r.score)), ` / ${r.max}`)),
      h("div", { class: "k-bar" }, h("span", { class: ["match-fill", "mw" + Math.round((r.score / r.max) * 20) * 5] })),
      h("div", { class: "k-pair" },
        h("span", null, h("em", null, "Bride "), r.bride), h("span", null, h("em", null, "Groom "), r.groom)),
      h("p", { class: "k-why" }, r.reason)));

    const notes = K.notes.length ? card("Exceptions some astrologers apply",
      h("ul", { class: "match-notes" }, K.notes.map(n => h("li", null, n.text))),
      h("p", { class: "small muted" }, "These are shown for learning. The score above does not change because of them, since schools disagree on which exceptions count.")) : null;

    const mangalSide = (who, m) => h("div", { class: "mangal-side" },
      h("h3", null, M[who].name, h("span", { class: ["badge", m.present ? "mixed" : "supportive"] }, m.present ? `Mangal dosha (${m.count})` : "No Mangal dosha")),
      h("p", { class: "small muted" }, `Mars in ${m.mars_sign}`),
      h("ul", { class: "mangal-checks" }, m.checks.map(c => h("li", { class: c.present ? "on" : "" },
        `From ${c.from}: house ${c.house}`, c.present ? (c.north_only ? " (counts only where the 2nd house is used)" : " (counts)") : ""))),
      m.lagna_used ? null : h("p", { class: "small muted" }, "Lagna skipped because the birth time is not exact enough."));
    const mangal = card("Mangal dosha", h("p", null, M.mangal.summary),
      h("div", { class: "mangal-grid" }, mangalSide("bride", M.mangal.bride), mangalSide("groom", M.mangal.groom)),
      h("p", { class: "small muted" }, "Mars in the 1st, 2nd, 4th, 7th, 8th or 12th house is the traditional test. Cancellation rules are not applied here."));

    const method = h("details", { class: "card method" }, h("summary", null, "How this is calculated"),
      h("ul", null, M.conventions.map(t => h("li", null, t))),
      h("p", { class: "small muted" }, "Positions come from the same Swiss Ephemeris engine as the charts, with each profile's own settings. Astrology is a traditional practice, not an established science, so read this as a cultural lens and not a verdict."));

    return [...head, picker, hero, ...warn, card("The eight kootas", h("div", { class: "koota-list" }, rows)), notes, mangal, method];
  }

  // --------------------------------------------------------------- accounts --
  // Admin only. Each account has its own profiles, journal, lessons and flashcards.
  async function accounts() {
    if (!state.me?.is_admin) return [h("h1", null, "Accounts"), notice("bad", "Only an admin can manage accounts.")];
    const { users } = await api("/api/users");
    const list = h("div", { class: "acct-list" });
    const listMsg = h("div");
    const reload = async () => { invalidate(); route(); };

    for (const u of users) {
      const resetPw = h("input", { type: "password", autocomplete: "new-password", maxlength: 256, placeholder: "New password (10+ characters)" });
      const delIn = h("input", { placeholder: `Type ${u.username} to delete`, autocomplete: "off", spellcheck: "false" });
      const rowMsg = h("div");
      const tools = u.me ? h("p", { class: "small muted" }, "This is you. Change your own password under Privacy & password.")
        : h("details", { class: "acct-tools" }, h("summary", null, "Manage"),
          h("div", { class: "row" }, resetPw, h("button", { onclick: async () => {
            clear(rowMsg);
            try {
              await api(`/api/users/${u.id}/password`, { method: "POST", body: { new: await newCredential(resetPw.value) } });
              resetPw.value = ""; rowMsg.appendChild(notice("good", `Password reset. ${u.username} has been signed out everywhere.`));
            } catch (e) { rowMsg.appendChild(errBox(e)); }
          } }, "Reset password")),
          h("div", { class: "row" }, delIn, h("button", { class: "danger", onclick: async () => {
            clear(rowMsg);
            if (delIn.value.trim().toLowerCase() !== u.username) return rowMsg.appendChild(notice("bad", `Type ${u.username} exactly to confirm.`));
            try { await api(`/api/users/${u.id}`, { method: "DELETE" }); await reload(); }
            catch (e) { rowMsg.appendChild(errBox(e)); }
          } }, "Delete account and its data")), rowMsg);
      list.appendChild(h("div", { class: "acct-row" },
        h("div", { class: "acct-head" },
          h("strong", null, u.username),
          u.is_admin ? h("span", { class: "badge" }, "admin") : null,
          h("span", { class: "small muted" }, `${u.profiles} ${u.profiles === 1 ? "profile" : "profiles"} · since ${u.created_at.slice(0, 10)}`),
          u.me ? null : h("button", { type: "button", class: "acct-view", onclick: () => startViewAs(u) }, "View (read-only)")),
        tools));
    }

    const nu = h("input", { required: true, maxlength: 32, autocomplete: "off", autocapitalize: "none", spellcheck: "false", placeholder: "e.g. asha" });
    const np = h("input", { type: "password", required: true, maxlength: 256, autocomplete: "new-password" });
    const np2 = h("input", { type: "password", required: true, maxlength: 256, autocomplete: "new-password" });
    const adm = h("input", { type: "checkbox" });
    const addMsg = h("div");
    const addBtn = h("button", { class: "primary", type: "submit" }, "Create account");
    const addForm = h("form", { onsubmit: async e => {
      e.preventDefault(); clear(addMsg);
      if (np.value !== np2.value) return addMsg.appendChild(notice("bad", "The passwords do not match."));
      addBtn.disabled = true;
      try {
        const name = nu.value.trim().toLowerCase();
        await api("/api/users", { method: "POST", body: { username: name, new: await newCredential(np.value), is_admin: adm.checked } });
        await reload();
      } catch (err) { addMsg.appendChild(errBox(err)); }
      finally { addBtn.disabled = false; }
    } },
      h("div", { class: "form-grid" },
        h("label", { class: "field" }, h("span", null, "Username"), nu),
        h("label", { class: "field" }, h("span", null, "Password (10+ characters)"), np),
        h("label", { class: "field" }, h("span", null, "Repeat password"), np2)),
      h("label", { class: "row small acct-check" }, adm, "Admin (can create, reset and delete accounts)"),
      h("p", { class: "small muted" }, "Usernames use 3 to 32 lowercase letters, digits, dots, dashes or underscores. Share the password with the person directly. They can change it after signing in."),
      addBtn, addMsg);

    return [h("h1", null, "Accounts"),
      h("p", { class: "muted" }, "Every account has its own profiles, journal, lesson progress and flashcards. Admins can add, reset and delete accounts, and can view another account read-only. Nothing can be changed in that view."),
      card(`People (${users.length})`, list, listMsg),
      card("Add an account", addForm)];
  }

  function passwordCard() {
    const cur = h("input", { type: "password", autocomplete: "current-password", maxlength: 256 });
    const nw = h("input", { type: "password", autocomplete: "new-password", maxlength: 256, minlength: 10 });
    const nw2 = h("input", { type: "password", autocomplete: "new-password", maxlength: 256 });
    const msg = h("div");
    const form = h("form", { onsubmit: async e => {
      e.preventDefault(); clear(msg);
      if (nw.value !== nw2.value) return msg.appendChild(notice("bad", "The new passwords do not match."));
      try {
        if (nw.value.length < 10 || nw.value.length > 256) throw new Error("Use 10 to 256 characters for the new password.");
        const prm = await api(`/api/auth/params?u=${encodeURIComponent(state.me.username)}`);
        const salt = newSalt();
        const [current_proof, proof] = await Promise.all([scryptB64(cur.value, prm.salt, prm), scryptB64(nw.value, salt, KDF)]);
        await api("/api/auth/password", { method: "POST", body: { current_proof, new: { ...KDF, salt, proof } } });
        form.reset(); msg.appendChild(notice("good", "Password changed. Other signed-in devices have been signed out."));
      } catch (err) { msg.appendChild(errBox(err)); }
    } },
      h("div", { class: "form-grid" },
        h("label", { class: "field" }, h("span", null, "Current password"), cur),
        h("label", { class: "field" }, h("span", null, "New password (10+ characters)"), nw),
        h("label", { class: "field" }, h("span", null, "Repeat new password"), nw2)),
      h("button", { class: "primary", type: "submit" }, "Change password"), msg);
    return card("Login password", form);
  }

  // ------------------------------------------------------------------ auth --
  function lockChrome(locked) {
    document.body.classList.toggle("locked", locked);
  }
  async function showAuth(setup) {
    lockChrome(true);
    invalidate(); state.profiles = []; clear(select);
    const user = h("input", { type: "text", required: true, maxlength: 32, autocomplete: "username", autocapitalize: "none", spellcheck: "false",
      "aria-label": "Username", value: localStorage.getItem("lastUser") || "" });
    const pw = h("input", { type: "password", required: true, maxlength: 256, autocomplete: setup ? "new-password" : "current-password", "aria-label": "Password" });
    const pw2 = setup ? h("input", { type: "password", required: true, maxlength: 256, autocomplete: "new-password", "aria-label": "Repeat password" }) : null;
    const remember = h("input", { type: "checkbox", style: "width:auto" });
    const msg = h("div");
    const btn = h("button", { class: "primary", type: "submit" }, setup ? "Set password & continue" : "Sign in");
    const form = h("form", { class: "card auth-card", onsubmit: async e => {
      e.preventDefault(); clear(msg);
      if (setup && pw.value !== pw2.value) return msg.appendChild(notice("bad", "The passwords do not match."));
      btn.disabled = true;
      try {
        const name = user.value.trim().toLowerCase();
        const prm = await api(`/api/auth/params?u=${encodeURIComponent(name)}`);
        const proof = await scryptB64(pw.value, prm.salt, prm);
        const res = await api("/api/auth/login", { method: "POST", body: { username: name, proof, remember: remember.checked } });
        pw.value = ""; if (pw2) pw2.value = "";
        state.me = res.user; localStorage.setItem("lastUser", name);
        await enterApp();
      } catch (err) { msg.appendChild(errBox(err)); pw.select(); }
      finally { btn.disabled = false; }
    } },
      h("div", { class: "auth-emblem", "aria-hidden": "true" }, h("div", { class: "om-seal" }, h("span", null, "ॐ"))),
      h("p", { class: "invoke-title", lang: "sa" }, "॥ श्री गणेशाय नमः ॥"),
      h("h1", { class: "auth-title" }, setup ? "Create your password"
        : ["Welcome to the world of ", h("span", { class: "auth-jyotish" }, "Vedic Astrology")]),
      h("p", { class: "muted small" }, setup
        ? "Your birth details and journal are private. Choose a password of at least 10 characters. A short phrase works well. Only a salted hash of it is stored, never the password itself."
        : "Sign in to know your past, present and future."),
      h("label", { class: "field" }, h("span", null, "Username"), user),
      h("label", { class: "field" }, h("span", null, "Password"), pw),
      pw2 ? h("label", { class: "field" }, h("span", null, "Repeat password"), pw2) : null,
      h("label", { class: "row small" }, remember, "Keep me signed in on this device (14 days)"),
      h("div", { class: "row", style: "margin-top:.6rem" }, btn), msg,
      setup ? null : h("p", { class: "small muted" }, "Forgot your password? Ask the admin to reset it."));
    clear(view).appendChild(form);
    setTimeout(() => (user.value ? pw : user).focus(), 0);
  }
  async function enterApp() {
    lockChrome(false);
    const who = document.getElementById("whoami");
    who.hidden = false; who.textContent = `Signed in as ${state.me.username}${state.me.is_admin ? " (admin)" : ""}`;
    document.getElementById("accounts-link").hidden = !state.me.is_admin;
    document.getElementById("methods-link").hidden = !state.me.is_admin;
    if (state.viewAs && !state.me.is_admin) stopViewAs(false);
    document.querySelector(".viewas-bar")?.remove();
    document.body.classList.toggle("viewing-as", !!state.viewAs);
    if (state.viewAs) {
      document.querySelector(".topbar").after(h("div", { class: "viewas-bar", role: "status" },
        h("span", null, "Viewing ", h("strong", null, state.viewAs.username), "'s account. Read-only, nothing can be changed."),
        h("button", { type: "button", onclick: () => stopViewAs(true) }, "Exit view")));
    }
    state.pid = state.viewAs ? null : (+localStorage.getItem("pid") || null);
    await loadProfiles();
    tutorMount();
    route();
  }
  // Read-only "view as" lives in this tab only (sessionStorage), so a reload keeps it and closing the tab ends it.
  function startViewAs(u) {
    sessionStorage.setItem("viewAs", JSON.stringify({ id: u.id, username: u.username }));
    location.hash = "#/dashboard"; location.reload();
  }
  function stopViewAs(reload) {
    sessionStorage.removeItem("viewAs"); state.viewAs = null;
    if (reload) { location.hash = "#/accounts"; location.reload(); }
  }

  // ------------------------------------------------------- talk to an astrologer --
  // Rule-based chat about the selected chart, presented through one of ten astrologer personas. Answers come from the
  // local API (calculated chart + knowledge base). A short note in the panel says it is an automated guide, and the
  // persona answers honestly if asked whether it is a person. History lives in memory only. The daily count sits in
  // localStorage (a soft limit, there is no server cost to protect).
  const TUTOR_LIMIT = 100;
  const ASTROLOGERS = [
    { name: "Pt. Raghunath Shastri", short: "Panditji", focus: "Parashari charts and dashas" },
    { name: "Acharya Meenakshi Iyer", short: "Meenakshi ji", focus: "Nakshatras and the Moon" },
    { name: "Pt. Devdutt Joshi", short: "Joshi ji", focus: "Career and the 10th house" },
    { name: "Jyotishi Anand Kulkarni", short: "Anand ji", focus: "Transits and Sade Sati" },
    { name: "Acharya Savitri Bhat", short: "Savitri ji", focus: "Marriage and the Navamsa" },
    { name: "Pt. Harish Mishra", short: "Mishra ji", focus: "Yogas and planetary strength" },
    { name: "Acharya Lakshmi Narayan", short: "Lakshmi ji", focus: "Divisional charts" },
    { name: "Pt. Gopal Deshpande", short: "Gopal ji", focus: "Vimshottari timing" },
    { name: "Jyotishi Kavita Sharma", short: "Kavita ji", focus: "Learning Jyotish from your own chart" },
    { name: "Acharya Venkatesh Rao", short: "Venkatesh ji", focus: "Ashtakavarga and Gochara" },
  ];
  const ASTRO_HI = ["पं. रघुनाथ शास्त्री", "पंडितजी", "आचार्य मीनाक्षी अय्यर", "मीनाक्षी जी", "पं. देवदत्त जोशी", "जोशी जी", "ज्योतिषी आनंद कुलकर्णी", "आनंद जी",
    "आचार्य सावित्री भट", "सावित्री जी", "पं. हरीश मिश्र", "मिश्र जी", "आचार्य लक्ष्मी नारायण", "लक्ष्मी जी", "पं. गोपाल देशपांडे", "गोपाल जी",
    "ज्योतिषी कविता शर्मा", "कविता जी", "आचार्य वेंकटेश राव", "वेंकटेश जी"];
  window.I18N.addNames(ASTROLOGERS.flatMap(a => [a.name, a.short]).map((n, i) => [n, ASTRO_HI[i]]));
  const TUTOR_EXAMPLES = ["What does my career look like?", "Can you explain my Navamsa?", "How is my current dasha working with the transits?",
    "Tell me about my 10th house", "Where is my Saturn?", "Do I have any yogas?", "What should I study next?"];
  const OPENERS = ["Let me look at the chart.", "Okay, I have the chart in front of me.", "Good question. Let me check.",
    "Alright, let's see.", "Hmm, let me go through this properly.", "Sure. Here's what I see."];
  const CLOSERS = ["Does that make sense?", "Ask me if any part is unclear.", "We can go deeper into any of these.",
    "Remember, these are tendencies, not certainties.", ""];
  const IS_PERSON = /\b(are|r) (you|u) (a )?(real|human|person|bot|robot|ai|machine|computer|automated|program)\b|\breal (person|astrologer|human)\b|\b(talking|chatting) to (a )?(bot|human|person|machine)\b/i;
  const tutor = { el: null, open: false, history: {}, busy: false, timer: null };
  const tutorKey = () => `tutorCount:${state.me ? state.me.username : ""}:${today()}`;
  const tutorUsed = () => +localStorage.getItem(tutorKey()) || 0;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function astrologer() {
    const k = `astrologer:${state.me ? state.me.username : ""}`;
    let i = +localStorage.getItem(k);
    if (!(i >= 0 && i < ASTROLOGERS.length) || localStorage.getItem(k) === null) { i = rnd(0, ASTROLOGERS.length - 1); localStorage.setItem(k, String(i)); }
    return ASTROLOGERS[i];
  }
  // Connection state lasts for the browser tab, so a reload in the same tab doesn't queue the user again.
  const connKey = () => `astroConnect:${state.me ? state.me.username : ""}`;
  function connection() {
    let c = null;
    try { c = JSON.parse(sessionStorage.getItem(connKey())); } catch { c = null; }
    if (!c || !c.readyAt) { c = { readyAt: Date.now() + rnd(5, 30) * 1000 }; sessionStorage.setItem(connKey(), JSON.stringify(c)); }
    return c;
  }
  const waitLeft = () => Math.max(0, Math.ceil((connection().readyAt - Date.now()) / 1000));
  function tutorMount() {
    if (tutor.el) { tutorRender(); return; }
    const fab = h("button", { class: "tutor-fab", type: "button", "aria-label": "Talk to an Astrologer", "aria-expanded": "false",
      onclick: () => { tutor.open = !tutor.open; tutorRender(); if (tutor.open) setTimeout(() => tutor.el.querySelector("textarea")?.focus(), 0); } },
      h("span", { "aria-hidden": "true" }, "✦"), h("span", { class: "tutor-fab-text" }, "Talk to an Astrologer"));
    const panel = h("section", { class: "tutor-panel", role: "dialog", "aria-label": "Talk to an Astrologer", hidden: true });
    tutor.el = h("div", { class: "tutor" }, panel, fab);
    document.body.append(tutor.el);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && tutor.open) { tutor.open = false; tutorRender(); fab.focus(); } });
    tutorRender();
  }
  // Turns the engine's titled blocks into a chat reply: a short opener, each point as a paragraph, and an occasional closer.
  function astroReply(blocks) {
    const allNotes = blocks.every(b => b.kind === "warning");
    const out = allNotes ? [] : [h("p", null, pickOne(OPENERS))];
    for (const b of blocks) {
      const lines = b.lines.filter(Boolean);
      if (!lines.length) continue;
      const lead = h("strong", null, b.title + ". ");
      if (lines.length === 1) out.push(h("p", { class: b.kind === "warning" ? "astro-note" : null }, lead, lines[0]));
      else out.push(h("div", { class: b.kind === "warning" ? "astro-note" : null }, h("p", null, lead), h("ul", null, lines.map(l => h("li", null, l)))));
    }
    const close = allNotes ? "" : pickOne(CLOSERS);
    if (close) out.push(h("p", null, close));
    return out;
  }
  function avatar(a) {
    const initials = a.name.replace(/^(Pt\.|Acharya|Jyotishi)\s+/, "").split(" ").map(w => w[0]).join("").slice(0, 2);
    return h("span", { class: "astro-avatar", "aria-hidden": "true" }, initials);
  }
  function tutorRender() {
    const [panel, fab] = tutor.el.children;
    fab.setAttribute("aria-expanded", String(tutor.open));
    fab.classList.toggle("on", tutor.open);
    panel.hidden = !tutor.open;
    clearTimeout(tutor.timer);
    if (!tutor.open) return;
    const a = astrologer();
    const wait = waitLeft();
    const p = profile();
    const msgs = p ? (tutor.history[p.id] = tutor.history[p.id] || []) : [];
    const left = Math.max(0, TUTOR_LIMIT - tutorUsed());
    const log = h("div", { class: "tutor-log", "aria-live": "polite" });
    if (wait > 0) {
      log.append(h("div", { class: "astro-wait" }, avatar(a),
        h("p", null, h("strong", null, a.name)), h("p", { class: "small muted" }, a.focus),
        h("p", null, "Connecting you now. Estimated wait ", h("strong", { class: "astro-count" }, mmss(wait)), "."),
        h("p", { class: "small muted" }, "You can close this and keep using the app. The wait carries on in the background.")));
      tutor.timer = setTimeout(tutorRender, 1000);
    } else if (!p) log.append(h("div", { class: "tutor-msg bot" }, h("p", null, `Namaste. I'm ${a.name}. Pick or create a profile first, then I can read that chart with you.`)));
    else if (!msgs.length) {
      const u = (state.me && state.me.username) || "", first = u.charAt(0).toUpperCase() + u.slice(1);
      log.append(h("div", { class: "tutor-msg bot" }, h("p", null, `Namaste${first ? " " + first : ""}, I'm ${a.name}. I have ${p.name}'s chart open. ` +
        "What would you like to understand? You can ask about a planet, a house, your dasha, transits, or anything you're studying."),
        h("p", { class: "small muted" }, "I can describe tendencies and timing. I can't promise outcomes, and I don't read for health, death, legal or money decisions.")),
        h("div", { class: "tutor-chips" }, TUTOR_EXAMPLES.map(q => h("button", { type: "button", class: "tutor-chip", onclick: () => tutorAsk(q) }, q))));
    }
    if (wait <= 0) for (const m of msgs) {
      if (m.role === "user") log.append(h("div", { class: "tutor-msg me", translate: "no" }, m.text));
      else log.append(h("div", { class: "tutor-msg bot" }, m.error ? notice("bad", m.error) : m.nodes));
    }
    if (tutor.busy && wait <= 0) log.append(h("p", { class: "astro-typing small muted" }, `${a.short} is typing`, h("span", { class: "dots", "aria-hidden": "true" }, h("i"), h("i"), h("i"))));
    const blocked = !p || !left || tutor.busy || wait > 0;
    const input = h("textarea", { rows: 2, maxlength: 500, placeholder: wait > 0 ? "You'll be able to type once connected" : left ? "Type your question…" : "Daily limit reached",
      "aria-label": "Your question", disabled: blocked,
      onkeydown: e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } } });
    const send = () => { const q = input.value.trim(); if (q) tutorAsk(q); };
    clear(panel).append(
      h("header", { class: "tutor-head" }, avatar(a),
        h("div", null, h("strong", null, a.name), h("div", { class: "small muted" }, wait > 0 ? "Connecting…" : p ? `Online · reading ${p.name}'s chart` : "Online")),
        h("button", { type: "button", class: "tutor-close", "aria-label": "Close", onclick: () => { tutor.open = false; tutorRender(); } }, "×")),
      log,
      h("form", { class: "tutor-form", onsubmit: e => { e.preventDefault(); send(); } },
        input, h("button", { class: "primary", type: "submit", disabled: blocked }, "Send")),
      h("p", { class: "tutor-foot small muted" },
        "Automated chart guide. Answers come from your calculated chart. ",
        left ? `${left} of ${TUTOR_LIMIT} questions left today.` : `You've used all ${TUTOR_LIMIT} questions for today. Come back tomorrow.`));
    log.scrollTop = log.scrollHeight;
  }
  async function tutorAsk(q) {
    const p = profile();
    if (!p || tutor.busy || waitLeft() > 0 || tutorUsed() >= TUTOR_LIMIT) return;
    const a = astrologer();
    const msgs = tutor.history[p.id] = tutor.history[p.id] || [];
    msgs.push({ role: "user", text: q });
    localStorage.setItem(tutorKey(), String(tutorUsed() + 1));
    tutor.busy = true; tutorRender();
    let reply;
    try {
      if (IS_PERSON.test(q)) {
        reply = { role: "bot", nodes: [h("p", null, `Honest answer: no. "${a.name}" is the name of this app's automated chart guide, not a person reading live. ` +
          "Every answer is worked out from the calculated chart and the app's study notes, the same way each time."),
          h("p", null, "For anything important, please speak with a practising astrologer you trust. I'm here to help you learn.")] };
      } else {
        const r = await api(`/api/profiles/${p.id}/tutor`, { method: "POST", body: { question: q, mode: simpleMode() ? "beginner" : "advanced" } });
        reply = { role: "bot", nodes: astroReply(r.blocks) };
      }
      // Pace the reply like someone reading the chart and typing: longer answers take longer, 4 to 18 seconds.
      const chars = reply.nodes.reduce((n, el) => n + el.textContent.length, 0);
      await sleep(Math.min(18000, Math.max(4000, 2500 + chars * 12)) + rnd(0, 1500));
    } catch (e) {
      reply = { role: "bot", error: e.message || "Something went wrong" };
    }
    msgs.push(reply);
    tutor.busy = false; tutorRender();
    tutor.el.querySelector("textarea")?.focus();
  }

  function about() {
    const tile = (icon, title, text) => h("div", { class: "card about-tile" },
      h("span", { class: "about-icon", "aria-hidden": "true" }, icon), h("h3", null, title), h("p", { class: "small" }, text));
    const person = (name, initials, role, text) => h("div", { class: "card astrologer" },
      h("span", { class: "avatar", "aria-hidden": "true" }, initials),
      h("div", null, h("strong", null, name), h("span", { class: "small muted role" }, role), h("p", { class: "small" }, text)));
    return h("div", { class: "about" },
      h("div", { class: "card about-hero" },
        h("img", { src: "/static/img/logo.svg", alt: "Spark" }),
        h("p", { class: "mantra" }, "Om Ganeshaya Namaha"),
        h("h1", null, "About Spark Vedic Astrology"),
        h("p", { class: "tagline" }, "Timeless Jyotish, precisely calculated and clearly explained."),
        h("p", null, "Spark Vedic Astrology brings the classical wisdom of Jyotish together with careful modern calculation. "
          + "We help you read your own chart with clarity, understand the planetary periods and transits unfolding in your life, "
          + "and learn the tradition step by step, with every insight explained rather than simply announced.")),
      h("h2", null, "What we offer"),
      h("div", { class: "about-grid" },
        tile("☉", "Accurate charts", "Birth charts, Navamsa and divisional charts computed with the Swiss Ephemeris and the Lahiri ayanamsha, in North or South Indian style."),
        tile("☾", "Readings with reasons", "Every interpretation shows the placements, lordships, dashas and transits behind it, including the factors that point the other way."),
        tile("✦", "Learn through your chart", "Lessons, quizzes and flashcards that use your own planets and houses as the worked examples.")),
      h("h2", null, "Our approach"),
      h("div", { class: "about-grid" },
        tile("📜", "Rooted in tradition", "We follow classical Parashari principles and name the convention whenever schools differ."),
        tile("🪷", "Reflection, not fear", "Astrology here is a lens for self-understanding and timing. We avoid alarming claims and guaranteed outcomes."),
        tile("🔒", "Your data stays yours", "Charts are calculated in your browser. Birth details are kept private and can be exported or deleted at any time.")),
      h("h2", null, "Our astrologer"),
      h("div", { class: "astrologers" },
        person("Acharya Vayu Vedant", "AV", "Acharya · Vedic astrologer",
          "Brings a teacher's eye to the classical texts, explaining dashas, yogas and divisional charts step by step.")),
      h("div", { class: "card about-cta" },
        h("p", null, "Have a question about your chart or the app?"),
        h("a", { class: "btn primary", href: "#/contact" }, "Contact us")),
      h("p", { class: "small muted about-note" }, "Guidance for reflection, not prediction. Your choices shape your path. ",
        state.me?.is_admin ? [h("a", { href: "#/methods" }, "Methods"), " · "] : null, h("a", { href: "#/privacy" }, "Privacy & data")));
  }

  function contact() {
    // Assembled only on click so the address is never rendered on the page or stored as one string.
    const mailParts = ["rohit.sharma.azxcd", "gmail.com"];
    const btn = h("button", { type: "button", class: "btn primary contact-mail" }, "✉ Email us");
    btn.addEventListener("click", () => { window.location.href = "mailto:" + mailParts.join("@"); });
    return h("div", { class: "about" },
      h("h1", null, "Contact us"),
      h("div", { class: "card about-hero" },
        h("p", { class: "mantra" }, "Om Ganeshaya Namaha"),
        h("p", null, "Have a question about your chart, a suggestion for the app, or want to reach our astrologer, Acharya Vayu Vedant? Write to us and we'll get back to you."),
        btn,
        h("p", { class: "small muted" }, "Opens your email app. Please don't email sensitive personal details you aren't comfortable sharing.")));
  }

  async function methods() {
    if (!state.me?.is_admin) return [h("h1", null, "Methods & conventions"), notice("bad", "Only an admin can open this page.")];
    const kids = [h("h1", null, "Methods & conventions"),
      notice("info", "Every number is computed deterministically by the engine. Nothing here is generated by an AI model.")];
    kids.push(card("Engine", kv([["Ephemeris", state.meta.engine.ephemeris], ["Engine version", state.meta.engine.version],
      ["Zodiac", "Sidereal, with the ayanamsha chosen per profile (default Lahiri)"], ["Rashi houses", "Whole-sign from the ascendant"],
      ["Ascendant", "Swiss Ephemeris houses_ex, sidereal"], ["Retrograde", "Negative daily longitude speed. Mean nodes are always retrograde"],
      ["Combustion orbs", "Moon 12°, Mars 17°, Mercury 14° (12° retro), Jupiter 11°, Venus 10° (8° retro), Saturn 15°"],
      ["Dignity order", "Moolatrikona → exaltation → own sign → debilitation → compound (panchadha) relationship"],
      ["Aspects", "All planets 7th, plus Mars 4/8, Jupiter 5/9 and Saturn 3/10. Nodes per setting"],
      ["Time zones", "IANA tz database with DST checks, plus a manual offset for pre-standard local times"]])));
    if (state.pid) {
      const { chart } = await getChart();
      kids.push(card("Charts", Object.entries(chart.vargas).map(([k, v]) => h("p", null, h("strong", null, `${k} · ${v.name}: `), v.method))),
        card("Dasha", h("p", null, chart.dasha.method)), card("Panchanga", h("p", null, chart.panchanga.method)),
        card("This profile's saved settings", kv(Object.entries(chart.settings_described))));
      kids.push(card("Roadmap (not yet implemented)", chart.roadmap_vargas.length ? h("p", null, "Divisional charts: " + chart.roadmap_vargas.join(", ") + ".") : null,
        h("p", null, "Alternative varga schemes (Jagannatha drekkana, cyclic/Kashinath hora, Somanatha navamsa), varga-specific dignity tables and Vimshopaka bala."),
        h("p", null, "Ashtakavarga reductions (shodhana), Shadbala, gochara vedha, functional benefic tables, Yogini/Chara dashas, KP and Jaimini techniques, encryption at rest.")));
    }
    return kids;
  }

  // ------------------------------------------------------------------- boot --
  const select = document.getElementById("profile-select");
  async function loadProfiles() {
    const { profiles } = await api("/api/profiles");
    state.profiles = profiles;
    window.I18N.addNames(profiles.flatMap(p => [p.name, p.name.split(" ")[0]]).map(n => [n, n]));
    if (!profiles.find(p => p.id === state.pid)) state.pid = profiles.length ? profiles[0].id : null;
    clear(select);
    if (!profiles.length) select.appendChild(h("option", { value: "" }, "No profiles"));
    profiles.forEach(p => select.appendChild(h("option", { value: p.id, selected: p.id === state.pid }, p.name)));
  }
  function selectProfile(id, hash) {
    state.pid = id;
    if (!state.viewAs) localStorage.setItem("pid", String(id));
    state.chartView = null; state.chartHL = null; state.practiceSeed = undefined;
    select.value = String(id);
    if (tutor.el) tutorRender();
    if (hash && location.hash !== hash) location.hash = hash; else route();
  }
  select.addEventListener("change", () => selectProfile(+select.value));
  const topMenu = document.getElementById("top-menu");
  topMenu.addEventListener("click", e => { if (e.target.closest(".menu-pop a, .menu-pop button")) topMenu.open = false; });
  document.addEventListener("click", e => { if (topMenu.open && !topMenu.contains(e.target)) topMenu.open = false; });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && topMenu.open) { topMenu.open = false; topMenu.querySelector("summary").focus(); } });
  window.addEventListener("hashchange", () => { if (!document.body.classList.contains("locked")) route(); });
  // Global reading style. On phones the top bar is full, so the switch lives at the top of the ⋯ menu.
  (() => {
    const btn = document.getElementById("read-toggle");
    if (!btn) return;
    const home = btn.parentElement, next = btn.nextElementSibling, menu = document.querySelector("#top-menu .menu-pop");
    btn.onclick = () => setReadMode(simpleMode() ? "detailed" : "simple");
    const mq = matchMedia("(max-width: 640px)");
    const place = () => { if (mq.matches && menu) menu.prepend(btn); else home.insertBefore(btn, next); };
    mq.addEventListener("change", place); place(); syncReadToggle();
  })();
  const langBtn = document.getElementById("lang-toggle");
  langBtn.dataset.cur = window.I18N.lang;
  langBtn.setAttribute("aria-label", window.I18N.lang === "hi" ? "भाषा: हिंदी। अंग्रेज़ी में बदलें" : "Language: English. Switch to Hindi");
  langBtn.addEventListener("click", () => window.I18N.setLang(window.I18N.lang === "hi" ? "en" : "hi"));
  initMusic();
  document.getElementById("sign-out").addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST" }); } catch (e) { /* signed out locally regardless */ }
    // Per-account choices must not carry over to whoever signs in next on this device.
    state.me = null; state.pid = null; localStorage.removeItem("pid"); localStorage.removeItem("panchangLoc");
    stopViewAs(false); document.body.classList.remove("viewing-as"); document.querySelector(".viewas-bar")?.remove();
    history.replaceState(null, "", "#/dashboard");
    showAuth(false);
  });

  // Background chant. Browsers only allow sound after a user gesture, so playback starts on the first tap or key
  // unless the user paused it earlier. Volume goes through a Web Audio gain node because iOS ignores audio.volume.
  function initMusic() {
    const hi = window.I18N.lang === "hi";
    const L = hi ? { play: "संगीत चलाएँ", pause: "संगीत रोकें", vol: "आवाज़", title: "गणेश मंत्र", down: "आवाज़ कम करें", up: "आवाज़ बढ़ाएँ" }
      : { play: "Play music", pause: "Pause music", vol: "Volume", title: "Ganesha mantra", down: "Lower volume", up: "Raise volume" };
    const box = document.getElementById("music"), playBtn = document.getElementById("music-play"), volBox = document.getElementById("music-vol");
    const range = document.getElementById("music-range"), pct = document.getElementById("music-pct");
    // The top bar is transformed (hide on scroll), which would trap a fixed child, so phones host the player on <body>.
    const home = box.parentElement, anchor = box.nextElementSibling, phone = window.matchMedia("(max-width: 640px)");
    const place = () => { if (phone.matches) document.body.appendChild(box); else home.insertBefore(box, anchor); };
    place(); phone.addEventListener("change", place);
    const audio = new Audio("/static/audio/ganesha-mantra.mp3");
    audio.loop = true; audio.preload = "none";
    let vol = Math.max(0, Math.min(100, parseInt(localStorage.getItem("musicVol") ?? "25", 10) || 0));
    let off = localStorage.getItem("music") === "off";
    let ctx = null, gain = null;
    const t0 = parseFloat(sessionStorage.getItem("musicAt") || "0");
    if (t0 > 0) audio.currentTime = t0;
    window.addEventListener("pagehide", () => sessionStorage.setItem("musicAt", String(audio.currentTime || 0)));
    const applyVol = () => { if (gain) gain.gain.value = vol / 100; else audio.volume = vol / 100; };
    const sync = () => {
      const on = !audio.paused;
      box.classList.toggle("on", on); box.classList.toggle("muted", vol === 0);
      playBtn.setAttribute("aria-label", on ? L.pause : L.play); playBtn.title = on ? L.pause : L.play;
      range.value = vol; pct.textContent = `${vol}%`;
    };
    const start = () => {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC) {
        try { ctx = new AC(); gain = ctx.createGain(); ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination); audio.volume = 1; }
        catch { ctx = null; gain = null; }
      }
      applyVol();
      return Promise.all([ctx ? ctx.resume() : null, audio.play()]).then(() => {
        if (ctx && ctx.state !== "running") { audio.pause(); throw new Error("blocked"); }
      });
    };
    const kick = e => {
      if (off || box.contains(e.target)) return;
      start().then(() => drop()).catch(() => {});
    };
    const drop = () => ["pointerdown", "keydown"].forEach(t => document.removeEventListener(t, kick, true));
    ["pointerdown", "keydown"].forEach(t => document.addEventListener(t, kick, true));
    playBtn.addEventListener("click", () => {
      if (audio.paused) { off = false; localStorage.setItem("music", "on"); drop(); start().catch(() => {}); }
      else { off = true; localStorage.setItem("music", "off"); audio.pause(); }
    });
    const setVol = v => { vol = Math.max(0, Math.min(100, Math.round(v))); localStorage.setItem("musicVol", String(vol)); applyVol(); sync(); };
    range.addEventListener("input", () => setVol(+range.value));
    volBox.querySelectorAll(".mp-step").forEach(b => {
      b.setAttribute("aria-label", +b.dataset.d < 0 ? L.down : L.up);
      b.addEventListener("click", () => setVol(vol + +b.dataset.d));
    });
    volBox.querySelector("summary").setAttribute("aria-label", L.vol); volBox.querySelector("summary").title = L.vol;
    range.setAttribute("aria-label", L.vol); volBox.querySelector(".mp-title").textContent = L.title;
    document.addEventListener("click", e => { if (volBox.open && !volBox.contains(e.target)) volBox.open = false; });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && volBox.open) { volBox.open = false; volBox.querySelector("summary").focus(); } });
    audio.addEventListener("play", sync); audio.addEventListener("pause", sync);
    sync();
    if (!off) start().then(drop).catch(() => {});
  }

  (async function boot() {
    try {
      state.meta = await api("/api/meta");
      const st = await api("/api/auth/status");
      if (st.authenticated) { state.me = st.user; return enterApp(); }
      if (st.setup_needed) {
        lockChrome(true);
        return clear(view).appendChild(card("Create the first account", h("p", null, "No account exists yet. From the project folder run: npm run set-password:remote (or :local for development) to create the admin account, then reload.")));
      }
      showAuth(st.setup_needed);
    } catch (e) { clear(view).appendChild(errBox(e)); }
  })();
})();
