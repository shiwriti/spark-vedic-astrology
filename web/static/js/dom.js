/* Safe DOM helpers: every string becomes a text node; no innerHTML anywhere. */
(function () {
  "use strict";
  const SVGNS = "http://www.w3.org/2000/svg";

  function apply(el, attrs, isSvg) {
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "class") el.setAttribute("class", Array.isArray(v) ? v.filter(Boolean).join(" ") : v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else if (k === "style") el.style.cssText = String(v); // CSSOM is allowed under the strict CSP; style attributes are not

      else if (k === "value" && !isSvg) el.value = v;
      else if (k === "checked" || k === "selected" || k === "disabled") el[k] = !!v;
      else if (k === "href" && !/^(#|\/|blob:)/.test(String(v)) && !/^mailto:[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(String(v))) continue; // only local/blob links or a plain mailto
      else el.setAttribute(k, v === true ? "" : String(v));
    }
  }

  function append(el, kids) {
    for (const c of kids.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs && (attrs instanceof Node || typeof attrs !== "object" || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    apply(el, attrs, false);
    return append(el, kids);
  }

  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(SVGNS, tag);
    apply(el, attrs, true);
    return append(el, kids);
  }

  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  /* Paragraphs from plain text with blank-line breaks. */
  function paras(text) { return String(text || "").split(/\n\s*\n/).map(p => h("p", null, p.trim())); }

  window.DOM = { h, s, clear, paras };
})();
