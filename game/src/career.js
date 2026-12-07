// Harbor City Cup — the campaign: the 6-match cup, the live group table, training
// points and the 12-upgrade shop, morale, 20 achievements and the career record.
import { CLUBS, GROUP_A, GROUP_B, CUP_ROUNDS, UPGRADES, ACHIEVEMENTS, clubById } from './config.js';

const SAVE_KEY = 'harbor-city-cup-save-v1';

export function createCareer() {
  return {
    roundIndex: 0, // which of the 6 CUP_ROUNDS is next
    points: 0, // training points banked
    morale: 62,
    formation: 'balanced',
    pressing: 'mid',
    ownedUpgrades: [],
    achievements: [], // unlocked achievement ids
    record: { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, cleanSheets: 0, passes: 0, sprintMetres: 0 },
    groupTable: buildTable(GROUP_A),
    groupTableB: buildTable(GROUP_B),
    groupResults: [], // {round, home, away, hs, as}
    knockout: { qfOpp: null, sfOpp: null, finalOpp: null, champion: false, wonCup: false },
    groupDone: false,
    groupPosition: null,
    lastResult: null, // {round, home, away, hs, as, pointsEarned, pens}
    toast: null, // achievement toast {name, t}
  };
}

function buildTable(ids) {
  const table = {};
  ids.forEach((id, i) => { table[id] = { id, ord: i, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; });
  return table;
}

function applyResult(table, homeId, awayId, hs, as) {
  const h = table[homeId];
  const a = table[awayId];
  h.p++; a.p++;
  h.gf += hs; h.ga += as;
  a.gf += as; a.ga += hs;
  if (hs > as) { h.w++; a.l++; h.pts += 3; }
  else if (hs < as) { a.w++; h.l++; a.pts += 3; }
  else { h.d++; a.d++; h.pts++; a.pts++; }
}

export function tableOrder(table) {
  return Object.values(table).sort((x, y) =>
    y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.ord - y.ord);
}

// Simulate a match between two clubs, weighted by strength, with a little chaos.
export function simulateScore(homeId, awayId) {
  const hs = clubById(homeId).strength;
  const as = clubById(awayId).strength;
  const diff = (hs - as) / 14;
  const homeGoals = Math.max(0, Math.round(1.25 + diff + (Math.random() * 2 - 0.6)));
  const awayGoals = Math.max(0, Math.round(1.05 - diff + (Math.random() * 2 - 0.6)));
  return [homeGoals, awayGoals];
}

// Play the other group game of the same round while the Dockers play theirs.
export function simulateOtherGroupGame(career, roundId) {
  const round = CUP_ROUNDS.find((r) => r.id === roundId);
  if (!round || round.stage !== 'group') return;
  const others = GROUP_A.filter((id) => id !== 'dockers' && id !== round.vs);
  const [h, a] = others;
  const [hs, as] = simulateScore(h, a);
  applyResult(career.groupTable, h, a, hs, as);
  career.groupResults.push({ round: roundId, home: h, away: a, hs, as, sim: true });
}

// Group B plays its own three rounds in parallel; called once per group round.
export function simulateGroupB(career, roundIndex) {
  const pairs = [['waves', 'united'], ['royals', 'sharks'], ['waves', 'royals']];
  const [h, a] = pairs[roundIndex % pairs.length];
  const [hs, as] = simulateScore(h, a);
  applyResult(career.groupTableB, h, a, hs, as);
}

// Settle a finished group match the player played: table, record, points, morale.
export function settleMatch(career, round, homeId, awayId, hs, as, matchStats, wonPens) {
  const dockersHome = homeId === 'dockers';
  const ourGoals = dockersHome ? hs : as;
  const theirGoals = dockersHome ? as : hs;
  const won = ourGoals > theirGoals || wonPens;
  const drawn = ourGoals === theirGoals && !wonPens;
  const r = career.record;
  r.played++;
  if (won) r.won++;
  else if (drawn) r.drawn++;
  else r.lost++;
  r.gf += ourGoals;
  r.ga += theirGoals;
  if (theirGoals === 0) r.cleanSheets++;
  r.passes += matchStats.passes;
  r.sprintMetres += Math.round(matchStats.sprintMetres);

  let earned = won ? 10 : drawn ? 6 : 3;
  earned += Math.min(3, ourGoals);
  if (theirGoals === 0) earned += 2;
  career.points += earned;

  // Morale: wins lift the team, defeats sting (Captain's Calm halves the sting).
  const calm = career.ownedUpgrades.includes('calm') ? 0.5 : 1;
  if (won) career.morale = Math.min(100, career.morale + 8);
  else if (drawn) career.morale = Math.min(100, career.morale + 2);
  else career.morale = Math.max(25, career.morale - Math.round(6 * calm));

  if (round.stage === 'group') {
    applyResult(career.groupTable, homeId, awayId, hs, as);
    career.groupResults.push({ round: round.id, home: homeId, away: awayId, hs, as, sim: false });
    simulateOtherGroupGame(career, round.id);
    simulateGroupB(career, career.roundIndex);
    if (career.roundIndex === 2) finishGroupStage(career);
  } else if (round.stage === 'qf') {
    career.knockout.sfOpp = pickKnockoutOpponent(career, 'sf');
  } else if (round.stage === 'sf') {
    career.knockout.finalOpp = pickKnockoutOpponent(career, 'final');
  } else if (round.stage === 'final' && won) {
    career.knockout.wonCup = true;
    career.knockout.champion = true;
  }
  career.lastResult = { round, home: homeId, away: awayId, hs, as, pointsEarned: earned, pens: wonPens || false };
  career.roundIndex++;
  checkAchievements(career, round, ourGoals, theirGoals, won, drawn, matchStats, wonPens);
  saveCareer(career);
  return earned;
}

function finishGroupStage(career) {
  const order = tableOrder(career.groupTable);
  career.groupPosition = order.findIndex((t) => t.id === 'dockers') + 1;
  career.groupDone = true;
  const orderB = tableOrder(career.groupTableB);
  // Cross-over quarter-final: group winners meet the other group's runners-up.
  const dockersFirst = career.groupPosition === 1;
  career.knockout.qfOpp = dockersFirst ? orderB[1].id : orderB[0].id;
  if (career.groupPosition > 2) career.knockout.qfOpp = null; // eliminated
}

// Pick the other semi-finalist / finalist by simulating the far side of the draw.
function pickKnockoutOpponent(career, stage) {
  const orderB = tableOrder(career.groupTableB);
  const orderA = tableOrder(career.groupTable);
  if (stage === 'sf') {
    // The other semi is the other group's winner vs our group's runner-up (or vice versa).
    const candidates = [orderB[0].id, orderA[1].id].filter((id) => id !== 'dockers');
    const [hs, as] = simulateScore(candidates[0], candidates[1]);
    return hs >= as ? candidates[0] : candidates[1];
  }
  const candidates = [orderB[0].id, orderA[0].id].filter((id) => id !== 'dockers' && id !== career.knockout.sfOpp);
  return candidates[0] || orderB[1].id;
}

// Who do the Dockers play next? Null when the cup is over or they are out.
export function nextOpponent(career) {
  if (career.roundIndex >= CUP_ROUNDS.length) return null;
  const round = CUP_ROUNDS[career.roundIndex];
  if (round.stage === 'group') return round.vs;
  if (round.stage === 'qf') return career.knockout.qfOpp;
  if (round.stage === 'sf') return career.knockout.sfOpp;
  return career.knockout.finalOpp;
}

export function nextRound(career) {
  return CUP_ROUNDS[career.roundIndex] || null;
}

export function buyUpgrade(career, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || career.ownedUpgrades.includes(id)) return false;
  if (career.points < u.cost) return false;
  career.points -= u.cost;
  career.ownedUpgrades.push(id);
  saveCareer(career);
  return true;
}

