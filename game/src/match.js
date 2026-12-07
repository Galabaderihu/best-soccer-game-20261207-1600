// Harbor City Cup — the match: clock, kickoff, goals, restarts, golden goal,
// a playable penalty shootout, and full time. One match is 90 clock-minutes.
import {
  PITCH, PITCH_CX, PITCH_CY, GOAL_HALF, MATCH_MINUTES, EXTRA_TIME_MINUTES,
  CLUBS, clubById, WEATHER,
} from './config.js';
import { createBall, resetBall, updateBall, shootBall, passBall, ballGoalSide, drawBall } from './ball.js';
import { createSquad, applyFormation, movePlayerToward, clampToPitch, separatePlayers, nearestOutfield, drawPlayer } from './players.js';
import { updateAiPlayer, updateGoalkeeper, choosePassTarget } from './ai.js';
import { drawStands, drawPitch, drawRain, drawBanner } from './pitch.js';
import { DOCKERS_NAMES, OPPONENT_NAMES } from './config.js';

export function createMatch(career, round, oppId) {
  const homeClub = clubById('dockers');
  const awayClub = clubById(oppId);
  const weather = WEATHER[round.weather];
  const match = {
    career, round, weather,
    homeClub, awayClub,
    home: createSquad(homeClub, true, career.formation, DOCKERS_NAMES),
    away: createSquad(awayClub, false, 'balanced', OPPONENT_NAMES),
    ball: createBall(),
    clock: 0, // clock-minutes
    scoreHome: 0, scoreAway: 0,
    phase: 'kickoff', // kickoff | play | goal | restart | fulltime | pens | penEnd
    phaseT: 0,
    banner: null, // {text, sub, t, dur}
    goldenGoal: false,
    pens: null,
    stats: { passes: 0, shots: 0, tackles: 0, sprintMetres: 0, cameFromBehind: false, goalsFor: 0 },
    controlled: null,
    charge: 0, // shot power charge 0..1 while holding Space
    charging: false,
    excitement: 0, // crowd bounce energy, decays
    message: null,
    settled: false,
    lastScorer: null,
    kickoffTeam: 'home',
  };
  match.controlled = match.home[4]; // start controlling the right midfielder
  match.home.forEach((p) => { p.controlled = p === match.controlled; });
  return match;
}

export function startKickoff(match, team) {
  match.kickoffTeam = team;
  resetBall(match.ball);
  const all = [...match.home, ...match.away];
  for (const p of all) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0; p.vy = 0;
    p.stamina = Math.min(100, p.stamina + 6);
    p.dive = 0;
  }
  // The kickoff taker stands over the ball.
  const taker = team === 'home' ? match.home[5] : match.away[5];
  taker.x = PITCH_CX - (team === 'home' ? 26 : -26);
  taker.y = PITCH_CY;
  match.ball.owner = taker;
  match.ball.lastTouch = team;
  switchControl(match, team === 'home' ? match.home[5] : null);
  match.phase = 'kickoff';
  match.phaseT = 0;
}

export function switchControl(match, player) {
  for (const p of match.home) p.controlled = false;
  if (player) {
    player.controlled = true;
    match.controlled = player;
  }
}

// The player presses Space: tap = pass, hold = charge a shot, defending = tackle.
export function onSpaceDown(match, input) {
  if (match.phase !== 'play') return;
  const c = match.controlled;
  if (!c) return;
  if (match.ball.owner === c) {
    match.charging = true;
    match.charge = 0;
  } else if (match.ball.owner && match.ball.owner.team !== 'home') {
    tryTackle(match, c);
  }
}

export function onSpaceUp(match, input) {
  if (!match.charging || match.phase !== 'play') {
    match.charging = false;
    return;
  }
  match.charging = false;
  const c = match.controlled;
  if (!c || match.ball.owner !== c) return;
  const charge = match.charge;
  match.charge = 0;
  if (charge < 0.18) {
    // A tap: pass to the best teammate in the facing cone.
    doPass(match, c);
  } else {
    // A held shot: power from the charge, aimed at the far corner.
    doShoot(match, c, charge);
  }
}

