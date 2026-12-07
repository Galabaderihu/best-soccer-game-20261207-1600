// Harbor City Cup — bootstrap: canvas, input, the screen state machine, the loop.
// Screens: hub, tactics, shop, achievements, match, result. Keyboard plays the
// match; the mouse drives every menu. No network requests, no build step.
import { VIEW, PRESSING } from './config.js';
import { createAudio } from './audio.js';
import { createCareer, loadCareer, nextRound, nextOpponent, settleMatch, buyUpgrade } from './career.js';
import { upgradeModifiers } from './tactics.js';
import { createMatch, startKickoff, updateMatch, onSpaceDown, onSpaceUp, settleIfReady, resolvePenaltyKick, drawMatch } from './match.js';
import { drawHub, drawTactics, drawShop, drawAchievements, drawResult, drawToast, drawButton } from './ui.js';
import { applyShot, createSelfTest, selfTestTick } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = VIEW.w;
  canvas.height = VIEW.h;
  canvas.style.width = Math.floor(VIEW.w * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.h * scale) + 'px';
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const audio = createAudio();
const saved = loadCareer();
const game = {
  career: saved || createCareer(),
  screen: 'hub',
  match: null,
  audio,
  time: 0,
  frozen: false,
  buttons: [],
  mouse: { x: 0, y: 0 },
  input: { up: false, down: false, left: false, right: false, sprint: false },
  selfTest: null,
};
game.mods = upgradeModifiers(game.career.ownedUpgrades);
game.pressingDef = PRESSING[game.career.pressing];
game.startMatch = startMatch;
game.settleMatch = settleCurrentMatch;
game.pressSpaceDown = () => { if (game.match) onSpaceDown(game.match, game.input); };
game.pressSpaceUp = () => { if (game.match) onSpaceUp(game.match, game.input); };
window.__game = game;

function refreshModifiers() {
  game.mods = upgradeModifiers(game.career.ownedUpgrades);
  game.pressingDef = PRESSING[game.career.pressing];
}

function startMatch() {
  const career = game.career;
  const round = nextRound(career);
  const opp = nextOpponent(career);
  if (!round || !opp) return false;
  refreshModifiers();
  const match = createMatch(career, round, opp);
  match.mods = game.mods;
  match.pressingDef = game.pressingDef;
  match.audio = audio;
  game.match = match;
  game.screen = 'match';
  game.frozen = false;
  startKickoff(match, 'home');
  setStatus(`Kick off: Dockers against ${match.awayClub.name}. ${round.label}.`);
  return true;
}

// Settle a finished match into the career and show the result sheet.
function settleCurrentMatch() {
  const match = game.match;
  if (!match || !settleIfReady(match, game.career)) return false;
  const wonPens = match.phase === 'penEnd' && match.pens && match.pens.winner === 'home';
  const homeGoals = match.scoreHome;
  const awayGoals = match.scoreAway;
  const round = match.round;
  // Knockout ties decided on penalties count as a win for the Dockers.
  const hs = match.phase === 'penEnd' ? (wonPens ? homeGoals + 1 : homeGoals) : homeGoals;
  const as = match.phase === 'penEnd' ? (wonPens ? awayGoals : awayGoals + 1) : awayGoals;
  settleMatch(game.career, round, 'dockers', match.awayClub.id, hs, as, match.stats, wonPens);
  game.screen = 'result';
  setStatus(`Full time: Dockers ${hs}–${as} ${match.awayClub.name}.`);
  return true;
}

function resetCareer() {
  game.career = createCareer();
  game.mods = upgradeModifiers([]);
  game.pressingDef = PRESSING.mid;
  game.screen = 'hub';
  game.match = null;
}

// ---- Input -------------------------------------------------------------------
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

