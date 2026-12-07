[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Galabaderihu/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Galabaderihu/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# HARBOR CITY CUP: 6-match cup run, 8 teams, 12 upgrades, 20 achievements — win the monsoon final in Kochi

A complete, original 2D top-down soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). You manage the invented **Kochi Dockers** through a 6-match cup in Kochi, Kerala — 3 group games with a live simulated group table, then a quarter-final, a semi-final, and a monsoon final — against 7 other invented Kochi harbour clubs. Every number in the title is real in the code.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

No network requests, no build step, no audio files — all sound is synthesized with WebAudio.

## Controls

- **WASD / arrow keys** — move your player (gold ring)
- **Shift** — sprint (drains stamina; tired legs slow)
- **Space tap** — pass to the best teammate
- **Space hold** — charge a shot, release to fire (power bar)
- **Space near their carrier** — tackle and win it back
- **Mouse** — every menu, tactic, training choice, and penalty aim

## The campaign — 6 interlocking systems

1. **Stamina** — sprinting drains it, standing recovers it, tired legs slow.
2. **Morale / form** — wins lift the team (+8), defeats sting (−6); morale bends speed and passing.
3. **Tactics** — 3 formations (2-2-1 Balanced, 3-1-1 Harbour Wall, 1-3-1 Monsoon Press) × 3 pressing styles (Low Block, Balanced, High Press), chosen between matches.
4. **Training** — 12 upgrades bought with points banked per match (win 10, draw 6, loss 3, +1 per goal, +2 clean sheet).
5. **Weather** — clear → drizzle → rain → monsoon final; wet pitches let the ball slide further and tire legs faster, umbrellas come out in the crowd.
6. **Achievements + career record** — 20 achievements and a W/D/L, goals and clean-sheet record that persists between visits.

## The match

- 6-a-side (keeper + 5 outfield), striped pitch with marked areas, goals with nets, two readable kits, a ball with a trail that reads at speed.
- Scoreboard with clock (1 real second = 1 clock-minute, 90-minute matches), shots that rise, a crowd that bounces and roars at goals.
- Tied knockouts go to golden goal, then a playable penalty shootout (aim with the mouse, lock the power, dive to save).
- Throw-ins, corners and goal kicks; full time settles the group table and banks training points.

## Files

```
game/
  index.html        the page
  src/
    main.js         bootstrap, input, screen state machine, game loop
    config.js       pitch, 8 clubs, formations, pressing, upgrades, achievements, weather
    match.js        the match: clock, goals, restarts, golden goal, penalties, full time
    players.js      squads, movement, stamina, drawing readable kits
    ai.js           opponent attackers/defenders, AI teammates, goalkeepers
    ball.js         ball physics, height, bounce, trail
    pitch.js        striped grass, marked areas, goals, crowd, rain, banners
    tactics.js      formation/pressing effects, upgrade + morale modifiers
    career.js       the cup, live group table, shop, achievements, record, save
    audio.js        synthesized whistle, kicks, crowd, UI clicks (WebAudio)
    ui.js           hub, tactics, shop, achievements, result sheet
    shots.js        ?shot= staging for screenshots, ?selftest=1 scripted test
main.ts             hands the game in: copies game/ + screenshots/ to /output, writes dossier.json
```

## Screenshots

All four are real renders of this game's own code in headless Chrome (`?shot=goal|attack|tactics|final` stages the moment; the game draws it).

- `1-goal.png` — the cover: GOAL! at 67', Dockers 2–1, the ball in the net
- `2-attack.png` — building an attack with the shot power bar charged
- `3-tactics.png` — the tactics screen: formations × pressing
- `4-monsoon-final.png` — the monsoon final, 1–1 at 88', rain hammering down
