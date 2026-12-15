// Node benchmark: node tests-js/bench.mjs
import fs from "node:fs";
const state = JSON.parse(fs.readFileSync(new URL("./golden/state.json", import.meta.url), "utf8"));
const p = state.profiles.find((x) => x.id === 1);
const ctx = { getProfile: async () => p, getProgress: async () => ({}), getCards: async () => ({}) };
const t = async (label, f) => { const s = performance.now(); await f(); return [label, +(performance.now() - s).toFixed(1)]; };
const t0 = performance.now();
const { default: api } = await import("../web/static/js/local/index.js");
await api.handle("GET", "/api/meta", null, ctx);
console.log("init (wasm + data)", +(performance.now() - t0).toFixed(1), "ms");
for (const [run, date] of [["cold", "2026-12-01"], ["new date", "2027-03-15"], ["warm", "2027-03-15"]]) {
  const q = `date=${date}`, rows = [];
  rows.push(await t("chart", () => api.handle("GET", `/api/profiles/1/chart?${q}`, null, ctx)));
  rows.push(await t("sensitivity", () => api.handle("GET", `/api/profiles/1/sensitivity?${q}`, null, ctx)));
  rows.push(await t("interpret", () => api.handle("GET", `/api/profiles/1/interpret?${q}&theme=career`, null, ctx)));
  rows.push(await t("timeline pd=1", () => api.handle("GET", `/api/profiles/1/timeline?${q}&pd=1`, null, ctx)));
  rows.push(await t("panchang", () => api.handle("GET", `/api/panchang?lat=17.38&lon=78.46&tz=Asia%2FKolkata&${q}`, null, ctx)));
  console.log(run, rows.map(([l, ms]) => `${l} ${ms}ms`).join(", "), "total", rows.reduce((a, r) => a + r[1], 0).toFixed(1), "ms");
}
