// ui.js — everything drawn in screen space: the scoreboard and clock, the
// title and cup-bracket screens, the tactics room and training shop, the
// full-time result, the champion's parade, and the achievement toasts. Buttons
// are drawn and registered here; main.js answers the clicks.

import { CUP_NAME, CUP_TAGLINE, CUP_ROUNDS, FORMATIONS, PRESSING, UPGRADES, ACHIEVEMENTS, WEATHERS, TEAMS } from './tactics.js';

function panel(ctx, x, y, w, h, fill = 'rgba(10, 20, 35, 0.88)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#f8fafc', weight = 'bold', align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Draw a button and register it for clicks. `game.buttons` is rebuilt each frame.
export function button(game, ctx, id, label, x, y, w, h, opts = {}) {
  const hover = game.mouse.x >= x && game.mouse.x <= x + w && game.mouse.y >= y && game.mouse.y <= y + h;
  const disabled = opts.disabled;
  ctx.fillStyle = disabled ? 'rgba(100,116,139,0.5)' : hover ? '#f59e0b' : (opts.color || '#0d9488');
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, disabled ? '#cbd5e1' : '#ffffff');
  if (!disabled) game.buttons.push({ id, x, y, w, h, action: opts.action || id });
  return { x, y, w, h };
}

export function drawScoreboard(ctx, W, game) {
  const m = game.match;
  const career = game.career;
  const barW = 640, barH = 46;
  const x = (W - barW) / 2, y = 10;
  panel(ctx, x, y, barW, barH, 'rgba(8, 18, 32, 0.92)');
  // Home team chip.
  ctx.fillStyle = m.home.color;
  ctx.beginPath(); ctx.roundRect(x + 8, y + 7, 150, 32, 8); ctx.fill();
  text(ctx, `${m.home.short}  ${m.homeScore}`, x + 83, y + 24, 18, '#ffffff');
  text(ctx, '—', x + barW / 2, y + 24, 18, '#94a3b8');
  ctx.fillStyle = m.away.color;
  ctx.beginPath(); ctx.roundRect(x + barW - 158, y + 7, 150, 32, 8); ctx.fill();
  text(ctx, `${m.awayScore}  ${m.away.short}`, x + barW - 83, y + 24, 18, '#ffffff');
  // Clock in the middle.
  const clock = matchClockText(m);
  text(ctx, clock, x + barW / 2, y + 12, 15, '#fde047');
  const stage = m.phase === 'shootout' ? 'PENALTIES' : m.goldenGoal ? 'GOLDEN GOAL' : (m.half === 1 ? '1ST HALF' : '2ND HALF');
  text(ctx, stage, x + barW / 2, y + 32, 11, '#cbd5e1');
  // Match label + weather, left and right of the bar.
  text(ctx, `${game.career.currentRound ? game.career.currentRound.label : ''} — match ${career.matchIndex + 1} of 6`, x - 12, y + 14, 13, '#e2e8f0', 'bold', 'right');
  text(ctx, `${m.weather.icon} ${m.weather.name}`, x + barW + 12, y + 14, 13, '#e2e8f0', 'bold', 'left');
  text(ctx, `Morale ${Math.round(career.morale)}`, x + barW + 12, y + 34, 12, '#94a3b8', 'normal', 'left');
}