window.addEventListener('keydown', (e) => {
  audio.ensure();
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.repeat) return;
    if (game.screen === 'match' && game.match) {
      if (game.match.phase === 'pens') {
        const p = game.match.pens;
        if (p && p.turn === 'shoot' && !p.result && !p.powerLocked) {
          p.powerLocked = true;
          resolvePenaltyKick(game.match);
        }
      } else {
        onSpaceDown(game.match, game.input);
      }
    }
    return;
  }
  const dir = KEYMAP[e.code];
  if (dir) {
    game.input[dir] = true;
    e.preventDefault();
  }
  if (e.code === 'KeyM') audio.muted = !audio.muted;
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    if (game.screen === 'match' && game.match && game.match.phase !== 'pens') {
      onSpaceUp(game.match, game.input);
    }
    return;
  }
  const dir = KEYMAP[e.code];
  if (dir) game.input[dir] = false;
});

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((e.clientY - rect.top) / rect.height) * VIEW.h,
  };
}

canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  game.mouse.x = p.x;
  game.mouse.y = p.y;
  if (game.match && game.match.phase === 'pens' && game.match.pens) {
    game.match.pens.aimX = p.x;
    game.match.pens.aimY = p.y;
  }
});

canvas.addEventListener('click', (e) => {
  audio.ensure();
  const p = canvasPos(e);
  if (game.screen === 'match' && game.match && game.match.phase === 'pens') {
    const pen = game.match.pens;
    if (pen && pen.turn === 'save' && !pen.result) {
      // Click a third of the big penalty goal to dive there.
      if (p.x >= 440 && p.x <= 840 && p.y >= 280 && p.y <= 410) {
        pen.gkGuess = p.x < 440 + 400 / 3 ? 0 : p.x > 440 + (400 * 2) / 3 ? 2 : 1;
        resolvePenaltyKick(game.match);
      }
    }
    return;
  }
  const b = game.buttons.find((btn) => !btn.disabled && p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h);
  if (b) handleButton(b.id);
});

function handleButton(id) {
  audio.ensure();
  audio.click();
  const career = game.career;
  if (id === 'back') {
    game.screen = 'hub';
    return;
  }
  if (id === 'play') {
    if (!nextRound(career) || !nextOpponent(career)) resetCareer();
    else startMatch();
    return;
  }
  if (id === 'tactics') { game.screen = 'tactics'; return; }
  if (id === 'shop') { game.screen = 'shop'; return; }
  if (id === 'achievements') { game.screen = 'achievements'; return; }
  if (id.startsWith('formation:')) {
    career.formation = id.slice('formation:'.length);
    refreshModifiers();
    return;
  }
  if (id.startsWith('pressing:')) {
    career.pressing = id.slice('pressing:'.length);
    refreshModifiers();
    return;
  }
  if (id.startsWith('buy:')) {
    buyUpgrade(career, id.slice('buy:'.length));
    refreshModifiers();
    return;
  }
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

// ---- Main loop -----------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;

  // Hover state for buttons.
  for (const b of game.buttons) {
    b.hover = game.mouse.x >= b.x && game.mouse.x <= b.x + b.w && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
  }

  if (game.selfTest) selfTestTick(game, game.input);

  if (game.screen === 'match' && game.match && !game.frozen) {
    updateMatch(game.match, game.input, dt);
    settleCurrentMatch();
  }

  // Achievement toast timing.
  const toast = game.career.toast;
  if (toast) {
    toast.t += dt;
    if (toast.t > 3) game.career.toast = null;
  }

  // ---- Draw the current screen.
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (game.screen === 'hub') game.buttons = drawHub(ctx, game);
  else if (game.screen === 'tactics') game.buttons = drawTactics(ctx, game);
  else if (game.screen === 'shop') game.buttons = drawShop(ctx, game);
  else if (game.screen === 'achievements') game.buttons = drawAchievements(ctx, game);
  else if (game.screen === 'result') game.buttons = drawResult(ctx, game);
  else if (game.screen === 'match' && game.match) {
    drawMatch(ctx, game.match, game.time);
    game.buttons = [];
  }
  if (game.career.toast) drawToast(ctx, game.career.toast, game.career.toast.t);

  requestAnimationFrame(frame);
}

// ---- Boot: ?shot= stages a screenshot, ?selftest=1 runs the scripted test.
const params = new URLSearchParams(window.location.search);
if (params.has('selftest')) {
  createSelfTest(game);
} else if (params.has('shot')) {
  applyShot(game, params.get('shot') || 'goal');
}
requestAnimationFrame(frame);