function doPass(match, carrier) {
  const mods = match.mods;
  const target = choosePassTarget(carrier, match.home);
  if (!target) return;
  const aimErr = (1 - mods.passAcc) * 60 + (100 - carrier.stamina) * 0.25;
  const tx = target.x + target.vx * 0.3 + (Math.random() - 0.5) * aimErr;
  const ty = target.y + target.vy * 0.3 + (Math.random() - 0.5) * aimErr;
  passBall(match.ball, carrier.x, carrier.y, tx, ty, 470 * mods.passSpeed, match.weather);
  match.ball.lastTouch = 'home';
  match.stats.passes++;
  match.audio.pass();
  // Control switches to the receiver once the ball arrives (handled in update).
  match.passTarget = target;
}

function doShoot(match, shooter, charge) {
  const mods = match.mods;
  const goalX = PITCH.x + PITCH.w;
  const power = Math.min(1, charge * mods.shotPower);
  // Aim at the far post, with error shrinking as accuracy upgrades grow.
  const side = shooter.y > PITCH_CY ? -1 : 1;
  const aimErr = (1 - mods.shotAcc) * 46 + (100 - shooter.stamina) * 0.2;
  const aimY = PITCH_CY + side * GOAL_HALF * 0.72 + (Math.random() - 0.5) * aimErr;
  shootBall(match.ball, shooter.x, shooter.y, goalX, aimY, power, match.weather);
  match.ball.lastTouch = 'home';
  match.stats.shots++;
  match.audio.kick(power);
  match.shooter = shooter;
}

function tryTackle(match, defender) {
  if (defender.tackleCd > 0) return;
  const carrier = match.ball.owner;
  if (!carrier || carrier.team === 'home') return;
  const d = Math.hypot(carrier.x - defender.x, carrier.y - defender.y);
  if (d > 34) return;
  defender.tackleCd = 1.0;
  if (Math.random() < 0.62 * match.mods.tackle) {
    match.ball.owner = defender;
    match.ball.lastTouch = 'home';
    match.stats.tackles++;
    match.audio.thud();
    switchControl(match, defender);
  }
}

function awardGoal(match, side) {
  if (side === 'home') {
    match.scoreHome++;
    match.stats.goalsFor++;
  } else {
    match.scoreAway++;
  }
  match.lastScorer = side;
  if (match.scoreAway > match.scoreHome) match.stats.cameFromBehind = true;
  match.phase = 'goal';
  match.phaseT = 0;
  match.excitement = 1;
  const scorer = side === 'home' ? 'DOCKERS SCORE!' : 'GOAL FOR THE VISITORS';
  match.banner = { text: 'GOAL!', sub: scorer, t: 0, dur: 2.6 };
  match.audio.goalCheer();
  if (match.goldenGoal) {
    match.banner.sub = 'GOLDEN GOAL — THAT WINS IT!';
  }
}

function handleOutOfBounds(match) {
  const b = match.ball;
  const inMouth = Math.abs(b.y - PITCH_CY) < GOAL_HALF;
  const last = b.lastTouch || 'home';
  // Through the goal line but outside the mouth: goal kick or corner.
  if ((b.x < PITCH.x || b.x > PITCH.x + PITCH.w) && !inMouth) {
    const attacking = b.x > PITCH.x + PITCH.w ? last === 'home' : last === 'away';
    if (attacking) {
      // Corner: place the ball at the nearest corner, give it to the attackers.
      const cx = b.x > PITCH.x + PITCH.w ? PITCH.x + PITCH.w - 24 : PITCH.x + 24;
      const cy = b.y > PITCH_CY ? PITCH.y + PITCH.h - 24 : PITCH.y + 24;
      placeDeadBall(match, last, cx, cy, 'CORNER');
    } else {
      // Goal kick: keeper's team restarts from the six-yard box.
      const gx = b.x < PITCH.x ? PITCH.x + 70 : PITCH.x + PITCH.w - 70;
      placeDeadBall(match, last === 'home' ? 'away' : 'home', gx, PITCH_CY, 'GOAL KICK');
    }
    return;
  }
  // Over a touchline: throw-in to the team that did not touch it last.
  if (b.y < PITCH.y || b.y > PITCH.y + PITCH.h) {
    const team = last === 'home' ? 'away' : 'home';
    placeDeadBall(match, team, Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, b.x)),
      b.y < PITCH.y ? PITCH.y + 20 : PITCH.y + PITCH.h - 20, 'THROW-IN');
  }
}

