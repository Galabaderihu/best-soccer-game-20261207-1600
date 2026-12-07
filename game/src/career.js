// career.js — the cup run itself: where the Dockers stand in their group,
// how many training points the squad has banked, which of the twelve
// upgrades are bought, which of the twenty achievements are unlocked, and
// the career record that grows match by match. Morale and form are the glue:
// wins lift the team, losses drag it, and the next match feels it.

import { CUP_ROUNDS, GROUP_RIVALS, TEAMS, PLAYER_TEAM, UPGRADES, ACHIEVEMENTS, trainingPointsFor } from './tactics.js';

export class Career {
  constructor() {
    this.reset();
  }

  reset() {
    this.matchIndex = 0;               // 0..5 across the six-match cup
    this.formation = 'balanced';
    this.pressing = 'medium';
    this.formationChanged = false;     // set when the manager switches shape
    this.morale = 62;                  // 0..100, starts hopeful
    this.trainingPoints = 0;
    this.upgrades = {};                // id -> level 0..3
    for (const u of UPGRADES) this.upgrades[u.id] = 0;
    this.achievements = new Set();
    this.record = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
    this.winStreak = 0;
    this.lostAny = false;
    this.groupTable = this._freshGroupTable();
    this.eliminated = false;
    this.champions = false;
    this.lastResult = null;
    this.results = [];                 // '2–1' strings, one per played match
    this.toasts = [];                  // achievement popups waiting to show
  }

  _freshGroupTable() {
    // Group A: Dockers + three rivals. Other fixtures are simulated.
    const table = {};
    for (const t of [PLAYER_TEAM, ...GROUP_RIVALS]) {
      table[t.id] = { team: t, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, pts: 0 };
    }
    return table;
  }

  get currentRound() { return CUP_ROUNDS[this.matchIndex]; }
  get opponent() { return this.currentRound ? this.currentRound.opponent : null; }
  get isKnockout() { return this.currentRound && this.currentRound.stage === 'knockout'; }
  get matchesLeft() { return 6 - this.matchIndex; }

  upgradeLevel(id) { return this.upgrades[id] || 0; }
  upgradeCost(id) {
    const def = UPGRADES.find((u) => u.id === id);
    const level = this.upgradeLevel(id);
    if (level >= def.max) return null;
    return level + 1;
  }
  buyUpgrade(id) {
    const cost = this.upgradeCost(id);
    if (cost === null || this.trainingPoints < cost) return false;
    this.trainingPoints -= cost;
    this.upgrades[id] = this.upgradeLevel(id) + 1;
    this.checkAchievements({ type: 'shop' });
    return true;
  }
  upgradesBought() {
    return Object.values(this.upgrades).reduce((a, b) => a + b, 0);
  }

  // Combined stat bonuses from bought upgrades, read by the match engine.
  get bonuses() {
    const u = (id) => this.upgradeLevel(id);
    return {
      pace: 1 + 0.06 * u('pace'),
      shooting: 1 + 0.08 * u('shooting'),
      passing: 0.10 * u('passing'),
      maxStamina: 100 + 12 * u('stamina'),
      recovery: 1 + 0.25 * u('recovery'),
      tackling: 0.12 * u('tackling'),
      keeping: 0.12 * u('keeping'),
      moraleGain: u('morale') > 0 ? 2 : 1,
      longShot: 0.15 * u('longshot'),
      pressReach: 1 + 0.15 * u('pressing'),
      rainProof: 0.2 * u('monsoon'),
      crowdLift: u('crowd') > 0,
    };
  }

  // Simulate the other group fixture for this round so the table moves.
  _simulateOtherGroupGame() {
    const rivals = GROUP_RIVALS.filter((t) => t.id !== this.opponent.id);
    if (rivals.length < 2) return;
    const [a, b] = rivals;
    const ga = this._simGoals(a.strength, b.strength);
    const gb = this._simGoals(b.strength, a.strength);
    this._applyTableResult(a, b, ga, gb);
  }

  _simGoals(attack, defence) {
    const mean = Math.max(0.3, (attack - defence) * 0.06 + 1.1);
    let goals = 0;
    let p = Math.exp(-mean);
    let r = Math.random();
    let cum = p;
    while (r > cum && goals < 5) { goals++; p *= mean / goals; cum += p; }
    return goals;
  }

  _applyTableResult(a, b, ga, gb) {
    const ra = this.groupTable[a.id], rb = this.groupTable[b.id];
    if (!ra || !rb) return;
    ra.played++; rb.played++;
    ra.gf += ga; ra.ga += gb; rb.gf += gb; rb.ga += ga;
    if (ga > gb) { ra.won++; rb.lost++; ra.pts += 3; }
    else if (ga < gb) { rb.won++; ra.lost++; rb.pts += 3; }
    else { ra.drawn++; rb.drawn++; ra.pts += 1; rb.pts += 1; }
  }

