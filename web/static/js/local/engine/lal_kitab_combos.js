// All planet-chapter rules (paraphrased) and the matcher that picks the ones true for a chart.
import { LK_COMBOS_A } from "./lal_kitab_combos_a.js";
import { LK_COMBOS_B } from "./lal_kitab_combos_b.js";
import { LK_COMBOS_C } from "./lal_kitab_combos_c.js";
import { LK_COMBOS_D } from "./lal_kitab_combos_d.js";
import { evalCond, describeCond } from "./lal_kitab_cond.js";

export const LK_COMBOS = [...LK_COMBOS_A, ...LK_COMBOS_B, ...LK_COMBOS_C, ...LK_COMBOS_D];

// Rules for `planet` in `house` that hold for H. A rule that is only the bare placement is marked plain.
export function combosFor(planet, house, H) {
  return LK_COMBOS.filter((r) => r.planet === planet && r.house === house && evalCond(r.when, H)).map((r) => {
    const plain = !!r.when.in && r.when.in[0] === planet;
    return { id: r.id, tone: r.tone || "neutral", text: r.text, remedy: r.remedy || null, ages: r.ages || null,
      combo: !plain, why: plain ? null : describeCond(r.when) };
  });
}
