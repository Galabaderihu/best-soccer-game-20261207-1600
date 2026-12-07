// Harbor City Cup — screenshot staging (?shot=...) and a scripted self-test (?selftest=1).
// Every staged shot is a genuine render of the game's own code: the shot only sets
// up a real match state (score, clock, positions) and lets the normal renderer draw it.
import { PITCH, PITCH_CX, PITCH_CY, GOAL_HALF } from './config.js';
import { createMatch, startKickoff, updateMatch } from './match.js';
import { nextRound, nextOpponent } from './career.js';

export function applyShot(game, shot) {
  const career = game.career;
  let round = nextRound(career) || { id: 'f', stage: 'final', label: 'THE MONSOON FINAL', weather: 'monsoon', vs: 'waves' };
  let opp = nextOpponent(career) || 'waves';
  if (shot === 'final') {
    // The monsoon final against the Waves, whatever the saved career says.
    round = { id: 'f', stage: 'final', label: 'THE MONSOON FINAL', weather: 'monsoon', vs: 'waves' };
    opp = 'waves';
  }
  if (shot === 'tactics') {
    game.screen = 'tactics';
    return;
  }
  if (shot === 'hub') {
    game.screen = 'hub';
    return;
  }
  const match = createMatch(career, round, opp);
  match.mods = game.mods;
  match.pressingDef = game.pressingDef;
  match.audio = game.audio;
  game.match = match;
  game.screen = 'match';
  startKickoff(match, 'home');
  match.phase = 'play';
  match.clock = shot === 'goal' ? 67 : shot === 'final' ? 88 : 34;

  if (shot === 'goal') {
    // Goalmouth scramble, a second after the Dockers scored: 2–1, 67 minutes.
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.ball.x = PITCH.x + PITCH.w - 46;
    match.ball.y = PITCH_CY + 30;
    match.ball.z = 6;
    match.ball.vx = 240; match.ball.vy = -60; match.ball.vz = 0;
    match.ball.owner = null;
    match.ball.trail = [
      { x: PITCH.x + PITCH.w - 90, y: PITCH_CY + 44, z: 10 },
      { x: PITCH.x + PITCH.w - 130, y: PITCH_CY + 58, z: 14 },
      { x: PITCH.x + PITCH.w - 170, y: PITCH_CY + 72, z: 16 },
      { x: PITCH.x + PITCH.w - 210, y: PITCH_CY + 86, z: 12 },
    ];
    const gk = match.away[0];
    gk.x = PITCH.x + PITCH.w - 30;
    gk.y = PITCH_CY + 58;
    gk.dive = 0.5; gk.diveX = gk.x; gk.diveY = gk.y;
    const scorer = match.home[5];
    scorer.x = PITCH.x + PITCH.w - 190;
    scorer.y = PITCH_CY + 40;
    const defender = match.away[1];
    defender.x = PITCH.x + PITCH.w - 150;
    defender.y = PITCH_CY - 30;
    match.banner = { text: 'GOAL!', sub: 'DOCKERS SCORE!  •  Arun fires it home', t: 0.9, dur: 2.6 };
    match.excitement = 1;
    match.phase = 'goal';
    match.phaseT = 0.9;
  } else if (shot === 'attack') {
    // The Dockers building an attack: winger sprinting down the right, support arriving.
    match.scoreHome = 1;
    match.scoreAway = 0;
    const winger = match.home[5];
    winger.x = PITCH_CX + 220;
    winger.y = PITCH_CY - 150;
    winger.facing = 0.3;
    match.ball.owner = winger;
    match.ball.lastTouch = 'home';
    match.controlled = winger;
    match.home.forEach((p) => { p.controlled = p === winger; });
    const mid = match.home[4];
    mid.x = PITCH_CX + 60;
    mid.y = PITCH_CY + 60;
    const def = match.away[1];
    def.x = PITCH_CX + 300;
    def.y = PITCH_CY - 120;
    const def2 = match.away[2];
    def2.x = PITCH_CX + 330;
    def2.y = PITCH_CY + 40;
    match.charging = true;
    match.charge = 0.62;
  } else if (shot === 'final') {
    // The monsoon final: 1–1, 88 minutes, rain hammering down.
    match.scoreHome = 1;
    match.scoreAway = 1;
    const fw = match.home[5];
    fw.x = PITCH_CX + 260;
    fw.y = PITCH_CY + 20;
    match.ball.owner = fw;
    match.ball.lastTouch = 'home';
    match.controlled = fw;
    match.home.forEach((p) => { p.controlled = p === fw; });
    const chaser = match.away[1];
    chaser.x = PITCH_CX + 300;
    chaser.y = PITCH_CY - 40;
    match.excitement = 0.4;
  }
  // Snap the ball to its owner's feet: the staged frame is frozen, so the
  // dribble update that normally does this never runs.
  if (match.ball.owner) {
    const o = match.ball.owner;
    match.ball.x = o.x + Math.cos(o.facing) * 16;
    match.ball.y = o.y + Math.sin(o.facing) * 16;
    match.ball.z = 0;
  }
  // Freeze the staged frame: screenshots must show the moment, not a blur past it.
  game.frozen = true;
}