function placeDeadBall(match, team, x, y, label) {
  const squad = team === 'home' ? match.home : match.away;
  const taker = nearestOutfield(squad, x, y) || squad[1];
  taker.x = Math.max(PITCH.x + 16, Math.min(PITCH.x + PITCH.w - 16, x));
  taker.y = Math.max(PITCH.y + 16, Math.min(PITCH.y + PITCH.h - 16, y));
  match.ball.x = taker.x;
  match.ball.y = taker.y;
  match.ball.z = 0;
  match.ball.vx = 0; match.ball.vy = 0; match.ball.vz = 0;
  match.ball.owner = taker;
  match.ball.lastTouch = team;
  match.message = { text: label, t: 0, dur: 1.4 };
  if (team === 'home') switchControl(match, taker);
  match.audio.whistle(false);
}

function endMatch(match) {
  match.phase = 'fulltime';
  match.phaseT = 0;
  const tied = match.scoreHome === match.scoreAway;
  const knockout = match.round.stage !== 'group';
  if (knockout && tied && !match.goldenGoal) {
    // Golden goal: next goal wins, up to 30 extra minutes.
    match.goldenGoal = true;
    match.phase = 'kickoff';
    match.phaseT = 0;
    match.banner = { text: 'GOLDEN GOAL', sub: 'Next goal wins the tie', t: 0, dur: 2.6 };
    match.audio.whistle(false);
    startKickoff(match, 'away');
    return;
  }
  if (knockout && tied && match.goldenGoal) {
    startPenalties(match);
    return;
  }
  match.banner = { text: 'FULL TIME', sub: `${match.homeClub.short} ${match.scoreHome} – ${match.scoreAway} ${match.awayClub.short}`, t: 0, dur: 3 };
  match.audio.whistle(true);
  match.excitement = match.scoreHome > match.scoreAway ? 0.8 : 0.2;
}

function startPenalties(match) {
  match.phase = 'pens';
  match.phaseT = 0;
  match.pens = {
    round: 1, homeScore: 0, awayScore: 0,
    turn: 'shoot', // shoot, then save, alternating
    kicksTaken: 0,
    aimX: PITCH_CX, aimY: PITCH_CY,
    power: 0, powerDir: 1, powerLocked: false,
    gkGuess: null, result: null, resultT: 0,
    log: [],
    winner: null,
  };
  match.banner = { text: 'PENALTIES', sub: 'Five kicks each — you shoot first', t: 0, dur: 2.6 };
  match.audio.whistle(false);
}

