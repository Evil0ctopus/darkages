import { it } from "vitest";
import encounters from "../data/encounters.json";
import { createBattle } from "../src/battle.js";
import { aiTurn } from "../src/battleAi.js";
import { createRiftBattle } from "../src/rift.js";

// Balance probe: AI plays both sides, so rates are indicative, not exact. Run with `npm run sim`.
// Tune with SIM_TRIALS (default 10), SIM_LEVELS (default 6,12,18,24) and SIM_FILTER (substring of an encounter id).
const TRIALS = Number(process.env.SIM_TRIALS ?? 10);
const LEVELS = (process.env.SIM_LEVELS ?? "6,12,18,24").split(",").map(Number);
const FILTER = process.env.SIM_FILTER ?? "";

const xpFor = (lv) => 50 * (lv - 1) ** 2;
const ROLES = ["knight", "archer", "white_healer", "black_mage"];
const WEAPON = { iron: { knight: "iron_sword", archer: "ironbark_bow", white_healer: "ironbark_staff", black_mage: "ironbark_staff" },
  mithril: { knight: "mithril_sword", archer: "mithril_bow", white_healer: "mithril_staff", black_mage: "mithril_staff" },
  ember: { knight: "ember_blade", archer: "mithril_bow", white_healer: "mithril_staff", black_mage: "mithril_staff" } };
const TIERS = {
  none: () => ({}),
  copper: () => ({ armor: "copper_mail" }),
  iron: (id) => ({ armor: "iron_mail", weapon: WEAPON.iron[id] }),
  mithril: (id) => ({ armor: "mithril_mail", weapon: WEAPON.mithril[id] }),
  ember: (id) => ({ armor: "ember_plate", weapon: WEAPON.ember[id], accessory: "ember_charm" }),
};

const party = (level, tier) => ROLES.map((id) => ({ id, xp: xpFor(level), equip: TIERS[tier](id) }));

function winRate(make) {
  let won = 0;
  for (let t = 0; t < TRIALS; t++) {
    let b = make();
    for (let i = 0; i < 2000 && !b.result; i++) b = aiTurn(b);
    if (b.result === "win") won++;
  }
  return Math.round((won / TRIALS) * 100);
}

const pad = (s, n) => String(s).padEnd(n);
const out = (s = "") => process.stdout.write(`${s}\n`);

it("encounter win rates by gear tier and level", () => {
  out(`\nWin % over ${TRIALS} trials (AI-controlled party of ${ROLES.length}). Columns: level / gear tier.`);
  const cols = LEVELS.flatMap((lv) => Object.keys(TIERS).map((tier) => [lv, tier]));
  out(pad("encounter", 22) + cols.map(([lv, t]) => pad(`${lv}/${t}`, 12)).join(""));
  for (const id of Object.keys(encounters).filter((e) => e.includes(FILTER))) {
    out(pad(id, 22) + cols.map(([lv, tier]) => pad(`${winRate(() => createBattle(party(lv, tier), id))}`, 12)).join(""));
  }
}, 600_000);

it("rift floor win rates", () => {
  const floors = (process.env.SIM_FLOORS ?? "1,3,5,8,10,15,20,25").split(",").map(Number);
  const setups = [[12, "iron"], [18, "mithril"], [24, "mithril"], [24, "ember"], [30, "ember"]];
  out(`\nRift floors (seed 0): ${TRIALS} trials`);
  out(pad("floor", 8) + setups.map(([lv, t]) => pad(`${lv}/${t}`, 12)).join(""));
  for (const f of floors) {
    out(pad(f, 8) + setups.map(([lv, tier]) => pad(`${winRate(() => createRiftBattle(party(lv, tier), f, 0))}`, 12)).join(""));
  }
}, 600_000);
