// pitch.js — the ground itself: dimensions, striped grass, marked areas, goals
// with nets, and the crowd strips that react when the ball crosses the line.
// Everything is drawn with canvas primitives, so the game needs no image files.

export const PITCH = {
  w: 1000,
  h: 640,
  goalW: 150,      // mouth of the goal, in pitch units
  goalDepth: 30,   // how deep the net sits behind the line
  lineWidth: 3,
};

export function goalMouthY() {
  return { top: PITCH.h / 2 - PITCH.goalW / 2, bottom: PITCH.h / 2 + PITCH.goalW / 2 };
}

export function drawPitch(ctx, weather, timeSec, crowdExcitement) {
  const { w, h } = PITCH;
  // Mown stripes, alternating light and dark green.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect((w / stripes) * i, 0, w / stripes + 1, h);
  }
  // Rain darkens the grass a touch.
  if (weather.rain > 0) {
    ctx.fillStyle = `rgba(10, 30, 60, ${0.10 * weather.rain})`;
    ctx.fillRect(0, 0, w, h);
  }

  drawPitchLines(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, timeSec, crowdExcitement, weather);
  if (weather.rain > 0) drawRain(ctx, timeSec, weather.rain);
}

function drawPitchLines(ctx) {
  const { w, h } = PITCH;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';

  // Boundary.
  ctx.strokeRect(2, 2, w - 4, h - 4);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, arcs and spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box: 130 deep, 300 wide.
    ctx.strokeRect(side === 0 ? 0 : w - 130, h / 2 - 150, 130, 300);
    // Six-yard box: 55 deep, 190 wide.
    ctx.strokeRect(side === 0 ? 0 : w - 55, h / 2 - 95, 55, 190);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, h / 2, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [0, h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const { w, h, goalW, goalDepth } = PITCH;
  const { top, bottom } = goalMouthY();
  for (const side of [0, 1]) {
    const x = side === 0 ? 0 : w;
    const nx = side === 0 ? -goalDepth : w + goalDepth;
    // Net: pale mesh inside the frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x, nx), top, goalDepth, goalW);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gy = top; gy <= bottom; gy += 12) {
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(nx, gy); ctx.stroke();
    }
    for (let gx = 0; gx <= goalDepth; gx += 10) {
      const px = side === 0 ? x - gx : x + gx;
      ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, bottom); ctx.stroke();
    }
    // Posts and crossbar, thick white.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(nx, top); ctx.lineTo(nx, bottom); ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, top, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, bottom, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Corner flags.
  ctx.fillStyle = '#facc15';
  for (const [fx, fy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    ctx.fillRect(fx - 2, fy - 16, 4, 16);
    ctx.beginPath();
    ctx.moveTo(fx, fy - 16);
    ctx.lineTo(fx + (fx === 0 ? 12 : -12), fy - 12);
    ctx.lineTo(fx, fy - 8);
    ctx.closePath();
    ctx.fill();
  }
}

// The crowd: two strips of dots along the long sides. They bob gently, and
// jump and wave when excitement is high (right after a goal).
function drawCrowd(ctx, timeSec, excitement, weather) {
  const { w, h } = PITCH;
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c', '#a78bfa'];
  const umbrella = weather.rain > 0.4; // monsoon: umbrellas out
  for (const strip of [0, 1]) {
    const baseY = strip === 0 ? -34 : h + 14;
    for (let i = 0; i < 90; i++) {
      const x = 8 + (i / 90) * (w - 16) + Math.sin(i * 7.3) * 4;
      const jump = excitement * Math.abs(Math.sin(timeSec * 9 + i * 0.9)) * 14;
      const bob = Math.sin(timeSec * 2 + i * 0.7) * 1.5;
      const y = baseY + (strip === 0 ? 20 : 0) - jump + bob;
      ctx.fillStyle = palette[i % palette.length];
      if (umbrella && i % 3 === 0) {
        // Umbrella: a little half-dome over the head.
        ctx.beginPath();
        ctx.arc(x, y - 2, 7, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(x, y + 3, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Advertising boards between crowd and pitch, Kochi harbour flavour.
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(0, -14, w, 12);
  ctx.fillRect(0, h + 2, w, 12);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KOCHI PORT TRUST  •  SPICE ROUTE FERRIES  •  BACKWATER BREW CO.  •  MARINE DRIVE SPORTS', w / 2, -4);
  ctx.fillText('HARBOR CITY CUP — KOCHI  •  MONSOON SEASON  •  EST. 2026', w / 2, h + 11);
}

function drawRain(ctx, timeSec, intensity) {
  const { w, h } = PITCH;
  ctx.strokeStyle = `rgba(200, 220, 255, ${0.28 * intensity})`;
  ctx.lineWidth = 1;
  const drops = Math.floor(90 * intensity);
  for (let i = 0; i < drops; i++) {
    const x = ((i * 137.5 + timeSec * 320) % (w + 40)) - 20;
    const y = ((i * 89.3 + timeSec * 520) % (h + 30)) - 15;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 13);
    ctx.stroke();
  }
}