// One penalty kick resolves when the shooter locks power (shoot) or picks a zone (save).
export function resolvePenaltyKick(match) {
  const p = match.pens;
  if (p.result) return;
  if (p.turn === 'shoot') {
    // Aim: the mouse point inside the big penalty goal (440..840, 280..410).
    // Zones are the goal's left, centre and right thirds; the keeper dives to a random one.
    const zone = p.aimY < 280 + 130 / 3 ? 0 : p.aimY > 280 + (130 * 2) / 3 ? 2 : 1;
    p.gkGuess = Math.floor(Math.random() * 3);
    const offTarget = p.aimX < 440 || p.aimX > 840 || p.aimY < 280 || p.aimY > 410;
    let scored = false;
    let saved = false;
    if (offTarget) {
      // wide of the goal entirely
    } else if (p.power < 0.2) {
      saved = true; // too tame — the keeper gathers it
    } else if (p.gkGuess === zone) {
      saved = true;
    } else {
      scored = true;
    }
    if (scored) p.homeScore++;
    p.log.push(`You ${scored ? 'scored' : saved ? 'were saved' : 'missed'}`);
    p.result = scored ? 'GOAL!' : saved ? 'SAVED!' : 'WIDE!';
    if (scored) match.audio.goalCheer();
    else match.audio.thud();
  } else {
    // Save: the player picked a zone (0/1/2); the AI shoots at a random zone.
    const shotZone = Math.floor(Math.random() * 3);
    const saved = p.gkGuess === shotZone;
    if (!saved) p.awayScore++;
    p.log.push(saved ? 'You saved it!' : 'They scored');
    p.result = saved ? 'SAVED!' : 'GOAL FOR THEM';
    if (!saved) match.audio.goalCheer();
    else match.audio.thud();
  }
  p.resultT = 0;
  p.kicksTaken++;
}

function advancePenalties(match) {
  const p = match.pens;
  if (!p.result) return;
  p.resultT += 0.016;
  if (p.resultT < 1.4) return;
  p.result = null;
  p.powerLocked = false;
  p.power = 0;
  // After 5 rounds each, or when one side cannot be caught, decide it.
  const homeKicks = Math.ceil(p.kicksTaken / 2);
  const awayKicks = Math.floor(p.kicksTaken / 2);
  const homeLeft = 5 - homeKicks;
  const awayLeft = 5 - awayKicks;
  let winner = null;
  if (p.kicksTaken >= 10) {
    // Sudden death: only decide once a pair of kicks is complete.
    if (p.kicksTaken % 2 === 0 && p.homeScore !== p.awayScore) winner = p.homeScore > p.awayScore ? 'home' : 'away';
  } else if (p.homeScore > p.awayScore + awayLeft) winner = 'home';
  else if (p.awayScore > p.homeScore + homeLeft) winner = 'away';
  if (winner) {
    p.winner = winner;
    match.phase = 'penEnd';
    match.phaseT = 0;
    match.banner = {
      text: winner === 'home' ? 'DOCKERS WIN THE SHOOTOUT!' : 'OUT ON PENALTIES',
      sub: `${p.homeScore} – ${p.awayScore} after ${p.kicksTaken} kicks`,
      t: 0, dur: 3,
    };
    if (winner === 'home') match.audio.goalCheer();
    return;
  }
  p.turn = p.turn === 'shoot' ? 'save' : 'shoot';
  p.round = Math.ceil((p.kicksTaken + 1) / 2);
}

// Settle the match into the career once, after full time or the shootout.
export function settleIfReady(match, career) {
  if (match.settled) return false;
  if (match.phase === 'fulltime' && match.phaseT > 3.2) {
    match.settled = true;
    return true;
  }
  if (match.phase === 'penEnd' && match.phaseT > 3.2) {
    match.settled = true;
    return true;
  }
  return false;
}

