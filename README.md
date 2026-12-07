# HARBOR CITY CUP: 6-match cup run, 8 teams, 12 upgrades, 20 achievements — win the monsoon final in Kochi

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Galabaderihu/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Galabaderihu/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Entry for the make.fun bounty **“Make the best soccer game”**
(`best-soccer-game-20261207-1600`, $100 in USDC, 50 paid places, ends 8 Dec 2026 16:00 UTC).

A complete, original 2D soccer game that runs offline in desktop Chrome from
static files — no build step, no network requests, no libraries. You manage
the **Kochi Dockers** through the Harbor City Cup in Kochi, Kerala: three
group games, a quarter-final, a semi-final, and a final in a monsoon
downpour at Marine Drive.

## Play it

Serve `game/` with any static server and open `game/index.html`:

```sh
cd game && python3 -m http.server 8080
```

## Controls

- **WASD / arrow keys** — move the highlighted player (auto-switches to the
  man nearest the ball)
- **SHIFT** — sprint (drains stamina; tired legs lose a third of their pace)
- **SPACE tap** — pass to the best-placed teammate (steer with the movement
  keys, or click on the pitch to pass toward that spot)
- **SPACE hold + release** — shoot, with a power bar; longer hold, harder
  and higher the shot
- **SPACE near an opponent carrier** — tackle
- **M** — mute · **ENTER** — advance screens · **Mouse** — menus, tactics,
  training shop

## The cup

Six matches, eight invented Kochi harbour clubs (Dockers, Fort Cochin
Mariners, Mattancherry Spice Traders, Ernakulam Express, Alleppey Backwater
Rovers, Vypeen Islanders, Willingdon Wharfers, Marine Drive Strikers). The
group table is simulated live; finish top two or go home. Knockout ties go
to golden goal, then a penalty shootout you take part in.

## Six interlocking systems

1. **Stamina** — sprinting drains it, tired players slow down; it recovers
   between halves and matches.
2. **Morale / form** — wins lift the room and make the team quicker; losses
   drag it down.
3. **Tactics** — pick a formation (Balanced 2-2, Attacking 1-3, Defensive
   3-1) and a pressing style between matches; they change how your AI
   teammates press, support and hold shape.
4. **Training upgrades** — wins, goals and clean sheets bank training
   points; spend them on 12 upgrades (pace, shooting, passing, stamina,
   tackling, keeping, morale, long shots, pressing, monsoon boots…).
5. **Weather** — clear evenings, light rain, and a monsoon final: rain grips
   the ball, drains stamina faster, and brings the umbrellas out in the
   crowd.
6. **Achievements + career record** — 20 achievements (first goal, derby
   day, hat-trick, perfect cup…) and a running W/D/L record with a live
   group table.

## What the judge sees

- A real match: striped pitch with marked areas, two goals with nets,
  two readable kits, a ball with a trail that reads at speed, a
  scoreboard with a running clock, and a match that ends (full-time,
  golden goal, penalties).
- Feel: passes travel, shots rise off the grass, the crowd jumps and
  cheers when the ball crosses the line; synthesized whistle, kicks and
  crowd noise (WebAudio, no audio files).
- Structure: the game's own source is split by job —
  `src/pitch.js` (the ground and the crowd), `src/players.js` (running and
  stamina), `src/ball.js` (physics and the rising shot), `src/ai.js`
  (pressing, passing, shooting, keeping), `src/tactics.js` (teams,
  formations, weather, upgrades, achievements), `src/career.js` (the cup
  run), `src/audio.js` (synthesized sound), `src/ui.js` (scoreboard and
  screens), `src/shots.js` (screenshot staging), `src/main.js` (the engine).

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored `vendor/makefun-game.ts` library.

## License

MIT — see `LICENSE`.
