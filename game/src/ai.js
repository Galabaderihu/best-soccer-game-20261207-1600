// Harbor City Cup — the brains: opponent attackers and defenders, the player's
// AI teammates, and both goalkeepers. Nobody here is a progress bar.
import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, PLAYER_R } from './config.js';
import { movePlayerToward, clampToPitch } from './players.js';
import { shootBall, passBall } from './ball.js';

// Where a player should stand when their team does not have the ball: their
// formation anchor, shifted toward the ball so the shape stays compact.
export function defensiveAnchor(p, ball, isHome) {
  const shift = isHome ? 1 : -1;
  const pull = 0.22;
  const ax = p.hx + (ball.x - PITCH_CX) * pull * 0.35;
  const ay = p.hy + (ball.y - PITCH_CY) * pull * 0.35;
  return { x: ax, y: ay };
}

// Where a player should stand when their team has the ball: push up, spread wide.
export function attackingAnchor(p, ball, isHome) {
  const dir = isHome ? 1 : -1;
  const ax = p.hx + dir * 70 + (ball.x - PITCH_CX) * 0.12;
  const ay = p.hy + (ball.y - PITCH_CY) * 0.1;
  return { x: ax, y: ay };
}

// Pick the best pass target: a teammate ahead of the ball, open, in the facing cone.
export function choosePassTarget(carrier, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const t of teammates) {
    if (t === carrier || t.role === 'GK') continue;
    const dx = t.x - carrier.x;
    const dy = t.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 40 || dist > 520) continue;
    const forward = carrier.team === 'home' ? dx : -dx;
    const score = forward * 1.6 - dist * 0.4 + Math.abs(dy) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

// The goalkeeper: hug the goal line, track the ball, and dive at shots on target.
export function updateGoalkeeper(gk, ball, dt, mods, isHome) {
  const goalX = isHome ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
  const diveRange = 95 * mods.keeper;
  if (ball.owner && ball.owner.team !== gk.team) {
    // A shot is coming if the ball is loose, fast, and heading at this goal.
    const incoming = !ball.owner && Math.hypot(ball.vx, ball.vy) > 300;
    if (incoming) {
      const headingHere = isHome ? ball.vx < 0 : ball.vx > 0;
      const onTarget = Math.abs(ball.y - PITCH_CY) < GOAL_HALF + 40;
      if (headingHere && onTarget && Math.abs(ball.x - goalX) < 420) {
        // Dive toward the ball's line.
        const targetY = Math.max(PITCH_CY - GOAL_HALF - 10, Math.min(PITCH_CY + GOAL_HALF + 10, ball.y));
        gk.dive = 0.5;
        gk.diveX = goalX + (isHome ? 26 : -26);
        gk.diveY = targetY;
      }
    }
  }
  if (gk.dive > 0) {
    gk.dive -= dt;
    const k = Math.min(1, dt * 7);
    gk.x += (gk.diveX - gk.x) * k;
    gk.y += (gk.diveY - gk.y) * k;
    return;
  }
  // Idle: stay on the line, shuffle with the ball's height up the pitch.
  const trackY = PITCH_CY + (ball.y - PITCH_CY) * 0.45;
  const tx = goalX;
  const ty = Math.max(PITCH_CY - GOAL_HALF - 24, Math.min(PITCH_CY + GOAL_HALF + 24, trackY));
  const dx = tx - gk.x;
  const dy = ty - gk.y;
  const d = Math.hypot(dx, dy);
  if (d > 3) {
    const sp = 200;
    gk.x += (dx / d) * sp * dt;
    gk.y += (dy / d) * sp * dt;
    gk.facing = Math.atan2(dy, dx);
  }
  clampToPitch(gk);
}

