# Lantern Depths

Lantern Depths is a desktop-browser maze game built for the make.fun best-maze-game competition. Explore a procedurally generated dark labyrinth lit only by your lantern, collect three keys, and unlock the glowing exit portal.

## How to play

- **Move:** WASD or Arrow Keys (smooth, tile-by-tile movement)
- **Minimap zoom:** `M` cycles minimap zoom
- **Restart:** `R` generates a new maze (new seed)
- **Begin:** `Enter` or `Space` on the title screen
- **Mouse:** Click the minimap (or main view) to auto-walk toward a tile

Goal: collect all **3 keys** scattered through the maze, then reach the **exit portal**. The exit stays sealed until all keys are found.

## Features

- **Procedural maze generation** from a deterministic seed (mulberry32 PRNG + recursive backtracker on a 33x33 cell grid), with carved rooms and braided loops for more interesting routes.
- **Fog-of-war lantern:** the world is dim except for a warm radial light around the player; explored tiles remain faintly visible as memory.
- **Minimap:** corner minimap fills in permanently as you explore, with viewport indicator and zoom toggle.
- **Marked exit:** a glowing portal marks the way out (color changes when unlocked).
- **3 collectible keys:** glowing keys placed across the maze; all required to open the exit.
- **Deterministic run stats:** HUD shows elapsed time (fixed-timestep tick counter, not `Date.now()`), steps taken, keys collected, and seed.
- **Title and win overlays:** run stats shown on escape; restart with a new seed.
- **Seeded/demo mode:** `?seed=N&shot=N` renders deterministic states for reproducible screenshots and auto-plays a precomputed route.

## Project structure

```
game/
  index.html          # Page shell, loads the ES module entry
  src/
    main.js           # Entry point: boot, game loop, URL params, demo wiring
    rng.js            # Seeded PRNG (mulberry32) and helpers
    maze.js           # Maze generation, BFS distances, key/exit placement
    game.js           # Game state, movement, pickups, win logic, timing
    render.js         # Canvas rendering: tiles, lantern fog, minimap, entities
    hud.js            # HUD panels and title/win overlays
    input.js          # Keyboard/mouse input handling
    demo.js           # Deterministic demo/scripted playback for screenshots
main.ts               # Copies game/ and screenshots/ to output and writes dossier.json
serve.ts              # Tiny local static server for development
vendor/makefun-game.ts # Vendored make.fun dossier library (unchanged)
screenshots/          # 1280x480 JPEG renders
```

## Run locally

```sh
node serve.ts --port 8080
# open http://localhost:8080/?seed=7
```

## Build output

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/game/`, `out/screenshots/`, and `out/dossier.json`.