  groupPosition() {
    const rows = Object.values(this.groupTable).sort((x, y) =>
      y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
    return rows.findIndex((r) => r.team.id === PLAYER_TEAM.id) + 1;
  }

  // Record a finished match. Returns the summary the result screen shows.
  recordMatch(summary) {
    const { goalsFor, goalsAgainst, halfTimeLosing, avgStamina, scorers } = summary;
    // A shootout winner is decided by the spot-kicks, not the regulation score.
    const won = summary.wonOverride !== undefined ? summary.wonOverride : goalsFor > goalsAgainst;
    const drawn = summary.wonOverride !== undefined ? false : goalsFor === goalsAgainst;
    const result = { won, drawn, goalsFor, cleanSheet: goalsAgainst === 0 };
    const points = trainingPointsFor(result);
    this.trainingPoints += points;
    this.record.played++;
    this.record.goalsFor += goalsFor;
    this.record.goalsAgainst += goalsAgainst;
    if (won) { this.record.won++; this.winStreak++; }
    else if (drawn) { this.record.drawn++; this.winStreak = 0; }
    else { this.record.lost++; this.winStreak = 0; this.lostAny = true; }

    // Morale: wins lift the room, goals help, a crowd that loves you helps more.
    const gain = this.bonuses.moraleGain;
    if (won) this.morale = Math.min(100, this.morale + 8 * gain + goalsFor);
    else if (drawn) this.morale = Math.min(100, this.morale + 3 * gain);
    else this.morale = Math.max(5, this.morale - 8 + goalsFor);
    if (won && this.bonuses.crowdLift) this.morale = Math.min(100, this.morale + 4);

    if (this.matchIndex < 3) {
      this._applyTableResult(PLAYER_TEAM, this.opponent, goalsFor, goalsAgainst);
      this._simulateOtherGroupGame();
    }

    this.results.push(`${goalsFor}–${goalsAgainst}`);
    this.lastResult = { ...summary, points, won, drawn, opponent: this.opponent, round: this.currentRound };
    this.checkAchievements({ type: 'match', summary: { ...summary, won, drawn, halfTimeLosing, avgStamina, scorers } });

    // Advance or end the cup.
    if (this.matchIndex === 2) {
      if (this.groupPosition() > 2) {
        this.eliminated = true; // third or fourth in the group: out
      } else {
        if (this.groupPosition() === 1) this.unlock('group-top');
        this.unlock('quarter');
      }
    } else if (this.matchIndex === 3) {
      if (won) this.unlock('semi'); else this.eliminated = true;
    } else if (this.matchIndex === 4) {
      if (won) this.unlock('final'); else this.eliminated = true;
    } else if (this.matchIndex === 5) {
      if (won) {
        this.champions = true;
        this.unlock('champions');
        if (!this.lostAny) this.unlock('perfect');
      } else this.eliminated = true;
    }
    if (!this.eliminated) this.matchIndex++;
    return this.lastResult;
  }

  unlock(id) {
    if (this.achievements.has(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    this.achievements.add(id);
    this.toasts.push(def);
    return true;
  }

  checkAchievements(ctx) {
    if (ctx.type === 'shop') {
      if (this.upgradesBought() >= 5) this.unlock('big-spender');
      if (this.upgradesBought() >= 10) this.unlock('loaded');
      return;
    }
    const s = ctx.summary;
    if (s.goalsFor >= 1) this.unlock('first-goal');
    if (s.won) this.unlock('first-win');
    if (s.won && s.goalsAgainst === 0) this.unlock('clean-sheet');
    if (s.scorers && Object.values(s.scorers).some((g) => g >= 3)) this.unlock('hat-trick');
    if (s.won && s.weather === 'monsoon') this.unlock('monsoon-win');
    if (s.won && s.halfTimeLosing) this.unlock('comeback');
    if (this.record.goalsFor >= 10) this.unlock('golden-boot');
    if (s.avgStamina >= 80) this.unlock('iron-lungs');
    if (s.won && this.formationChanged) { this.unlock('tactician'); this.formationChanged = false; }
    if (this.winStreak >= 3) this.unlock('unbeaten');
    if (s.won && this.opponent && this.opponent.id === 'mariners') this.unlock('derby');
    if (s.lateGoal) this.unlock('last-gasp');
  }

  // Lines for the career record panel.
  recordLines() {
    const r = this.record;
    return [
      `Played ${r.played} · Won ${r.won} · Drawn ${r.drawn} · Lost ${r.lost}`,
      `Goals ${r.goalsFor}–${r.goalsAgainst} · Morale ${Math.round(this.morale)}`,
      `Training points banked: ${this.trainingPoints}`,
      `Achievements ${this.achievements.size} / ${ACHIEVEMENTS.length}`,
    ];
  }
}