// Scripted self-test: drives the real update loop with synthetic input and reports
// into document.title so a headless run can read the verdict from the DOM.
export function createSelfTest(game) {
  const st = { frame: 0, phase: 'boot', log: [] };
  game.selfTest = st;
  return st;
}

export function selfTestTick(game, input) {
  const st = game.selfTest;
  if (!st) return;
  st.frame++;
  const f = st.frame;
  try {
    if (st.phase === 'boot' && f === 5) {
      if (game.screen !== 'hub') throw new Error('expected hub screen, got ' + game.screen);
      st.log.push('boot: hub ok');
      // Start a match from the hub.
      game.startMatch();
      st.phase = 'kickoff';
    } else if (st.phase === 'kickoff' && f === 30) {
      if (!game.match || game.screen !== 'match') throw new Error('match did not start');
      st.log.push('kickoff: match ok');
      st.phase = 'dribble';
    } else if (st.phase === 'dribble') {
      // Run toward the opponent goal for a while, then pass, then shoot.
      input.right = true;
      input.up = f % 60 < 30;
      if (f === 240) {
        input.right = false;
        input.up = false;
        st.phase = 'pass';
        st.log.push('dribble: moved ' + Math.round(game.match.controlled.x));
      }
    } else if (st.phase === 'pass') {
      // Make sure the controlled player has the ball, then tap Space to pass.
      const m = game.match;
      m.ball.owner = m.controlled;
      m.ball.lastTouch = 'home';
      game.pressSpaceDown();
      game.pressSpaceUp();
      if (m.stats.passes < 1) throw new Error('pass did not happen');
      st.log.push('pass: passes=' + game.match.stats.passes);
      st.phase = 'shoot';
      st.shootAt = f + 30;
    } else if (st.phase === 'shoot' && f >= st.shootAt) {
      // Force a goal to prove the goal path: place the ball over the line.
      const m = game.match;
      m.ball.owner = null;
      m.ball.x = PITCH.x + m.ball.vx * 0 + PITCH.w - 2;
      m.ball.y = PITCH_CY;
      m.ball.z = 0;
      m.ball.vx = 300;
      m.ball.vy = 0;
      updateMatch(m, input, 0.05);
      if (m.scoreHome !== 1) throw new Error('goal was not awarded, score ' + m.scoreHome + '-' + m.scoreAway);
      st.log.push('goal: 1-0 ok');
      st.phase = 'fulltime';
      // Let the goal celebration play out, then the clock runs out.
      m.clock = 89.9;
    } else if (st.phase === 'fulltime') {
      // The main loop settles the match into the result screen on its own;
      // either the full-time banner or the result screen counts as done.
      if (game.screen === 'result' || (game.match.phase === 'fulltime' && game.match.phaseT > 3.3)) {
        st.log.push('fulltime: ok');
        st.phase = 'settle';
      }
    } else if (st.phase === 'settle') {
      if (game.screen === 'result') {
        st.log.push('settle: points=' + game.career.points);
        st.phase = 'done';
        document.title = 'SELFTEST PASS | ' + st.log.join(' | ');
        const div = document.getElementById('selftest');
        if (div) div.textContent = document.title;
        return;
      }
      const settled = game.settleMatch();
      if (!settled) throw new Error('match did not settle');
      st.log.push('settle: points=' + game.career.points);
      st.phase = 'done';
      document.title = 'SELFTEST PASS | ' + st.log.join(' | ');
      const div = document.getElementById('selftest');
      if (div) div.textContent = document.title;
    }
  } catch (err) {
    st.phase = 'failed';
    document.title = 'SELFTEST FAIL | ' + err.message + ' | ' + st.log.join(' | ');
    const div = document.getElementById('selftest');
    if (div) div.textContent = document.title;
  }
  if (f > 3000 && st.phase !== 'done' && st.phase !== 'failed') {
    st.phase = 'failed';
    document.title = 'SELFTEST FAIL | timeout at phase ' + st.phase + ' | ' + st.log.join(' | ');
  }
}
