// shots.js — staged states for the screenshots. Each one puts the real game
// into a real, playable-looking moment (a goal, an attack, the tactics room,
// the cup bracket) and freezes the simulation so the frame the browser
// captures is the frame that was staged. Nothing here draws anything new:
// every pixel comes from the game's own render code.

import { PITCH } from './pitch.js';

// Freeze the match simulation: the loop keeps drawing (the crowd still
// bounces) but no player, ball or clock moves.
function freeze(game) {
  game.frozen = true;
}

// Place the eleven footballers for a goalmouth scramble: the scorer wheeling
// away, defenders beaten, the keeper on the ground.
function stageGoalScrum(game) {
  const m = game.match;
  const H = game.homePlayers, A = game.awayPlayers;
  const spots = [
    [880, 300], [845, 360], [800, 250], [760, 420], [700, 320],
  ];
  H.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.facing = 0; });
  const awaySpots = [
    [905, 340], [860, 290], [830, 400], [790, 330], [740, 380],
  ];
  A.forEach((p, i) => { p.x = awaySpots[i][0]; p.y = awaySpots[i][1]; p.facing = Math.PI; });
  // The keeper, beaten, sprawled by the post.
  A[0].x = PITCH.w - 8; A[0].y = PITCH.h / 2 + 70;
  // The ball, in the net.
  game.ball.x = PITCH.w + 14; game.ball.y = PITCH.h / 2 - 20; game.ball.z = 8;
  game.ball.vx = 0; game.ball.vy = 0; game.ball.owner = null;
  game.controlled = H[4];
  game.crowdExcitement = 1;
}

export function stageShot(game, name) {
  const career = game.career;
  if (name === 'goal') {
    game.startMatch(0, { skipIntro: true });
    const m = game.match;
    m.homeScore = 2; m.awayScore = 1;
    m.clockMin = 78.4; m.half = 2;
    m.phase = 'goal'; m.phaseTimer = 1.4;
    m.lastGoalText = 'Arjun Nair 78′ — Dockers 2–1 Mariners';
    m.scorers = { 'Arjun Nair': 2 };
    stageGoalScrum(game);
    freeze(game);
  } else if (name === 'attack') {
    game.startMatch(0, { skipIntro: true });
    const m = game.match;
    m.homeScore = 1; m.awayScore = 0;
    m.clockMin = 34.2; m.half = 1;
    m.phase = 'play';
    const H = game.homePlayers, A = game.awayPlayers;
    // Dockers building down the right, the striker through on goal.
    H[0].x = 60; H[0].y = PITCH.h / 2;
    H[1].x = 420; H[1].y = 170; H[2].x = 430; H[2].y = 480;
    H[3].x = 640; H[3].y = 240; H[4].x = 780; H[4].y = 330;
    A[0].x = PITCH.w - 30; A[0].y = PITCH.h / 2 + 40;
    A[1].x = 700; A[1].y = 250; A[2].x = 720; A[2].y = 430;
    A[3].x = 600; A[3].y = 360; A[4].x = 660; A[4].y = 300;
    H.forEach((p) => { p.facing = 0; });
    A.forEach((p) => { p.facing = Math.PI; });
    game.ball.owner = H[4];
    game.ball.x = H[4].x + 16; game.ball.y = H[4].y;
    game.controlled = H[4];
    game.crowdExcitement = 0.4;
    freeze(game);
  } else if (name === 'tactics') {
    career.matchIndex = 2;
    career.trainingPoints = 7;
    career.upgrades.pace = 2;
    career.upgrades.shooting = 1;
    career.upgrades.stamina = 1;
    career.record = { played: 2, won: 1, drawn: 1, lost: 0, goalsFor: 3, goalsAgainst: 1 };
    career.results = ['2–1', '1–1'];
    career.achievements.add('first-goal');
    career.achievements.add('first-win');
    career.achievements.add('derby');
    game.prepareMatch(2);
    game.state = 'tactics';
  } else if (name === 'bracket') {
    career.matchIndex = 3;
    career.record = { played: 3, won: 2, drawn: 1, lost: 0, goalsFor: 6, goalsAgainst: 2 };
    career.results = ['2–1', '1–1', '3–0'];
    career.trainingPoints = 9;
    career.morale = 81;
    career.achievements.add('first-goal');
    career.achievements.add('first-win');
    career.achievements.add('derby');
    career.achievements.add('group-top');
    career.achievements.add('quarter');
    game.state = 'bracket';
  }
}