export function unlockAchievement(career, id) {
  if (career.achievements.includes(id)) return false;
  career.achievements.push(id);
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  career.toast = { name: a ? a.name : id, t: 0 };
  saveCareer(career);
  return true;
}

// Check every achievement condition after a match (and a few live ones during play).
export function checkAchievements(career, round, ourGoals, theirGoals, won, drawn, stats, wonPens) {
  const r = career.record;
  const has = (id) => career.achievements.includes(id);
  if (!has('first-whistle')) unlockAchievement(career, 'first-whistle');
  if (ourGoals >= 1) unlockAchievement(career, 'first-goal');
  if (ourGoals >= 2) unlockAchievement(career, 'brace');
  if (ourGoals >= 3) unlockAchievement(career, 'hat-trick');
  if (theirGoals === 0 && career.record.played > 0) unlockAchievement(career, 'clean-sheet');
  if (stats.cameFromBehind && won) unlockAchievement(career, 'comeback');
  if (round.id === 'g3' && career.groupPosition === 1) unlockAchievement(career, 'group-winners');
  if (round.id === 'g3' && career.groupPosition <= 2 && r.lost === 0) unlockAchievement(career, 'unbeaten-group');
  if (round.stage === 'qf' && won) unlockAchievement(career, 'quarter');
  if (round.stage === 'sf' && won) {
    unlockAchievement(career, 'semi');
    unlockAchievement(career, 'finalists');
  }
  if (round.stage === 'final' && won) {
    unlockAchievement(career, 'champions');
    unlockAchievement(career, 'monsoon');
  }
  if (r.gf >= 5) unlockAchievement(career, 'golden-boot');
  if (r.gf >= 12) unlockAchievement(career, 'legend');
  if (r.cleanSheets >= 3) unlockAchievement(career, 'iron-defence');
  if (r.passes >= 40) unlockAchievement(career, 'playmaker');
  if (r.sprintMetres >= 600) unlockAchievement(career, 'marathon');
  if (wonPens) unlockAchievement(career, 'penalty-hero');
  if (career.knockout.wonCup && r.won === 6) unlockAchievement(career, 'perfect-cup');
}

export function saveCareer(career) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(career));
  } catch (e) {
    // Private mode or hosted sandbox: the cup still plays, it just does not persist.
  }
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    if (!c || typeof c.roundIndex !== 'number' || !Array.isArray(c.ownedUpgrades)) return null;
    return c;
  } catch (e) {
    return null;
  }
}
