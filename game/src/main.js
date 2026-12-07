// main.js — the Harbor City Cup engine: the match loop, the player you
// control, passing and shooting, tackles and saves, the clock, golden goal
// and penalties, and the screens between matches. One file, one job: run the
// game. The pitch, the players, the ball, the AI, the career and the screens
// each live in their own module.

import { PITCH, drawPitch, goalMouthY } from './pitch.js';
import { Ball } from './ball.js';
import { Player, BASE_SPEED } from './players.js';
import { choosePassTarget, shouldShoot, keeperTarget, keeperSaves, tackleChance, defensiveSpot, supportSpot } from './ai.js';
import { SoundBank } from './audio.js';
import { Career } from './career.js';
import { PLAYER_TEAM, FORMATIONS, PRESSING, weatherForMatch, squadFor, CUP_ROUNDS } from './tactics.js';
import * as ui from './ui.js';
import { stageShot } from './shots.js';

const HALF_SECONDS = 75; // real seconds per half; a full match runs about 2.5 minutes
const SHOT_TAP_SECONDS = 0.28; // tap Space to pass, hold it to shoot

export class HarborCityCup {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 1280; this.H = 800;
    this.scale = 1; this.ox = 0; this.oy = 0;
    this.state = 'title'; // title | bracket | tactics | match | result | champion | eliminated
    this.career = new Career();
    this.sound = new SoundBank();
    this.ball = new Ball();
    this.homePlayers = [];
    this.awayPlayers = [];
    this.match = null;
    this.controlled = null;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0 };
    this.buttons = [];
    this.shotCharge = 0;
    this.charging = false;
    this.chargeTime = 0;
    this.crowdExcitement = 0;
    this.toast = null;
    this.toastTimer = 0;
    this.frozen = false;
    this.shootout = null;
    this.timeSec = 0;
    this.murmurTimer = 5;
    this.prepareMatch(0);
    this.resize();
    this.bindInput();
    const shot = new URLSearchParams(location.search).get('shot');
    if (shot) stageShot(this, shot);
    requestAnimationFrame((t) => this.loop(t));
  }

  // ---- setup -------------------------------------------------------------

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = w; this.canvas.height = h;
    this.W = w; this.H = h;
    // Fit the pitch (with its crowd strips) under the scoreboard.
    this.scale = Math.min((w - 48) / 1060, (h - 170) / 740);
    this.ox = (w - PITCH.w * this.scale) / 2;
    this.oy = 78 + (h - 170 - PITCH.h * this.scale) / 2;
  }

  toPitch(mx, my) {
    return { x: (mx - this.ox) / this.scale, y: (my - this.oy) / this.scale };
  }

  bindInput() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      this.sound.ensure();
      if (e.key === ' ' && this.state === 'match' && (this.match.phase === 'play' || this.match.phase === 'goldengoal')) {
        this.charging = true; this.chargeTime = 0;
      }
      if (e.key === ' ' && this.state === 'match' && this.match.phase === 'shootout' && this.shootout && this.shootout.stage === 'aim') {
        this.takeShootoutKick();
      }
      if (e.key === 'Enter') this.pressEnter();
      if (e.key.toLowerCase() === 'm') this.sound.toggleMute();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.delete(k);
      if (e.key === ' ' && this.charging) {
        this.charging = false;
        this.releaseSpace();
        this.shotCharge = 0; this.chargeTime = 0;
      }
    });
    window.addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    window.addEventListener('mousedown', (e) => {
      this.sound.ensure();
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      this.handleClick(e.clientX, e.clientY);
    });
  }

  pressEnter() {
    if (this.state === 'title') this.goToBracket();
    else if (this.state === 'bracket') this.state = 'tactics';
    else if (this.state === 'result') this.advanceFromResult();
  }

  // ---- cup flow ----------------------------------------------------------

  goToBracket() {
    this.state = 'bracket';
    this.sound.click();
  }

  // Build the match object for round `matchIndex`: teams, weather, players.
  prepareMatch(matchIndex) {
    const round = CUP_ROUNDS[matchIndex];
    const weather = weatherForMatch(matchIndex);
    this.match = {
      home: PLAYER_TEAM, away: round.opponent,
      homeScore: 0, awayScore: 0,
      clockMin: 0, half: 1,
      phase: 'kickoff', phaseTimer: 1.0,
      weather, goldenGoal: false, goldenTimer: 0,
      lastGoalText: '', scorers: {}, shotsFor: 0, shotsAgainst: 0,
      possessionHome: 0, possessionAway: 0,
      halfTimeLosing: false, lateGoal: false,
      restart: null, saveChecked: false,
    };
    this.homePlayers = this.buildSquad(PLAYER_TEAM, true);
    this.awayPlayers = this.buildSquad(round.opponent, false);
    this.ball.reset(PITCH.w / 2, PITCH.h / 2);
    this.shootout = null;
    this.positionForKickoff(true);
  }

  buildSquad(team, isHome) {
    const formation = isHome ? FORMATIONS[this.career.formation] : FORMATIONS.balanced;
    const squad = squadFor(team);
    const players = squad.map((entry, i) => new Player(team, entry, i, isHome));
    // Formation spots, stored as attacking-right coordinates.
    players[0].homeX = 26; players[0].homeY = PITCH.h / 2;
    formation.spots.forEach((spot, i) => {
      players[i + 1].homeX = spot[0] * PITCH.w;
      players[i + 1].homeY = spot[1] * PITCH.h;
    });
    return players;
  }

  homeAttackingRight() { return this.match.half === 1; }

  positionForKickoff(homeKicksOff) {
    const homeRight = this.homeAttackingRight();
    for (const p of this.homePlayers) this.placeAtFormation(p, homeRight);
    for (const p of this.awayPlayers) this.placeAtFormation(p, !homeRight);
    this.ball.reset(PITCH.w / 2, PITCH.h / 2);
    const kicker = (homeKicksOff ? this.homePlayers : this.awayPlayers)[4];
    kicker.x = PITCH.w / 2 - (homeKicksOff ? 24 : -24);
    kicker.y = PITCH.h / 2 + 10;
    this.ball.owner = kicker;
    this.ball.lastTouch = kicker.team;
    this.controlled = this.homePlayers[4];
    this.match.phase = 'kickoff';
    this.match.phaseTimer = 0.9;
  }

  placeAtFormation(p, attackingRight) {
    p.x = attackingRight ? p.homeX : PITCH.w - p.homeX;
    p.y = p.homeY;
    p.vx = 0; p.vy = 0;
    p.facing = attackingRight ? 0 : Math.PI;
    p.stamina = Math.min(p.maxStamina, p.stamina + 4);
  }

  startMatch(matchIndex, opts = {}) {
    this.prepareMatch(matchIndex);
    this.state = 'match';
    if (opts.skipIntro) this.match.phase = 'play';
    this.sound.whistle(1);
  }

  // ---- input actions ------------------------------------------------------

  handleClick(mx, my) {
    for (const b of this.buttons) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        this.pressButton(b.action);
        return;
      }
    }
    // Click on the pitch while we have the ball: pass toward that spot.
    if (this.state === 'match' && this.match.phase === 'play' && this.ball.owner && this.ball.owner.isHome) {
      const p = this.toPitch(mx, my);
      if (p.x >= 0 && p.x <= PITCH.w && p.y >= 0 && p.y <= PITCH.h) this.passToward(p.x, p.y);
    }
  }

  pressButton(action) {
    this.sound.click();
    const [kind, arg] = action.split(':');
    if (action === 'start') this.goToBracket();
    else if (action === 'to-tactics') this.state = 'tactics';
    else if (action === 'kickoff') this.startMatch(this.career.matchIndex);
    else if (action === 'next-tactics') { this.prepareMatch(this.career.matchIndex); this.state = 'tactics'; }
    else if (action === 'champions') this.state = 'champion';
    else if (action === 'restart-cup') { this.career.reset(); this.prepareMatch(0); this.state = 'bracket'; }
    else if (action === 'back-title') this.state = 'title';
    else if (kind === 'formation') { this.career.formation = arg; this.career.formationChanged = true; }
    else if (kind === 'pressing') this.career.pressing = arg;
    else if (kind === 'buy') this.career.buyUpgrade(arg);
  }

  advanceFromResult() {
    const c = this.career;
    if (c.eliminated) { this.state = 'eliminated'; return; }
    if (c.champions) { this.state = 'champion'; return; }
    this.prepareMatch(c.matchIndex);
    this.state = 'tactics';
  }

  moveDirection() {
    let dx = 0, dy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('a')) dx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('d')) dx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('w')) dy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('s')) dy += 1;
    if (dx === 0 && dy === 0) return null;
    const len = Math.hypot(dx, dy);
    return { x: dx / len, y: dy / len };
  }

  releaseSpace() {
    if (this.state !== 'match') return;
    const m = this.match;
    if (m.phase !== 'play' && m.phase !== 'goldengoal') return;
    const carrier = this.ball.owner;
    if (carrier && carrier.isHome && carrier === this.controlled) {
      if (this.chargeTime < SHOT_TAP_SECONDS) this.takePass();
      else this.takeShot(Math.min(1, this.chargeTime / 0.9));
    } else if (carrier && !carrier.isHome) {
      this.attemptTackle();
    }
  }

  // ---- passing, shooting, tackling ----------------------------------------

  takePass() {
    const carrier = this.ball.owner;
    if (!carrier) return;
    const dir = this.moveDirection();
    const mates = this.homePlayers;
    const foes = this.awayPlayers;
    let target = choosePassTarget(carrier, mates, foes);
    if (dir && target) {
      // Prefer a teammate in the direction the player is steering.
      let best = null, bestScore = -Infinity;
      for (const mate of mates) {
        if (mate === carrier || mate.role === 'GK') continue;
        const dx = mate.x - carrier.x, dy = mate.y - carrier.y;
        const d = Math.hypot(dx, dy) || 1;
        const align = (dx * dir.x + dy * dir.y) / d;
        const score = align * 120 - d * 0.08;
        if (score > bestScore) { bestScore = score; best = mate; }
      }
      if (best && bestScore > 20) target = best;
    }
    if (!target) return;
    this.passTo(carrier, target);
  }

  passToward(tx, ty) {
    const carrier = this.ball.owner;
    if (!carrier) return;
    // Find the teammate nearest the clicked spot and feed them.
    let best = null, bestD = Infinity;
    for (const mate of this.homePlayers) {
      if (mate === carrier || mate.role === 'GK') continue;
      const d = Math.hypot(mate.x - tx, mate.y - ty);
      if (d < bestD) { bestD = d; best = mate; }
    }
    if (best && bestD < 260) this.passTo(carrier, best);
    else this.kickBall(carrier, tx, ty, 520, 0);
  }

  passTo(carrier, target) {
    const leadX = target.x + target.vx * 0.18;
    const leadY = target.y + target.vy * 0.18;
    const error = (Math.random() - 0.5) * 0.16 * (1 - this.career.bonuses.passing);
    const dx = leadX - carrier.x, dy = leadY - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx) + error;
    this.ball.kick(carrier.x + Math.cos(ang) * d, carrier.y + Math.sin(ang) * d, 540, 0);
    this.ball.lastTouch = carrier.team;
    this.ball.kickGrace = 0.3;
    this.sound.pass();
  }

  kickBall(from, tx, ty, power, lift) {
    this._lastShooter = from;
    this.ball.kick(tx, ty, power, lift);
    this.ball.lastTouch = from.team;
    this.ball.kickGrace = 0.25;
    this.ball.saveChecked = false;
  }

  takeShot(charge) {
    const carrier = this.ball.owner;
    if (!carrier) return;
    const m = this.match;
    const goalX = this.homeAttackingRight() ? PITCH.w : 0;
    const goalY = PITCH.h / 2;
    const dist = Math.hypot(goalX - carrier.x, goalY - carrier.y);
    // Aim inside the mouth; better shooting narrows the spread.
    const spread = Math.max(18, 95 - 55 * this.career.bonuses.shooting + dist * 0.06);
    const aimY = goalY + (Math.random() - 0.5) * 2 * spread;
    const power = (640 + charge * 360) * this.career.bonuses.shooting;
    const lift = 30 + charge * 150;
    this.kickBall(carrier, goalX, aimY, power, lift);
    if (Math.abs(aimY - goalY) < PITCH.goalW / 2) m.shotsFor++;
    this.sound.kick();
  }

  aiShoot(carrier) {
    const m = this.match;
    const goalX = carrier.isHome ? (this.homeAttackingRight() ? PITCH.w : 0) : (this.homeAttackingRight() ? 0 : PITCH.w);
    const goalY = PITCH.h / 2;
    const dist = Math.hypot(goalX - carrier.x, goalY - carrier.y);
    const spread = Math.max(24, 110 - carrier.team.strength + dist * 0.07);
    const aimY = goalY + (Math.random() - 0.5) * 2 * spread;
    const power = 620 + Math.min(220, 700 - dist) + Math.random() * 80;
    const lift = 30 + Math.random() * 110;
    this.kickBall(carrier, goalX, aimY, power, lift);
    if (Math.abs(aimY - goalY) < PITCH.goalW / 2) m.shotsAgainst++;
    this.sound.kick();
  }

  attemptTackle() {
    const carrier = this.ball.owner;
    const me = this.controlled;
    if (!carrier || carrier.isHome || !me || me.tackleCooldown > 0) return;
    me.tackleCooldown = 0.8;
    const chance = tackleChance(me, carrier, this.career.bonuses.tackling) + 0.15;
    if (Math.random() < chance) this.stealBall(me, carrier);
    else this.sound.tackle();
  }

  stealBall(tackler, carrier) {
    this.ball.owner = tackler;
    this.ball.lastTouch = tackler.team;
    carrier.stunned = 0.45;
    this.sound.tackle();
    this.switchControlledPlayer(true);
  }

  // ---- match update ---------------------------------------------------------

  loop(t) {
    const now = t / 1000;
    const dt = Math.min(0.033, now - (this.lastT || now));
    this.lastT = now;
    this.timeSec = now;
    if (!this.frozen) this.update(dt);
    this.render();
    requestAnimationFrame((tt) => this.loop(tt));
  }

  update(dt) {
    // Achievement toasts queue up and show one at a time.
    if (!this.toast && this.career.toasts.length > 0) {
      this.toast = this.career.toasts.shift();
      this.toastTimer = 3.5;
    }
    if (this.toast) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.22);
    if (this.state !== 'match' || !this.match) return;
    const m = this.match;
    if (m.phase === 'shootout') { this.updateShootout(dt); return; }
    if (m.phase === 'kickoff' || m.phase === 'goal' || m.phase === 'saved' || m.phase === 'restart' || m.phase === 'halftime') {
      m.phaseTimer -= dt;
      if (m.phaseTimer <= 0) this.endPhasePause();
      return;
    }
    if (m.phase !== 'play' && m.phase !== 'goldengoal') return;

    // The clock runs: 75 real seconds a half (frozen in golden goal, at 90:00).
    if (!m.goldenGoal) m.clockMin += (dt / HALF_SECONDS) * 45;
    if (this.ball.owner) {
      if (this.ball.owner.isHome) m.possessionHome += dt;
      else m.possessionAway += dt;
    }
    if (this.charging) {
      this.chargeTime += dt;
      this.shotCharge = Math.min(1, this.chargeTime / 0.9);
    }
    this.updatePlayers(dt);
    this.ball.update(dt, m.weather);
    this.updateBallPickup(dt);
    this.checkBallOut();
    // Half-time and full-time.
    if (m.half === 1 && m.clockMin >= 45) this.startHalftime();
    else if (m.half === 2 && m.clockMin >= 90) this.reachFullTime();
    if (m.goldenGoal) {
      m.goldenTimer -= dt;
      if (m.goldenTimer <= 0) this.startShootout();
    }
    // The crowd leans in when the Dockers press high.
    this.murmurTimer -= dt;
    if (this.murmurTimer <= 0) {
      this.murmurTimer = 6 + Math.random() * 4;
      if (this.ball.x > PITCH.w * 0.6 && this.homeAttackingRight()) this.sound.crowdMurmur();
    }
  }

  endPhasePause() {
    const m = this.match;
    // A golden goal ends the match as soon as the crowd settles.
    if (this._goldenWinner) {
      const winner = this._goldenWinner;
      this._goldenWinner = null;
      this.endMatch(winner === 'home');
      return;
    }
    if (m.phase === 'kickoff') { m.phase = m.goldenGoal ? 'goldengoal' : 'play'; return; }
    if (m.phase === 'goal' || m.phase === 'saved') {
      // The team that conceded kicks off.
      const concededHome = m.lastGoalTeam === 'away';
      this.positionForKickoff(concededHome);
      return;
    }
    if (m.phase === 'restart') {
      const r = m.restart;
      if (r) {
        const team = r.team === 'home' ? this.homePlayers : this.awayPlayers;
        const receiver = team.reduce((a, b) => (Math.hypot(a.x - r.x, a.y - r.y) < Math.hypot(b.x - r.x, b.y - r.y) ? a : b));
        receiver.x = r.x; receiver.y = r.y;
        this.ball.owner = receiver;
        this.ball.lastTouch = receiver.team;
        this.ball.x = r.x; this.ball.y = r.y;
      }
      m.phase = m.goldenGoal ? 'goldengoal' : 'play';
      return;
    }
    if (m.phase === 'halftime') {
      m.half = 2;
      m.clockMin = 45;
      for (const p of [...this.homePlayers, ...this.awayPlayers]) p.stamina = Math.min(p.maxStamina, p.stamina + 18);
      this.positionForKickoff(false);
    }
  }

  startHalftime() {
    const m = this.match;
    m.halfTimeLosing = m.homeScore < m.awayScore;
    m.phase = 'halftime';
    m.phaseTimer = 4;
    m.clockMin = 45;
    this.sound.whistle(1);
  }

  reachFullTime() {
    const m = this.match;
    if (m.goldenGoal) return; // the golden-goal timer or a goal decides it
    if (this.career.isKnockout && m.homeScore === m.awayScore) {
      m.goldenGoal = true;
      m.goldenTimer = 30;
      m.phase = 'goldengoal';
      m.lastGoalText = 'Golden goal — next goal wins it';
      this.sound.whistle(1);
      return;
    }
    this.endMatch();
  }

  startShootout() {
    const m = this.match;
    m.phase = 'shootout';
    m.phaseTimer = 0;
    this.shootout = {
      kicks: [], round: 1, turn: 'home', stage: 'aim', aim: 0, gkDive: 0,
      timer: 0, message: 'Your kick — aim with ← → then press SPACE',
      homeGoals: 0, awayGoals: 0, homeKicks: 0, awayKicks: 0, winner: null,
    };
    this.setupShootoutPositions();
  }

  setupShootoutPositions() {
    const m = this.match;
    const homeRight = this.homeAttackingRight();
    const goalX = homeRight ? PITCH.w : 0;
    const spotX = homeRight ? PITCH.w - 92 : 92;
    // Only the shooter and the keeper matter now; park everyone else.
    for (const p of [...this.homePlayers, ...this.awayPlayers]) { p.x = -100; p.y = -100; }
    const awayKeeper = this.awayPlayers[0];
    awayKeeper.x = goalX + (homeRight ? -14 : 14); awayKeeper.y = PITCH.h / 2;
    const shooter = this.homePlayers[4];
    shooter.x = spotX; shooter.y = PITCH.h / 2;
    shooter.facing = homeRight ? 0 : Math.PI;
    this.ball.reset(spotX + (homeRight ? -18 : 18), PITCH.h / 2);
    this.ball.owner = null;
    this.controlled = shooter;
  }

  takeShootoutKick() {
    const s = this.shootout;
    if (!s || s.stage !== 'aim') return;
    const dir = this.keys.has('ArrowLeft') || this.keys.has('a') ? -1 : this.keys.has('ArrowRight') || this.keys.has('d') ? 1 : 0;
    s.aim = dir;
    const m = this.match;
    const homeRight = this.homeAttackingRight();
    const goalX = homeRight ? PITCH.w : 0;
    const goalY = PITCH.h / 2;
    const targetY = goalY + dir * (PITCH.goalW / 2 - 22);
    s.gkDive = [-1, 0, 1][Math.floor(Math.random() * 3)];
    const keeper = this.awayPlayers[0];
    keeper.y = goalY + s.gkDive * 55;
    this.ball.kick(goalX, targetY, 880, 60);
    this.ball.lastTouch = this.homePlayers[4].team;
    s.stage = 'flight';
    s.timer = 0.85;
    this.sound.kick();
  }

  resolveShootoutKick(isHomeKick, scored) {
    const s = this.shootout;
    s.kicks.push({ team: isHomeKick ? 'home' : 'away', result: scored ? 'goal' : 'miss' });
    if (isHomeKick) { s.homeKicks++; if (scored) s.homeGoals++; }
    else { s.awayKicks++; if (scored) s.awayGoals++; }
    if (scored) { this.sound.goalCheer(); this.crowdExcitement = 1; }
    else this.sound.save();
    s.message = scored ? '⚽ GOAL! Into the corner!' : 'Saved! The keeper read it.';
    s.stage = 'pause';
    s.timer = 1.2;
    // Early finish: the trailer cannot catch up.
    const roundsLeft = 5 - Math.max(s.homeKicks, s.awayKicks);
    const diff = Math.abs(s.homeGoals - s.awayGoals);
    if (s.homeKicks === 5 && s.awayKicks === 5) {
      if (s.homeGoals !== s.awayGoals) s.winner = s.homeGoals > s.awayGoals ? 'home' : 'away';
      else { s.round++; s.message = 'Sudden death — next round decides it'; }
    } else if (s.homeKicks >= 3 && s.awayKicks >= 3 && diff > roundsLeft && s.homeKicks === s.awayKicks) {
      s.winner = s.homeGoals > s.awayGoals ? 'home' : 'away';
    }
  }

  updateShootout(dt) {
    const s = this.shootout;
    const m = this.match;
    this.ball.update(dt, m.weather);
    if (s.stage === 'flight') {
      s.timer -= dt;
      if (s.timer <= 0) {
        const scored = s.aim !== s.gkDive || Math.random() < 0.18;
        this.resolveShootoutKick(true, scored);
      }
      return;
    }
    if (s.stage === 'pause') {
      s.timer -= dt;
      if (s.timer <= 0) {
        if (s.winner) { this.endMatch(s.winner === 'home'); return; }
        if (s.turn === 'home') {
          s.turn = 'away';
          s.stage = 'opp';
          s.timer = 1.0;
          s.message = 'Their kick — the Dockers keeper sets himself…';
          this.setupShootoutPositionsAway();
        } else {
          s.turn = 'home';
          s.stage = 'aim';
          s.message = 'Your kick — aim with ← → then press SPACE';
          this.setupShootoutPositions();
        }
      }
      return;
    }
    if (s.stage === 'opp') {
      s.timer -= dt;
      if (s.timer <= 0) {
        const homeRight = this.homeAttackingRight();
        const goalX = homeRight ? 0 : PITCH.w; // they shoot at the Dockers' goal
        const goalY = PITCH.h / 2;
        const aim = [-1, 0, 1][Math.floor(Math.random() * 3)];
        const targetY = goalY + aim * (PITCH.goalW / 2 - 22);
        this.ball.reset(homeRight ? 92 + 18 : PITCH.w - 92 - 18, goalY);
        this.ball.kick(goalX, targetY, 860, 50);
        const saveChance = 0.30 + this.career.bonuses.keeping;
        const scored = Math.random() > saveChance;
        this.resolveShootoutKick(false, scored);
        this.sound.kick();
      }
    }
  }

  setupShootoutPositionsAway() {
    const m = this.match;
    const homeRight = this.homeAttackingRight();
    const goalX = homeRight ? 0 : PITCH.w;
    for (const p of [...this.homePlayers, ...this.awayPlayers]) { p.x = -100; p.y = -100; }
    const homeKeeper = this.homePlayers[0];
    homeKeeper.x = goalX + (homeRight ? 14 : -14); homeKeeper.y = PITCH.h / 2;
    const shooter = this.awayPlayers[4];
    shooter.x = homeRight ? 92 : PITCH.w - 92; shooter.y = PITCH.h / 2;
    shooter.facing = homeRight ? Math.PI : 0;
    this.ball.reset(homeRight ? 92 + 18 : PITCH.w - 92 - 18, PITCH.h / 2);
    this.ball.owner = null;
  }

  // ---- players and ball -----------------------------------------------------

  switchControlledPlayer(force = false) {
    const ball = this.ball;
    let best = null, bestD = Infinity;
    for (const p of this.homePlayers) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (!best) return;
    if (force || !this.controlled || best === ball.owner || bestD < Math.hypot(this.controlled.x - ball.x, this.controlled.y - ball.y) - 40) {
      this.controlled = best;
    }
  }

  updatePlayers(dt) {
    const m = this.match;
    const weather = m.weather;
    const homeRight = this.homeAttackingRight();
    const moraleMul = 0.94 + (this.career.morale / 100) * 0.12;
    const paceMul = this.career.bonuses.pace * moraleMul;
    const press = PRESSING[this.career.pressing];
    const rainProof = this.career.bonuses.rainProof;

    this.switchControlledPlayer();
    // The player you control.
    const me = this.controlled;
    if (me && me.stunned <= 0) {
      const dir = this.moveDirection();
      const sprint = this.keys.has('Shift');
      if (dir) {
        const speedMul = paceMul * (this.ball.owner === me ? 0.92 : 1);
        me.moveToward(me.x + dir.x * 60, me.y + dir.y * 60, dt, { sprint, speedMul, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
      } else {
        me.vx *= 0.8; me.vy *= 0.8;
        me.rest(dt);
      }
    }
    // Home AI teammates.
    for (const p of this.homePlayers) {
      if (p === me || p.role === 'GK' || p.stunned > 0) continue;
      this.updateTeammateAI(p, dt, homeRight, paceMul, weather, rainProof, press);
    }
    // Away AI.
    for (const p of this.awayPlayers) {
      if (p.role === 'GK' || p.stunned > 0) continue;
      this.updateOpponentAI(p, dt, !homeRight, weather, rainProof);
    }
    // Keepers.
    this.updateKeeper(this.homePlayers[0], dt, homeRight);
    this.updateKeeper(this.awayPlayers[0], dt, !homeRight);
    // Automatic tackles: a defender who gets tight can win it.
    this.autoTackles(dt);
    // The keeper distributes after claiming the ball.
    for (const gk of [this.homePlayers[0], this.awayPlayers[0]]) {
      if (this.ball.owner === gk) {
        gk.distributeT = (gk.distributeT || 0) + dt;
        if (gk.distributeT > 0.9) {
          gk.distributeT = 0;
          const mates = gk.isHome ? this.homePlayers : this.awayPlayers;
          const foes = gk.isHome ? this.awayPlayers : this.homePlayers;
          const target = choosePassTarget(gk, mates, foes);
          if (target) {
            this.ball.owner = null;
            this.passTo(gk, target);
          }
        }
      }
    }
  }

  updateTeammateAI(p, dt, homeRight, paceMul, weather, rainProof, press) {
    const ball = this.ball;
    const carrier = ball.owner;
    if (carrier === p) {
      // A teammate who ends up with it feeds the player you control.
      p.passT = (p.passT || 0) + dt;
      if (p.passT > 0.5 && this.controlled) {
        p.passT = 0;
        this.ball.owner = null;
        this.passTo(p, this.controlled);
        this.ball.owner = null;
        return;
      }
      const goalX = homeRight ? PITCH.w : 0;
      p.moveToward(goalX, PITCH.h / 2 + Math.sin(this.timeSec + p.index) * 80, dt, { speedMul: paceMul * 0.85, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
      return;
    }
    if (carrier && carrier.isHome) {
      const spot = supportSpot(p, ball, homeRight);
      p.moveToward(spot.x, spot.y, dt, { speedMul: paceMul * 0.8, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
    } else if (carrier && !carrier.isHome) {
      // Press the carrier if we are the closest, otherwise hold shape.
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      const closest = this.homePlayers.filter((q) => q.role !== 'GK' && q !== this.controlled)
        .every((q) => Math.hypot(q.x - carrier.x, q.y - carrier.y) >= d);
      if (closest && d < press.pressRadius * this.career.bonuses.pressReach) {
        p.moveToward(carrier.x, carrier.y, dt, { sprint: d > 120, speedMul: paceMul, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
      } else {
        const spot = defensiveSpot(p, ball, homeRight);
        p.moveToward(spot.x, spot.y, dt, { speedMul: paceMul * 0.7, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
      }
    } else {
      // Loose ball: the nearest man goes and gets it.
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      const closest = this.homePlayers.filter((q) => q.role !== 'GK')
        .every((q) => Math.hypot(q.x - ball.x, q.y - ball.y) >= d);
      if (closest) p.moveToward(ball.x, ball.y, dt, { sprint: d > 140, speedMul: paceMul, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
      else {
        const spot = defensiveSpot(p, ball, homeRight);
        p.moveToward(spot.x, spot.y, dt, { speedMul: paceMul * 0.7, weather, rainProof, recoveryMul: this.career.bonuses.recovery });
      }
    }
  }

  updateOpponentAI(p, dt, awayRight, weather, rainProof) {
    const ball = this.ball;
    const carrier = ball.owner;
    const oppStrength = p.team.strength / 72;
    if (carrier === p) {
      // The carrier thinks: shoot, pass, or dribble.
      p.decideT = (p.decideT || 0) - dt;
      const goalX = awayRight ? PITCH.w : 0;
      if (p.decideT <= 0) {
        p.decideT = 0.35 + Math.random() * 0.25;
        const foes = this.homePlayers;
        if (shouldShoot(p, goalX, PITCH.h / 2, foes, this.career.bonuses.longShot)) {
          this.aiShoot(p);
          return;
        }
        let pressed = false;
        for (const f of foes) if (Math.hypot(f.x - p.x, f.y - p.y) < 46) { pressed = true; break; }
        if (pressed) {
          const target = choosePassTarget(p, this.awayPlayers, foes);
          if (target) { this.ball.owner = null; this.passTo(p, target); this.ball.owner = null; return; }
        }
      }
      const weave = Math.sin(this.timeSec * 1.7 + p.index * 2) * 70;
      p.moveToward(goalX + (awayRight ? -40 : 40), Math.max(50, Math.min(PITCH.h - 50, p.y + weave * 0.1)), dt,
        { speedMul: 0.9 * oppStrength, weather, rainProof });
      return;
    }
    if (carrier && !carrier.isHome) {
      const spot = supportSpot(p, ball, awayRight);
      p.moveToward(spot.x, spot.y, dt, { speedMul: 0.8 * oppStrength, weather, rainProof });
    } else if (carrier && carrier.isHome) {
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      const closest = this.awayPlayers.filter((q) => q.role !== 'GK')
        .every((q) => Math.hypot(q.x - carrier.x, q.y - carrier.y) >= d);
      if (closest && d < 230) {
        p.moveToward(carrier.x, carrier.y, dt, { sprint: d > 120, speedMul: 0.95 * oppStrength, weather, rainProof });
      } else {
        const spot = defensiveSpot(p, ball, awayRight);
        p.moveToward(spot.x, spot.y, dt, { speedMul: 0.7 * oppStrength, weather, rainProof });
      }
    } else {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      const closest = this.awayPlayers.filter((q) => q.role !== 'GK')
        .every((q) => Math.hypot(q.x - ball.x, q.y - ball.y) >= d);
      if (closest) p.moveToward(ball.x, ball.y, dt, { sprint: d > 140, speedMul: 0.95 * oppStrength, weather, rainProof });
      else {
        const spot = defensiveSpot(p, ball, awayRight);
        p.moveToward(spot.x, spot.y, dt, { speedMul: 0.7 * oppStrength, weather, rainProof });
      }
    }
  }

  updateKeeper(gk, dt, attackingRight) {
    const ball = this.ball;
    if (ball.owner === gk) return; // distributing; stands still
    const target = keeperTarget(gk, ball, attackingRight);
    // A shot screaming toward the goal this keeper defends: cut across to meet it.
    const goalX = attackingRight ? 0 : PITCH.w;
    const towardGoal = ball.owner === null && Math.abs(ball.x - goalX) < 320 && ball.speed > 320 &&
      ((attackingRight && ball.vx < 0) || (!attackingRight && ball.vx > 0));
    if (towardGoal) {
      gk.moveToward(goalX + (attackingRight ? 30 : -30), ball.y, dt, { sprint: true, speedMul: 1.05 });
    } else {
      gk.moveToward(target.x, target.y, dt, { sprint: target.rush, speedMul: target.rush ? 1.05 : 0.8 });
    }
  }

  autoTackles(dt) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.stunned > 0) return;
    const foes = carrier.isHome ? this.awayPlayers : this.homePlayers;
    for (const foe of foes) {
      if (foe.role === 'GK' || foe === this.controlled) continue;
      const bonus = foe.isHome ? this.career.bonuses.tackling : (foe.team.strength - 70) * 0.008;
      const chance = tackleChance(foe, carrier, bonus) * dt * 1.1;
      if (chance > 0 && Math.random() < chance) {
        this.stealBall(foe, carrier);
        return;
      }
    }
  }

  updateBallPickup(dt) {
    const ball = this.ball;
    if (ball.owner || ball.z > 24) return;
    if (ball.kickGrace > 0) { ball.kickGrace -= dt; return; }
    // A shot on its way: the keeper may save it; a loose ball is claimed.
    const all = [...this.homePlayers, ...this.awayPlayers];
    for (const p of all) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (p.role === 'GK' && d < 30 && ball.speed > 380 && !ball.saveChecked) {
        ball.saveChecked = true;
        const bonus = p.isHome ? this.career.bonuses.keeping : (p.team.strength - 70) * 0.01;
        const goalX = p.isHome ? (this.homeAttackingRight() ? 0 : PITCH.w) : (this.homeAttackingRight() ? PITCH.w : 0);
        const dist = Math.abs(ball.x - goalX);
        if (keeperSaves(bonus, ball.speed, ball.z, dist)) {
          ball.owner = p;
          ball.lastTouch = p.team;
          ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
          this.match.phase = 'saved';
          this.match.phaseTimer = 1.6;
          this.sound.save();
          return;
        }
      }
      if (d < 22 && ball.speed < 500) {
        ball.owner = p;
        ball.lastTouch = p.team;
        ball.vx = 0; ball.vy = 0;
        if (p.isHome) this.switchControlledPlayer(true);
        return;
      }
    }
  }

  checkBallOut() {
    const ball = this.ball;
    const m = this.match;
    if (ball.owner || ball.z > 0) return;
    const { top, bottom } = goalMouthY();
    // In the goal mouth, under the bar: a goal.
    if (ball.x < 2 && ball.y > top && ball.y < bottom && ball.z < 42) { this.resolveGoal('away'); return; }
    if (ball.x > PITCH.w - 2 && ball.y > top && ball.y < bottom && ball.z < 42) { this.resolveGoal('home'); return; }
    // Over the bar or wide of the post: a goal kick to the defending side.
    if (ball.x < 0 || ball.x > PITCH.w) {
      const defendingHome = ball.x < 0;
      this.startRestart('goalkick', defendingHome ? 'home' : 'away', defendingHome ? 40 : PITCH.w - 40, PITCH.h / 2);
      return;
    }
    // Off the side: a throw-in to the team that did not touch it last.
    if (ball.y < 0 || ball.y > PITCH.h) {
      const throwTeam = ball.lastTouch && ball.lastTouch.id === this.match.home.id ? 'away' : 'home';
      this.startRestart('throwin', throwTeam, Math.max(30, Math.min(PITCH.w - 30, ball.x)), ball.y < 0 ? 10 : PITCH.h - 10);
    }
  }

  startRestart(type, team, x, y) {
    const m = this.match;
    m.restart = { type, team, x, y };
    m.phase = 'restart';
    m.phaseTimer = 0.9;
    this.ball.x = x; this.ball.y = y;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0; this.ball.z = 0;
    this.ball.owner = null;
    this.sound.click();
  }

  resolveGoal(scoringTeam) {
    const m = this.match;
    const scorer = this._lastShooter && this._lastShooter.team.id === (scoringTeam === 'home' ? m.home.id : m.away.id)
      ? this._lastShooter
      : (scoringTeam === 'home' ? this.homePlayers[4] : this.awayPlayers[4]);
    const carrier = scorer;
    if (scoringTeam === 'home') {
      m.homeScore++;
      carrier.goals++;
      m.scorers[carrier.name] = (m.scorers[carrier.name] || 0) + 1;
      if (m.clockMin >= 80) m.lateGoal = true;
    } else {
      m.awayScore++;
    }
    m.lastGoalTeam = scoringTeam;
    m.lastGoalText = scoringTeam === 'home'
      ? `${carrier.name} ${Math.floor(m.clockMin)}′ — Dockers ${m.homeScore}–${m.awayScore} ${m.away.short}`
      : `${m.away.short} strike ${Math.floor(m.clockMin)}′ — Dockers ${m.homeScore}–${m.awayScore} ${m.away.short}`;
    m.phase = 'goal';
    m.phaseTimer = 2.8;
    this.crowdExcitement = 1;
    this.sound.goalCheer();
    this.ball.reset(Math.min(PITCH.w + 14, Math.max(-14, this.ball.x)), this.ball.y);
    if (m.goldenGoal) {
      // Golden goal ends the match as soon as the crowd settles.
      m.phaseTimer = 2.8;
      this._goldenWinner = scoringTeam;
    }
  }

  endMatch(wonOverride) {
    const m = this.match;
    const total = m.possessionHome + m.possessionAway;
    const possession = total > 0 ? Math.round((m.possessionHome / total) * 100) : 50;
    const avgStamina = [...this.homePlayers, ...this.awayPlayers]
      .reduce((s, p) => s + p.stamina, 0) / 10;
    let topScorer = '—';
    let topGoals = 0;
    for (const [name, g] of Object.entries(m.scorers)) {
      if (g > topGoals) { topGoals = g; topScorer = `${name} (${g})`; }
    }
    const summary = {
      goalsFor: m.homeScore, goalsAgainst: m.awayScore,
      shotsFor: m.shotsFor, shotsAgainst: m.shotsAgainst,
      possession, avgStamina, topScorer,
      halfTimeLosing: m.halfTimeLosing, lateGoal: m.lateGoal,
      weather: this.weatherId(m.weather),
      scorers: m.scorers,
      shootout: this.shootout ? `${this.shootout.homeGoals}–${this.shootout.awayGoals} on penalties` : null,
      wonOverride,
    };
    this.career.recordMatch(summary);
    this.sound.whistle(3);
    this.state = 'result';
    this.charging = false;
    this.shotCharge = 0;
  }

  weatherId(w) {
    if (w.name.includes('Monsoon')) return 'monsoon';
    if (w.name.includes('Rain')) return 'rain';
    return 'clear';
  }

  // ---- rendering ----------------------------------------------------------

  render() {
    const ctx = this.ctx;
    const W = this.W, H = this.H;
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, W, H);
    this.buttons = [];
    // The pitch, with the crowd, under everything.
    ctx.save();
    ctx.translate(this.ox, this.oy);
    ctx.scale(this.scale, this.scale);
    const weather = this.match ? this.match.weather : { rain: 0, ballGrip: 1, staminaDrain: 1 };
    drawPitch(ctx, weather, this.timeSec, this.crowdExcitement);
    if (this.state === 'title' || this.state === 'match' || this.state === 'result' || this.state === 'tactics' || this.state === 'bracket') {
      this.renderPlayers(ctx);
      this.ball.draw(ctx);
    }
    ctx.restore();
    // Screen-space UI.
    if (this.state === 'match') {
      ui.drawScoreboard(ctx, W, this);
      ui.drawHudExtras(ctx, W, H, this);
      ui.drawGoalBanner(ctx, W, H, this);
      if (this.match.phase === 'shootout') ui.drawShootoutOverlay(ctx, W, H, this);
      if (this.match.phase === 'halftime') {
        ctx.fillStyle = 'rgba(4, 12, 24, 0.55)';
        ctx.fillRect(0, 0, W, H);
        ui.drawScoreboard(ctx, W, this);
        this.centerText(ctx, 'HALF-TIME', W / 2, H / 2 - 30, 44, '#fde047');
        this.centerText(ctx, `Dockers ${this.match.homeScore} – ${this.match.awayScore} ${this.match.away.short} · the gaffer wants more pressing`, W / 2, H / 2 + 20, 17, '#ffffff');
      }
    } else if (this.state === 'title') ui.drawTitle(ctx, W, H, this);
    else if (this.state === 'bracket') ui.drawBracket(ctx, W, H, this);
    else if (this.state === 'tactics') ui.drawTactics(ctx, W, H, this);
    else if (this.state === 'result') ui.drawResult(ctx, W, H, this);
    else if (this.state === 'champion') ui.drawChampion(ctx, W, H, this);
    else if (this.state === 'eliminated') ui.drawEliminated(ctx, W, H, this);
    ui.drawToast(ctx, W, H, this);
  }

  centerText(ctx, str, x, y, size, color) {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  renderPlayers(ctx) {
    const all = [...this.homePlayers, ...this.awayPlayers]
      .filter((p) => p.x >= -50)
      .sort((a, b) => a.y - b.y);
    for (const p of all) {
      const controlled = this.state === 'match' && p === this.controlled;
      p.draw(ctx, { controlled, showStamina: controlled });
    }
  }
}

// Boot the game when the page loads. `window.__cup` is a debug handle so a
// test harness can drive the match headlessly (it changes nothing in play).
const canvas = document.getElementById('game');
window.__cup = new HarborCityCup(canvas);
