# AGENTS.md

Vanilla HTML/CSS/JS Pac-Man clone. No build system, no package manager, no tests, no lint. This project exists to learn **spec-driven development** (README.md).

## Run and verify

- No dev server, no test command. Open `src/index.html` directly in a browser; the game runs from relative script paths. That manual check is the only verification available.
- Keyboard: arrow keys move Pac-Man; confirm game logic via the debugger (no console logging is set up).

## Script load order is a hard dependency

`src/index.html` includes scripts in exactly this order: `maze.js`, `game.js`, `render.js`, `main.js`. The files are wall-to-wall `window` globals (e.g. `MAZE`, `DIRS`, `createGame`, `update`, `draw`) — order matters because later files reference earlier ones at module scope. Keep it.

## Maze model

`maze.js` parses the 28×31 ASCII map into a numeric grid: `1` wall, `2` dot, `0` empty, `3` pen door. `MAZE` is the pristine copy; `createGame()` deep-copies it into `game.grid` so dots can be eaten without mutating the original. Never mutate `MAZE`.

## Style conventions

- Spanish comments and UI text (README, `index.html`, overlay screens). Reply to the user in the language they used.
- Distraction-style formatting is enforced manually: spaces inside parens and around operators — `update( game )`, `if ( x + 1 < W && ... )`. These files are consistently formatted this way; match it.

## Spec-driven workflow (the point of the repo)

- `/spec` (`.agents/skills/spec/SKILL.md`) writes specs to `specs/NN-slug.md` — **never write code for a feature before a spec exists and is `Approved`**.
- `/spec-impl` (`.agents/skills/spec-impl/SKILL.md`) implements an approved spec step by step on branch `spec-NN-slug`, pausing for diff review. It never commits automatically. Out-of-scope requests go to a future spec, not into code on the current branch.
- `specs/` does not exist yet; first spec starts at `01-`. `/spec` seeds `specs/.spec-config.yml` (`AutoCreateBranch: true`).
- Repo language is Spanish; specs and comments should stay consistent with it.