export function matchClockText(m) {
  const total = m.clockMin;
  const mm = Math.floor(total);
  const ss = Math.floor((total - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function drawHudExtras(ctx, W, H, game) {
  const m = game.match;
  const c = game.controlled;
  // Controlled player's stamina bar, bottom-left.
  if (c && m.phase === 'play') {
    panel(ctx, 14, H - 66, 250, 54, 'rgba(8, 18, 32, 0.85)');
    text(ctx, `${c.name}  #${c.number}`, 26, H - 50, 13, '#f8fafc', 'bold', 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.roundRect(26, H - 38, 226, 10, 5); ctx.fill();
    const frac = c.stamina / c.maxStamina;
    ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#ef4444';
    ctx.beginPath(); ctx.roundRect(26, H - 38, 226 * frac, 10, 5); ctx.fill();
    text(ctx, c.tired ? 'TIRED — ease off the sprint' : 'STAMINA', 26, H - 21, 11, '#cbd5e1', 'normal', 'left');
  }
  // Controls hint, bottom-right.
  text(ctx, 'WASD / arrows — move · SHIFT — sprint · SPACE tap — pass · hold SPACE — shoot · M — mute', W - 16, H - 18, 12, 'rgba(226,232,240,0.85)', 'normal', 'right');
  // Charge bar while the player winds up a shot.
  if (game.shotCharge > 0 && m.phase === 'play') {
    const bw = 220, bx = (W - bw) / 2, by = H - 96;
    panel(ctx, bx - 10, by - 10, bw + 20, 34, 'rgba(8, 18, 32, 0.85)');
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 14, 7); ctx.fill();
    ctx.fillStyle = game.shotCharge > 0.85 ? '#ef4444' : '#f59e0b';
    ctx.beginPath(); ctx.roundRect(bx, by, bw * game.shotCharge, 14, 7); ctx.fill();
    text(ctx, 'SHOT POWER — release to strike', W / 2, by - 22, 12, '#fde047');
  }
}

export function drawGoalBanner(ctx, W, H, game) {
  const m = game.match;
  if (m.phase !== 'goal' && m.phase !== 'saved') return;
  const t = m.phaseTimer;
  const scale = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
  ctx.save();
  ctx.translate(W / 2, H * 0.32);
  ctx.scale(scale, scale);
  if (m.phase === 'goal') {
    text(ctx, '⚽ GOAL!', 0, 0, 84, '#fde047');
    text(ctx, m.lastGoalText || '', 0, 62, 24, '#ffffff');
  } else {
    text(ctx, 'SAVED!', 0, 0, 64, '#7dd3fc');
    text(ctx, 'The keeper gets a strong hand to it', 0, 52, 20, '#ffffff');
  }
  ctx.restore();
}

export function drawShootoutOverlay(ctx, W, H, game) {
  const s = game.shootout;
  if (!s) return;
  panel(ctx, W / 2 - 330, 70, 660, 74, 'rgba(8, 18, 32, 0.92)');
  text(ctx, 'PENALTY SHOOTOUT', W / 2, 92, 20, '#fde047');
  text(ctx, s.message, W / 2, 122, 16, '#ffffff');
  const kicks = s.kicks.map((k) => (k.result === 'goal' ? '●' : k.result === 'miss' ? '○' : '·')).join('  ');
  text(ctx, `${game.match.home.short}: ${kicks}`, W / 2, 138, 14, '#cbd5e1');
}

export function drawTitle(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(4, 12, 24, 0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '⚽', W / 2, 118, 64, '#ffffff');
  text(ctx, CUP_NAME, W / 2, 196, 58, '#fde047');
  text(ctx, CUP_TAGLINE, W / 2, 240, 19, '#ffffff');
  text(ctx, 'Six matches. One harbour. One cup, in the monsoon rain.', W / 2, 272, 16, '#cbd5e1', 'normal');
  const lines = [
    'You manage the Kochi Dockers through the Harbor City Cup — group stage,',
    'quarter-final, semi-final, and a final in a monsoon downpour.',
    'Win matches to bank training points. Spend them on 12 upgrades.',
    'Mind stamina, morale, tactics and the weather. 20 achievements await.',
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 322 + i * 26, 16, '#e2e8f0', 'normal'));
  button(game, ctx, 'start', '▶  START THE CUP', W / 2 - 160, 470, 320, 56, { size: 20 });
  text(ctx, 'Keyboard + mouse · desktop Chrome · no account needed, just football', W / 2, 556, 13, '#94a3b8', 'normal');
  text(ctx, 'An original game. No licensed names, no copied art.', W / 2, 582, 13, '#94a3b8', 'normal');
}

export function drawBracket(ctx, W, H, game) {
  const career = game.career;
  ctx.fillStyle = 'rgba(4, 12, 24, 0.62)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'THE ROAD TO THE CUP', W / 2, 84, 34, '#fde047');
  text(ctx, 'Kochi Dockers · Harbor City Cup · Kochi, Kerala', W / 2, 118, 16, '#e2e8f0', 'normal');
  // Six rounds as a path of cards.
  const cardW = 340, cardH = 74, gap = 14;
  const startY = 160;
  for (let i = 0; i < 6; i++) {
    const round = CUP_ROUNDS[i] || null;
    const y = startY + i * (cardH + gap);
    const done = i < career.matchIndex;
    const current = i === career.matchIndex;
    const x = W / 2 - cardW / 2;
    panel(ctx, x, y, cardW, cardH, current ? 'rgba(13, 148, 136, 0.92)' : done ? 'rgba(30, 41, 59, 0.9)' : 'rgba(10, 20, 35, 0.88)');
    const res = career.results ? career.results[i] : null;
    const status = done ? (res ? res : '✓ played') : current ? '▶ NEXT UP' : '—';
    text(ctx, `${round.label} — vs ${round.opponent.short}`, x + 18, y + 22, 17, '#ffffff', 'bold', 'left');
    text(ctx, `${round.note}  ·  ${status}`, x + 18, y + 50, 12, '#cbd5e1', 'normal', 'left');
  }
  // Career record, right side.
  panel(ctx, W / 2 + 210, 160, 260, 330, 'rgba(10, 20, 35, 0.88)');
  text(ctx, 'CAREER RECORD', W / 2 + 340, 184, 16, '#fde047');
  career.recordLines().forEach((l, i) => text(ctx, l, W / 2 + 340, 214 + i * 26, 13, '#e2e8f0', 'normal'));
  // Achievements strip.
  const unlocked = ACHIEVEMENTS.filter((a) => career.achievements.has(a.id)).slice(0, 6);
  unlocked.forEach((a, i) => text(ctx, `★ ${a.name}`, W / 2 + 340, 330 + i * 22, 12, '#fde047', 'normal'));
  button(game, ctx, 'to-tactics', 'CONTINUE TO THE TACTICS ROOM →', W / 2 - 200, H - 96, 400, 52, { size: 18 });
}

export function drawTactics(ctx, W, H, game) {
  const career = game.career;
  const round = career.currentRound;
  ctx.fillStyle = 'rgba(4, 12, 24, 0.62)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'TACTICS ROOM', W / 2, 66, 32, '#fde047');
  text(ctx, `${round.label} · Kochi Dockers vs ${round.opponent.name} · ${game.match.weather.name}`, W / 2, 98, 16, '#ffffff', 'normal');
  text(ctx, round.note, W / 2, 122, 14, '#cbd5e1', 'normal');

  // Formation picker.
  text(ctx, 'FORMATION', 60, 158, 15, '#fde047', 'bold', 'left');
  let fx = 60;
  for (const [key, f] of Object.entries(FORMATIONS)) {
    const selected = career.formation === key;
    button(game, ctx, `formation:${key}`, `${selected ? '● ' : ''}${f.name}`, fx, 172, 210, 44, { color: selected ? '#f59e0b' : '#1e3a5f', size: 15 });
    text(ctx, f.blurb, fx + 105, 228, 11, '#94a3b8', 'normal');
    fx += 226;
  }
  // Pressing picker.
  text(ctx, 'PRESSING', 60, 262, 15, '#fde047', 'bold', 'left');
  let px = 60;
  for (const [key, p] of Object.entries(PRESSING)) {
    const selected = career.pressing === key;
    button(game, ctx, `pressing:${key}`, `${selected ? '● ' : ''}${p.name}`, px, 276, 210, 44, { color: selected ? '#f59e0b' : '#1e3a5f', size: 15 });
    text(ctx, p.blurb, px + 105, 332, 11, '#94a3b8', 'normal');
    px += 226;
  }
  // Training shop: 12 upgrades in a grid.
  text(ctx, `TRAINING SHOP — ${career.trainingPoints} points banked (win = 3, goal = 1, clean sheet = 1)`, 60, 372, 15, '#fde047', 'bold', 'left');
  const cols = 4, cw = 292, ch = 62;
  UPGRADES.forEach((u, i) => {
    const level = career.upgradeLevel(u.id);
    const cost = career.upgradeCost(u.id);
    const col = i % cols, row = Math.floor(i / cols);
    const x = 60 + col * (cw + 12), y = 386 + row * (ch + 10);
    const afford = cost !== null && career.trainingPoints >= cost;
    panel(ctx, x, y, cw, ch, level > 0 ? 'rgba(13, 148, 136, 0.35)' : 'rgba(10, 20, 35, 0.88)');
    text(ctx, `${u.name}  ${'★'.repeat(level)}${'☆'.repeat(3 - level)}`, x + 14, y + 18, 14, '#ffffff', 'bold', 'left');
    text(ctx, u.blurb, x + 14, y + 40, 11, '#cbd5e1', 'normal', 'left');
    const label = cost === null ? 'MAX' : `${cost} pt${cost > 1 ? 's' : ''}`;
    button(game, ctx, `buy:${u.id}`, label, x + cw - 78, y + 12, 66, 38, { color: afford ? '#0d9488' : '#475569', size: 13, disabled: !afford });
  });
  button(game, ctx, 'kickoff', `▶  KICK OFF vs ${round.opponent.short}`, W / 2 - 180, H - 78, 360, 54, { size: 19 });
}

export function drawResult(ctx, W, H, game) {
  const career = game.career;
  const r = career.lastResult;
  ctx.fillStyle = 'rgba(4, 12, 24, 0.66)';
  ctx.fillRect(0, 0, W, H);
  const title = r.won ? 'FULL-TIME — VICTORY!' : r.drawn ? 'FULL-TIME — A DRAW' : 'FULL-TIME — DEFEAT';
  text(ctx, title, W / 2, 130, 40, r.won ? '#4ade80' : r.drawn ? '#fde047' : '#f87171');
  text(ctx, `Kochi Dockers ${r.goalsFor} – ${r.goalsAgainst} ${r.opponent ? r.opponent.name : ''}`, W / 2, 186, 26, '#ffffff');
  text(ctx, `${r.round ? r.round.label : ''} · ${r.points} training points earned`, W / 2, 224, 16, '#cbd5e1', 'normal');
  panel(ctx, W / 2 - 320, 260, 640, 150, 'rgba(10, 20, 35, 0.9)');
  text(ctx, 'MATCH REPORT', W / 2, 286, 16, '#fde047');
  const lines = [
    `Shots on target: Dockers ${r.shotsFor} — ${r.shotsAgainst} ${r.opponent ? r.opponent.short : ''}`,
    `Possession: Dockers ${r.possession}% — ${100 - r.possession}% ${r.opponent ? r.opponent.short : ''}`,
    `Top scorer: ${r.topScorer || '—'} · Team stamina at the whistle: ${Math.round(r.avgStamina)}%`,
    `Morale now ${Math.round(career.morale)} · Training points banked: ${career.trainingPoints}`,
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 318 + i * 26, 14, '#e2e8f0', 'normal'));
  if (career.eliminated) {
    text(ctx, 'The cup run ends here. The harbour will wait for next season.', W / 2, 450, 16, '#f87171', 'normal');
    button(game, ctx, 'restart-cup', '↻  START A NEW CUP RUN', W / 2 - 170, 490, 340, 52, { size: 18 });
  } else if (career.champions) {
    button(game, ctx, 'champions', '🏆  LIFT THE CUP', W / 2 - 170, 490, 340, 52, { size: 18 });
  } else {
    button(game, ctx, 'next-tactics', 'NEXT MATCH →', W / 2 - 170, 490, 340, 52, { size: 18 });
  }
}

export function drawChampion(ctx, W, H, game) {
  const career = game.career;
  ctx.fillStyle = 'rgba(4, 12, 24, 0.7)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '🏆', W / 2, 150, 72, '#ffffff');
  text(ctx, 'HARBOR CITY CHAMPIONS!', W / 2, 240, 44, '#fde047');
  text(ctx, 'The Kochi Dockers lift the cup in the monsoon rain at Marine Drive.', W / 2, 288, 18, '#ffffff', 'normal');
  text(ctx, `Final record: ${career.record.won} wins, ${career.record.drawn} draws, ${career.record.lost} losses · ${career.record.goalsFor} goals`, W / 2, 322, 16, '#e2e8f0', 'normal');
  text(ctx, `Achievements unlocked: ${career.achievements.size} / ${ACHIEVEMENTS.length}`, W / 2, 352, 16, '#e2e8f0', 'normal');
  button(game, ctx, 'restart-cup', '↻  PLAY THE CUP AGAIN', W / 2 - 170, 420, 340, 54, { size: 18 });
  button(game, ctx, 'back-title', 'BACK TO TITLE', W / 2 - 170, 490, 340, 48, { color: '#1e3a5f', size: 16 });
}

export function drawEliminated(ctx, W, H, game) {
  const career = game.career;
  ctx.fillStyle = 'rgba(4, 12, 24, 0.7)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'THE CUP RUN ENDS', W / 2, 200, 40, '#f87171');
  text(ctx, 'The Dockers are out. The harbour lights stay on for next season.', W / 2, 252, 18, '#ffffff', 'normal');
  text(ctx, `Record: ${career.record.won}W ${career.record.drawn}D ${career.record.lost}L · ${career.achievements.size} / ${ACHIEVEMENTS.length} achievements`, W / 2, 292, 16, '#e2e8f0', 'normal');
  button(game, ctx, 'restart-cup', '↻  START A NEW CUP RUN', W / 2 - 170, 360, 340, 54, { size: 18 });
  button(game, ctx, 'back-title', 'BACK TO TITLE', W / 2 - 170, 430, 340, 48, { color: '#1e3a5f', size: 16 });
}

// Achievement toast, bottom-centre, slides in for a few seconds.
export function drawToast(ctx, W, H, game) {
  const toast = game.toast;
  if (!toast) return;
  const w = 420, h = 64;
  const x = (W - w) / 2, y = H - 150;
  panel(ctx, x, y, w, h, 'rgba(120, 80, 0, 0.94)');
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  text(ctx, `★ ACHIEVEMENT — ${toast.name}`, W / 2, y + 22, 16, '#fde047');
  text(ctx, toast.blurb, W / 2, y + 46, 13, '#ffffff', 'normal');
}

export { WEATHERS, TEAMS };
