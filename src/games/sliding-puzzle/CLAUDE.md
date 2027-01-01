# Numerix (sliding-puzzle)

Sliding block puzzle drawn as a hand-painted tile panel on a patio wall (art direction in `DESIGN.md`). The player sorts numbers from 1 to N-1 (leaving the bottom-right cell blank); a single tap slides the whole row or column segment towards the empty cell. When the board is solved the missing tile drops in, the numbers fade and the panel shows one continuous drawing.

## Module Layout

- `main.ts` - Entry point, mounts the `Game` instance to `#app`.
- `game/Game.ts` - Puzzle logic, solvable random-walk scramble, keyboard controls (WASD / Arrows), score and state transitions. No drawing.
- `game/Hud.ts` - Start screen (title tiles, size selector with the finished panel as thumbnail), HUD plates, countdown brush digits, results screen. Owns the `BoardView` and the `Patio`.
- `game/BoardView.ts` - The panel: wooden frame, mortar bed and tiles. Maps pointers to cells, moves tiles, and plays the knock / shake / last-piece / dock animations.
- `game/panelArt.ts` - `paintPanel(n, px)`: the whole drawing (border, corner flowers, compass medallion). Each tile keeps its crop.
- `game/tileArt.ts` - Layers of a tile: art crop, number, sprig; plus the title letter tiles.
- `game/brush.ts` - Brush glyphs (digits and the few letters needed), as strokes stamped with a flat nib. Not a font: **a new label in the countdown or the title needs its glyph here**.
- `game/patio.ts` - Background (wall, tile dado, clay floor, vine shadow), frame wood and mortar textures.
- `game/SoundEffects.ts` - Web Audio: scrape + ceramic clack, blocked tap, victory.
- `game/constants.ts` - Sizes, storage keys, countdown, animation timings and the cobalt palette.

## How it works

**Multi-Tile Row/Column Slide**
Unlike basic versions where players can only slide one block adjacent to the empty cell, this version supports shifting entire rows or columns:
- Clicking a tile in the same row as the empty cell:
  - If to the left, all intermediate tiles shift right by one slot.
  - If to the right, all intermediate tiles shift left by one slot.
- Clicking a tile in the same column as the empty cell:
  - If above, all intermediate tiles shift down by one slot.
  - If below, all intermediate tiles shift up by one slot.
- Shifting a row or column segment is treated as a single move.

**Solvability Scrambling**
Simply randomizing the tiles can generate unsolvable board configurations. To ensure the puzzle is always solvable, we scramble the board starting from the solved state and making consecutive random valid adjacent shifts (e.g., 120 shifts for 3x3, 240 for 4x4, 400 for 5x5).

## State Machine

The game moves through the following states:
- `ready` - Start screen. Shows the game description, best record for the selected board size, and grid size selectors.
- `countdown` - Shared 3 / 2 / 1 / YA countdown.
- `playing` - Active gameplay state. Scrambles board, starts the timer, and enables interaction.
- `victory` - Finished state. Renders statistics, checks and saves personal best score, evaluates performance, and provides a retry prompt.

## Non-Obvious Decisions

**Input never waits for the animation**
The grid changes first and the DOM catches up. Pointers are mapped to a cell of the *board*, not to a tile element, so tapping where a tile is still arriving works. Tiles are created once per run and move by changing `--x` / `--y` (CSS transition on `transform`); the little recoil on arrival (`BoardView.knock`) is a separate Web Animation on the inner element, so both can run together. `setup()` only repaints textures at the start of a run.

**One `pointerdown` listener, and it stops propagation**
The board used to add `mousedown` + `touchstart` again on every run. Now there is a single `pointerdown`, and `onTileClick` returns `true` when the run took the tap so `BoardView` stops it: otherwise the winning tap would bubble up to the container (already in `victory`) and start a new countdown. For the same reason the container ignores taps for `RETRY_TAP_GUARD_MS` after winning (Enter is not delayed).

