// Harbor City Cup — the players: squad creation from formations, movement with
// stamina (sprinting drains, tired legs slow), and drawing readable kits.
import { PITCH, PITCH_CX, PITCH_CY, PLAYER_R, FORMATIONS, DOCKERS_NAMES, OPPONENT_NAMES } from './config.js';

const ROLES = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW'];

export function createSquad(club, isHome, formationId, names) {
  const formation = FORMATIONS[formationId];
  const players = [];
  for (let i = 0; i < 6; i++) {
    const spot = formation.spots[i];
    // Home attacks right (x grows toward the enemy goal); away is mirrored.
    const fx = isHome ? spot[0] : 1 - spot[0];
    const fy = spot[1];
    const x = PITCH.x + PITCH.w * fx;
    const y = PITCH.y + PITCH.h * fy;
    players.push({
      team: isHome ? 'home' : 'away',
      club,
      role: ROLES[i],
      num: i === 0 ? 1 : i + 3,
      name: names[i],
      x, y, hx: x, hy: y, // formation anchor (home position)
      vx: 0, vy: 0,
      facing: isHome ? 0 : Math.PI,
      stamina: 100,
      sprinting: false,
      controlled: false,
      tackleCd: 0,
      dive: 0, diveX: 0, diveY: 0,
      speed: i === 0 ? 175 : 195 + (club.strength - 65) * 1.5,
      kickCd: 0,
    });
  }
  return players;
}

// Re-anchor a squad to a formation (called when tactics change between matches).
export function applyFormation(players, formationId, isHome) {
  const formation = FORMATIONS[formationId];
  players.forEach((p, i) => {
    const spot = formation.spots[i];
    const fx = isHome ? spot[0] : 1 - spot[0];
    p.hx = PITCH.x + PITCH.w * fx;
    p.hy = PITCH.y + PITCH.h * spot[1];
  });
}

// Move a player toward a target point. Returns true while sprinting.
export function movePlayerToward(p, tx, ty, dt, mods, weather) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    p.sprinting = false;
    return false;
  }
  const tired = 0.55 + 0.45 * (p.stamina / 100); // tired legs slow
  const wantSprint = p.wantSprint && p.stamina > 6 && dist > 60;
  const speed = p.speed * tired * (wantSprint ? 1.45 * mods.sprint : 1);
  p.vx = (dx / dist) * speed;
  p.vy = (dy / dist) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = Math.atan2(p.vy, p.vx);
  p.sprinting = wantSprint;
  // Stamina: sprinting drains (worse in the wet), standing still recovers fastest.
  const drain = weather.staminaDrain * mods.drain;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - 24 * drain * dt);
  else p.stamina = Math.min(100, p.stamina + 11 * mods.regen * dt);
  return wantSprint;
}

export function clampToPitch(p) {
  const m = 14;
  p.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.w - m, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, p.y));
}

// Keep two players from standing inside each other.
export function separatePlayers(all) {
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

export function drawPlayer(ctx, p, isControlled, showStamina) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R * 0.7, PLAYER_R, PLAYER_R * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Selection ring under the controlled player, plus a stamina arc.
  if (isControlled) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
    ctx.stroke();
    if (showStamina) {
      ctx.strokeStyle = p.stamina > 35 ? '#4ade80' : '#f87171';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 10, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
      ctx.stroke();
    }
  }
  // Body: shirt circle with trim ring and shorts wedge.
  ctx.fillStyle = p.club.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.club.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick: which way the player is looking.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_R + 4), p.y + Math.sin(p.facing) * (PLAYER_R + 4));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Goalkeeper wears gloves: yellow cuffs.
  if (p.role === 'GK') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(p.x - 9, p.y - 6, 3, 0, Math.PI * 2);
    ctx.arc(p.x + 9, p.y - 6, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The nearest outfield player to the ball on a team.
export function nearestOutfield(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
