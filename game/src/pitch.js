// Harbor City Cup — the pitch: striped grass, marked areas, goals with nets,
// the crowd in the stands (umbrellas out when it rains), and the rain itself.
import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, GOAL_DEPTH, COLOURS, WEATHER } from './config.js';

let crowdDots = null;

function buildCrowd() {
  // Deterministic crowd: seeded dots so the stands look the same every frame.
  let seed = 20261207;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  crowdDots = [];
  for (let i = 0; i < 520; i++) {
    const top = rnd() < 0.5;
    crowdDots.push({
      x: 30 + rnd() * 1220,
      y: top ? 8 + rnd() * 66 : 726 + rnd() * 62,
      r: 2.2 + rnd() * 2.4,
      c: COLOURS.crowdDot[Math.floor(rnd() * COLOURS.crowdDot.length)],
      umbrella: rnd() < 0.3,
      bounce: rnd() * Math.PI * 2,
    });
  }
}

export function drawStands(ctx, weatherId, time, excitement) {
  if (!crowdDots) buildCrowd();
  const weather = WEATHER[weatherId];
  // Stand banks above and below the pitch.
  ctx.fillStyle = COLOURS.stand;
  ctx.fillRect(0, 0, 1280, PITCH.y - 14);
  ctx.fillRect(0, PITCH.y + PITCH.h + 14, 1280, 800 - (PITCH.y + PITCH.h + 14));
  // Hoardings.
  ctx.fillStyle = '#0e7490';
  ctx.fillRect(0, PITCH.y - 14, 1280, 6);
  ctx.fillRect(0, PITCH.y + PITCH.h + 8, 1280, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR CITY CUP  •  KOCHI, KERALA  •  EST. 2026', 640, PITCH.y - 4);
  ctx.fillText('DOCKERS  •  MARINERS  •  ROVERS  •  ISLANDERS  •  WAVES  •  UNITED  •  ROYALS  •  SHARKS', 640, PITCH.y + PITCH.h + 5 + 11);
  // Crowd dots, bouncing when the crowd is excited.
  for (const d of crowdDots) {
    const jump = excitement > 0 ? Math.abs(Math.sin(time * 9 + d.bounce)) * excitement * 5 : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
    // Umbrellas in the rain and monsoon: a little coloured canopy over the dot.
    if (weather.rain > 0.3 && d.umbrella) {
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump - d.r - 1, d.r + 3.5, Math.PI, 0);
      ctx.fill();
    }
  }
}

export function drawPitch(ctx, weatherId) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.grassA : COLOURS.grassB;
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // In the monsoon the grass darkens and puddles glint.
  if (weatherId === 'monsoon') {
    ctx.fillStyle = 'rgba(15, 40, 60, 0.18)';
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, y);
  ctx.lineTo(PITCH_CX, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOURS.line;
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH_CY - 190, 150, 380);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH_CY - 110, 62, 220);
    const spotX = gx + dir * 105;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CY, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Corner arcs, all four corners.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

function drawGoal(ctx, side) {
  const { x, y, w, h } = PITCH;
  const gx = side === 0 ? x : x + w;
  const dir = side === 0 ? -1 : 1;
  // Net box behind the line.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(gx, gx + dir * GOAL_DEPTH), PITCH_CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const yy = PITCH_CY - GOAL_HALF + (GOAL_HALF * 2 * i) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, yy);
    ctx.lineTo(gx + dir * GOAL_DEPTH, yy);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i++) {
    const xx = gx + (dir * GOAL_DEPTH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(xx, PITCH_CY - GOAL_HALF);
    ctx.lineTo(xx, PITCH_CY + GOAL_HALF);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, PITCH_CY - GOAL_HALF);
  ctx.lineTo(gx, PITCH_CY + GOAL_HALF);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(gx, PITCH_CY - GOAL_HALF, 5, 0, Math.PI * 2);
  ctx.arc(gx, PITCH_CY + GOAL_HALF, 5, 0, Math.PI * 2);
  ctx.fill();
}

// Rain streaks drifting across the screen; count scales with the weather.
export function drawRain(ctx, weatherId, time) {
  const weather = WEATHER[weatherId];
  if (weather.rain <= 0) return;
  const drops = Math.floor(weather.rain * 260);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < drops; i++) {
    const sx = (i * 97.3) % 1280;
    const sy = ((i * 57.7 + time * 620) % 860) - 30;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 5, sy + 16);
  }
  ctx.stroke();
  // Monsoon mist along the far touchline.
  if (weatherId === 'monsoon') {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.10)';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, 90);
  }
}

// Big centre-screen banner text (GOAL!, FULL TIME, etc.) with a dark ribbon behind it.
export function drawBanner(ctx, text, sub, progress) {
  const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.85 ? (1 - progress) / 0.15 : 1;
  const scale = progress < 0.15 ? 0.7 + (progress / 0.15) * 0.3 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(640, 330);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.font = '900 64px sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.fillRect(-tw / 2 - 40, -58, tw + 80, 108);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-tw / 2 - 40, -58, tw + 80, 6);
  ctx.fillRect(-tw / 2 - 40, 44, tw + 80, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -6);
  if (sub) {
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(sub, 0, 30);
  }
  ctx.restore();
}
