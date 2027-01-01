# Mecano (mecano)

A 30-second typing sprint. Words stream in from a pool of common Spanish words (no diacritics, so any keyboard layout can type them); the player types them one by one and the run is scored by **PPM** (palabras por minuto / WPM). Higher is better.

> Historia: este juego fue el "Mecano" original (id `typing-race`). En el commit `d623bb7` ese id se reconvirtio en "Final Sentence" (thriller de ruleta rusa), reemplazando a Mecano. Aca se restauro Mecano como juego aparte con id propio `mecano`, dejando a Final Sentence en `typing-race`. Por eso el `BEST_KEY` es `mecano:best` y el ranking usa el id `mecano`.

## Module layout

- `main.ts` — entry point, mounts the `Game` instance to `#app`.
- `game/Game.ts` — state machine, keyboard handling, the 30s delta-time timer, live stats, WPM/accuracy scoring, and best-score persistence in localStorage.
- `game/TypedSheet.ts` — the sheet of paper: words placed on fixed lines and turned from pencil to ink as they are typed. `render(words, currentIndex, typed)` is synchronous and idempotent and only touches the letters that changed.
- `game/Machine.ts` — the typewriter: platen, type-ball carrier, drum counters (time / PPM / precision) and the drawn keyboard. Purely reactive, never in the input path.
- `game/Hud.ts` — puts the scene together and owns the overlay layer of the sheet (start screen and final report), the countdown and the leaderboard panel. `data-view` on `.scene` (`start` / `countdown` / `play` / `end`) decides which layer shows and how far down the machine sits.
- `game/SoundEffects.ts` — synthesized Web Audio effects (no assets): countdown tick, a mechanical clack per correct keystroke, a dull thud on a mistyped one, a bar click on space / backspace, a quiet bell on a perfect word, two bells and the paper leaving the platen on finish.
- `game/constants.ts` — tuning: sprint duration (30s), storage key, how many words to render ahead (`VISIBLE_WORDS`), countdown steps, and the `WORD_POOL`.
- `style.css` — the scene, per `DESIGN.md` ("Mecano 30"). Every machine measure is in `--u` (1px with the whole machine at 1280x800); the text size is `--fs`, with a floor of 22px.

## How it works

1. **Countdown**: Enter starts the mandatory 3 / 2 / 1 / YA countdown, then play begins.
2. **Typing**: The sheet shows the current word (highlighted, with live per-character feedback), what was already typed above it and two lines ahead. Letters append to the current buffer; `Backspace` deletes; `Space` submits the word and advances. The word list grows on the fly (`ensureWordsAhead`) so it never runs out.
3. **Scoring**: On each submitted word, matched characters are counted. Net WPM = correct characters / 5 / minutes (a completed word contributes its space too); accuracy = correct characters / total keystrokes. When the 30s expire the final WPM is computed, compared with the personal best, stored, and submitted to the global ranking.

## State machine (`Game.ts`)

- `ready`: start screen, Enter begins the countdown.
- `countdown`: 3 / 2 / 1 / YA.
- `playing`: keystrokes drive typing; the frame loop decrements `timeLeft` and refreshes the HUD.
- `gameOver`: results overlay (PPM, precision, correct words) + retry with Enter.

## Non-obvious decisions

- **Word pool has no accents or ñ** so the game is fair across keyboard layouts; typing an accented character would otherwise be impossible on some layouts.
- **Space is the only word delimiter** — a word is not auto-submitted when it matches, so the player controls the rhythm. A space with an empty buffer is ignored (no skipping).
- **Only single-character keys type** (`e.key.length === 1`); modifier combos (Ctrl/Meta/Alt) are ignored so shortcuts still work.
- **Live WPM needs ~1s of elapsed time** before it reads non-zero (avoids a divide-by-zero / absurd spike at the very start).
- **Default scoring (`direction: "higher"`)**, so `meta.ts` omits `export const scoring` per the root convention. `endGame()` submits the WPM via `hud.showRanking("mecano", wpm)`.

- **The sheet does not move sideways; the type ball does.** That is why it is a type-ball machine and not a typebar one: a page that shifts on every key is hard to read. Lines are fixed (they depend only on the target words and the width), the current line always sits three lines above the platen, and the page scrolls one line when the current word changes line.
- **Letters are painted in the same keydown.** `handleTypingKey` updates the state, renders, and only then plays the sound and calls `hud.strike`. The `strike` animation starts from full ink (a bit bigger, settling in 90ms), never from transparent. Key and ball gestures use `element.animate`, so a new stroke simply overrides the previous one; nothing waits for them.
- **No layout reads while typing.** Positions are `column * charWidth`; the width is measured only by the `ResizeObserver`, which rebuilds the sheet from `history` if the window changes mid-run.
- **Extra letters are drawn above the line** (`.extra`, max 16 plus a count) instead of pushing the rest of the text, and point inwards near the right margin. Letters skipped with an early space get a red dot.
- **A letter's state never depends on colour alone**: wrong = red + thick underline, skipped = thin + dot, extra = raised.
- **The counters are on the machine front**, below the text, so nothing competes with the shared "menu" button at the top left. Below 820px the badge goes away and the report becomes one column.

### Verifying the input path

Two checks were used in the visual rework and are worth repeating after touching `Game.ts` or `TypedSheet.ts`: (1) old and new `Game.ts` run side by side in node with a stubbed `Hud` and the same seeded `Math.random` and keys (400 runs, up to 4 keys per frame: identical scores, stats and render calls); (2) real typing in Chrome at 15 keys/s and in gapless bursts, with a second `keydown` listener rebuilding the expected letters and comparing them with the DOM right after each event (435 and 1617 keys, 0 mismatches, 0.3 ms median per key, 4.1 ms worst).

## Room mode (multiplayer)

Wired to the shared party mode: the constructor calls `initRoomMode("mecano", { getScore: () => this.liveWpm(), onStart: () => this.beginCountdown() })`. With `?room=` in the URL, `endGame()` reports the WPM to the room instead of the global ranking, the game-over Enter-to-restart is blocked (one run per round), and every player's run auto-starts together via `onStart`.

- **No `roomTimeLimitSec`.** The 30s sprint reaches game over on its own, so per the root `CLAUDE.md` rule the round needs no clock: it closes when every player has reported. `getScore` (the live WPM) is still wired as the generic partial for the paths that need one (`reportPartialIfNeeded`, `leaveForCurrentRound`), but no deadline fires it.
- **Why the limit was removed** (it used to be 120s): it made the round's window 130s (`roomTimeLimitSec` + `NAV_GRACE_SEC`) for a 30-second game. A player who reloaded near the end of that window restarted their run and then got cut by the deadline at t=130s with `liveWpm()` still 0. Worse, `submitScore` renders the waiting overlay, and `RoomOverlay` swallows `Space` at the window capture phase — and **Space is Mecano's word-submit key**, so from that point the player could type forever without a single word being credited. With no limit the deadline never exists and neither does the trap.
