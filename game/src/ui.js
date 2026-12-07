// Harbor City Cup — every screen that is not the pitch: the cup hub, tactics,
// the training shop, achievements, and the full-time result sheet. Mouse-driven.
import { VIEW, CUP_ROUNDS, FORMATIONS, PRESSING, UPGRADES, ACHIEVEMENTS, clubById, WEATHER } from './config.js';
import { tableOrder, nextRound, nextOpponent } from './career.js';

export function drawButton(ctx, b) {
  const hover = b.hover;
  ctx.fillStyle = b.disabled ? '#334155' : hover ? '#facc15' : '#0e7490';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = hover && !b.disabled ? '#f8fafc' : 'rgba(248,250,252,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = b.disabled ? '#94a3b8' : hover ? '#0f172a' : '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

function titleBar(ctx, title, sub) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, VIEW.w, 96);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 92, VIEW.w, 4);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 40px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 40, 44);
  if (sub) {
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(sub, 40, 76);
  }
}

function backButton(game) {
  return { id: 'back', label: '← Back to the Cup Hub', x: 1020, y: 20, w: 220, h: 52 };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

// ---- Cup hub ---------------------------------------------------------------
export function drawHub(ctx, game) {
  const career = game.career;
  const buttons = [];
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  titleBar(ctx, 'HARBOR CITY CUP', 'Kochi, Kerala  •  6 matches  •  8 clubs  •  12 upgrades  •  20 achievements');
  const round = nextRound(career);
  const opp = nextOpponent(career);
  const done = !round || !opp;

  // Cup progress: six boxes, played ones ticked, next one lit.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText('THE CUP RUN', 40, 128);
  for (let i = 0; i < CUP_ROUNDS.length; i++) {
    const r = CUP_ROUNDS[i];
    const x = 40 + i * 202;
    const played = i < career.roundIndex;
    const isNext = i === career.roundIndex && !done;
    ctx.fillStyle = played ? '#166534' : isNext ? '#0e7490' : '#1e293b';
    ctx.fillRect(x, 142, 188, 64);
    ctx.strokeStyle = isNext ? '#facc15' : 'rgba(248,250,252,0.3)';
    ctx.lineWidth = isNext ? 3 : 1;
    ctx.strokeRect(x, 142, 188, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(played ? '✓ ' + r.label : r.label, x + 12, 164);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = 'rgba(248,250,252,0.75)';
    ctx.fillText(played ? 'Played' : isNext ? 'Next up' : WEATHER[r.weather].name, x + 12, 190);
  }

  // Next fixture card.
  panel(ctx, 40, 232, 600, 190);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('NEXT FIXTURE', 64, 260);
  if (done) {
    ctx.font = '900 30px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(career.knockout.wonCup ? '🏆 CHAMPIONS OF KOCHI!' : 'The cup run is over.', 64, 310);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(career.knockout.wonCup
      ? 'The Dockers lift the Harbor City Cup in the monsoon rain.'
      : 'The Dockers bow out. The harbour will remember the run.', 64, 348);
  } else {
    const oppClub = clubById(opp);
    ctx.font = '900 34px sans-serif';
    ctx.fillText(`DOCKERS  vs  ${oppClub.short}`, 64, 308);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(`${round.label}  •  ${WEATHER[round.weather].name}  •  ${WEATHER[round.weather].label}`, 64, 348);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '15px sans-serif';
    ctx.fillText('Kick off when you are ready. Check tactics and training first —', 64, 384);
    ctx.fillText('the monsoon final is no place for tired legs.', 64, 404);
  }

  // Career record card.
  panel(ctx, 664, 232, 576, 190);
  const r = career.record;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('CAREER RECORD', 688, 260);
  ctx.font = '22px sans-serif';
  ctx.fillText(`Played ${r.played}   •   Won ${r.won}   •   Drawn ${r.drawn}   •   Lost ${r.lost}`, 688, 296);
  ctx.fillText(`Goals ${r.gf}–${r.ga}   •   Clean sheets ${r.cleanSheets}`, 688, 328);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Training points: ${career.points}    Morale: ${career.morale}/100`, 688, 366);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '15px sans-serif';
  ctx.fillText(`Achievements: ${career.achievements.length} / 20    •    Upgrades owned: ${career.ownedUpgrades.length} / 12`, 688, 396);

  // Group table (live, simulated as the rounds go by).
  drawGroupTable(ctx, career, 40, 448, 600, 240);

  // How to play.
  panel(ctx, 664, 448, 576, 240);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('HOW TO PLAY', 688, 476);
  ctx.font = '16px sans-serif';
  const lines = [
    'WASD / arrows — move your player (gold ring).',
    'SHIFT — sprint. It drains stamina; tired legs slow.',
    'SPACE tap — pass. Hold SPACE — charge a shot, release to fire.',
    'SPACE near their carrier — tackle and win it back.',
    'Mouse — every menu, tactic and training choice.',
    'Win matches to bank training points, then spend them',
    'on 12 upgrades before the monsoon final.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 688, 506 + i * 24));

  // Buttons.
  const bw = 280;
  const by = 716;
  buttons.push({ id: 'play', label: done ? 'Play Again — New Cup' : '▶  Play Next Match', x: 40, y: by, w: bw, h: 56, disabled: false });
  buttons.push({ id: 'tactics', label: 'Tactics & Pressing', x: 340, y: by, w: bw, h: 56 });
  buttons.push({ id: 'shop', label: `Training Shop (${career.points} pts)`, x: 640, y: by, w: bw, h: 56 });
  buttons.push({ id: 'achievements', label: `Achievements (${career.achievements.length}/20)`, x: 940, y: by, w: bw, h: 56 });
  for (const b of buttons) drawButton(ctx, b);
  return buttons;
}

export function drawGroupTable(ctx, career, x, y, w, h) {
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('GROUP A — LIVE TABLE', x + 24, y + 28);
  ctx.font = '15px sans-serif';
  const order = tableOrder(career.groupTable);
  ctx.fillText('Team', x + 24, y + 58);
  ctx.textAlign = 'center';
  ctx.fillText('P', x + 300, y + 58);
  ctx.fillText('W', x + 350, y + 58);
  ctx.fillText('D', x + 395, y + 58);
  ctx.fillText('L', x + 440, y + 58);
  ctx.fillText('GD', x + 495, y + 58);
  ctx.fillText('Pts', x + 550, y + 58);
  ctx.textAlign = 'left';
  order.forEach((t, i) => {
    const yy = y + 88 + i * 30;
    const club = clubById(t.id);
    ctx.fillStyle = t.id === 'dockers' ? '#facc15' : '#f8fafc';
    ctx.font = t.id === 'dockers' ? 'bold 16px sans-serif' : '16px sans-serif';
    ctx.fillText(`${i + 1}. ${club.name}`, x + 24, yy);
    ctx.textAlign = 'center';
    ctx.fillText(String(t.p), x + 300, yy);
    ctx.fillText(String(t.w), x + 350, yy);
    ctx.fillText(String(t.d), x + 395, yy);
    ctx.fillText(String(t.l), x + 440, yy);
    ctx.fillText(String(t.gf - t.ga), x + 495, yy);
    ctx.fillText(String(t.pts), x + 550, yy);
    ctx.textAlign = 'left';
  });
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.7)';
  ctx.fillText(career.groupDone
    ? `Group over — Dockers finish ${career.groupPosition === 1 ? '1st' : career.groupPosition === 2 ? '2nd' : career.groupPosition + 'th'}.`
    : 'Top two go through to the quarter-final.', x + 24, y + h - 16);
}

// ---- Tactics ---------------------------------------------------------------
export function drawTactics(ctx, game) {
  const career = game.career;
  const buttons = [backButton(game)];
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  titleBar(ctx, 'TACTICS', 'Pick a shape and a press before the next match. Both stay until you change them.');
  // Formations.
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FORMATION — 3 shapes', 40, 140);
  Object.values(FORMATIONS).forEach((f, i) => {
    const x = 40 + i * 400;
    const selected = career.formation === f.id;
    ctx.fillStyle = selected ? '#0e7490' : '#1e293b';
    ctx.fillRect(x, 156, 380, 210);
    ctx.strokeStyle = selected ? '#facc15' : 'rgba(248,250,252,0.3)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(x, 156, 380, 210);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(f.name, x + 18, 186);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    wrapText(ctx, f.blurb, x + 18, 214, 344, 22);
    drawMiniPitch(ctx, x + 18, 250, f.spots, true);
    buttons.push({ id: 'formation:' + f.id, label: selected ? '✓ Selected' : 'Select', x: x + 18, y: 322, w: 140, h: 34 });
  });
  // Pressing.
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('PRESSING — how hard the team hunts the ball', 40, 420);
  Object.values(PRESSING).forEach((p, i) => {
    const x = 40 + i * 400;
    const selected = career.pressing === p.id;
    ctx.fillStyle = selected ? '#0e7490' : '#1e293b';
    ctx.fillRect(x, 436, 380, 120);
    ctx.strokeStyle = selected ? '#facc15' : 'rgba(248,250,252,0.3)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(x, 436, 380, 120);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(p.name, x + 18, 466);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    wrapText(ctx, p.blurb, x + 18, 494, 344, 22);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`Chase ${p.chaseRadius}m  •  Stamina ×${p.staminaCost}`, x + 18, 540);
    buttons.push({ id: 'pressing:' + p.id, label: selected ? '✓ Selected' : 'Select', x: x + 240, y: 452, w: 120, h: 34 });
  });
  // Weather note for the next match.
  const round = nextRound(career);
  panel(ctx, 40, 590, 1200, 110);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px sans-serif';
  if (round) {
    ctx.fillText(`Next up: ${round.label} — ${WEATHER[round.weather].name}.`, 64, 626);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    ctx.fillText(WEATHER[round.weather].id === 'monsoon'
      ? 'The final is played in a monsoon: the ball slides further and legs tire faster. Pack Monsoon Grip.'
      : WEATHER[round.weather].id === 'clear'
        ? 'A clear evening in Kochi — perfect football weather. Sprint freely.'
        : 'Rain is coming: the ball will skid, so keep passes short and win the second ball.', 64, 656);
  } else {
    ctx.fillText('The cup is over — start a new one from the hub to pick fresh tactics.', 64, 640);
  }
  for (const b of buttons) drawButton(ctx, b);
  return buttons;
}

function drawMiniPitch(ctx, x, y, spots, isHome) {
  ctx.fillStyle = '#2f7d3a';
  ctx.fillRect(x, y, 200, 56);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, 200, 56);
  ctx.beginPath();
  ctx.moveTo(x + 100, y);
  ctx.lineTo(x + 100, y + 56);
  ctx.stroke();
  for (const s of spots) {
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.arc(x + 8 + s[0] * 184, y + 6 + s[1] * 44, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();
  }
}

// ---- Training shop -----------------------------------------------------------
export function drawShop(ctx, game) {
  const career = game.career;
  const buttons = [backButton(game)];
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  titleBar(ctx, 'TRAINING SHOP', `12 upgrades  •  You have ${career.points} training points  •  Win matches to bank more (win 10, draw 6, loss 3, +1 per goal, +2 clean sheet)`);
  UPGRADES.forEach((u, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 40 + col * 305;
    const y = 130 + row * 200;
    const owned = career.ownedUpgrades.includes(u.id);
    const afford = career.points >= u.cost;
    ctx.fillStyle = owned ? '#166534' : '#1e293b';
    ctx.fillRect(x, y, 285, 180);
    ctx.strokeStyle = owned ? '#4ade80' : 'rgba(248,250,252,0.3)';
    ctx.lineWidth = owned ? 3 : 1;
    ctx.strokeRect(x, y, 285, 180);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(u.name, x + 16, y + 32);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${u.cost} pts`, x + 16, y + 58);
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    ctx.font = '15px sans-serif';
    wrapText(ctx, u.desc, x + 16, y + 84, 253, 21);
    buttons.push({
      id: 'buy:' + u.id, label: owned ? '✓ Owned' : afford ? 'Buy' : 'Need more pts',
      x: x + 16, y: y + 128, w: 150, h: 36, disabled: owned || !afford,
    });
  });
  for (const b of buttons) drawButton(ctx, b);
  return buttons;
}