export function updateMatch(match, input, dt) {
  match.phaseT += dt;
  match.excitement = Math.max(0, match.excitement - dt * 0.25);
  if (match.banner) {
    match.banner.t += dt;
    if (match.banner.t > match.banner.dur) match.banner = null;
  }
  if (match.message) {
    match.message.t += dt;
    if (match.message.t > match.message.dur) match.message = null;
  }
  for (const p of [...match.home, ...match.away]) {
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.kickCd > 0) p.kickCd -= dt;
  }

  if (match.phase === 'kickoff') {
    if (match.phaseT > 0.9) {
      match.phase = 'play';
      match.audio.whistle(false);
    }
    return;
  }
  if (match.phase === 'goal') {
    updateBall(match.ball, dt, match.weather);
    if (match.phaseT > 2.6) {
      if (match.goldenGoal) {
        endMatch(match); // golden goal ends the tie at once
      } else {
        startKickoff(match, match.lastScorer === 'home' ? 'away' : 'home');
      }
    }
    return;
  }
  if (match.phase === 'fulltime' || match.phase === 'penEnd') return;
  if (match.phase === 'pens') {
    const p = match.pens;
    if (p && p.turn === 'shoot' && !p.result && !p.powerLocked) {
      // The power bar sweeps up and down until Space locks it.
      p.power += p.powerDir * dt * 1.6;
      if (p.power > 1) { p.power = 1; p.powerDir = -1; }
      if (p.power < 0) { p.power = 0; p.powerDir = 1; }
    }
    advancePenalties(match);
    return;
  }
  if (match.phase !== 'play') return;

  // --- Clock: 1 real second = 1 clock-minute.
  match.clock += dt;
  const limit = match.goldenGoal ? MATCH_MINUTES + EXTRA_TIME_MINUTES : MATCH_MINUTES;
  if (match.clock >= limit) {
    match.clock = limit;
    endMatch(match);
    return;
  }

  const mods = match.mods;
  const pressing = match.pressingDef;

  // --- The controlled player (keyboard + mouse menus elsewhere).
  const c = match.controlled;
  if (c) {
    let mx = 0;
    let my = 0;
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    if (input.up) my -= 1;
    if (input.down) my += 1;
    c.wantSprint = input.sprint;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const speed = c.speed * (0.55 + 0.45 * (c.stamina / 100)) * (input.sprint && c.stamina > 6 ? 1.45 * mods.sprint : 1);
      c.vx = (mx / len) * speed;
      c.vy = (my / len) * speed;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.facing = Math.atan2(c.vy, c.vx);
      c.sprinting = input.sprint && c.stamina > 6;
      if (c.sprinting) {
        c.stamina = Math.max(0, c.stamina - 24 * match.weather.staminaDrain * mods.drain * dt);
        match.stats.sprintMetres += speed * dt * 0.9;
      } else {
        c.stamina = Math.min(100, c.stamina + 11 * mods.regen * dt);
      }
    } else {
      c.vx *= 0.8;
      c.vy *= 0.8;
      c.sprinting = false;
      c.stamina = Math.min(100, c.stamina + 14 * mods.regen * dt);
    }
    clampToPitch(c);
    // Charging a shot builds power; release fires (handled by onSpaceUp).
    if (match.charging && match.ball.owner === c) {
      match.charge = Math.min(1, match.charge + dt * 1.15);
    }
  }

  // --- AI: teammates, opponents, keepers.
  const ctx = {
    ball: match.ball, home: match.home, away: match.away,
    mods, weather: match.weather, pressing, time: match.clock,
    onShot: (p, d) => { match.stats.shots++; match.audio.kick(0.7); },
    onPass: () => { match.audio.pass(); },
    onTackle: (p) => { match.audio.thud(); },
  };
  for (const p of match.away) {
    if (p.role === 'GK') updateGoalkeeper(p, match.ball, dt, mods, false);
    else updateAiPlayer(p, ctx, dt);
  }
  for (const p of match.home) {
    if (p === match.controlled) continue;
    if (p.role === 'GK') updateGoalkeeper(p, match.ball, dt, mods, true);
    else updateAiPlayer(p, ctx, dt);
  }

  // --- Ball physics, goal check, restarts, pickups.
  updateBall(match.ball, dt, match.weather);
  const goalSide = ballGoalSide(match.ball);
  if (goalSide) {
    awardGoal(match, goalSide);
    return;
  }
  if (match.ball.x < PITCH.x - 4 || match.ball.x > PITCH.x + PITCH.w + 4 ||
      match.ball.y < PITCH.y - 4 || match.ball.y > PITCH.y + PITCH.h + 4) {
    handleOutOfBounds(match);
    return;
  }
  // Loose ball pickups: the closest player within reach traps it.
  if (!match.ball.owner && match.ball.z < 12 && Math.hypot(match.ball.vx, match.ball.vy) < 420) {
    const all = [...match.home, ...match.away];
    let best = null;
    let bestD = Infinity;
    for (const p of all) {
      const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && bestD < 20) {
      match.ball.owner = best;
      match.ball.lastTouch = best.team;
      if (best.team === 'home' && best.role !== 'GK') switchControl(match, best);
    }
  }
  // Auto-switch control to the home outfield player nearest the ball when defending.
  if (match.ball.owner && match.ball.owner.team === 'away') {
    const near = nearestOutfield(match.home, match.ball.x, match.ball.y);
    if (near && near !== match.controlled) {
      const dNear = Math.hypot(near.x - match.ball.x, near.y - match.ball.y);
      const dCtrl = match.controlled ? Math.hypot(match.controlled.x - match.ball.x, match.controlled.y - match.ball.y) : 9999;
      if (dNear < dCtrl - 60) switchControl(match, near);
    }
  }
  separatePlayers([...match.home, ...match.away]);
}

