// Loads generated JSON from web/static/data: same-origin fetch in the browser, fs in node (tests).
const cache = new Map();

export function loadJSON(name) {
  if (!/^[a-z]+\.json$/.test(name)) throw new Error("bad data file");
  if (!cache.has(name)) {
    const url = new URL(`../../data/${name}`, import.meta.url);
    const p = (async () => {
      if (url.protocol === "file:") {
        const fs = await import("node:fs/promises");
        return JSON.parse(await fs.readFile(url, "utf8"));
      }
      const r = await fetch(url, { credentials: "same-origin" });
      if (!r.ok) throw new Error(`Could not load ${name}`);
      return r.json();
    })();
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return cache.get(name);
}
