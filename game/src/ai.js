// ai.js — the brains on the pitch: teammates who hold their shape and make
// runs, opponents who press, dribble, pass and shoot, and keepers who read
// the ball and dive. Every decision is a small, named rule, not a black box.

import { PITCH } from './pitch.js';

// Where a player should stand when their team does not have the ball: their
// formation spot, pulled toward the ball so the shape stays compact.
export function defensiveSpot(player, ball, attackingRight) {
  const fx = attackingRight ? player.homeX : PITCH.w - player.homeX;
  const pull = 0.35;
  const sx = fx + (ball.x - fx) * pull * 0.45;
  const sy = player.homeY + (ball.y - player.homeY) * pull * 0.45;
  return { x: sx, y: sy };
}

// Where a supporting teammate stands when their team has the ball: ahead of
// the carrier, in space, offering a pass.
export function supportSpot(player, ball, attackingRight) {
  const dir = attackingRight ? 1 : -1;
  const fx = attackingRight ? player.homeX : PITCH.w - player.homeX;
  const ahead = fx + dir * 130;
  const sx = Math.max(60, Math.min(PITCH.w - 60, ahead + (ball.x - ahead) * 0.25));
  const sy = Math.max(50, Math.min(PITCH.h - 50, player.homeY + (ball.y - player.homeY) * 0.3));
  return { x: sx, y: sy };
}

// Pick the best pass target for a carrier: the teammate most open in the
// direction of play, preferring forward passes, avoiding a marked man.
export function choosePassTarget(carrier, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const dx = mate.x - carrier.x, dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 520) continue;
    // Forward is good; sideways is fine; backwards only if desperate.
    const forward = carrier.isHome ? dx : -dx;
    let score = 90 + forward * 0.45 - dist * 0.12;
    // A defender breathing down the receiver's neck ruins the pass.
    let nearestOpp = Infinity;
    for (const opp of opponents) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    score += Math.min(60, nearestOpp * 0.8);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// Should the carrier shoot? Close in, roughly in front of goal, and not
// under a heavy press — or from distance when the team has a long-shot edge.
export function shouldShoot(carrier, goalX, goalY, opponents, longShotBonus) {
  const dx = goalX - carrier.x, dy = goalY - carrier.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.abs(Math.atan2(dy, dx) - (carrier.isHome ? 0 : Math.PI));
  let pressed = false;
  for (const opp of opponents) {
    if (Math.hypot(opp.x - carrier.x, opp.y - carrier.y) < 46) { pressed = true; break; }
  }
  const range = 250 + longShotBonus * 90;
  if (dist < range && angle < 0.9) return pressed ? Math.random() < 0.75 : Math.random() < 0.55;
  if (dist < 130 && angle < 1.2) return true;
  return false;
}

// The keeper: shuffle along the goal line tracking the ball, rush out when a
// loose ball drops close, and dive at a shot that is already on its way.
// `attackingRight` is the direction this keeper's team attacks, so the goal
// they defend is the other end.
export function keeperTarget(keeper, ball, attackingRight) {
  const goalX = attackingRight ? 0 : PITCH.w;
  const dir = attackingRight ? 1 : -1; // step out from the line toward the pitch
  // Loose ball near the box: come and claim it.
  if (!ball.owner && Math.abs(ball.x - goalX) < 170 && Math.abs(ball.y - PITCH.h / 2) < 190) {
    return { x: ball.x, y: ball.y, rush: true };
  }
  // Otherwise hold a line a few steps out, level with the ball.
  const ty = PITCH.h / 2 + (ball.y - PITCH.h / 2) * 0.42;
  return { x: goalX + dir * 26, y: Math.max(PITCH.h / 2 - 95, Math.min(PITCH.h / 2 + 95, ty)), rush: false };
}

// Will this keeper save a shot heading for the goal? Reflexes, distance and
// the shot's height all count; a well-placed shot beats a slow keeper.
export function keeperSaves(keeperSaveBonus, shotSpeed, shotHeight, distToGoal) {
  const base = 0.30 + keeperSaveBonus;
  const speedPenalty = Math.min(0.22, (shotSpeed - 600) / 2400);
  const heightBonus = shotHeight > 18 ? 0.06 : 0; // high shots are harder to reach
  const closeBonus = distToGoal < 150 ? -0.10 : 0; // point-blank is hard to stop
  return Math.random() < Math.max(0.05, Math.min(0.75, base - speedPenalty + heightBonus + closeBonus));
}

// A presser closes the carrier down; a tackle lands when close and timed.
export function tackleChance(tackler, carrier, tacklingBonus) {
  const d = Math.hypot(tackler.x - carrier.x, tackler.y - carrier.y);
  if (d > 34) return 0;
  const closeness = 1 - d / 34;
  return 0.28 + closeness * 0.5 + tacklingBonus;
}
