// tactics.js — the data of the Harbor City Cup: its eight original teams, the
// formations and pressing choices a manager picks between matches, the weather
// that rolls in off the Arabian Sea, the twelve training upgrades and the
// twenty achievements. Pure data and small helpers; no drawing, no input.

export const CUP_NAME = 'HARBOR CITY CUP';
export const CUP_TAGLINE = '6-match cup run, 8 teams, 12 upgrades, 20 achievements — win the monsoon final in Kochi';

// Eight invented clubs from around Kochi harbour. No real club, no licensed name.
export const TEAMS = [
  { id: 'dockers',   name: 'Kochi Dockers',            short: 'KOC', color: '#0d9488', trim: '#f8fafc', strength: 72, town: 'Kochi docks' },
  { id: 'mariners',  name: 'Fort Cochin Mariners',     short: 'FCM', color: '#1d4ed8', trim: '#fbbf24', strength: 74, town: 'Fort Cochin' },
  { id: 'spice',     name: 'Mattancherry Spice Traders', short: 'MST', color: '#b45309', trim: '#fef3c7', strength: 70, town: 'Mattancherry' },
  { id: 'express',   name: 'Ernakulam Express',        short: 'ERN', color: '#dc2626', trim: '#ffffff', strength: 76, town: 'Ernakulam' },
  { id: 'rovers',    name: 'Alleppey Backwater Rovers', short: 'ALB', color: '#16a34a', trim: '#fef9c3', strength: 68, town: 'Alleppey' },
  { id: 'islanders', name: 'Vypeen Islanders',         short: 'VYP', color: '#7c3aed', trim: '#ffffff', strength: 69, town: 'Vypeen Island' },
  { id: 'wharfers',  name: 'Willingdon Wharfers',      short: 'WIL', color: '#334155', trim: '#facc15', strength: 71, town: 'Willingdon Island' },
  { id: 'strikers',  name: 'Marine Drive Strikers',    short: 'MDS', color: '#db2777', trim: '#ffffff', strength: 75, town: 'Marine Drive' },
];

export const PLAYER_TEAM = TEAMS[0];

// Squad names, invented. Five-a-side: a keeper and four outfield players.
const SQUAD_NAMES = {
  dockers:   ['Arjun Nair', 'Dev Menon', 'Rahul Pillai', 'Vishnu Kumar', 'Anand Raj'],
  mariners:  ['Samuel D\'Souza', 'Basil Thomas', 'Nikhil George', 'Reuben Mathew', 'Alan Varghese'],
  spice:     ['Imran Khan', 'Faisal Ali', 'Noor Mohammed', 'Salim Rahman', 'Yusuf Sheikh'],
  express:   ['Kiran Das', 'Suresh Babu', 'Manoj Nair', 'Jithin Jose', 'Anoop Chandran'],
  rovers:    ['Abhi Lal', 'Sanjay Pillai', 'Deepak Varma', 'Harish Kumar', 'Pranav S'],
  islanders: ['Joel Fernandez', 'Kevin D\'Cruz', 'Rohan Pinto', 'Melvin D\'Silva', 'Aaron Lobo'],
  wharfers:  ['Tarun Singh', 'Vikram Rao', 'Aditya Menon', 'Naveen Kumar', 'Sahil Verma'],
  strikers:  ['Arun Prakash', 'Gokul Nath', 'Sreeraj M', 'Vivek Anand', 'Nithin Raj'],
};

export function squadFor(team) {
  const names = SQUAD_NAMES[team.id] || SQUAD_NAMES.dockers;
  return names.map((name, i) => ({ name, number: i === 0 ? 1 : i + 1, role: i === 0 ? 'GK' : (i <= 2 ? 'DF' : (i === 3 ? 'MF' : 'FW')) }));
}

// Five-a-side formations. Spots are fractions of the pitch, x measured from the
// team's own goal towards the one it attacks, y across the pitch.
export const FORMATIONS = {
  balanced: {
    name: 'Balanced 2-2',
    blurb: 'Two at the back, two up top.',
    spots: [[0.30, 0.24], [0.30, 0.76], [0.56, 0.38], [0.70, 0.62]],
  },
  attack: {
    name: 'Attacking 1-3',
    blurb: 'One sweeper, three hunters.',
    spots: [[0.34, 0.50], [0.55, 0.22], [0.55, 0.78], [0.78, 0.50]],
  },
  defend: {
    name: 'Defensive 3-1',
    blurb: 'Three across the back, one fox.',
    spots: [[0.24, 0.20], [0.24, 0.50], [0.24, 0.80], [0.52, 0.50]],
  },
};

export const PRESSING = {
  low:    { name: 'Drop Off',  blurb: 'Sit deep, save legs.', pressRadius: 130, staminaCost: 0.7 },
  medium: { name: 'Balanced Press', blurb: 'Press in our half.', pressRadius: 220, staminaCost: 1.0 },
  high:   { name: 'Harbour Press',  blurb: 'Hunt in packs, high up.', pressRadius: 340, staminaCost: 1.45 },
};

// Weather off the Arabian Sea. The final is always a monsoon.
export const WEATHERS = {
  clear:   { name: 'Clear Evening',  icon: '☀', ballGrip: 1.00, staminaDrain: 1.00, rain: 0,    crowd: 1.0, blurb: 'Dry pitch, fast ball, full house.' },
  rain:    { name: 'Light Rain',     icon: '🌧', ballGrip: 0.94, staminaDrain: 1.15, rain: 0.5,  crowd: 0.85, blurb: 'Slick surface, the ball skids a little.' },
  monsoon: { name: 'Monsoon Downpour', icon: '⛈', ballGrip: 0.86, staminaDrain: 1.35, rain: 1.0, crowd: 0.7, blurb: 'Standing water, heavy legs, umbrellas up.' },
};

