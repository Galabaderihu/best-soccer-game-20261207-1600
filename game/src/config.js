// Harbor City Cup — shared constants: pitch, clubs, formations, upgrades, achievements, weather.
// Every number in the title is real: 6 matches, 8 teams, 12 upgrades, 20 achievements.

export const VIEW = { w: 1280, h: 800 };

// The pitch: x runs left goal to right goal, y runs top touchline to bottom.
export const PITCH = { x: 70, y: 118, w: 1140, h: 584 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;
export const GOAL_HALF = 82; // half the goal-mouth height
export const GOAL_DEPTH = 30;
export const CROSSBAR_Z = 34; // ball must be below this height to count as a goal
export const PLAYER_R = 13;
export const BALL_R = 8;

// A full match is 90 clock-minutes, played in about 90 real seconds (1 min per second).
export const MATCH_MINUTES = 90;
export const EXTRA_TIME_MINUTES = 30;
export const SECONDS_PER_MINUTE = 1;

// The eight invented Kochi harbour clubs. The Dockers are the player's club.
export const CLUBS = [
  { id: 'dockers',    name: 'Kochi Dockers',       short: 'DOCKERS',  shirt: '#0e7490', shorts: '#f8fafc', trim: '#facc15', strength: 72 },
  { id: 'mariners',   name: 'Fort Cochin Mariners', short: 'MARINERS', shirt: '#b91c1c', shorts: '#111827', trim: '#f8fafc', strength: 70 },
  { id: 'rovers',     name: 'Mattancherry Rovers',  short: 'ROVERS',   shirt: '#15803d', shorts: '#f8fafc', trim: '#facc15', strength: 68 },
  { id: 'islanders',  name: 'Willingdon Islanders', short: 'ISLAND',   shirt: '#7c3aed', shorts: '#f8fafc', trim: '#f8fafc', strength: 66 },
  { id: 'waves',      name: 'Vypeen Waves',         short: 'WAVES',    shirt: '#38bdf8', shorts: '#0c4a6e', trim: '#f8fafc', strength: 71 },
  { id: 'united',     name: 'Ernakulam United',     short: 'UNITED',   shirt: '#ea580c', shorts: '#111827', trim: '#f8fafc', strength: 69 },
  { id: 'royals',     name: 'Bolgatty Royals',      short: 'ROYALS',   shirt: '#a16207', shorts: '#111827', trim: '#fde68a', strength: 67 },
  { id: 'sharks',     name: 'Kumbalangi Sharks',    short: 'SHARKS',   shirt: '#334155', shorts: '#f8fafc', trim: '#22d3ee', strength: 65 },
];

export function clubById(id) {
  return CLUBS.find((c) => c.id === id);
}

// Cup groups. Group A holds the Dockers; Group B is the other half of the draw.
export const GROUP_A = ['dockers', 'mariners', 'rovers', 'islanders'];
export const GROUP_B = ['waves', 'united', 'royals', 'sharks'];

// Formations: anchor spots as fractions across the pitch (x: 0 = own goal, 1 = enemy goal).
// Order: [goalkeeper, defender, defender, midfielder, midfielder, forward] etc.
export const FORMATIONS = {
  balanced: {
    id: 'balanced', name: '2-2-1 Balanced', blurb: 'Two at the back, two in the middle, one up top. Hard to break down, quick to spring.',
    spots: [[0.06, 0.50], [0.24, 0.28], [0.24, 0.72], [0.48, 0.30], [0.48, 0.70], [0.72, 0.50]],
  },
  wall: {
    id: 'wall', name: '3-1-1 Harbour Wall', blurb: 'Three defenders guard the docks. Sit deep, soak it up, hit them on the break.',
    spots: [[0.06, 0.50], [0.22, 0.20], [0.22, 0.50], [0.22, 0.80], [0.50, 0.50], [0.74, 0.50]],
  },
  press: {
    id: 'press', name: '1-3-1 Monsoon Press', blurb: 'One defender, three midfielders hunting in a pack. Brave, breathless, brilliant when it works.',
    spots: [[0.06, 0.50], [0.24, 0.50], [0.46, 0.22], [0.46, 0.50], [0.46, 0.78], [0.76, 0.50]],
  },
};

// Pressing styles: how far from the ball a team hunts, and what it costs in stamina.
export const PRESSING = {
  low:    { id: 'low',    name: 'Low Block',  blurb: 'Drop off, guard the box, save your legs.', chaseRadius: 150, pressBonus: 0,    staminaCost: 0.75 },
  mid:    { id: 'mid',    name: 'Balanced Press', blurb: 'Press in your own half, pick your moments.', chaseRadius: 240, pressBonus: 0.08, staminaCost: 1.0 },
  high:   { id: 'high',   name: 'High Press', blurb: 'Hunt the ball everywhere. Exhausting — and terrifying.', chaseRadius: 340, pressBonus: 0.16, staminaCost: 1.35 },
};

// Weather per cup round: clear -> rain -> monsoon final. Wet ball slides further, legs tire faster.
export const WEATHER = {
  clear:   { id: 'clear',   name: 'Clear evening',   rain: 0,    ballSlide: 1.0,  staminaDrain: 1.0,  label: 'CLEAR 28°C' },
  drizzle: { id: 'drizzle', name: 'Light drizzle',   rain: 0.35, ballSlide: 1.12, staminaDrain: 1.08, label: 'DRIZZLE 26°C' },
  rain:    { id: 'rain',    name: 'Steady rain',     rain: 0.7,  ballSlide: 1.22, staminaDrain: 1.16, label: 'RAIN 25°C' },
  monsoon: { id: 'monsoon', name: 'MONSOON FINAL',   rain: 1.0,  ballSlide: 1.35, staminaDrain: 1.30, label: 'MONSOON 24°C' },
};

// The cup calendar: 3 group games, quarter-final, semi-final, monsoon final = 6 matches.
export const CUP_ROUNDS = [
  { id: 'g1', stage: 'group', label: 'Group A · Match 1', weather: 'clear',   vs: 'mariners' },
  { id: 'g2', stage: 'group', label: 'Group A · Match 2', weather: 'drizzle', vs: 'rovers' },
  { id: 'g3', stage: 'group', label: 'Group A · Match 3', weather: 'rain',    vs: 'islanders' },
  { id: 'qf', stage: 'qf',    label: 'Quarter-final',      weather: 'rain',    vs: null },
  { id: 'sf', stage: 'sf',    label: 'Semi-final',         weather: 'rain',    vs: null },
  { id: 'f',  stage: 'final', label: 'THE MONSOON FINAL',  weather: 'monsoon', vs: null },
];

// 12 training upgrades, bought with points banked from matches (win 10, draw 6, loss 3,
// +1 per goal up to +3, +2 for a clean sheet).
export const UPGRADES = [
  { id: 'boots',    name: 'Sprint Boots',     cost: 4,  desc: 'Sprint top speed +8%.',            apply: { sprint: 1.08 } },
  { id: 'lungs',    name: 'Iron Lungs',       cost: 5,  desc: 'Sprint stamina drain −20%.',       apply: { drain: 0.8 } },
  { id: 'touch',    name: 'First Touch',      cost: 5,  desc: 'Pass accuracy +12%.',             apply: { passAcc: 1.12 } },
  { id: 'longshot', name: 'Long Shots',       cost: 6,  desc: 'Shot power +12%.',                 apply: { shotPower: 1.12 } },
  { id: 'wallpass', name: 'Wall Pass',        cost: 6,  desc: 'Pass speed +15%.',                 apply: { passSpeed: 1.15 } },
  { id: 'hands',    name: 'Safe Hands',       cost: 6,  desc: 'Keeper dive range +20%.',          apply: { keeper: 1.2 } },
  { id: 'deadball', name: 'Dead Ball',        cost: 7,  desc: 'Shot accuracy +12% from range.',   apply: { shotAcc: 1.12 } },
  { id: 'engine',   name: 'Engine Room',      cost: 8,  desc: 'Stamina recovery +40%.',           apply: { regen: 1.4 } },
  { id: 'trap',     name: 'Pressing Trap',    cost: 8,  desc: 'Tackle success +15%.',             apply: { tackle: 1.15 } },
  { id: 'grip',     name: 'Monsoon Grip',     cost: 9,  desc: 'Wet-weather penalty halved.',      apply: { grip: 0.5 } },
  { id: 'calm',     name: "Captain's Calm",   cost: 10, desc: 'Morale loss after defeat halved.', apply: { calm: 0.5 } },
  { id: 'golden',   name: 'Golden Boot',      cost: 12, desc: 'Shot power +15% and accuracy +10%.', apply: { shotPower: 1.15, shotAcc: 1.10 } },
];

// 20 achievements.
export const ACHIEVEMENTS = [
  { id: 'first-whistle', name: 'First Whistle',   desc: 'Kick off your first cup match.' },
  { id: 'first-goal',    name: 'First Goal',      desc: 'Score your first goal for the Dockers.' },
  { id: 'brace',          name: 'Brace',           desc: 'Score 2 goals in one match.' },
  { id: 'hat-trick',      name: 'Hat-Trick Hero',  desc: 'Score 3 goals in one match.' },
  { id: 'clean-sheet',    name: 'Clean Sheet',     desc: 'Keep the opposition out for a whole match.' },
  { id: 'comeback',       name: 'Dockyard Comeback', desc: 'Win a match after trailing at any point.' },
  { id: 'group-winners',  name: 'Group Winners',   desc: 'Finish top of Group A.' },
  { id: 'quarter',        name: 'Quarter-Finalists', desc: 'Reach the quarter-final.' },
  { id: 'semi',           name: 'Semi-Finalists',  desc: 'Reach the semi-final.' },
  { id: 'finalists',      name: 'Finalists',       desc: 'Reach the monsoon final.' },
  { id: 'champions',      name: 'CHAMPIONS',       desc: 'Win the Harbor City Cup.' },
  { id: 'monsoon',        name: 'Monsoon Masters', desc: 'Win the final in the monsoon rain.' },
  { id: 'golden-boot',    name: 'Golden Boot',     desc: 'Score 5 goals across the cup.' },
  { id: 'iron-defence',   name: 'Iron Defence',    desc: 'Keep 3 clean sheets in the cup.' },
  { id: 'playmaker',      name: 'Playmaker',       desc: 'Complete 40 passes in the cup.' },
  { id: 'marathon',       name: 'Harbour Marathon', desc: 'Sprint a combined 600 metres in the cup.' },
  { id: 'unbeaten-group', name: 'Unbeaten Group',  desc: 'Go through the group stage without a loss.' },
  { id: 'penalty-hero',   name: 'Penalty Hero',    desc: 'Win a penalty shootout.' },
  { id: 'perfect-cup',    name: 'Perfect Cup',     desc: 'Win all 6 cup matches.' },
  { id: 'legend',         name: 'Harbour Legend',  desc: 'Score 12 goals across the cup.' },
];

// Player first names for the Dockers squad (invented, local flavour).
export const DOCKERS_NAMES = ['Arun', 'Faisal', 'Devan', 'Jomon', 'Rahul', 'Sreejith'];
export const OPPONENT_NAMES = ['Vikram', 'Anand', 'Basil', 'Nikhil', 'Roshan', 'Tarun'];

// Button helper geometry lives in ui.js; these are the shared colours.
export const COLOURS = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.85)',
  stand: '#1e293b',
  crowdDot: ['#f87171', '#fbbf24', '#60a5fa', '#f472b6', '#a3e635', '#f8fafc', '#fb923c'],
  hud: '#0f172a',
  gold: '#facc15',
};
