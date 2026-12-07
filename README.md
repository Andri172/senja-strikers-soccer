# Senja Strikers — The Twilight Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Andri172/senja-strikers-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Andri172/senja-strikers-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Senja Strikers is an original 2D soccer game set at dusk: Senja FC in amber
take on Ombak FC in teal in a two-minute twilight derby. Five-a-side with a
keeper each, real ball physics, passing, shooting, stamina, pressing AI and a
crowd that reacts to every goal. A complete match: kickoff, goals, full time,
and a restart.

[Play the bounty on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600)

## Run

Serve `game/` with any static server and open it in a desktop browser:

```sh
npx serve game
# or: python3 -m http.server --directory game 8080
```

Then open http://localhost:8080 (or :3000 for `npx serve`).

## Controls

- **WASD / Arrow keys** — move the controlled player (ringed in white)
- **SPACE** — pass to the teammate in your movement direction
- **SHIFT or J** — shoot (hold to charge power, release to strike)
- **E** — sprint (drains stamina; the ring under a tired player turns red)
- **TAB** — switch to the teammate nearest the ball
- **Click a teammate** — pass to them · **Click toward goal** — shoot · **Click an opponent** — switch marking

## The match

- 5v5 including a keeper per side, 2:00 on the clock, kickoff after each goal
- Ball physics: friction, lift on shots, bounce off the posts, a visible trail
- Opponent AI chases, presses, passes, shoots and dives with its keeper
- Scoreboard, match clock, goal banners, crowd reactions and screen shake
- Full-time screen with the result; press **R** or click to play again

## Build

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Referral code: `tv86zvxh`

## License

MIT — see [LICENSE](LICENSE).