// One AI outfield player, for one frame. `ctx` carries the match situation.
export function updateAiPlayer(p, ctx, dt) {
  const { ball, home, away, mods, weather, pressing, time } = ctx;
  const myTeam = p.team === 'home' ? home : away;
  const oppTeam = p.team === 'home' ? away : home;
  const weHaveIt = ball.owner && ball.owner.team === p.team;
  const oppHasIt = ball.owner && ball.owner.team !== p.team;
  const goalX = p.team === 'home' ? PITCH.x + PITCH.w : PITCH.x; // the goal we attack
  const ourGoalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  p.wantSprint = false;

  // --- With the ball: dribble at the goal, pass if pressed, shoot in range.
  if (ball.owner === p) {
    const distToGoal = Math.hypot(goalX - p.x, PITCH_CY - p.y);
    const nearestOpp = nearestOf(oppTeam, p.x, p.y);
    const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) : 999;
    // Shoot when close and roughly central.
    if (distToGoal < 300 && Math.abs(p.y - PITCH_CY) < 190 && p.kickCd <= 0) {
      const aimY = PITCH_CY + (Math.random() < 0.5 ? -1 : 1) * (Math.random() * GOAL_HALF * 0.75);
      shootBall(ball, p.x, p.y, goalX, aimY, 0.55 + Math.random() * 0.4, weather);
      ball.lastTouch = p.team;
      p.kickCd = 1.2;
      ctx.onShot(p, distToGoal);
      return;
    }
    // Pass when a defender is breathing down our neck.
    if (oppDist < 52 && p.kickCd <= 0) {
      const target = choosePassTarget(p, myTeam);
      if (target) {
        passBall(ball, p.x, p.y, target.x + target.vx * 0.25, target.y + target.vy * 0.25, 430, weather);
        ball.lastTouch = p.team;
        p.kickCd = 0.8;
        ctx.onPass(p);
        return;
      }
    }
    // Otherwise dribble toward goal, veering away from the nearest defender.
    let tx = goalX;
    let ty = PITCH_CY + (p.y > PITCH_CY ? -60 : 60) * 0.4;
    if (nearestOpp && oppDist < 90) {
      ty = p.y + (p.y > nearestOpp.y ? 70 : -70);
    }
    p.wantSprint = distToGoal < 420 && oppDist < 130;
    movePlayerToward(p, tx, ty, dt, mods, weather);
    clampToPitch(p);
    return;
  }

  // --- Opponent has it: the closest hunter presses, the next cuts the lane.
  if (oppHasIt) {
    const carrier = ball.owner;
    const dToCarrier = Math.hypot(carrier.x - p.x, carrier.y - p.y);
    const hunters = myTeam.filter((q) => q.role !== 'GK');
    const closest = hunters.reduce((a, b) =>
      Math.hypot(b.x - carrier.x, b.y - carrier.y) < Math.hypot(a.x - carrier.x, a.y - carrier.y) ? b : a);
    const second = hunters
      .filter((q) => q !== closest)
      .reduce((a, b) => (a && Math.hypot(b.x - carrier.x, b.y - carrier.y) < Math.hypot(a.x - carrier.x, a.y - carrier.y) ? b : a), null);
    if (p === closest && dToCarrier < pressing.chaseRadius) {
      p.wantSprint = dToCarrier > 120;
      movePlayerToward(p, carrier.x, carrier.y, dt, mods, weather);
      // Tackle when close: a lunge that can win the ball.
      if (dToCarrier < PLAYER_R * 2 + 6 && p.tackleCd <= 0) {
        p.tackleCd = 1.1;
        const winChance = 0.55 + pressing.pressBonus;
        if (Math.random() < winChance * mods.tackle) {
          ball.owner = p;
          ball.lastTouch = p.team;
          ctx.onTackle(p);
        }
      }
    } else if (p === second) {
      // Cut the passing lane between carrier and their goal.
      const mx = (carrier.x + ourGoalX) / 2;
      const my = (carrier.y + PITCH_CY) / 2;
      movePlayerToward(p, mx, my, dt, mods, weather);
    } else {
      const a = defensiveAnchor(p, ball, p.team === 'home');
      movePlayerToward(p, a.x, a.y, dt, mods, weather);
    }
    clampToPitch(p);
    return;
  }

  // --- Loose ball: the nearest player on each side goes for it.
  const dBall = Math.hypot(ball.x - p.x, ball.y - p.y);
  const myClosest = nearestOf(myTeam, ball.x, ball.y);
  if (p === myClosest && dBall < 420) {
    p.wantSprint = dBall > 100;
    movePlayerToward(p, ball.x, ball.y, dt, mods, weather);
  } else if (weHaveIt) {
    const a = attackingAnchor(p, ball, p.team === 'home');
    movePlayerToward(p, a.x, a.y, dt, mods, weather);
  } else {
    const a = defensiveAnchor(p, ball, p.team === 'home');
    movePlayerToward(p, a.x, a.y, dt, mods, weather);
  }
  clampToPitch(p);
}

function nearestOf(team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of team) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