**In place = seated, not just tinted**
`is-correct` changes shape: the tile grows until it touches its neighbours, loses its edge and shadow, and a painted sprig shows under the number. No cue depends on color.

**The empty cell shows mortar, not a number**
It used to show the target number of each cell as a faint guide, 8px off because of a margin, and it bled through the translucent tiles: it read as a ghost number. Gone.

**The results screen reuses the live board**
On victory the panel stays alone for `REVEAL_MS` and then `BoardView.dock` moves the same element into the results screen (FLIP animation). `hideOverlay()` cancels the timer and puts it back, so pressing Enter in between is safe. The board size is the CSS variable `--board`, which the results screen overrides.

**Synthesized Audio**
Everything is generated with Web Audio. The clack is scheduled at `CLACK_MS`, when the tile touches its neighbour, and a whole row sounds like several tiles hitting in chain.

**Global ranking (per size, fastest time wins)**
Declares its scoring (`export const scoring`, see root `CLAUDE.md`) in its `meta.ts` with `direction: "lower"` and `variants: ["3", "4", "5"]`, so each board size has its own independent leaderboard. The board is **ranked by time**, with the move count shown beside it. Since the leaderboard stores a single numeric `score`, `handleVictory()` submits an encoded value from `encodeTimeMoves(elapsedTime, moves)` (in `src/shared/scoring-core.ts`, re-exported by `scoring.ts`): `centiseconds * BASE + moves`, so sorting ascending ("lower") orders by time and uses moves as the tiebreak. The scoring's `format` (`formatTimeMoves`) decodes it back to `M:SS.cc - N mov`. Both time and moves are still tracked per size in localStorage as personal bests.

## Room mode (multiplayer)

Wired to the shared party mode: the constructor calls `initRoomMode("sliding-puzzle", { getScore: () => encodeTimeMoves(this.elapsedTime, this.moves) })` (see root `CLAUDE.md`, "Salas (multiplayer rooms)"). With `?room=` in the URL the board size is fixed to 3x3 (`ROOM_VARIANTS["sliding-puzzle"]`) and the size selector is hidden so everyone solves the same puzzle; `handleVictory()` reports the same encoded time+moves score to the room instead of the global ranking (so room placement is by time too) and the Enter-to-retry on victory is blocked (one run per round). The timeout partial is the current encoded score with `finished=false` — since this game is `direction: "lower"`, `points.ts` treats unsolved partials as non-comparable and ranks them behind every solved board. The round is capped at 90s (`roomTimeLimitSec` in `meta.ts`).

**F5 doesn't restart the run.** In room mode the board, the move count and the run's start instant are persisted to `sessionStorage` through `src/shared/room/roomRun.ts` (key: room + round + game). `beginCountdown()` returns early when `resumeSavedRun()` finds a snapshot, restoring the same scramble with no countdown; the empty cell is re-derived from the grid rather than stored. Time is saved as `startedAt` (epoch), and `update()` recomputes it with `elapsedSince()` whenever a room is active — so a reload neither resets nor pauses the clock (solo play still accumulates `dt`). `handleVictory()` clears the snapshot.

## Arranque por toque (movil)

El arranque/reintento entra por un `pointerdown` en el container, con **los botones de tamano (3x3 / 4x4 / 5x5)
exentos** (`e.target.closest(".overlay__size-selector")` devuelve temprano): tocar una opcion la
elige y muestra su record, y el toque en cualquier otro lado arranca.

Antes el unico arranque era `Enter`, porque el handler del selector solo guardaba
la opcion y no empezaba nada: en el telefono se podia elegir el tamano y despues
no habia forma de jugar. Por eso el hint dice "toca la pantalla o presiona ENTER"
— un toque que arranca desde todos lados menos los botones no se adivina solo.
Ver el `CLAUDE.md` raiz, "El toque de arranque no puede colgar del canvas".
