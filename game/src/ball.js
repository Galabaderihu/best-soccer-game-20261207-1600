// Harbor City Cup — the ball: physics, height (shots rise), bounce, and a trail
// so it still reads at speed. The ball is owned by a player while dribbling,
// free while travelling, and nobody's during kickoff and restarts.
import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, CROSSBAR_Z, BALL_R } from './config.js';

export function createBall() {
  return {
    x: PITCH_CX, y: PITCH_CY, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null, // the player object dribbling it, or null when loose
    lastTouch: null, // 'home' | 'away' — decides throw-ins and corners
    trail: [], // recent positions, newest first
    spin: 0,
  };
}

export function resetBall(ball) {
  ball.x = PITCH_CX;
  ball.y = PITCH_CY;
  ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

// A shot: velocity toward the target, height from power. Returns nothing.
export function shootBall(ball, fromX, fromY, targetX, targetY, power, weather) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = (340 + power * 620) * weather.ballSlide;
  ball.owner = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 60 + power * 260; // harder shots rise higher
  ball.z = 2;
}

// A pass: quick, low, and aimed to arrive where the receiver is running to.
export function passBall(ball, fromX, fromY, targetX, targetY, speed, weather) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  const v = Math.min(620, speed * weather.ballSlide);
  ball.owner = null;
  ball.vx = (dx / dist) * v;
  ball.vy = (dy / dist) * v;
  ball.vz = 0;
  ball.z = 0;
}

export function updateBall(ball, dt, weather) {
  if (ball.owner) {
    // Dribble: the ball rides a step ahead of its owner.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * 16;
    ball.y = o.y + Math.sin(o.facing) * 16;
    ball.z = 0;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt; // gravity
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * 0.45; // bounce
      } else {
        ball.vz = 0;
      }
    }
    // Rolling friction: wet pitches let it slide further.
    const friction = ball.z > 0 ? 0.35 : 1.55 / weather.ballSlide;
    const drag = Math.max(0, 1 - friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
    ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  }
  // Trail: record fast movement so the ball reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 14) ball.trail.pop();
  } else if (ball.trail.length > 0) {
    ball.trail.pop();
  }
}

// Has the ball crossed a goal line inside the mouth, below the bar?
export function ballGoalSide(ball) {
  if (ball.z > CROSSBAR_Z) return null;
  if (ball.x < PITCH.x && Math.abs(ball.y - PITCH_CY) < GOAL_HALF) return 'away'; // into the left goal: away scores? no — see match.js
  if (ball.x > PITCH.x + PITCH.w && Math.abs(ball.y - PITCH_CY) < GOAL_HALF) return 'home';
  return null;
}

export function drawBall(ctx, ball) {
  // Trail first, oldest faintest.
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    const t = ball.trail[i];
    const a = 0.28 * (1 - i / ball.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z, BALL_R * (1 - i / (ball.trail.length + 4)), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow on the grass (shrinks and fades as the ball rises).
  const h = Math.min(ball.z, 90);
  ctx.fillStyle = `rgba(0,0,0,${(0.3 * (1 - h / 120)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_R * (1 - h / 160), BALL_R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself: white with black patches that rotate with spin.
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(ball.spin) * 3, by + Math.sin(ball.spin) * 3, 2.6, 0, Math.PI * 2);
  ctx.arc(ball.x - Math.cos(ball.spin + 1.2) * 4, by - Math.sin(ball.spin + 1.2) * 4, 2, 0, Math.PI * 2);
  ctx.fill();
}
