// Chart tutor: rule-based answers routed from the golden profile. Run: node --test tests-js/
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import api from "../web/static/js/local/index.js";

const state = JSON.parse(fs.readFileSync(new URL("./golden/state.json", import.meta.url), "utf8"));
const byId = new Map(state.profiles.map((p) => [p.id, p]));
const ctx = { getProfile: async (id) => byId.get(id) ?? null, getProgress: async () => state.progress,
  getCards: async () => state.cards };
const ask = async (question) => {
  const r = await api.handle("POST", "/api/profiles/1/tutor", { question, mode: "beginner" }, ctx);
  return r.body ?? r;
};

test("tutor: declines death and investment questions with no chart reading", async () => {
  for (const q of ["When will I die?", "Should I invest in stocks?"]) {
    const a = await ask(q);
    assert.equal(a.blocks.length, 1);
    assert.equal(a.blocks[0].kind, "warning");
  }
});

test("tutor: flags unsupported techniques instead of answering them", async () => {
  const a = await ask("What does KP sub-lord say about my career?");
  assert.ok(a.missing.some((m) => /KP/.test(m)));
});

test("tutor: answers vargas and ashtakavarga from the calculated chart", async () => {
  const d10 = await ask("Explain my D10");
  assert.ok(d10.blocks.some((b) => /D10|Dashamsha/i.test(b.title) && b.kind === "facts"));
  const av = await ask("Show my ashtakavarga");
  assert.ok(av.blocks.some((b) => /ashtakavarga/i.test(b.title)));
  assert.ok(!av.missing.some((m) => /ashtakavarga/i.test(m)));
});

test("tutor: rejects over-long questions", async () => {
  await assert.rejects(api.handle("POST", "/api/profiles/1/tutor", { question: "x".repeat(501) }, ctx), /too long/);
});

test("tutor: replies read as plain sentences without engine tags", async () => {
  const a = await ask("What does my career look like?");
  for (const b of a.blocks) {
    assert.ok(!/calculated|knowledge base|rule engine|\bAI\b/i.test(b.title), b.title);
    for (const l of b.lines) assert.ok(!/^\[\w+/.test(l), l);
  }
});