export function weatherForMatch(matchIndex) {
  if (matchIndex === 5) return WEATHERS.monsoon; // the final, in the rain
  if (matchIndex === 4) return WEATHERS.rain;
  if (matchIndex === 2) return WEATHERS.rain;
  return WEATHERS.clear;
}

// The cup path: three group games, then quarter-final, semi-final, final.
export const CUP_ROUNDS = [
  { label: 'Group · Match 1', stage: 'group', opponent: TEAMS[1], note: 'Derby day: the Mariners, from across the harbour.' },
  { label: 'Group · Match 2', stage: 'group', opponent: TEAMS[2], note: 'The Spice Traders smell blood after a slow start.' },
  { label: 'Group · Match 3', stage: 'group', opponent: TEAMS[4], note: 'Backwater Rovers: win and the group is yours.' },
  { label: 'Quarter-Final',    stage: 'knockout', opponent: TEAMS[6], note: 'Willingdon Wharfers. Lose and the cup is over.' },
  { label: 'Semi-Final',       stage: 'knockout', opponent: TEAMS[3], note: 'Ernakulam Express, the strongest side left.' },
  { label: 'The Final',        stage: 'knockout', opponent: TEAMS[7], note: 'Marine Drive Strikers, in the monsoon, for the cup.' },
];

export const GROUP_RIVALS = [TEAMS[1], TEAMS[2], TEAMS[4]];

// Twelve training upgrades. Each has three levels; level n costs n training points.
export const UPGRADES = [
  { id: 'pace',     name: 'Sprint Boots',     blurb: '+6% team pace per level',          max: 3 },
  { id: 'shooting', name: 'Cannon Shot',      blurb: '+8% shot power per level',         max: 3 },
  { id: 'passing',  name: 'Threaded Pass',    blurb: '+10% pass accuracy per level',     max: 3 },
  { id: 'stamina',  name: 'Iron Lungs',       blurb: '+12 max stamina per level',        max: 3 },
  { id: 'recovery', name: 'Quick Recovery',   blurb: 'Stamina comes back 25% faster',    max: 3 },
  { id: 'tackling', name: 'Brick Wall',       blurb: '+12% tackle success per level',    max: 3 },
  { id: 'keeping',  name: 'Safe Hands',       blurb: 'Keeper saves 12% more per level',  max: 3 },
  { id: 'morale',   name: 'Team Chemistry',   blurb: 'Morale rises twice as fast',       max: 3 },
  { id: 'longshot', name: 'Set-Piece Craft',  blurb: 'Long shots fly truer, +15% goal',  max: 3 },
  { id: 'pressing', name: 'Pressing Machine', blurb: 'AI press reaches 15% further',     max: 3 },
  { id: 'monsoon',  name: 'Monsoon Boots',    blurb: 'Rain slows you 20% less per level',max: 3 },
  { id: 'crowd',    name: 'Crowd Favourites', blurb: 'Home crowd lifts morale on goals', max: 3 },
];

// Twenty achievements. `check` receives the career and the last match summary.
export const ACHIEVEMENTS = [
  { id: 'first-goal',   name: 'First Kick',        blurb: 'Score your first cup goal.' },
  { id: 'first-win',    name: 'Dockers Debut',     blurb: 'Win your first match.' },
  { id: 'clean-sheet',  name: 'Clean Sheet',       blurb: 'Win a match without conceding.' },
  { id: 'hat-trick',    name: 'Hat-Trick Hero',    blurb: 'One player scores 3 in a match.' },
  { id: 'monsoon-win',  name: 'Monsoon Master',    blurb: 'Win a match in monsoon rain.' },
  { id: 'comeback',     name: 'Comeback Kings',    blurb: 'Win after trailing at half-time.' },
  { id: 'group-top',    name: 'Group Winners',     blurb: 'Finish top of your group.' },
  { id: 'quarter',      name: 'Quarter-Finalists', blurb: 'Reach the quarter-final.' },
  { id: 'semi',         name: 'Semi-Finalists',    blurb: 'Reach the semi-final.' },
  { id: 'final',        name: 'Finalists',         blurb: 'Reach the final.' },
  { id: 'champions',    name: 'Harbor Champions',  blurb: 'Lift the Harbor City Cup.' },
  { id: 'golden-boot',  name: 'Golden Boot',       blurb: 'Score 10 career cup goals.' },
  { id: 'iron-lungs',   name: 'Iron Lungs',        blurb: 'Finish a match with team stamina above 80%.' },
  { id: 'tactician',    name: 'Tactician',         blurb: 'Change formation, then win the next match.' },
  { id: 'big-spender',  name: 'Big Spender',       blurb: 'Buy 5 training upgrades.' },
  { id: 'loaded',       name: 'Fully Loaded',      blurb: 'Buy 10 training upgrades.' },
  { id: 'unbeaten',     name: 'Unbeaten Run',      blurb: 'Win 3 matches in a row.' },
  { id: 'derby',        name: 'Derby Day',         blurb: 'Beat the Fort Cochin Mariners.' },
  { id: 'last-gasp',    name: 'Last-Gasp',         blurb: 'Score in the final 5 minutes (80\'+).' },
  { id: 'perfect',      name: 'Perfect Cup',       blurb: 'Win the cup without losing a match.' },
];

export function trainingPointsFor(result) {
  // result: { won, drawn, goalsFor, cleanSheet }
  let pts = 0;
  if (result.won) pts += 3;
  else if (result.drawn) pts += 1;
  pts += result.goalsFor;
  if (result.cleanSheet) pts += 1;
  return pts;
}
