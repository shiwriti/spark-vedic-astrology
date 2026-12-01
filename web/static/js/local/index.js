// Browser entry: initialise the Swiss Ephemeris WASM once, then expose the local compute API.
import SwissEph from "../../vendor/swisseph/sweph.js";
import { setSwe } from "./engine/ephemeris.js";
import { ApiError, chartSnapshot, handle, validateProfile } from "./api.js";

let initP = null;
export function init() {
  if (!initP) {
    initP = (async () => {
      const swe = new SwissEph();
      await swe.initSwissEph();
      setSwe(swe);
    })();
    initP.catch(() => { initP = null; });
  }
  return initP;
}

const api = {
  ApiError,
  validateProfile,
  handle: async (...a) => { await init(); return handle(...a); },
  chartSnapshot: async (...a) => { await init(); return chartSnapshot(...a); },
};
export default api;

await init();
if (typeof window !== "undefined") {
  window.LocalAPI = api;
  window.LocalAPIReady = true;
  if (typeof document !== "undefined") document.dispatchEvent(new Event("localapi-ready"));
}
