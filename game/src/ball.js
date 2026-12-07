// ball.js — the ball: its physics, its rise on a shot, its shadow, and the
// trail it leaves when it travels. A shot that rises is a ball whose z leaves
// the ground and comes back down under gravity.

import { PITCH, goalMouthY } from './pitch.js';

export class Ball {
  constructor() {
    this.trail = [];
    this.reset(PITCH.w / 2, PITCH.h / 2);
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.z = 0;               // height above the grass
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.owner = null;        // the Player dribbling it, or null when loose
    this.lastTouch = null;    // team id of the last player to touch it
    this.trail.length = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }

  // A kick: set velocity across the pitch and, for a shot, lift off the grass.
  kick(tx, ty, power, lift = 0) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * power;
    this.vy = (dy / d) * power;
    this.vz = lift;
    this.owner = null;
  }

  update(dt, weather) {
    if (this.owner) {
      // Dribbled: ride just ahead of the carrier's boots. The ball never
      // crosses the line on a dribble — a goal has to be struck, not walked in.
      const o = this.owner;
      this.x = Math.max(4, Math.min(PITCH.w - 4, o.x + Math.cos(o.facing) * 16));
      this.y = Math.max(4, Math.min(PITCH.h - 4, o.y + Math.sin(o.facing) * 16));
      this.z = 0;
      this.vx = o.vx; this.vy = o.vy;
      this.pushTrail();
      return;
    }
    // Roll and slide: rain grips the ball and slows it sooner.
    const gripFactor = 0.45 + 0.35 * (1 - weather.ballGrip); // clear 0.45, monsoon ~0.50
    const f = Math.pow(gripFactor, dt);
    this.vx *= f;
    this.vy *= f;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls a rising shot back down.
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= 420 * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; }
    }
    this.pushTrail();
  }

  pushTrail() {
    this.trail.push({ x: this.x, y: this.y, z: this.z });
    if (this.trail.length > 14) this.trail.shift();
  }

  // Where the ball is heading, for AI and for the goal test.
  get crossesLeftGoal() {
    const { top, bottom } = goalMouthY();
    return this.x < 2 && this.y > top && this.y < bottom && this.z < 42;
  }
  get crossesRightGoal() {
    const { top, bottom } = goalMouthY();
    return this.x > PITCH.w - 2 && this.y > top && this.y < bottom && this.z < 42;
  }

  draw(ctx) {
    // Trail: a fading white streak when the ball travels fast.
    if (this.speed > 260 && this.trail.length > 2) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const start = this.trail[0];
      ctx.moveTo(start.x, start.y - start.z);
      for (const p of this.trail) ctx.lineTo(p.x, p.y - p.z);
      ctx.stroke();
    }
    // Shadow stays on the grass; the ball rises above it.
    const sy = this.y;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(this.x, sy + 6, 11 - Math.min(5, this.z / 12), 5 - Math.min(2.5, this.z / 24), 0, 0, Math.PI * 2);
    ctx.fill();
    const by = this.y - this.z;
    const r = 10 + this.z * 0.02;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(this.x, by, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.5;
    ctx.stroke();
    // Classic pentagon patches, so it reads as a ball at speed.
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(this.x, by, 3.2, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.arc(this.x + Math.cos(a) * 7, by + Math.sin(a) * 7, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
