# senja-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Arkanjak/senja-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Arkanjak/senja-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Senja Cup — an original 5v5 soccer game under dusk floodlights for the desktop browser. Senja FC (orange, you) takes on Bintang FC (blue) in a 2-minute match shown as a full 90-minute clock. Pass, press, charge your shots, beat the diving keeper, and lift the cup before full time.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`:

    python3 -m http.server --directory game 8080

Then open http://localhost:8080. WASD or arrows to move, Shift to sprint, X or click to pass, hold Z or Space to charge a shot, C to tackle, Q to switch player. Pick a difficulty on the menu (1–3), score more than Bintang FC, and mind your stamina.

## Hand in

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