export function drawMatch(ctx, match, time) {
  drawStands(ctx, match.weather.id, time, match.excitement);
  drawPitch(ctx, match.weather.id);
  const all = [...match.home, ...match.away];
  // Goalkeepers first (behind the play), then outfielders sorted by y for depth.
  const sorted = [...all].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    drawPlayer(ctx, p, p === match.controlled && match.phase === 'play', true);
  }
  drawBall(ctx, match.ball);
  drawRain(ctx, match.weather.id, time);
  drawScoreboard(ctx, match);
  if (match.charging && match.controlled && match.ball.owner === match.controlled) {
    drawPowerBar(ctx, match.charge);
  }
  if (match.message) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - match.message.t / match.message.dur);
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(match.message.text).width + 36;
    ctx.fillRect(640 - w / 2, 116, w, 34);
    ctx.fillStyle = '#facc15';
    ctx.fillText(match.message.text, 640, 139);
    ctx.restore();
  }
  if (match.banner) {
    drawBanner(ctx, match.banner.text, match.banner.sub, match.banner.t / match.banner.dur);
  }
  if (match.phase === 'pens' || match.phase === 'penEnd') {
    drawPenalties(ctx, match);
  }
}

function clockText(match) {
  const total = Math.floor(match.clock);
  const extra = match.goldenGoal ? total - MATCH_MINUTES : 0;
  if (match.goldenGoal) return `${MATCH_MINUTES}+${extra}'`;
  return `${total}'`;
}

function drawScoreboard(ctx, match) {
  const w = 460;
  const x = 640 - w / 2;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(x, 10, w, 46);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x, 10, w, 4);
  ctx.fillRect(x, 52, w, 4);
  ctx.textBaseline = 'middle';
  // Home (Dockers) left, away right, clock in the middle.
  ctx.fillStyle = match.homeClub.shirt;
  ctx.fillRect(x + 8, 18, 22, 30);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(match.homeClub.short, x + 38, 34);
  ctx.fillStyle = match.awayClub.shirt;
  ctx.fillRect(x + w - 30, 18, 22, 30);
  ctx.textAlign = 'right';
  ctx.fillText(match.awayClub.short, x + w - 38, 34);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.scoreHome} – ${match.scoreAway}`, 606, 34);
  ctx.font = 'bold 17px sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(clockText(match), 700, 34);
  // Second line: round label + weather, on a dark strip so the crowd never hides it.
  const sub = `${match.round.label}  •  ${match.weather.label}${match.goldenGoal ? '  •  GOLDEN GOAL' : ''}`;
  ctx.font = 'bold 13px sans-serif';
  const sw = ctx.measureText(sub).width;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(640 - sw / 2 - 12, 60, sw + 24, 22);
  ctx.fillStyle = 'rgba(248,250,252,0.9)';
  ctx.textAlign = 'center';
  ctx.fillText(sub, 640, 72);
  // Stamina bar of the controlled player, bottom-left.
  const c = match.controlled;
  if (c && match.phase === 'play') {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(16, 748, 220, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${c.name}  #${c.num}  STAMINA`, 26, 761);
    ctx.fillStyle = '#334155';
    ctx.fillRect(26, 768, 180, 8);
    ctx.fillStyle = c.stamina > 35 ? '#4ade80' : '#f87171';
    ctx.fillRect(26, 768, 180 * (c.stamina / 100), 8);
  }
  // Controls reminder, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(1044, 748, 220, 36);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('WASD move · SHIFT sprint', 1254, 761);
  ctx.fillText('SPACE tap pass · hold shoot', 1254, 778);
}

