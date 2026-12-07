// Harbor City Cup — tactics: 3 formations x 3 pressing styles, plus the modifiers
// that training upgrades, morale and the weather fold into a team's numbers.
import { FORMATIONS, PRESSING, WEATHER, UPGRADES } from './config.js';

const UPGRADES_BY_ID = {};
for (const u of UPGRADES) UPGRADES_BY_ID[u.id] = u;

// Collapse the career's owned upgrades into one multiplier table.
export function upgradeModifiers(ownedIds) {
  const m = {
    sprint: 1, drain: 1, regen: 1, passAcc: 1, passSpeed: 1,
    shotPower: 1, shotAcc: 1, keeper: 1, tackle: 1, grip: 1, calm: 1,
  };
  for (const id of ownedIds) {
    const u = UPGRADES_BY_ID[id];
    if (!u) continue;
    for (const [k, v] of Object.entries(u.apply)) {
      if (k in m) m[k] = m[k] * v;
    }
  }
  return m;
}

// Morale (0-100) bends speed and passing a little either way.
export function moraleFactor(morale) {
  return 0.92 + (morale / 100) * 0.16;
}

export function weatherFor(round) {
  return WEATHER[round.weather];
}

// Effective stamina drain for a team under this weather, pressing style and upgrades.
export function staminaDrainFactor(weather, pressingId, mods) {
  const wet = weather.staminaDrain;
  const gripRelief = mods.grip < 1 ? 1 - (wet - 1) * (1 - mods.grip) : 1;
  return wet * gripRelief * PRESSING[pressingId].staminaCost * mods.drain;
}

// How far a team's players will chase the ball, given the pressing style.
export function chaseRadius(pressingId) {
  return PRESSING[pressingId].chaseRadius;
}

export function formationName(id) {
  return FORMATIONS[id].name;
}

export function pressingName(id) {
  return PRESSING[id].name;
}
