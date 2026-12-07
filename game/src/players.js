// players.js — the footballers: how they run, tire, sprint and recover, and
// how they are drawn so the two kits stay readable at a glance. Stamina is
// the resource that makes shaping a move matter more than chasing the ball.

import { PITCH } from './pitch.js';

export const BASE_SPEED = 215; // pitch units per second, a fit outfield player

export class Player {
  constructor(team, squadEntry, index, isHome) {
    this.team = team;
    this.name = squadEntry.name;
    this.number = squadEntry.number;
    this.role = squadEntry.role;
    this.index = index; // 0 = keeper, 1..4 outfield
    this.isHome = isHome;
    this.x = PITCH.w / 2; this.y = PITCH.h / 2;
    this.vx = 0; this.vy = 0;
    this.facing = isHome ? 0 : Math.PI;
    this.stamina = 100;
    this.maxStamina = 100;
    this.hasBall = false;
    this.tackleCooldown = 0;
    this.stunned = 0; // brief pause after a hard tackle
    this.homeX = this.x; this.homeY = this.y; // formation spot, set by the match
    this.goals = 0;
  }

  get tired() { return this.stamina < 35; }

  // Move toward a target point. `sprint` drains stamina for extra pace.
  // Returns nothing; the match reads vx/vy to animate the dribble.
  moveToward(tx, ty, dt, opts = {}) {
    const { sprint = false, speedMul = 1, weather = null } = opts;
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    let speed = BASE_SPEED * speedMul;
    // Tired legs: under 35 stamina a player loses a third of their pace.
    if (this.stamina < 35) speed *= 0.65 + (this.stamina / 35) * 0.35;
    // Monsoon legs: rain costs pace unless the boots are made for it.
    if (weather) speed *= 1 - (1 - weather.ballGrip) * 0.5 * (opts.rainProof ?? 0);
    if (sprint && this.stamina > 5) {
      speed *= 1.38;
      this.stamina = Math.max(0, this.stamina - 26 * dt * (weather ? weather.staminaDrain : 1));
    } else {
      // Catch breath: stamina comes back when not sprinting.
      const regen = 7 * (opts.recoveryMul ?? 1);
      this.stamina = Math.min(this.maxStamina, this.stamina + regen * dt);
    }
    if (d > 4) {
      const step = Math.min(d, speed * dt);
      this.vx = (dx / d) * speed;
      this.vy = (dy / d) * speed;
      this.x += (dx / d) * step;
      this.y += (dy / d) * step;
      this.facing = Math.atan2(dy, dx);
    } else {
      this.vx *= 0.8; this.vy *= 0.8;
    }
    // Stay on the pitch (keepers may step a little into their net).
    const margin = this.role === 'GK' ? 26 : 8;
    this.x = Math.max(-margin, Math.min(PITCH.w + margin, this.x));
    this.y = Math.max(8, Math.min(PITCH.h - 8, this.y));
    if (this.tackleCooldown > 0) this.tackleCooldown -= dt;
    if (this.stunned > 0) this.stunned -= dt;
  }

  rest(dt) {
    this.stamina = Math.min(this.maxStamina, this.stamina + 14 * dt);
  }

  draw(ctx, { controlled = false, showStamina = false } = {}) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 9, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a bright ring so the eye finds its man.
    if (controlled) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253,224,71,0.35)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body: kit colour with a trim ring and the shirt number.
    ctx.fillStyle = this.team.color;
    ctx.beginPath(); ctx.arc(this.x, this.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = this.team.trim; ctx.lineWidth = 2.5; ctx.stroke();
    // Facing tick: where the player is looking / will pass.
    ctx.strokeStyle = this.team.trim; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.x + Math.cos(this.facing) * 14, this.y + Math.sin(this.facing) * 14);
    ctx.lineTo(this.x + Math.cos(this.facing) * 20, this.y + Math.sin(this.facing) * 20);
    ctx.stroke();
    ctx.fillStyle = this.team.trim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x, this.y + 0.5);
    // Tired players hunch: a small sweat mark above their head.
    if (this.tired) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('~', this.x, this.y - 24);
    }
    if (showStamina) {
      // Stamina arc under the controlled player.
      const frac = this.stamina / this.maxStamina;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(this.x, this.y, 27, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#ef4444';
      ctx.beginPath(); ctx.arc(this.x, this.y, 27, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    }
  }
}