function drawPowerBar(ctx, charge) {
  const w = 260;
  const x = 640 - w / 2;
  const y = 690;
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(x - 10, y - 24, w + 20, 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER — release to shoot', 640, y - 10);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x, y, w, 14);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.6, '#facc15');
  grad.addColorStop(1, '#f87171');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * charge, 14);
}

function drawPenalties(ctx, match) {
  const p = match.pens;
  if (!p) return;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(240, 150, 800, 420);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.strokeRect(240, 150, 800, 420);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = '900 34px sans-serif';
  ctx.fillText('PENALTY SHOOTOUT', 640, 196);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${match.homeClub.short} ${p.homeScore} – ${p.awayScore} ${match.awayClub.short}   ·   Round ${p.round} of 5`, 640, 232);
  // The goal, drawn big: three zones to aim at or dive to.
  const gx = 440;
  const gy = 280;
  const gw = 400;
  const gh = 130;
  ctx.fillStyle = '#3f9e4d';
  ctx.fillRect(gx - 20, gy - 20, gw + 40, gh + 60);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(gx, gy, gw, gh);
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (gw * i) / 3, gy);
    ctx.lineTo(gx + (gw * i) / 3, gy + gh);
    ctx.stroke();
  }
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('LEFT', gx + gw / 6, gy + gh + 24);
  ctx.fillText('CENTRE', gx + gw / 2, gy + gh + 24);
  ctx.fillText('RIGHT', gx + (gw * 5) / 6, gy + gh + 24);
  if (p.turn === 'shoot' && !p.result) {
    // Aim marker follows the mouse (p.aimX/aimY map onto the goal).
    const ax = Math.max(gx + 8, Math.min(gx + gw - 8, p.aimX));
    const ay = Math.max(gy + 8, Math.min(gy + gh - 8, p.aimY));
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, ay, 14, 0, Math.PI * 2);
    ctx.moveTo(ax - 20, ay);
    ctx.lineTo(ax + 20, ay);
    ctx.moveTo(ax, ay - 20);
    ctx.lineTo(ax, ay + 20);
    ctx.stroke();
    // Power bar oscillates until Space locks it.
    const pw = 300;
    ctx.fillStyle = '#334155';
    ctx.fillRect(640 - pw / 2, 480, pw, 16);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(640 - pw / 2, 480, pw * p.power, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Move the mouse to aim — press SPACE to shoot', 640, 522);
    ctx.fillText(p.powerLocked ? 'Locked! Watch the keeper…' : 'SPACE locks the power', 640, 544);
  } else if (p.turn === 'save' && !p.result) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('You are in goal. Click LEFT, CENTRE or RIGHT to dive.', 640, 500);
    ctx.fillText('Their kicker is waiting…', 640, 528);
  }
  if (p.result) {
    ctx.fillStyle = '#facc15';
    ctx.font = '900 40px sans-serif';
    ctx.fillText(p.result, 640, 500);
  }
  ctx.fillStyle = 'rgba(248,250,252,0.75)';
  ctx.font = '15px sans-serif';
  ctx.fillText(p.log.slice(-4).join('   •   '), 640, 556);
}
