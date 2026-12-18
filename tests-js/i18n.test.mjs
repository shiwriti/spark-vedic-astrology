import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Load the browser translation layer in Hindi mode with a small dictionary and no live DOM.
function load(dict) {
  const store = { lang: "hi" };
  const window = { I18N_HI: dict };
  const ctx = {
    window, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { documentElement: {}, body: null, addEventListener() {} }, location: {},
  };
  vm.runInNewContext(readFileSync(new URL("../web/static/js/i18n.js", import.meta.url), "utf8"), ctx);
  return window.I18N;
}

test("names, numbers and house refs become placeholders", () => {
  const I = load({});
  const t = I.templatize("Mars in Aries, H6 at 12.5°");
  assert.equal(t.key, "{0} in {1}, {2} at {3}");
  assert.deepEqual([...t.vals], ["मंगल", "मेष", "भाव 6", "12.5°"]);
  assert.deepEqual([...I.templatize("the 10th house of Purva Phalguni").vals], ["दसवाँ", "पूर्व फाल्गुनी"]);
});

test("templates translate with reordered placeholders and fall back to English", () => {
  const I = load({ "{0} in {1}": "{1} में {0}", "{0} in {1}.": "{1} में {0}।", "Simple": "सरल", "It works.": "यह चलता है।" });
  assert.equal(I._translate("Saturn in Pisces"), "मीन में शनि");
  assert.equal(I._translate("  Simple "), "  सरल ");
  assert.equal(I._translate("Unknown words here"), null);
  assert.ok(I.misses().includes("Unknown words here"));
  // Multi-sentence text translates only when every sentence is known.
  assert.equal(I._translate("Saturn in Pisces. It works."), "मीन में शनि। यह चलता है।");
  assert.equal(I._translate("Saturn in Pisces. Not known."), null);
});

test("registered names are placeholders and keep their given form", () => {
  const I = load({ "Namaste {0}, I'm {1}.": "नमस्ते {0}, मैं {1} हूँ।" });
  I.addNames([["Pavan", "Pavan"], ["Pt. Raghunath Shastri", "पं. रघुनाथ शास्त्री"]]);
  assert.equal(I._translate("Namaste Pavan, I'm Pt. Raghunath Shastri."), "नमस्ते Pavan, मैं पं. रघुनाथ शास्त्री हूँ।");
});