// ---- Achievements ------------------------------------------------------------
export function drawAchievements(ctx, game) {
  const career = game.career;
  const buttons = [backButton(game)];
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  titleBar(ctx, 'ACHIEVEMENTS', `${career.achievements.length} of 20 unlocked  •  The cabinet fills as the cup run grows`);
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 40 + col * 305;
    const y = 130 + row * 118;
    const got = career.achievements.includes(a.id);
    ctx.fillStyle = got ? '#78350f' : '#1e293b';
    ctx.fillRect(x, y, 285, 100);
    ctx.strokeStyle = got ? '#facc15' : 'rgba(248,250,252,0.25)';
    ctx.lineWidth = got ? 2 : 1;
    ctx.strokeRect(x, y, 285, 100);
    ctx.fillStyle = got ? '#facc15' : 'rgba(248,250,252,0.55)';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText((got ? '★ ' : '☆ ') + a.name, x + 14, y + 28);
    ctx.fillStyle = got ? '#f8fafc' : 'rgba(248,250,252,0.6)';
    ctx.font = '14px sans-serif';
    wrapText(ctx, a.desc, x + 14, y + 52, 257, 19);
  });
  for (const b of buttons) drawButton(ctx, b);
  return buttons;
}

// ---- Full-time result ----------------------------------------------------------
export function drawResult(ctx, game) {
  const career = game.career;
  const res = career.lastResult;
  const buttons = [];
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (!res) {
    titleBar(ctx, 'RESULT', '');
    buttons.push({ id: 'back', label: '← Back to the Cup Hub', x: 490, y: 400, w: 300, h: 56 });
    for (const b of buttons) drawButton(ctx, b);
    return buttons;
  }
  const homeClub = clubById(res.home);
  const awayClub = clubById(res.away);
  const won = res.home === 'dockers' ? res.hs > res.as || res.pens : res.as > res.hs || res.pens;
  const drawn = res.hs === res.as && !res.pens;
  titleBar(ctx, won ? 'FULL TIME — DOCKERS WIN!' : drawn ? 'FULL TIME — ALL SQUARE' : 'FULL TIME — DEFEAT',
    `${res.round.label}  •  ${WEATHER[res.round.weather].name}`);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${homeClub.short}  ${res.hs} – ${res.as}  ${awayClub.short}`, 640, 220);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(res.pens ? 'Won on penalties — the harbour erupts!' : drawn ? 'A point each. On to the next one.' : won ? 'Three points and a step closer to the final.' : 'Back to training. The cup is not over yet.', 640, 264);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '19px sans-serif';
  ctx.fillText(`Training points banked: +${res.pointsEarned}  (total ${career.points})`, 640, 310);
  // Group table or knockout note.
  if (res.round.stage === 'group') {
    drawGroupTable(ctx, career, 340, 350, 600, 240);
  } else {
    panel(ctx, 340, 350, 600, 150);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KNOCKOUT PROGRESS', 364, 384);
    ctx.font = '17px sans-serif';
    const next = nextRound(career);
    ctx.fillText(next ? `Next: ${next.label}${nextOpponent(career) ? ' vs ' + clubById(nextOpponent(career)).name : ''}` : 'The cup is decided.', 364, 420);
    ctx.fillText(career.knockout.wonCup ? '🏆 The Harbor City Cup belongs to the Dockers!' : 'Keep going — the monsoon final is waiting.', 364, 452);
  }
  buttons.push({ id: 'back', label: 'Continue to the Cup Hub', x: 490, y: 640, w: 300, h: 56 });
  for (const b of buttons) drawButton(ctx, b);
  return buttons;
}

// ---- Small helpers -------------------------------------------------------------
export function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

// Achievement toast: pops up bottom-centre for a few seconds.
export function drawToast(ctx, toast, t) {
  if (!toast) return;
  const alpha = t < 0.3 ? t / 0.3 : t > 2.6 ? Math.max(0, (3 - t) / 0.4) : 1;
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(120, 53, 15, 0.95)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  const label = `★ Achievement unlocked: ${toast.name}`;
  ctx.font = 'bold 19px sans-serif';
  const w = ctx.measureText(label).width + 44;
  ctx.fillRect(640 - w / 2, 700, w, 44);
  ctx.strokeRect(640 - w / 2, 700, w, 44);
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 640, 723);
  ctx.restore();
}
