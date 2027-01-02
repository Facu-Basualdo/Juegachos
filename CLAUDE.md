# MiniGames

Monorepo of small browser minigames (Neon Cylinder, Flappy Bird, Stack Tower, Rhythm Tap, Jump Ball, Reaction Time, City Bloxx, Sliding Puzzle, Asteroids, Mini Frogger, Neon Drift, Odd One Out, Dunk Shot, Memoria, Kunai Throw, Keepers!, Western Shoot, Barra Libre, Crono Ciego, El Trile, PONG, Block Paddle, Simon, Topos, Snake, Ta-Te-Ti, Conecta 4, Mecano, Final Sentence, Neon Sawblades, Space Rush, Lights Out, Boilerbound, Timber!, Puerco Araña, Circuit Breaker, Ring Runner, Pulso de Acero, Memoria de Color, Al Centro, Bomba Palabra, Cadena de Palabras, Hole in None, Cannon Dodge, Pizza Express, Danger Wings, Click the Number, Macaco Tilt, Templo Rodante, Basta, Impostor, Manchon, Imitame, Birome, Papa Caliente, Derrumbe, Luz Roja, Luz Verde, Pista Loca, Marea de Lava, Dalgona, La Cuerda, Telefono Cortado, Laser Show, Poolnight, Minotauro, El Cohete, Chori y Pan, FlagQuest, Viborita, Camaleon, Buscaminas, Casi Imposible, Buscaoro, La Pared, Hornero and Patas Arriba), each independently playable — except Bomba Palabra, Cadena de Palabras, Basta, Impostor, Manchon, La Escalera, Imitame, Papa Caliente, Derrumbe, Luz Roja, Luz Verde, Pista Loca, Marea de Lava, La Cuerda, Telefono Cortado, Laser Show, Poolnight and Camaleon), which are **rooms-only** (they need a multiplayer room and the game server; see "Game server" below). Viborita plays from the landing too, but needs the game server for both its public arena and its room mode — plus a landing page to pick one. (Rocket SpaceX / `rocket-arena`, Patas Largas / `patas-largas` and Viborita / `viborita` still live in the repo but are hidden from the roster via `hidden: true` in their `meta.ts`: rocket-arena due to errors, Patas Largas because its walk is not playable yet — its simulation work and findings are deliberately kept on main, see its `CLAUDE.md` —, and Viborita because it played badly in the first real test (its server namespace `/viborita` stays registered). Their code stays in place.) Stack: Vite + TypeScript, no framework. Deployed as a static site (Vercel), plus a separate Node game server (`server/`) on Railway for the real-time / server-authoritative games.

## Conventions (must follow)

- **Never use emojis** anywhere — not in code, UI, comments, commit messages, or docs.
- **Keep `CLAUDE.md` files up to date with every change.** When structure, commands, conventions, or the game roster change, update the relevant `CLAUDE.md` (this root file and/or the per-game one) in the same change.
- **Never add yourself (Claude) as a co-author on commits.** Do not append `Co-Authored-By` trailers or any AI attribution to commit messages.
- **Use the installed `threejs-*` skills when building 3D games.** For any game using Three.js (scenes, cameras, geometry, materials, lighting, textures, animation, model loaders, shaders, postprocessing, raycasting/interaction), consult the matching `threejs-*` skill for accurate APIs and patterns instead of relying on memory.
- **Antes de simular cualquier cosa, consultar [SIMULATION_ARCHITECTURE.md](SIMULATION_ARCHITECTURE.md) (en la raiz, junto a este archivo: `docs/` esta gitignoreado y ahi el documento no le llegaria a nadie mas) — y PEDIR PERMISO antes de aplicar el metodo.** Ese documento es la referencia del proyecto para elegir metodo de simulacion, fisica e IA (integradores, PID, IK, pendulo invertido/ZMP, behavior trees, HFSM, boids, A*, minimax/MCTS), con una matriz por arquetipo de minijuego y los antipatrones vetados. El flujo es: (1) identificar el arquetipo del juego en la matriz, (2) proponerle al programador el metodo que corresponde y por que, (3) **esperar su OK antes de implementarlo**. No arrancar a codear la simulacion por las tuyas aunque el metodo parezca obvio: la eleccion condiciona toda la arquitectura del juego y es una decision del programador, no del asistente.
- **Every game gets a `DESIGN.md` (art direction) next to its `CLAUDE.md`.** Before building or reworking a game's visuals, write that game's design philosophy there and make every visual decision answer to it — see `src/games/neon-sawblades/DESIGN.md` ("Machined Light") for the reference format. The principles are medium-agnostic (they apply to plain canvas and to Three.js games alike); the concrete palette and vocabulary are per-game. **If the programmer has not specified the aesthetic direction (palette, mood, references, how the game should feel), ask for those details before inventing them.** When the `canvas-design` skill is installed, invoke it to generate the philosophy (`npx skills add https://github.com/anthropics/skills --skill canvas-design`); when it is not, write the `DESIGN.md` by hand following the reference format anyway — the committed document is the requirement, not the tool. Like the `threejs-*` skills it is installed locally per collaborator (`.claude`/`.agents` are gitignored).
- Every game must have the Enter-to-start 3 / 2 / 1 / YA countdown. No game may jump straight from the start / game-over screen into play — it must go through the shared countdown described below. New games are required to implement it.
- **Always add credits for new games in `README.md`.** When a new game is registered, append it to the games table in the root-level [README.md](file:///c:/ReposGit/Game/README.md) with its title, category, description (adapted to localized Spanish "voseo" style), and the creator's GitHub profile link.

## Structure

- `index.html`, `src/main.ts`, `src/style.css` — the landing page. Renders a card per game from the `games` array in `src/games.ts`, plus a "Jugar con amigos" link to `/rooms/` (only when Supabase credentials exist).
- `src/games.ts` — the `GameEntry` type (`id`, `title`, `description`, `path`, optional `accent`, optional `controls`, optional `howTo`, `category`, optional `order`, `added`, `mobile`, optional `hidden`, optional `roomsHidden`, optional `roomsOnly`, optional `roomTimeLimitSec`, optional `seo` — search-engine title / description, read only by the build, see `scripts/seo/plugin.ts`) plus `coverUrl`. `roomsOnly: true` marks the games that only exist in rooms (the 16 that need the game server); a new rooms-only game must declare it. (It used to build La Feria's poster gallery and vote pool; La Feria now draws its posters from every room game, see "Sala 3D (La Feria)".) `roomTimeLimitSec` is the round's time limit **in rooms only**, in seconds (see "Salas"); omit it and the round is untimed. `added` is the ISO `YYYY-MM-DD` date the game entered the roster and is **required**: `order` is curated by hand and does not track when a game was added, so the landing's default "Nuevos" sort reads `added` instead. `mobile` (boolean) is whether the game can be played on a phone and is **also required** — deliberately not optional, so a new game can't default into being advertised as mobile-ready without anyone having tried it on a phone (see "Jugable en celular" below for what earns a `true`). The landing shows **platform chips** next to the category chip on each card (the row sits at the **bottom** of the cover: the top corners are taken by the favorite heart on the left and the "Ranking" button on the right): a monitor icon on **every** card (the whole roster plays on a computer) plus a phone icon on the games that declare `mobile: true`. They are icons and not the words "PC" / "Móvil" because next to the category chip two text chips read as two categories. Both SVGs are inline in `src/main.ts` (`PC_BADGE` / `MOBILE_BADGE`, no loose assets) and take their color from `currentColor`, so the accent lives in one CSS rule: the PC one stays in the chip's base cream and only the phone is cyan (`.game-card__tag--mobile`), since that is the one carrying information — the pair reads "también en el celu". Shared icon-chip styling is `.game-card__tag--icon`. The row is `.game-card__tags`. Accessibility: the `<svg>` is `aria-hidden` and the `aria-label` lives on the wrapping span, otherwise the chip would be invisible to a screen reader. `howTo` is the room-mode briefing's "how to play" **in icons** (see "Salas" > Briefing): an `intro` of two lines at most plus a list of `actions`, each with a big title ("Movimiento", "Empujar") and the icons that do it (`wasd`, `arrows`, `space`, `key:F`, `click`, `drag`, `tap`, `swipe`, `joystick`, `btn:SALTAR`, `mic`...; the vocabulary and its meaning live in `src/shared/howto.ts`, a leaf module like `scoring-core.ts`). Several icons in one action are **alternatives** and render with an "o" between them. Every visible game declares it, and the **same data** also shows on each game's own start screen (see `HowToPanel` below). `controls` is the old one-line text and is now only the **fallback** the briefing shows for a game without `howTo`; omit both and the briefing skips the controls block. `roomsHidden` drops a game from rooms only (kept on the landing) — the file also exports `roomGames` (= `games` minus `roomsHidden`) for the room selection/vote/random/picker paths. It does **not** list the games by hand: it auto-discovers them with `import.meta.glob("./games/*/meta.ts", { eager: true })`, filters out `hidden` ones, and sorts by `order` (ascending; entries without `order` fall to the end, then alphabetical by title). **This file is closed for modification** — adding a game means adding its `meta.ts`, never editing `games.ts` (this is what stops the registry from producing merge conflicts on every new game).
- `src/games/<id>/meta.ts` — that game's registry entry: `export const meta: GameEntry = { ... }`. **Every game needs this file** (it is what the landing page, rooms, and random-game picker read). Set `order` to place the card (existing games use multiples of 10). Set `hidden: true` to pull a game from the roster without deleting it (`rocket-arena`, hidden due to errors; `patas-largas`, not playable yet; `viborita`, played badly in its first real test) — its code stays in the repo and it just disappears from the landing and the rooms voting / random pool. Set `roomsHidden: true` to exclude a game from **rooms only** (host picker, vote pool, random and playlist) while keeping it on the landing (no game currently uses it — Pong used to, before it gained its server-authoritative room mode); `src/games.ts` derives `roomGames` (= `games` minus `roomsHidden`) for that, and the room code uses `roomGames` for selection but still looks games up by id in `games` so an in-flight round resolves its title/URL.
- `games/<id>/index.html` — one Vite HTML entry point per game (root-level `games/`, not under `src/`), giving each game a clean URL `/games/<id>/`. Each one carries the shared back button (`<a class="mg-back">` + the `src/shared/backLink.ts` script, see "Boton de volver al menu").
- `src/games/<id>/` — that game's source (`main.ts`, `style.css`, plus its own submodules, e.g. `game/`).
- `src/shared/` — cross-cutting leaderboard infra shared by every game and the landing page (see "Global rankings" below), plus `src/shared/room/` (multiplayer rooms, see "Salas" below). This is the **one** sanctioned shared module; it is not game-engine code.
- `rooms/index.html` + `src/rooms/` — the multiplayer rooms page (create / join / lobby) at `/rooms/`. Not a game, so it lives outside `games/`.
- `rooms/lobby/index.html` + `src/lobby3d/` — **La Feria**, the 3D room hub at `/rooms/lobby/` (see "Sala 3D (La Feria)" and `src/lobby3d/CLAUDE.md`). Not a game either: no `meta.ts`.
- `feedback/index.html` + `src/feedback/` — la pagina de **feedback** en `/feedback/` (problemas, ideas, pedidos de juegos; ver "Feedback de los jugadores"). Tampoco es un juego; reusa el `src/style.css` de la landing.
- `fame/index.html` + `src/fame/` — the **Salón de la fama** page at `/fame/` (podium of the players who lead the global ranking of the most games; see "Global rankings" > `leaders.ts`). Not a game either; reuses the landing's `src/style.css`.
- `reportes/index.html` + `src/reportes/` — la pagina **privada** `/reportes/` donde se lee lo que mandan los jugadores (con clave; ver "Feedback de los jugadores"). No se linkea desde ningun lado, va con `noindex` y fuera del sitemap.
- `vite.config.ts` — auto-discovers every `games/*/index.html` via `node:fs` at config-load time and feeds them into `build.rollupOptions.input`. New games are picked up automatically; **no edit needed here** when adding a game. The only hand-registered extra entries are `rooms/index.html`, `rooms/lobby/index.html`, `fame/index.html`, `feedback/index.html` and `reportes/index.html`. `trailingSlash` redirects `/reportes` to `/reportes/` (and every other page) in dev / preview, where Vite would otherwise serve the landing; Vercel does it on its own. It also registers two plugins that touch every page: `seoPlugin` (see `scripts/seo/plugin.ts` below) and `vercelAnalytics`, which injects the Vercel Web Analytics snippet (cookieless, `/_vercel/insights/script.js`) into the `<head>` of every HTML entry — **build only**, since that path exists only on Vercel; do not add it to an HTML by hand.
- `public/` — static assets shared across all games (favicon, icons). Game covers live in `public/covers/<id>.jpg` (`coverUrl()` in `src/games.ts`); after adding or replacing one, run `python scripts/compress-covers.py` (Pillow) to re-encode it as a real 800x800 JPEG — straight from the image generator they are 2-3 MB PNGs renamed to `.jpg`, which is how the folder once reached 100 MB.
- `SEO_GEO.md` (raiz, no en `docs/` porque esta gitignoreado) — la propuesta de SEO y GEO y el estado de cada fase. **La fase 1 (base tecnica) esta implementada** en `scripts/seo/`; las fases 2 (Search Console / Bing, la hace el duenio del dominio) y 3 (presencia afuera del sitio) no son codigo.
- `scripts/covers/<id>/` — portadas **hechas por codigo** con el arte del propio juego (los juegos de `JUEGOS_NUEVOS.md`): una pagina que arma la escena y avisa con `window.__ready`; `node scripts/covers/shot.mjs <id>` la captura a `public/covers/<id>.jpg` (800x800, menos de 300 KB). No pasan por `compress-covers.py`.
- `JUEGOS_NUEVOS.md` (raiz, por lo mismo que `SEO_GEO.md`) — plan de los proximos juegos confirmados (La Pared, Panzazo, Al Borde, Jirafas, Sonambulos, Embolsados, Panqueque, El Peluquero, Buscaoro, Cambia Todo, Mitad y Mitad, Saca la Mano, Dos a la Vez, Cuantos Hay, Malabares, Rema, La Mudanza, La Nona, Cincelazo, Sin Instrucciones, A Pulmon y Control de Calidad): la idea de cada uno, lo que tienen que cumplir todos y la revision por agentes independientes. Leerlo antes de empezar cualquiera de ellos y actualizar su tabla de estado.
- `scripts/seo/plugin.ts` — **SEO / GEO generado en el build** (plugin de Vite registrado en `vite.config.ts`), todo desde los `meta.ts`: el `<head>` de cada juego (title, description, canonical, Open Graph / Twitter y JSON-LD `VideoGame`), un bloque `#seo-static` con texto real para los bots que no ejecutan JavaScript (en la landing la lista de juegos con links; en cada juego su descripcion, el `howTo` en palabras y links a otros de la misma categoria), y `sitemap.xml` / `robots.txt` / `llms.txt` en la raiz de `dist/` (tambien servidos por `npm run dev`). Lee el roster real cargando `src/games.ts` con `runnerImport` de Vite (`scripts/seo/roster.ts`), no parseando los `meta.ts` con regex. **Los `games/<id>/index.html` no llevan tags de SEO en el fuente**: se inyectan al servir y al construir, asi que no hay que agregarlos a mano ni el build ensucia archivos versionados. Un script inline saca `#seo-static` antes del primer pintado: la persona (y Google, que renderiza) ve las tarjetas de la landing y el `HowToPanel` de cada juego, que dicen lo mismo — no es contenido escondido. Las paginas de juegos `hidden` y las que no tienen `meta.ts` (`monopoly-mundial`) salen con `noindex` y fuera del sitemap. Las paginas que no son juegos (`/rooms/`, `/fame/`, `/feedback/`) conservan su head escrito a mano y solo reciben el canonical. Un juego cuyo nombre no es lo que la gente busca declara `seo: { title }` en su `meta.ts` (hoy Basta, Impostor, Telefono Cortado, Bomba Palabra y Snake); sin eso el titulo sale `<title> - juego online gratis | Juegachos`.
- Each game folder under `src/games/<id>/` has its own `CLAUDE.md` with game-specific context (mechanics, gotchas, tuning knobs) and its `DESIGN.md` with the art direction (see Conventions).

## Commands

- `npm run dev` — Vite dev server (each game reachable at `/games/<id>/`, landing page at `/`).
- `npm run build` — `tsc` type-check then `vite build`; verify by checking the output for a `dist/games/<id>/index.html` line per game.
- `npm run preview` — serve the production build locally.

## Adding a new minigame

1. Create `src/games/<id>/` with `main.ts`, `style.css`, and any submodules.
2. Create `games/<id>/index.html` mirroring `games/neon-cylinder/index.html` (script `src="/src/games/<id>/main.ts"`, plus the two lines of the shared back button: `<a href="/" class="mg-back">&larr; menú</a>` and `<script type="module" src="/src/shared/backLink.ts"></script>`). Do **not** style it in the game's `style.css`; if it covers the game's HUD, see "Boton de volver al menu".
3. Create `src/games/<id>/meta.ts` exporting `const meta: GameEntry` (see `src/games/blind-time/meta.ts`). Give it a `howTo` (the briefing's "how to play" in icons: two-line intro + one action per control, see `src/shared/howto.ts`; keep the intro to two lines on a 390px phone), an `order` (multiples of 10) to place its card, an `added` with today's date (`YYYY-MM-DD`, required — it drives the landing's default "Nuevos" sort) and a `mobile` boolean (also required — **probalo en un celular antes de poner `true`**, ver el paso 6). **Do not touch `src/games.ts`** — the glob picks the new `meta.ts` up automatically. Its SEO (head tags, sitemap entry, bot text) comes out of this file on its own — do **not** add `<title>` / meta tags to `games/<id>/index.html`; if the game is known by another name in searches, add `seo: { title }`.
4. Add a `CLAUDE.md` inside `src/games/<id>/` documenting that game's mechanics and any non-obvious decisions.
5. Add a `DESIGN.md` inside `src/games/<id>/` with the game's art direction (see the Conventions rule above) — asking the programmer for the aesthetic direction first if they did not specify it.
6. Implement the mandatory Enter-to-start 3 / 2 / 1 / YA countdown (see "Shared UX pattern" below). **El arranque tambien tiene que entrar por un toque**, y el listener va sobre el `container` o el overlay — nunca sobre el canvas, que la pantalla de inicio tapa (ver "El toque de arranque no puede colgar del canvas"). Eso mas el gameplay sin teclado fisico es lo que decide el `mobile` del paso 3.
7. Wire the global ranking (see "Global rankings" below): if the game's scoring is non-default, add `export const scoring: GameScoring` to its `meta.ts` (omit it for a plain `{ direction: "higher" }` board); then call `hud.showRanking(...)` on game over. Right after `this.leaderboard.mount(...)` in the `Hud`, add `new HowToPanel("<id>").follow(this.leaderboard)` so the start screen shows the `howTo` cards (add `.hides(...)` if the start screen already had its own controls line).
8. Wire the multiplayer room mode (see "Salas (multiplayer rooms)" below): `initRoomMode(<id>, { getScore })` in the constructor, block the restart input on game over when `this.room` is set, and call `this.room.reportScore(score)` instead of `hud.showRanking(...)` — passing `{ variant }` if the game declares `variants` (otherwise its room runs can't be placed on a board and don't count), or `{ place, players }` if its room score is a placement and it ranks by wins (see "Global rankings" > "Mensual, historial y salas"). **Then answer one question: left completely untouched, does the run reach game over on its own?** If not, the game must declare `roomTimeLimitSec` in its `meta.ts` (or unblock itself like `connect-four`'s `AFK_MOVE_MS`) — otherwise one idle player hangs the round forever. And if the game is `direction: "lower"`, wire `roomRun.ts` so a reload can't restart its clock (see "Sobrevivir un F5").
9. If the game shows the other players live (streaming positions over its own broadcast channel), read "Canales efimeros de alta frecuencia" below **first** and copy `cannon-dodge`'s `DodgeChannel.ts`: there is a message-per-second budget you will blow with a full room, and a bare `subscribe()` fails silently.
10. Run `npm run build` to confirm the new entry is discovered.
11. Add the game and its author/credits to the games table in the root-level [README.md](file:///c:/ReposGit/Game/README.md).

Games are intentionally decoupled — no shared game-engine code between them. Don't introduce a shared abstraction across games unless a second game actually needs it. The lone exception is `src/shared/` (global rankings), which is deliberately cross-cutting infra, not gameplay logic.

## Global rankings

Every game reports its final score to a shared global leaderboard backed by **Supabase** (Postgres + client SDK called straight from the browser with the anon key and Row Level Security — no server code). There are two boards per game — **"Este mes"** (calendar month, Argentina time) and **"Historico"** — both derived from a **history of every finished run** (see "Mensual, historial y salas" below). Lives in `src/shared/`:

- `supabase.ts` — lazy client from `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; `getSupabase()` returns `null` when unset. `isLeaderboardEnabled()` gates optional UI.
- `scoring-core.ts` — leaf module (no imports): the `Direction` / `GameScoring` types and the pure helpers `encodeTimeMoves` / `formatTimeMoves` (pack completion time + moves into one score — time orders, moves tiebreak — for the sliding-puzzle and memory-match solo boards) and `formatClock`. A game's `meta.ts` imports its `GameScoring` type (and these helpers when it needs them) from here. It is separate from `scoring.ts` on purpose: `scoring.ts` globs the `meta.ts` files, so if the helpers lived there the glob would create a runtime import cycle.
- `scoring.ts` — builds `GAME_SCORING[gameId]` by auto-discovering each game's `export const scoring: GameScoring` via `import.meta.glob("../games/*/meta.ts", { eager: true })` (same Open/Closed pattern as `src/games.ts` — **do not edit this file to add a game**), and exposes the accessors `getScoring` / `getDirection` / `formatScore`. It also re-exports everything from `scoring-core.ts` so existing `import { ... } from ".../shared/scoring"` keep working. A `GameScoring` has `direction` (`"higher"` = bigger is better, default; `"lower"` for reaction-time, blind-time, sliding-puzzle, car-race), optional `format`, optional `variants` (independent boards, e.g. sliding-puzzle sizes), and optional per-variant overrides `variantDirection` / `variantFormat` (used when one variant sorts/formats differently from the base — e.g. memory-match is `"higher"` for room-mode pairs but its solo `"solo"` board is `"lower"`). Two more optional fields decide what the global board measures and what feeds it: `ranking` (`"best"` default = each player's best score; `"wins"` = number of room matches won) and `roomRanked` (default `true`; `false` keeps the game's finished room runs off the global board) — see "Mensual, historial y salas" below; `getRankingMetric` / `isRoomRanked` read them. And `season`: bump it (`"2"`, `"3"`...) when a rework changes a game's difficulty or scoring and the old marks stop being comparable — the board starts empty and the previous rows stay in `scores`, untouched. It is stored as a suffix of the `variant` column (`"monaco@2"`, or `"@2"` without variants) by `boardVariant(gameId, variant)`, which **every** read or write of `scores` must go through (`leaderboard.ts` and `leaders.ts` do); games, panels and the landing keep using the plain variant. The game must also change the `localStorage` key of its local best. A game whose scoring is exactly the default `{ direction: "higher" }` **omits** `scoring` from its `meta.ts` (the `getScoring` default covers it); every game with non-default scoring must declare it there.
- `nickname.ts` — anonymous player name in `localStorage` (`mg:nickname`, 1-12 chars).
- `plays.ts` — game popularity: `recordPlay(gameId)` (fire-and-forget `fetch` with `keepalive` to the `increment_game_plays` RPC, so the POST survives the navigation to the game page) and `fetchPlayCounts()` / `cachedPlayCounts()` (read the per-game counts, cached in `localStorage` `mg:play-counts`). Backed by the `game_plays` table + `increment_game_plays` RPC in `schema.sql`. The click on a card calls `recordPlay`. The landing has a sort control (`.filters-bar` groups the category filters on the left and the `.sort` custom dropdown on the right, on the same row — a themed button + menu, not a native `<select>` whose popup can't be styled) with three modes persisted in `localStorage` `mg:sort`: `"recent"` (default; last added first, by the `added` date of each `meta.ts` — the sort is stable, so games added the same day keep the curated `order`), `"popular"` (by play count, most-played first — starts from the cached counts to avoid a flash and re-orders once Supabase responds), and `"alpha"` (by title). Switching a mode re-appends the existing card nodes; without credentials `"popular"` just falls back to the manual `order`. The old `"featured"` mode (plain manual `order`) was replaced by `"recent"`; a `mg:sort` value saved from that version falls back to the default.
- **Favoritos** (landing only, no Supabase): a heart button on the top-left corner of each cover (`.game-card__fav`) pins that game to the head of the grid. Stored in `localStorage` `mg:favorites` as an id array ordered **most recently marked first**, which is the order they show in — marking a game puts it above the previously marked ones. No cap on how many. They are pinned in **every** sort mode (`orderedGames()` = favorites first, then `sortedGames()` for the rest) on purpose: a fourth "Favoritos" entry inside the sort dropdown would go unnoticed. Read back through a whitelist against the current roster, so a favorite of a game that was removed or turned `hidden` is dropped instead of lingering. Two gotchas baked into the code: (a) the card is an `<a>`, so the heart's click **must** `preventDefault` + `stopPropagation` like the "Ranking" button does — otherwise marking a favorite would open the game *and* add a play to the "Populares" count; (b) the heart is always visible, never revealed on `:hover` (on a phone there is no hover and it would be unreachable). It is a `<button>` with `aria-pressed`, not a decorative icon.
- **La grilla se "asienta" al primer reordenamiento (`grid.is-settled`).** Reordering re-inserts the card nodes, which restarts each card's `rise` entry animation — with its `--i` stagger that is several seconds of the whole grid fading back in. Harmless when it only happened on a sort change, unacceptable now that a heart click reorders. So `applyOrder()` adds `is-settled` to the grid, whose CSS rule kills the animation; the entry animation belongs to the page load and nothing else.
- `leaderboard.ts` — `submitScore(gameId, score, { variant, source, place, players })` records one finished run in the history; `fetchTop(gameId, { variant, limit, period })` returns the Top N with **one row per player** (their best, or their win count for `ranking: "wins"` games), `period` = `"all"` (default) or `"month"`. `monthStart()` / `monthLabel()` compute the current month in Argentina time (UTC-3 fixed, no DST since 2009) on the client, so the monthly board is the same whoever looks at it. `submitScoreIfTop` (circuit-breaker's per-level marks) checks against the **monthly** board, the wider filter. Reads go through the `leaderboard_best` / `leaderboard_wins` RPCs; see the migration note below for a DB without them.
- `LeaderboardPanel.ts` — self-contained DOM component (injects its own CSS once), with two tabs **"Este mes"** (default) / **"Historico"** (`.mg-lb__tab`, `aria-pressed`; the landing's light modal restyles them in `src/style.css`). On game over, when a nickname is already saved (`getNickname()`), the run is **always recorded without prompting** — it is the history, it enters whether or not it makes the Top. Without a saved name, it shows the name form only if the score qualifies for the **monthly** Top 10 (that is when it is worth interrupting the player); otherwise the run is not recorded (no name, no history). Then shows the Top 10 of the selected tab and highlights the player's own row. For `ranking: "wins"` games the title reads "Victorias en salas" and values are `formatWins` ("3 victorias"). Reused by each game's game-over overlay and by the landing modal. The name itself can be set/edited on the landing (a "Tu nombre" field in the hero, between the title and the search box).
- `leaders.ts` — **Salón de la fama**: a ranking of the players who lead (are #1 in) the global leaderboard of the **most games**. It is **derived live** from the `scores` table — **no dedicated table, no persistence, nothing to do with rooms**. `fetchGameLeaders()` reads all scores (paginated past Supabase's 1000-row cap), and for each game in the roster picks its current leader on the representative board (variant `variants[0]`, direction-aware — exactly the board each landing card shows as its champion) (for `ranking: "wins"` games, the player with the most room wins — each board carries a `wins` flag to the `game_leaders` RPC) and tallies how many games each player leads; it returns `{ ranking: {player, games}[], totalGames }` where `totalGames` is how many games currently have a leader. Degrades with the rest: no credentials -> empty. **UI:** the podium lives on its own page `/fame/` (`fame/index.html` + `src/fame/main.ts`, a non-game entry like `/rooms/`, registered in `vite.config.ts`): topbar + a dark gold-accented `.fame` plaque (a stats row `N juegos con líder / M líderes`, podium for the top 3 with the leader centered + elevated, ranked list for 4th onward, empty state when there are no scores) + footer, reusing the landing's `src/style.css`. The landing (`src/main.ts`) only shows a compact `.fame-banner` (styled like the Salas banner, gold accent, with a mini top-3 preview of initials) that links to `/fame/`; both appear only when the leaderboard is enabled.

**Como se juega en la pantalla de inicio (`HowToPanel.ts`).** The `howTo` of each `meta.ts` also shows on the game's own start screen, as compact cards. One line in each game's `Hud`, right after mounting the ranking: `new HowToPanel("<id>").follow(this.leaderboard)`. It places itself just before the `LeaderboardPanel` and **follows it** through `LeaderboardPanel.onShowChange`: visible while the ranking is empty (the start screen), hidden once a ranking renders (the game over), so no game's `showStart` / `showGameOver` had to change. **It takes each game's style by itself** (`src/shared/howtoView.ts`, the same renderer the room briefing uses): ink is `currentColor`, the font is inherited, card and keycap fills are `color-mix` of that color with transparent, and the accent (the tapping finger, the click, on-screen buttons) is the game's `accent` — light-on-dark in the neon games, dark-on-light in the cream ones, with no per-game theme. Compact cards get a `backdrop-filter` blur so they stay readable over a live scene (Skyline, Bounce Rush). `.hides(".overlay__hint")` hides, **only while the cards show**, the old one-line controls text the game already had (with a class, never its inline `display`: several games reuse that element on the game over); 26 files use it. `flappy-bird` also places it by hand (inside its start-screen sign). Two games can't "follow the ranking" and place it by hand with `.mount(parent, before)` + `show()`: `car-race` (its start screen already shows the chosen circuit's ranking) and `color-memory` (its ranking lives inside the game-over box). The rooms-only games have no start screen of their own and don't mount it. Checked on the 60 solo games at 390x844 and 1180x800: the panel shows and nothing on the start screen falls off-screen.

(`src/shared/` also holds `server-status.ts`, which has nothing to do with the leaderboard: it is the landing's game-server health check — see "Game server" below.)

Config & degradation:
- Credentials go in `.env` (gitignored; see `.env.example`) and in Vercel's env vars. The DB schema is `supabase/schema.sql`. The Supabase project lives in **`sa-east-1` (São Paulo)** on purpose — see "Latencia de las salas" before ever recreating it elsewhere.
- **Degrades gracefully:** with no credentials the games play normally, local bests still persist, and the ranking UI just doesn't appear. Never make gameplay depend on the leaderboard.
- Security note: scores are inserted client-side with the anon key, so they are spoofable — acceptable for minijuegos; move the insert behind a serverless function if it ever matters.
- **Migration.** The history columns and the `leaderboard_best` / `leaderboard_wins` RPCs live in `supabase/schema.sql` (idempotent; re-run it after pulling). Against a DB that does not have them yet the client still works: `leaderboard.ts` warns **once** in the console, remembers it per page (`rpcMissing`; the first RPC call is a probe the rest wait for — the landing asks ~60 champions in parallel and each one used to 404), falls back to a plain query deduped per player in the browser, inserts without the new columns, and skips win rows (they have nowhere to keep the placement). Win boards are simply empty until the migration runs.

### Mensual, historial y salas

- **`scores` is the history.** It used to hold only the scores that made the Top 10 at that moment; now every finished run of a named player is a row (`source` = `'solo'` / `'room'`, plus `place` / `players` for room matches). There is no separate players table: "who plays" is the history itself (`select distinct player`, first/last `created_at`, runs per game). The rankings are derived from it, never stored.
- **One row per player.** Once every run is saved, a single grinder would fill the whole Top 10 with themselves, so `leaderboard_best` keeps each player's best (`distinct on (player)`), with the same tiebreak as before (earlier `created_at`, then `id`).
- **Monthly = since the 1st at 00:00 Argentina time**, computed client-side (`monthStart()`) and passed as `p_since`; the all-time board passes `null`. The landing card champion and the Salon de la fama stay all-time.
- **Room runs count, but only finished ones.** `RoomMode.recordRanking` records the run when the game calls `reportScore` (the finished path) and the room write succeeded for the first time — `reported` is restored from the DB on reload, so an F5 does not duplicate it. Timeout partials (`finished: false`) never count: they are not comparable. Games whose room mode measures something else than solo declare `roomRanked: false`: `connect-four` / `tic-tac-toe` (1v1 duel 1/0 vs a streak against the AI), `pong` (PvP vs AI), `whack-a-mole` (cut by the room clock), `flash-math` / `shell-game` (a different room score), `memory-match` (shared board pairs). A game with `variants` must say which board the run goes to (`reportScore(score, { variant })`: car-race passes the track, tower-of-hanoi the discs, number-memory the mode, typing-race `"final"`, circuit-breaker `"general"`; sliding-puzzle / lights-out / click-the-number get it from `ROOM_VARIANTS`); without it the run is not recorded — a board with numbers that don't compare is worse than a run that didn't count. `reportScore(score, { ranked: false })` skips one specific run (paint-turf and marea-lava use it for their "no connection" zero; marea-lava also for a player without a seat).
- **Rooms-only games: wins or best score.** The ones whose room score is a placement (`jugadores - puesto`, which depends on how many played) rank by **room wins** — `ranking: "wins"`: `word-bomb`, `word-chain`, `basta`, `impostor`, `imitame`, `hot-potato`, `telefono-cortado`, `poolnight` (su puntaje de sala es el resultado del **equipo**, 1 si gano y 0 si no; reporta `{ place, players }` con `players` = los humanos de la sala, y `{ ranked: false }` si hay un solo humano, asi una partida contra bots no farmea victorias), `camaleon` (sus puntos dependen de cuantos se esconden y cuantos buscan). Their game-over passes `{ place, players }` (or `{ ranked: false }` for someone missing from the server ranking, e.g. joined late); a win is `place = 1` with `players >= 2`, so a one-player room does not farm wins. The rooms-only games with a real score (`derrumbe` seconds, `luz-roja`, `pista-loca` rounds, `paint-turf` cells, `marea-lava` height, `la-cuerda` metres, `laser-show` seconds) keep the default best-score board; they don't mount a `LeaderboardPanel`, so their board is seen from the landing card's "Ranking" button.

Per-game wiring: each `Game.ts` calls `this.hud.showRanking(<id>, score[, size])` right after saving the local best in its game-over handler; each `Hud` mounts a `LeaderboardPanel` in its overlay, exposes `showRanking(...)`, and calls `leaderboard.clear()` in `showStart`. Landing (`src/main.ts`) adds a per-card "Ranking" button that opens a read-only modal (with a variant selector for games that declare `variants`).

## Feedback de los jugadores

Pulgares por juego, reportes de problemas, ideas y pedidos de juegos, guardados en Supabase. **Privado**: el navegador escribe y no lee (al reves que `scores`); se lee en `/reportes/` (con clave, ver abajo) o desde el panel de Supabase (Table Editor > `feedback`, o `select * from feedback_votes;` para los pulgares por juego). No avisa a ningun lado: por ahora no hay Discord ni mail, solo la tabla.

- `supabase/feedback.sql` — tabla `feedback` (`kind` = `like` / `dislike` / `bug` / `idea` / `game` / `other`, `source` = `gameover` / `room` / `landing`, `game_id`, `message`, `player`, `contact`, `room_code`, `client_id`, `context` jsonb), RLS con insert y **sin** select, topes de largo por constraint (mensaje 1000), un pulgar no lleva texto y el resto necesita 3 letras, un trigger que corta a los 20 envios por `client_id` cada 10 minutos (`feedback_rate_limited`), y la vista `feedback_votes` (el ultimo pulgar de cada cliente por juego, `security_invoker` para que tampoco se lea desde el navegador). Idempotente; validado con PGlite (corre dos veces, rechaza lo invalido, el rol `anon` lee 0 filas). Hay que correrlo en el SQL Editor.
- `src/shared/feedback.ts` — `sendFeedback` arma el **contexto** solo (celu o compu, sistema, navegador, pantalla, ruta, idioma, user agent) y el `client_id` (`localStorage` `mg:client-id`, al azar); recuerda el pulgar de cada juego (`mg:feedback-votes`) para mostrarlo marcado. Sin credenciales `isFeedbackEnabled()` es `false` y no aparece nada; si la tabla no existe (falta la migracion) avisa **una** vez en la consola y se apaga por el resto de la pagina.
- `src/shared/FeedbackPanel.ts` — "¿Te gustó <juego>?" con pulgar arriba / abajo y los links "Contanos más" / "Reportar un problema", que abren un formulario corto (Problema / Idea / Otro). El pulgar abajo abre el formulario solo, porque es cuando mas sirve saber por que. Toma el color de la pantalla (`currentColor` + `color-mix`), como las tarjetas de `HowToPanel`: anda igual sobre los juegos oscuros y sobre el overlay crema de las salas. Corta la propagacion de toques **y teclas**: escribir un espacio no reinicia la partida. Ojo: las partes se ocultan con el atributo `hidden`, y la regla `.mg-fb [hidden] { display: none !important }` hace falta porque el `display` de cada parte le ganaba y el formulario salia abierto.
- **Donde aparece, sin tocar ningun juego:** lo monta el `LeaderboardPanel`, arriba del ranking, solo cuando `render` trae un puntaje (el game over; en el modal de solo lectura de la landing no). En las salas, `RoomOverlay.showResults` lo agrega en los resultados de cada ronda (con `gameId` y `roomCode`; al espectador no se le pregunta), con una clave por ronda para no perder lo escrito cuando el overlay se redibuja en cada sync. La Feria no lo muestra todavia.
- **Pagina `/feedback/`** (`feedback/index.html` + `src/feedback/main.ts`, entrada a mano en `vite.config.ts` como `/fame/`; la landing la linkea desde la barra y el pie). Es el lugar para lo general, en pasos numerados: que nos queres contar (Un problema / Una idea / Pedir un juego / Otra cosa), **de que juego** con una grilla de portadas y titulo mas un buscador (pedido del programador: con un desplegable de nombres no se reconocia el juego; "Pedir un juego" oculta ese paso porque el juego no existe), el mensaje y un contacto opcional (Discord o mail) para responder. **Autoguiada** (pedido del programador): elegir el tipo baja sola al paso del juego (en compu con el cursor en el buscador; en el celu no, para que el teclado no tape la grilla) o, si es un pedido, al mensaje; tocar un juego (incluido "General") baja al mensaje con el cursor listo; Enter en el buscador con un solo resultado lo elige y Enter en el contacto envia. El paso actual resalta su numero en turquesa, los que faltan se atenuan (siguen tocables) y los hechos llevan tilde (`paintSteps`). Al entrar no hay nada elegido: el tipo es el primer paso y Enviar queda apagado hasta tenerlo. `?game=<id>` y `?tipo=bug|idea|game|other` la abren preseleccionada. Al principio fue un modal en la landing; el programador pidio una pagina. Estilos `.fbp-*` en `src/style.css`.
- **Pagina `/reportes/`** (`src/reportes/`, solo lectura: mensajes con filtro por tipo y juego, y pulgares por juego). La tabla sigue sin policy de select: la unica puerta es la RPC `feedback_inbox(p_key, p_before)` de `supabase/reportes.sql` (`security definer`), que no devuelve nada sin la clave. La clave la genera la base al correr ese archivo (se muestra una sola vez; queda solo el hash en `private.feedback_key`), se pega una vez y vive en el `localStorage` `mg:reports-key` de ese navegador. Se cambia con `select private.new_feedback_key();`. **Nunca va en la URL** (el snippet de Vercel Analytics manda la URL de la pagina) **ni en el repo o una env `VITE_`** (terminan en el bundle publico). Lo que escriben los jugadores se dibuja solo con `textContent`: un `innerHTML` ahi dejaria que un mensaje robe la clave.
- Mismo nivel de confianza que el ranking: el `client_id` y el nombre se pueden falsear; el limite es anti-spam casual.

## Salas (multiplayer rooms)

Party mode: a host creates a room (short shareable code), friends join, and everyone plays the same minigame simultaneously on their own device; each round awards points by placement (1st of N players gets N points, direction-aware via `GAME_SCORING`), with a cumulative scoreboard and a winner at the end. Room settings (host): a number of games (`TOTAL_ROUNDS_OPTIONS` = 1 / 3 / 5 / 7 / 10 / 15 / 20 in `types.ts`; the count caps playlist selection). **1 is the single-game room**: one round (picked in the grid or voted) and then the final board; with that cap the grid behaves as a single-choice selector — clicking another game replaces the pick instead of being blocked by the cap. The long options are safe on both paths: a playlist can never exceed the roster (the grid disables further picks at the cap), and without a playlist the vote always has candidates because repeats are allowed. **There is no room-level time limit** — the host does not choose one and there is no time vote (both were removed). A round runs untimed and closes when every player finishes their run (or when only absent players remain, guarded by a locally tracked round-start grace in `roomMode.ts` since there is no deadline to derive it from). **The exception is per-game:** a game whose run would otherwise never end (or drag on) declares `roomTimeLimitSec` (seconds) in its `meta.ts`.

**Which games need one, and why it is not optional.** With no room-level clock, a player who is *present but idle* stalls the round forever: `maybeCloseRound` only closes early when the missing players are **disconnected** (presence), and an AFK player with the tab open is present. So **every game that cannot reach game over without player input must declare `roomTimeLimitSec`.** This was measured, not guessed: each game was started in solo mode and left untouched for 25s to see whether it ended on its own. The games that end by themselves (you die: Flappy, Snake, Neon Cylinder, Timberman, Cannon Dodge, Templo Rodante — whose first beam kills an idle player at ~2.2s — …) don't need it. **Patas Largas is the opposite case and it was measured too:** its start pose is a statically stable A-frame and nothing knocks the creature over on its own, so an idle player stands there forever — it declares `roomTimeLimitSec: 75`. The ones that unblock themselves through their own mechanic don't either: `connect-four` / `tic-tac-toe` (`AFK_MOVE_MS`), `memory-match` (`AFK_SKIP_MS`), `shell-game` (`ROOM_SELECT_TIME_LIMIT_SEC`), and the server-arbitrated `pong` / `word-bomb` / `word-chain` / `basta` / `impostor` / `telefono-cortado` / `paint-turf` / `imitame` / `hot-potato` / `derrumbe` / `luz-roja` / `pista-loca` / `marea-lava` / `la-cuerda` / `laser-show` / `poolnight` / `camaleon` (Basta arbitrates every phase — fill / basta / vote / reveal — with its own `setTimeout`, so it reaches game over even if everyone is idle; Telefono Cortado does the same with writing / drawing / guessing / reveal; in Papa Caliente every potato explodes on its own and eliminates whoever holds it). Everything else has a limit. Note that a timed cut is fair rather than punitive, because `rankRound` puts a `"higher"` partial in the same tier as the finished runs — everyone is cut at the same instant. `roomTimeLimitFor(gameId)` in `roomMode.ts` reads it off the roster (default `NO_TIME_LIMIT = 0`) and `computeRoundDeadline` turns it into the round's `deadline` (plus `NAV_GRACE_SEC` = 10s for navigation + the 3/2/1/YA countdown), or `null` when there is no limit. When the clock runs out each player reports the partial score its `getScore` hook returns (`finished: false`) and the host closes the round. **Partials are ranked by `direction`** (`rankRound` in `points.ts`): in a `"higher"` game the partial is the points the player had when the clock cut them off, exactly as comparable as the score of someone who died at second 30 — so it sits in the **same tier** as the finished runs (a separate, lower tier used to reward dying early: 500 points dead beat 3000 points alive). In a `"lower"` game the partial means nothing (fewer moves without solving would "win"), so all partials tie behind everyone who finished, and the results row shows **"sin terminar"** instead of formatting the number — formatting it printed fantasy values like `9999 ms` or `3 mov` for a player who never solved the board. The briefing shows the limit ("Tiempo de la ronda") for the games that have one. The field only affects rooms; solo play is untouched. In the lobby's "Ajustes" panel the host can hand-pick up to that many games (an explicit ordered playlist) — all the slots must be filled or the list left empty; a partial list is rejected on "Empezar". The game grid in `buildSettingsForm` has a search box (`.playlist-search`) plus category filter pills (`.playlist-cats`, reusing the `.choice` pills and the same `category` set as the landing) that only show/hide the `.playlist__item` buttons — already-picked games stay in the playlist even while a filter hides them. Empty means no playlist: the **first** game is voted too (in the lobby, see below) and after each round players vote the next game among `VOTE_OPTION_COUNT` (5) random candidates drawn by `pickVoteOptions` from the whole `roomGames` roster. **Already-played games stay in the draw**, so a room can repeat a game — even the one it just finished — if the vote lands there; only the 5 candidates of a single vote are distinct from each other. (It used to exclude played games and offer 3, with a fallback that recycled the pool once the roster ran out; that fallback is gone because there is nothing left to exhaust.) The game-vote box (`RoomOverlay.showVoting`) shows each candidate's cover thumbnail (`coverUrl(id)`, via the optional `VoteOption.cover`) next to its title, and under it **who voted for it**: one name chip per player (`voters`, in room order so every screen lists them the same; your own chip reads "vos" and moves the instant you vote, before the DB confirms). Both callers pass `voters` + `me`: `roomMode.renderVoting` and the lobby's first-game vote (`renderFirstVote`). The optimistic vote is only dropped once the DB reports **that same** option — dropping it on any server vote made a vote *change* jump back to the old option until the refresh. **Briefing (pre-round read).** Before **every** round (including the first) the room enters a `"briefing"` status: a full-screen `RoomOverlay.showBriefing` card with the game's title and its `howTo` from the `meta.ts` — the two-line intro and one card per action with the title big and the key / mouse / finger icons below (`src/shared/room/howtoView.ts` draws them: keycaps in HTML, the rest inline SVG, no emojis; the box widens to 620px, and under 480px it tightens so up to four actions fit a phone without scrolling). A game without `howTo` falls back to `description` + the one-line `controls`. It also has a `"Listo"` button, and a `BRIEFING_SECONDS` (30s) countdown. Each player marks ready by writing a `room_votes` row with `game_id = "ready"` (`READY_VOTE`) and `round_no` = the round about to play (optimistic highlight, then DB-confirmed like the vote box; `showBriefing` is idempotent per `round` + game, refreshing only the button and the `"n/m listos"` counter). **It no longer closes by itself when everyone is ready** (that cut off whoever read slower): once every *present* registered player is ready (absent players aren't waited for), the host — the captain — gets an enabled `"Empezar"` button in the briefing (`hostStartRound`, which re-checks `allPresentReady`), and until then it reads "Empezar (esperando que esten listos)". If nobody presses it, `maybeFinishBriefing` closes it when the 30s tope expires. Either way `finishBriefing` then goes straight to `playing` with `computeRoundDeadline(roomTimeLimitFor(gameId))`. Because the play clock is only set at `finishBriefing`, the reading pause never eats into the round's time. Briefing is a stable phase for host takeover. **Que la partida no arranque antes que la ronda.** Cada juego escucha su "toca para empezar" en `window` y no sabe nada de la sala, asi que la ronda tiene que blindarse desde el modulo compartido — hay tres candados, y los tres hacen falta (el bug era que la partida empezaba sola durante el briefing, corriendo detras del cartel de "listos"): (1) mientras cualquier vista del `RoomOverlay` esta visible (conectando, briefing, waiting, voting, results, final) se **corta toda tecla** en fase de captura sobre `window` — toda, no solo `Enter`/`Space`, porque cada juego elige con que arranca — y **tambien cuando el foco esta adentro del overlay**: un boton que queda enfocado tras el clic (las opciones de votacion, la accion del host) dejaba pasar el Enter siguiente hasta el juego. Se usa `stopPropagation` (que no cancela la accion por defecto, asi el boton enfocado se sigue activando con teclado) y se reserva `preventDefault` para el scroll del espacio fuera del overlay; los equivalentes de puntero/click/touch ya se `stopPropagation`aban en la raiz del overlay. (2) `RoomOverlay.showConnecting()` se monta **antes del primer `await` de `boot()`**: entre que carga la pagina del juego y que llega el estado de la sala hay unos cientos de ms en los que el juego ya muestra y escucha su "presiona ENTER para jugar", y ahi no habia ningun overlay que tapara el input (en celular alcanzaba un toque). (3) `submitScore` descarta el puntaje cuando **la ronda propia** todavia esta en `briefing` (comparando `current_round` con `myRound`, para no invalidar el parcial de la ronda que esta cerrando mientras se anuncia la siguiente): asi una partida que igual se largo antes de tiempo no ensucia la ronda, y como no se latchea `reported`, al pasar a `playing` el jugador la juega de verdad (`onStart` reinicia) en vez de quedar esperando con un cero. Entry points: with a playlist the lobby's "Empezar" and `startNextRound` both call `startBriefing` (game fixed, `deadline` = now + `BRIEFING_SECONDS`, `vote_options` null); **without a playlist "Empezar" instead opens the first-game vote** (`openVote` with `pickVoteOptions`) which runs inside the lobby (`renderLobby` mounts its own `RoomOverlay` and drives the countdown/close since there is no game page yet: `current_game` stays null so nobody navigates; the host closes on the deadline or once every present player voted, picks the winner majority/ties-random, then `startBriefing`s round 1 and everyone navigates). So the game vote precedes the briefing on round 1 just like `closeVoting -> startNextRound -> startBriefing` does on later rounds. Requires the DB to allow the `briefing` status (idempotent `alter ... status_ok` migration in `supabase/rooms.sql`). `showVoting` is **idempotent / updates in place** — it is re-called on every sync/vote/poll, so it keys off a signature (`round` + option ids + kicker/title, which the lobby's first-game vote overrides) and, when unchanged, only refreshes vote counts and the `--mine` highlight instead of rebuilding the box (rebuilding made the modal flicker and blanked the countdown until the next 500 ms tick). Clicking a vote highlights the choice **optimistically** (`voteOptimisticMine`) before the DB round-trip, and the count shows +1 until the refresh confirms it. (A `"time_voting"` phase used to sit between the briefing and `playing`, where players voted the round's time limit; it is gone along with the host's fixed time setting. The status string is still allowed by the `status_ok` CHECK so the idempotent migration can't fail against a room left parked in it, but nothing writes it.) The `/rooms/` flow is a single screen before the lobby: the home (name + join-by-code + a "Crear sala" button). "Crear sala" creates the room immediately with the default settings and drops the host straight into the lobby — there is **no** intermediate settings screen (it was removed: it duplicated the lobby's own "Ajustes" panel and forced a scroll past the whole game grid to reach its create button). The settings form (`buildSettingsForm` in `src/rooms/main.ts`) is therefore mounted only in the lobby. The lobby is a two-column layout for the host (`.lobby__columns`; the page widens via `rooms--wide`, up to 1600px): the editable settings form ("Ajustes" panel) on the left taking all the leftover width, and the room code + player list on the right in a narrow fixed column (260-320px). The game grid uses compact cards (`minmax(128px, 1fr)`, 96px under 480px) so a normal monitor shows ~6 columns instead of 3. The host can re-pick games / rounds before starting — every change is saved on the fly via `updateSettings` + `ping`. Non-host players see a single column: the code, a read-only **"Juegos" panel** with what the host picked (`renderGuestGames`: the chosen covers numbered in play order, "El anfitrion esta eligiendo (2/5)" while the playlist is still partial, or "N juegos, cada uno se vota" when there is no playlist; rebuilt only when the selection's signature changes, so the covers don't flicker on every poll — issue #162), and the player list. They never get the editable form. This is what lets the host reconfigure the room after "Volver a la sala" (see below). Playlist completeness is validated again on "Empezar" (fill all slots or leave empty). The room survives the final board: **every** player gets a "Volver a la sala" button (`returnToLobby` -> `resetRoom`), not just the host — so a guest can go back and set up the next game without waiting for the leader to return. Whoever clicks it wipes rounds/scores/votes and puts the room back in the lobby with the same players and settings, and is navigated straight to the lobby. The others are **not** yanked off the final board when someone resets — they keep viewing the cached results and get their own "Volver a la sala" button (plus an always-present "Salir" to the landing) to return whenever they want (or they're pulled in automatically once the host actually starts the next round: a page that already showed the final board belongs to the previous match, so `RoomMode` reloads it (`finalShown`) even when the round number **and** the game are the same — always the case in a one-game room, where it used to stay "waiting for the others" with its old score and hang the rematch — and it can no longer report anything). Spectators get no reset button (they are not players). **Kick:** in the lobby the host sees an "Expulsar" button on every non-host player row (`kickPlayer` -> `removePlayerRows` deletes that player's `room_players` row plus their scores/votes, then `ping`s). The kicked player detects it on the next refresh (no longer in `state.players`), tears down its channel/poll/heartbeat and returns to the `/rooms/` home with a notice — and its `?code=` is stripped from the URL (`prefillCode = null` + `replaceState`) so a reload doesn't `autoJoin` it straight back into the room it was just thrown out of. Kick is not a ban — the player can rejoin from the lobby if they still have the link. `removePlayerRows` deletes with `.select("player")` and treats "zero rows returned" as failure, so the UI can say "No se pudo expulsar": **this is what made kick silently do nothing** before — `room_players` had no `delete` RLS policy, so Postgres filtered the delete out (0 rows, *no error*) and `kickPlayer` reported success while the player stayed put. The `room_players_delete_public` (and `rooms_delete_public`) policies in `supabase/rooms.sql` are what actually fix it; re-run that file after pulling.

**Sala 3D (La Feria).** Optional per room: `settings.lobby3d = true` (in the jsonb, no migration), created with the "Crear sala 3D (La Feria)" button on `/rooms/` (shown only when the game server is configured). Between rounds the players walk together, in first person (mouse look with pointer lock; joystick + look on the phone), around an abandoned fairground at night rendered as a PS1 horror game (Puppet Combo / Misery: low-res render, vertex snapping, dither, VHS grain — but posters and signs stay sharp, since players must recognize each game from afar — see `src/lobby3d/DESIGN.md`) at `/rooms/lobby/?code=` instead of looking at the `RoomOverlay`: they vote by stepping on (or aiming and clicking at) the plate in front of a game's poster, and see results and the final there. **La Feria is played one game at a time, with no match length and no final** (pedido del programador): vote -> play the voted game -> everyone back to the fairground -> next vote, for as long as they stay (`totalRounds()` is `Infinity` in a 3D room, so no round is ever the last; the lobby has no "number of games"). The points accumulate on the **night board** (`NightBoard.ts`, a chalkboard south of the spawn, distinct from the tower's record board): who won the last game plus the running totals of every finished game, fed by `RoomHub.standings()`. **Nothing needs a host button**: with 2+ players connected the lobby counts down `LOBBY3D_AUTOSTART_SEC` (15 s, written as the room `deadline` so everyone sees it) and opens the vote by itself; each vote shows `LOBBY3D_POSTERS` (15) games **drawn at random from every room game** (`pickVoteOptions` -> `sampleGames`, so the posters rotate every vote and travel in `vote_options`: every client shows the same poster on the same board); the vote lasts `VOTE_SECONDS_3D` (30 s, compressed to 10 s once everyone voted, so they can still change it); when it ends the round starts **straight away, without a briefing** (`startRoundNow`); after each game the results show for `RESULTS_TO_VOTE_MS` and the next vote opens by itself. Each player sees their own vote on screen (`Hud.setMyVote`). **Reroll**: the stage in the middle of the square (the old LISTO stage) is a `REROLL_VOTE` vote; with more than half of the connected players on it the host draws 15 new posters (avoiding the current ones), wipes the votes and restarts the clock (`maybeReroll` / `rerollVote`). Stepping votes only when you **enter** a plate or the stage (`Hub.standingSpot`): whoever keeps standing there while the posters change does not re-vote (otherwise the reroll stage would loop). The night gets worse round by round (lights burn out, fog, red tint) and the final has a red moon. While waiting they can climb **La Torre**, a parkour whose room record holds the room's crown (kept by the game server per room code); every server-validated climb is also saved to a **global** all-rooms ranking in Supabase (`scores`, `game_id = "lobby3d-torre"`, read with `fetchTop(..., { direction: "lower" })` since the fairground has no `meta.ts`) and its Top 10 is painted on a fairground score board in the southeast of the square, clear of the poster arc (`RecordBoard.ts`). How it plugs in, in `src/shared/room/`: `hub.ts` (`HUB_ID`, `roomHubUrl`, `isLobby3d`, `LOBBY3D_POSTERS`, `REROLL_VOTE`, `sampleGames`, `votePool`); `RoomOverlay.ts` exports `RoomPresenter` (the phase-drawing methods `RoomMode` uses); `roomMode.ts` exports `initRoomHub(presenter)`, which runs the **same** `RoomModeController` with the fairground's presenter, so host / votes / ready / takeover / heartbeat logic is not duplicated. In a 3D room a game page only shows `playing`: any other phase sends it back to the fairground (reporting the partial first), and the fairground navigates to the game when it sees `playing`; `/rooms/`'s lobby and join flow redirect 3D rooms there. The fairground page survives several matches, so it clears its per-round latches when the room returns to the lobby (`resetHubMatch`). Avatars, the shared clock of the moving obstacles and the tower record travel over the game server's `/lobby` namespace (see "Game server"). Details: `src/lobby3d/CLAUDE.md`.

**Salas públicas / privadas.** `rooms.visibility` (`"public" | "private"`, its own column and not part of the `settings` jsonb, because the listing query filters on it) is picked when creating the room on the `/rooms/` home and is editable afterwards in the lobby's "Ajustes" panel (`setVisibility`). Public rooms are listed on the home by `buildBrowsePanel` (`fetchPublicRooms`, re-listed every `BROWSE_REFRESH_MS` = 8s): rooms that are `visibility='public'`, `status='lobby'`, have at least one registered player, and whose `last_active` is within `ROOM_STALE_MS`. Each row joins through the same `joinFlow` as a hand-typed code; a room at `MAX_ROOM_PLAYERS` renders as a disabled "Llena". Private rooms never appear — they're reachable only by code or link.

**Vida y muerte de una sala.** `rooms.last_active` is a heartbeat: every client *inside* a room touches it every `HEARTBEAT_MS` (15s) — from the lobby (`renderLobby`) and from the game pages (`RoomMode.boot`, skipped for spectators, since a spectator isn't "gente" and shouldn't keep a room alive). Rooms die three ways: (1) the lobby's "Salir de la sala" button calls `leaveRoom`, which drops the player's row, hands the host role to the oldest remaining player if the host left, and **deletes the room when it was the last player**; (2) `purgeStaleRooms()` runs whenever anyone opens `/rooms/` and deletes every room whose `last_active` is older than `ROOM_STALE_MS` (60s) — that covers closed tabs and dead browsers with no cron and no server; (3) `deleteRoom` directly. `ROOM_STALE_MS` is deliberately 4x `HEARTBEAT_MS` to tolerate sleeping tabs and slow round-trips. A client whose room vanished (`fetchRoomState` -> null) tears down and returns home with "La sala ya no existe." `RoomOverlay`'s final board is rendered once and the cached totals survive the reset (which empties the DB scores). Registered players can rejoin even a finished room, only brand-new players are rejected until it returns to the lobby. **Player cap:** a room holds at most `MAX_ROOM_PLAYERS` (8) registered players — `joinFlow` rejects a *new* player once `state.players.length` reaches the cap, but already-registered players always rejoin (the cap counts durable `room_players` rows, which is what bounds the overlay lists and the per-round refetch fan-out; there is no "leave" that frees a slot). **Spectators:** a *new* player can only be registered while the room is in the lobby. Once the match started, `joinRoom` returns `"spectator"` for an unregistered nick (it is **not** inserted into `room_players`, so it never stalls round-closing nor counts in scores) and the game page opens in spectator mode: `RoomMode` detects it (not in `state.players` while `status` is neither `lobby` nor `finished`, sets `this.spectator`), never plays/reports/votes/takes over (all those paths are guarded), follows the current game page and shows `RoomOverlay.showSpectator()` while the match runs, shows the read-only final board when it finishes, and bounces to `/rooms/` (to register) once the room returns to the lobby. Already-registered players still rejoin the live round as before. **Vote auto-compress:** once every *present* registered player has voted, the host adelanta the deadline to `VOTE_GRACE_MS` (3s) via `updateDeadline` instead of waiting the full `VOTE_SECONDS` — no point leaving the clock running when nobody is left to vote (absent players are not waited for). Votes close exactly at the deadline (no `CLOSE_LAG_MS` — there are no partial scores to collect), so the compressed 3s window is what everyone sees before navigating. Design doc: `docs/salas-plan.md`.

Architecture (Supabase, no server code):
- **Postgres is the source of truth** — tables `rooms`, `room_players`, `room_rounds`, `room_round_scores`, `room_votes` in `supabase/rooms.sql` (run it in the SQL Editor besides `schema.sql`). Durable state is what makes rejoin and page navigation work: every game is its own HTML entry, so navigating drops the Realtime channel and each page reconnects + refetches.
- **Realtime channel per room** (`room:<CODE>`) with presence (key = nickname) and a single broadcast event `sync` meaning "re-read the DB" (write -> ping -> refetch, plus a 5 s poll fallback). No `postgres_changes`.
- **Host-authoritative**: only the host writes phase transitions (start/close round, open vote, finish); players write only their own rows. Points are computed client-side by the pure functions in `points.ts`. If the host disappears, another player takes over **automatically** — see "Que un jugador se desconecte no puede trabar la sala" below. **One exception, in the DB:** the trigger `room_close_when_all_reported` closes the round (`playing` -> `results`) in the same write as the last registered player's score — see "Latencia de las salas" below.

**Latencia de las salas (medida, no adivinada).** Cada cambio de fase es "alguien escribe -> ping -> los demas releen", y cada paso cuesta una ida y vuelta a Postgres. Lo que hay hecho para achicarlo, de mayor a menor impacto:

- **La region del proyecto Supabase es `sa-east-1` (São Paulo)**, y tiene que seguir siendolo. El proyecto original estaba en `us-west-2` (Oregon): desde Buenos Aires cada consulta tardaba ~270 ms y una transicion entera ~1.2 s; en São Paulo una consulta tarda ~80 ms. Realtime (el ping) no depende de la region (~60 ms en las dos). Se migro el 2026-10-05 (proyecto nuevo + `supabase db dump` de roles / esquema / datos y carga con `psql`, porque Supabase no cambia la region de un proyecto existente). **No crear un proyecto nuevo en otra region**: es la mejora mas grande de toda la lista.
- **El ping lleva la fila de la sala.** Las mutaciones de host de `api.ts` devuelven la fila tal como quedo (`update().select()`, misma ida y vuelta) y `hostAction` la manda en el `sync`; los demas la aplican en el acto (`RoomMode.applyRoom`, y lo mismo en el lobby de `/rooms/`) y releen por detras para traer jugadores, puntajes y votos. Ahorra una relectura en las transiciones que mueven a la gente (briefing, arranque, votacion, lobby). **Resultados y el tablero final NO van por ese atajo**: se dibujan con los puntajes, que con la fila sola pueden estar incompletos, y el final ademas se calcula una vez y se cachea.
- **`rooms.updated_at`** la pone un trigger de la DB en cada update, y `isStaleRoom` (en `types.ts`) la compara: como el estado llega por dos caminos (fila del ping + relectura), una relectura que salio antes de una transicion y llega despues la deshacia en pantalla. Ademas, la relectura que empezo antes de aplicar una fila del ping se descarta (`roomPushes`) y se vuelve a leer. Con una DB sin migrar no hay `updated_at` y se acepta todo, como antes.
- **`room_state(code)`**: RPC que devuelve todo el estado de la sala en una llamada (antes eran 5 selects por relectura, por jugador, en cada ping) y en un snapshot consistente. `fetchRoomState` cae a los 5 selects si la funcion no existe (avisa una vez en la consola).
- **Cierre de ronda en la DB** (trigger `room_close_when_all_reported` sobre `room_round_scores`): cuando reporta el ultimo jugador registrado, la sala pasa a `results` en esa misma escritura, en vez de esperar a que el host relea, escriba el cierre y avise (dos idas y vueltas menos, y cierra aunque el host se haya ido). El host sigue cerrando por su cuenta los casos que la DB no puede ver (tope de tiempo vencido, o solo faltan desconectados: la presencia vive en Realtime). Si dos ultimos reportes concurrentes no se ven entre si, lo cierra el host como siempre.
- **El tick de `RoomMode` es de 250 ms** (era 500, y sumaba hasta medio segundo a cada vencimiento), y el de la votacion del lobby tambien.
- **`RoomChannel` se vigila** (status callback): relee en **cada** `SUBSCRIBED` — tambien el primero, porque la pagina lee la sala antes de que el canal termine de unirse y un ping mandado en esa ventana se perdia hasta el poll de 5 s —, republica la presencia al reunirse, relee apenas vuelve la red (`online`) y le pide al socket que reconecte sin esperar su backoff. El ping con el canal todavia uniendose va por `httpSend` (REST), que igual llega. Ver la regla 2 de "Canales efimeros" para lo que NO hay que hacer al caerse.
- **Un reporte final que falla se reintenta** (`pendingReport`, cada 2 s y apenas vuelve el canal). Antes el tick solo reintentaba al vencer el tope, asi que en un juego sin tope (la mayoria) un microcorte justo al morir dejaba la ronda esperando para siempre a un jugador conectado que ya habia terminado.

Medido con una sala real de dos navegadores (Playwright, dos contextos) contra la base de São Paulo: el invitado ve la cuenta 3/2/1 a ~240-280 ms del "Empezar" del host (~400 ms con el codigo anterior), los resultados aparecen ~75 ms despues del ultimo reporte, cortandole el websocket al invitado arranca a ~1.4 s (4.4 s antes), y con su primer reporte fallado a proposito la ronda cierra igual (antes no cerraba nunca). Un POST nuevo paga ademas el preflight CORS del navegador (~250 ms el primero en vez de ~80): eso no depende de nosotros.
- Same spoofable trust level as `scores` (anon key + open RLS policies) — accepted and documented in the SQL.

Files in `src/shared/room/`: `types.ts` (types + settings constants), `hub.ts` (La Feria, the 3D room: see "Sala 3D (La Feria)"), `api.ts` (CRUD, no-op without credentials), `channel.ts` (`RoomChannel`; besides presence and the `sync` ping it carries an ephemeral **`live`** broadcast — `broadcastLive(data)` / `onLive(cb)`, exposed on `RoomMode` — for cosmetic per-frame-ish state that must **not** touch the DB: a lost packet is simply lost. La Escalera uses it ~8 times a second to show each rival running on their own escalator, El Cohete only on events (bet / cash-out / boom) to make each rival jump off the shared rocket with a parachute, and Dalgona 4 times a second to draw every rival's cookie live — carving as one character per segment, needle, crack segment; it is never a source of truth for scores), `points.ts` (`rankRound` / `computeTotals`, pure), `RoomOverlay.ts` (self-contained fixed full-screen DOM overlay: waiting / results / voting / final + top strip; styled to match the landing — cream card, ink borders, pill buttons — with the palette hardcoded since it injects into each game page. The top strip (`setStrip(text, lights)`) shows the room code / round / clock plus a row of player lights — one dot per registered player, **green** alive, **red** dead/finished, **gray** disconnected; `roomMode.stripLights()` derives them each tick from `presentPlayers()` + the round's reported scores, own dot ringed), `roomMode.ts` (orchestrator + the per-game contract), `matchState.ts` (generic shared-board match state, see below), `roomRun.ts` (see "Sobrevivir un F5" below).

**Que un jugador se desconecte no puede trabar la sala.** La sala es host-autoritativa, asi que **el que se va importa muchisimo si era el host**: nadie mas escribe las transiciones de fase (cerrar la ronda, cerrar el briefing, cerrar la votacion) ni destraba los tableros compartidos, y la sala queda congelada para todos. Tres candados, y los tres hacen falta:

1. **Migracion de host automatica (`roomMode.maybeTakeOverHost`).** Si el host no aparece en `presentPlayers()` durante `HOST_ABSENT_MS` (20s) seguidos, otro jugador toma el control **solo**, sin que nadie apriete nada, en **cualquier** fase (incluida `playing`). Antes esto era un boton manual (`RoomOverlay.offerTakeover`, ya eliminado) y **no servia**: solo se ofrecia en fases "estables" — durante `playing` exigia haber reportado el puntaje — y ademas `offerTakeover` no dibuja nada con el overlay oculto, que es exactamente como esta la pantalla mientras se juega. O sea que en el caso mas comun (el host se va en plena ronda) el boton no llegaba a existir y la sala se moria ahi. El candidato es **deterministico**: el primero de `presentPlayers()` (orden `joined_at`) que no sea el host ausente, con un escalonado de `TAKEOVER_STAGGER_MS` (5s) por posicion — asi dos no escriben a la vez y, si el primero tiene la pestana en segundo plano (el navegador le estrangula los timers), sigue el segundo. Con la lista de presentes vacia (canal recien suscripto, o caido) **nadie** se autoproclama: la condicion pide estar uno mismo en la lista.
2. **El tablero compartido no lo crea solo el host (`CREATE_FALLBACK_MS`, en `matchState.ts`).** Los cinco juegos que crean una fila en `room_match_state` (Memoria, Conecta 4, Ta-Te-Ti, El Trile y la votacion de discos de Hanoi) la creaban **solo** el host: si el host se desconectaba antes de cargar la pagina de la ronda, todos se quedaban mirando "Preparando el tablero..." / "Esperando un rival..." hasta que la migracion de host apareciera. Ahora, pasados 6s sin fila, la crea cualquier jugador; el insert ya era idempotente por PK (gana el primero, el resto relee), asi que la carrera estaba contemplada de antes. En El Trile eso ademas obligo a agregar un reintento (`waitForRoomState`): su `syncRoomState` se disparaba **solo** con el broadcast "sync", que en ese caso no llegaba nunca.
3. **Al desconectado no se le espera el turno (`presentPlayers()` en el contrato de `RoomMode`).** En los juegos por turnos el jugador que se fue sigue en el orden de turnos (su fila de `room_players` es durable a proposito, para que pueda volver), asi que le tocaba jugar y frenaba a todos hasta que venciera la ventana AFK — 20-25s **por vuelta de turnos**, que con dos caidos deja el tablero practicamente parado (este es el sintoma que se reporto en Memoria). `RoomMode` expone ahora `presentPlayers()` (los registrados conectados, en el orden de `players()`, igual para todos los clientes) y cada juego por turnos usa una ventana corta cuando el de turno esta **desconectado**: `AFK_ABSENT_SKIP_MS` (3s) en Memoria, que ademas saltea de una a todos los ausentes seguidos en una sola escritura, y `AFK_ABSENT_MOVE_MS` (5s) en Conecta 4 / Ta-Te-Ti. Ojo con la lista vacia: si `presentPlayers()` no tiene a nadie (canal aun sin sincronizar) **no** se asume que se fueron todos, se cae a la ventana AFK de siempre.

Ademas, en Conecta 4 y Ta-Te-Ti el destrabe de turno dejo de ser exclusivo del host: **tambien lo hace el rival del jugador parado en su propio tablero** (nunca el propio turno, salvo el host). Eran los dos juegos donde un host caido congelaba duelos que no lo involucraban, porque los tableros ajenos los administra el host con instancias `passive` que se crean al arrancar la ronda — un host nuevo que toma el control a mitad de ronda no las tiene.

Lo que **no** cubre nada de esto: un jugador presente pero inactivo (pestana abierta y sin tocar nada) no es un desconectado — para eso esta `roomTimeLimitSec` y las ventanas AFK normales.

**Sobrevivir un F5 (`roomRun.ts`).** A reload during a round is not a fresh start: `RoomMode` still sees the round in `playing`, so it fires `onStart` again and a game that rebuilds its run from scratch resets its board, its move count and — worst of all — its clock. In a `direction: "lower"` game that is not just annoying, it is an exploit: the reloader's time is measured from the reload and beats everyone who played the whole round. `roomRun.ts` is the shared fix: `saveRoomRun` / `loadRoomRun` / `clearRoomRun` persist an arbitrary JSON snapshot in **`sessionStorage`** (survives F5, doesn't leak to another tab or session) under a key that includes the room code, the **round** and the game id, so the next round starts clean by itself. The clock is stored as `startedAt` (epoch ms), never as an accumulated total, and `elapsedSince(startedAt)` recomputes it against the wall clock — so reloading can't pause the timer either. A game opts in by (1) returning early from its `beginCountdown()` when a saved run restores (skipping the countdown and the board regeneration), (2) calling its `saveRun()` whenever a fact worth keeping is recorded (a move, a finished sub-round, a level cleared), and (3) `clearRoomRun` when the run ends.

**Never store a cursor you can derive.** Each wired game re-derives the "where was I" value from the durable data instead of snapshotting it: `sliding-puzzle` finds the empty cell by scanning the grid, `reaction-time` / `blind-time` compute the round to play as `completedRounds + 1` (a foul repeats a round without recording a result, so a separately-stored counter would drift and let a scored round be replayed). `circuit-breaker` is the exception that proves it: it must save the **next** level when it clears one, because the "NIVEL N" banner is a state where the level index no longer matches the level already written into `levelScores`.

`RoomMode` calls **`clearRoomRuns(code)`** whenever it sees the room in `lobby` or `finished`. This is not optional: `resetRoom` ("Volver a la sala") wipes the rounds and the rematch renumbers from round 1, so without the purge the key `code:1:game` would find the previous match's snapshot and resume a run from half an hour ago. As a second net, `loadRoomRun` also rejects any envelope older than `MAX_RUN_AGE_MS` (30 min).

**Reloading must never be free.** Where the run has a position (a level, a hole, a lap), the resume puts the player back at its start — which is what a crash / a fall / the grid already does — but the *cost already paid* is preserved: `circuit-breaker` keeps its clock and crashes, `mini-golf` keeps the strokes already taken on the hole in progress, `car-race` keeps the lap and rewinds `startTime` by the real time elapsed. Anything time-based stores an **epoch** (`startedAt` / `savedAt` / `startEpoch`), never an accumulated total, so the seconds spent reloading are charged to the player.

Wired in every `direction: "lower"` room game, which is where reloading would otherwise *improve* the reported score: `lights-out`, `sliding-puzzle` (Numerix), `tower-of-hanoi`, `circuit-breaker`, `reaction-time`, `blind-time`, `mini-golf`, `car-race` and `buscaminas` (which also saves the ending, so reloading after hitting a mine is not a second try). Games with `direction: "higher"` don't need it: reloading just throws away the score you had, which is a penalty, not an exploit.

**Shared-board games** (all players see and act on the same board, e.g. Memoria): durable per-round game state lives in `room_match_state` (one jsonb row per room+round+**board**, `supabase/rooms.sql`), accessed via `matchState.ts` (`fetchMatchState` / `createMatchState` / `updateMatchState` with an optimistic `version` column: writes carry the version they read; on conflict the caller refetches). The `board` column (a trailing `board = 0` param on each `matchState.ts` function) lets a single round hold **multiple simultaneous boards**: single-board games (Memoria, Topos) omit it and always use `0`; **Conecta 4 and Ta-Te-Ti use it to pair every player into 1v1 duels** (one board per pair, all played at the same time, and the odd one out plays a local AI board — see their `CLAUDE.md`). Every `matchState.ts` call from a multi-board game must pass its `boardNo` — omitting it on `updateMatchState` silently writes board 1's moves against board 0 and wedges the match. Same write -> ping -> refetch pattern as everything else — good enough for turn-based games (~200-400 ms per move), not for real-time ones. For these games `RoomMode` exposes extra context (`code`, `me`, `round()`, `players()` — ordered by `joined_at`, so every client derives the same pairing without storing it, `presentPlayers()` — los de `players()` que estan conectados ahora, para no esperarle el turno al que se fue, `isHost()`, `ping()`, `onSync()`, `deadline()` — the round end derived from the game's `roomTimeLimitSec`, or null when the game declares none; whack-a-mole uses it to run its own timer off its 120s limit); the host creates the initial board(s) and unblocks AFK turns (for Conecta 4 and Ta-Te-Ti it also drives every human board it isn't playing, via a `passive` match instance), the turn player writes moves (single atomic UPDATE resolving the whole attempt), and page reloads re-attach by refetching. `resetRoom` also wipes `room_match_state`.

Per-game wiring (the only game-side code, ~4 lines in each `Game.ts`, `Hud.ts` untouched):
- `private readonly room = initRoomMode("<id>", { getScore: () => this.score, onStart: () => this.beginCountdown() });` in the constructor. Returns `null` without `?room=` in the URL or without Supabase — zero impact outside room mode.
- In the game-over restart input path: `if (this.room) return;` (one run per round; the overlay covers the game's own game-over screen).
- In the game-over handler: `if (this.room) this.room.reportScore(score); else this.hud.showRanking(...)`. `RoomMode` records a **finished** room run in the global history / ranking by itself (timeout partials never count) — the game never calls `showRanking` in a room. See "Mensual, historial y salas" for `roomRanked`, `{ variant }` and `{ place, players }`.
- `getScore` is the live score for the timeout partial. Special cases: reaction-time reports the average of completed rounds; sliding-puzzle is fixed to 3x3 in room mode (`ROOM_VARIANTS`) and hides its size selector; memory-match swaps its solo time-attack for a shared turn-based board (see its `CLAUDE.md`) and scores "own pairs".
- `onStart` (optional) is fired **once** by `RoomMode` when the round becomes `playing`, so every player's run auto-starts together instead of each one pressing Enter — normally `() => this.beginCountdown()` (mini-frogger used to be the exception with no countdown and passed `() => this.start()`; it has the countdown now, so there is no exception left). Games that drive their own room start (car-race calls `beginCountdown()` in its `boot()`; rocket-arena is real-time) don't pass it.
- `onReportedWaiting` (optional) lets a game replace the generic "esperando a los demas" screen after it has reported its own score while the round is still `playing`. `RoomMode` calls it on each state apply; return `true` to have the waiting overlay hidden (the game shows its own view), `false`/absent for the usual waiting screen. **Conecta 4** and **Ta-Te-Ti** use it: with simultaneous 1v1 boards, finishing your duel switches you to spectate another still-running board of the round. **Cannon Dodge** uses it too: once sunk you keep watching the island (its seeded cannons keep firing locally) and the other pirates dodging, until the round ends.

Setup note: the rooms schema (including `room_match_state`) is `supabase/rooms.sql`; re-run it in the Supabase SQL Editor after pulling changes that touch it (statements are idempotent). If the `visibility` / `last_active` columns are missing, `api.ts` detects the `42703` (undefined_column) error, flips a module-level `legacySchema` flag through `markLegacySchema()` (which warns **once**, telling you to run the migration), and from then on skips the columns on insert and turns `fetchPublicRooms` / `touchRoom` / `purgeStaleRooms` / `setVisibility` into no-ops. Rooms stay creatable and playable; only public listing, auto-purge and kick need the migration. Do not "fix" a silent public-room list without first checking the console for that one warning.

Degradation matches the leaderboard: without credentials the landing button and `/rooms/` UI don't function and every game behaves exactly as before.

### Canales efimeros de alta frecuencia (ver a los otros jugadores en vivo)

Some room games stream each player's live position over their own **ephemeral broadcast channel** — no DB, one channel per room+round, separate from the `RoomChannel` so the high-frequency traffic doesn't mix with the room sync. Each game owns its copy (per the decoupling rule): `car-race`'s `RaceChannel`, `cannon-dodge`'s `DodgeChannel`, `templo-rodante`'s `TempleChannel`, `rocket-arena`'s `ArenaChannel`, `typing-race`'s `TypingChannel`, `monopoly-mundial`'s `MonopolyChannel`, `birome`'s `InkChannel`. Copy `DodgeChannel.ts` when you add another one — it, `templo-rodante`'s `TempleChannel`, `birome`'s `InkChannel` and `car-race`'s `RaceChannel` are the only ones that get the two rules below right.

**Antes de elegir la cadencia, preguntate si hace falta mandar POSICIONES.** `templo-rodante` es el caso testigo: en vez del snapshot de cada cuadro manda el **evento de pose** (`jump` / `duck` / `stand` / `dead`) y el receptor corre la misma parabola con las mismas constantes de su `Runner`, que es la misma clase que usa el jugador local. La animacion sale identica y el trafico baja de 10/s por jugador a ~3/s. Cuando el estado del rival se puede **derivar** de un evento discreto, mandarlo entero cuadro a cuadro es tirar presupuesto de canal a la basura. `birome` lleva la idea al extremo y es **el molde para un juego de sala que no se sienta con lag** (lo opuesto a Manchon): cada uno corre su partida local sobre un recorrido sembrado, la pendiente fija (+-45) hace que el trazo quede definido solo por los puntos donde el jugador apreto o solto, y la velocidad depende de la distancia y no del tiempo, asi que el receptor adelanta al rival sin sincronizar relojes. A los rivales se los dibuja 0.2 s en el pasado y la linea sale exacta (medido: 0 px de error hasta 250 + 150 ms de jitter). Ver su `CLAUDE.md`. Dos reglas que trae aparejadas: el keepalive **no** puede reenviar el evento que arranca una animacion (reenviar `jump` reiniciaria el salto del rival, por eso solo reafirma `stand`/`duck`/`dead`), y el receptor no puede dejar que un keepalive corte una animacion en curso (un `stand` que llega a mitad del salto se aplica al aterrizar).

**Antes que nada: ¿este juego va en un canal o en el game server?** Medir, no adivinar — el criterio es `jugadores x envios/s` con la sala llena (8), contra el tope de ~100 msg/s por canal:

| Juego | Trafico con 8 jugadores | Veredicto |
| --- | --- | --- |
| `car-race` | 8 x 10/s = **80/s** | **Migrado al server** (`/carrace`). Rozaba el tope: el socket moria y desaparecian todos. |
| `cannon-dodge` | 8 x 10/s = **80/s** | **Migrado al server** (`/cannondodge`, relay como `car-race`). Paso lo anunciado: con la sala llena los piratas desaparecian a mitad de la ronda (issue #164). Sin server cae a su `DodgeChannel`. |
| `paint-turf` | 8 x 25/s = **200/s** | **Nacio en el server**, no en un canal: a esa cadencia Supabase lo mata. Es menos de la mitad de lo que ya mueve PONG. |
| `derrumbe` | 8 x 20/s = **160/s** de subida (+ 20 snapshots/s de bajada por sala) | **Nacio en el server**: el piso es estado compartido y la cadencia tambien pasa el tope. |
| `rocket-arena` | 8 x 12.5/s = **100/s** | **Pasado de tope** (`NET_SEND_MS` 80). Deuda conocida; esta `hidden` igual. Si se revive, va al server. |
| `templo-rodante` | 8 x ~3/s = **24/s** | **No califica.** Manda eventos de pose, no posiciones: el rival se anima solo. |
| `birome` | 8 x ~3/s = **24/s** (techo 8 x 8.3/s = 67/s) | **No califica.** Manda los quiebres del trazo, no posiciones: la linea del rival se reconstruye exacta. |
| `dalgona` | 8 x 4/s = **32/s** (solo si cambio algo; sobre el canal de la sala) | **No califica.** Manda el tallado por niveles y el tramo roto, no la galleta: la grieta es determinista y cada pantalla la redibuja. |
| `patas-arriba` | 8 x ~2/s = **14/s** (pico ~28) | **No califica.** Manda los numeros de paso en que se dio vuelta la gravedad: cada pantalla repite la partida del rival con la misma simulacion determinista. |
| `hornero` | 8 x 20/s = **160/s** de subida (+ 20 snapshots/s de bajada por sala) | **Nacio en el server**: el barro y la comida son estado compartido. Sin server cae a un patio por jugador, con una foto de ~200 bytes a 4/s por el canal de la sala (32/s). |
| `casi-imposible` | 8 x 4/s = **32/s** (solo si cambio algo; sobre el canal de la sala) | **No califica.** Los rivales son calcos en el piso, solo cosmeticos: cada uno juega contra sus propias bolitas, asi que alcanza con una posicion suavizada. |
| `el-cohete` | 8 x ~0.5/s = **4/s** (eventos: apostó, cobró, explotó, vuelo nuevo, keepalive 2 s; sobre el canal de la sala) | **No califica.** El vuelo es determinista por semilla y cada cliente lo simula; solo viajan las decisiones de cada jugador. |
| `camaleon` | 8 x 15/s = **120/s** | **Nacio en el server**, que ademas de arbitrar las tandas decide que le llega a cada uno: al que busca no se le manda nada de los escondidos hasta que sale a buscar. |
| La Feria (`lobby3d`) | 8 x 15/s = **120/s** | **Nacio en el server** (`/lobby`, relay + reloj + record de la torre). No es un juego: es la sala 3D entre rondas. |
| `typing-race` | 8 x ~0.5/s = **4/s** | **No califica.** Emite al completar frase / morir / heartbeat de 2s. Lejisimos del tope. |
| `monopoly-mundial` | <1/s (solo el host, cada 3s) | **No califica.** Poco volumen; el payload es grande pero eso es otro limite (tamano, 256KB). |

O sea: el motivo para mudarse al server es **volumen**, no "estar en un canal". Los dos ultimos no ganan nada con el server — su exposicion real es el `subscribe()` pelado de la regla 2, que se arregla copiando `DodgeChannel`, no cambiando de transporte.

**1. Presupuesto de mensajes: Realtime tiene un tope y se pasa solo.** Supabase Realtime rate-limits broadcasts per channel (`max_events_per_second`, ~100 by default, a per-project setting). Do **not** assume the `realtime: { params: { eventsPerSecond: 40 } }` in `src/shared/supabase.ts` lifts it: the installed `realtime-js` doesn't even read that key (grep it in `node_modules`), and its comment about a 10 events/s client throttle is stale. The traffic in one of these channels is **`players x (1000 / NET_SEND_MS)`**, and a room holds up to `MAX_ROOM_PLAYERS` (8). So do the multiplication for 8 players before you pick a send rate: at 90 ms that is ~88 msg/s and the socket starts getting dropped mid-round; at 100 ms it is 80. **`NET_SEND_MS >= 100` (10/s) is the house limit** for a per-player broadcast **sobre Supabase**, and it's what `cannon-dodge` and `car-race`'s Supabase fallback use (`rocket-arena` sits at 80 ms, which is over budget for a full room — known debt, it's `hidden` anyway). El tope es del canal de Realtime, no del juego: sobre el game server no existe, y por eso `car-race` emite a 60 ms (`NET_SEND_SERVER_MS`) cuando el enlace es el server y a 100 ms cuando cae a Supabase. Two things buy headroom without lowering the rate: send **only when the snapshot changed**, dropping to a ~1 s keepalive while a player is still or dead (`NET_IDLE_MS` in `cannon-dodge`; note that a dead player who stays watching keeps emitting), and round the payload numbers so identical frames compare equal.

**2. `subscribe()` sin callback de estado es un bug.** A bare `channel.subscribe()` never tells you that the channel died (`CHANNEL_ERROR` / `TIMED_OUT` / `CLOSED`), and nothing re-subscribes it. The failure is silent and total: no snapshot ever arrives again, every remote goes stale and gets purged, and the player finishes the round alone thinking the others vanished. Worse, `RealtimeChannel.send()` on a channel that can't push **silently falls back to a REST POST per message**, so a game heartbeating at 10/s starts hammering the broadcast endpoint. So: pass the status callback, keep a `ready` flag, **gate `send()` on it**, and rebuild the channel with backoff when it drops (see `DodgeChannel.open` / `scheduleReopen`). Pair it with a generous `REMOTE_STALE_MS` (6 s, not 2.5) so a normal network hiccup freezes a rival in place instead of deleting him.

**Correccion a "rebuild the channel" (encontrada en `RoomChannel`, verificada leyendo realtime-js y cortando el websocket en una sala de prueba):** rearmar el canal ante `CHANNEL_ERROR` / `TIMED_OUT` es contraproducente. Cuando se cae el socket, realtime-js deja el canal en error y **lo vuelve a unir solo** al reconectar (el callback recibe otro `SUBSCRIBED`). Si en el medio se lo desarma, `removeChannel` con el socket caido tarda, y `supabase.channel(topic)` **devuelve el canal existente** mientras siga en la lista: el "canal nuevo" es el mismo objeto, `subscribe()` sobre el no hace nada, los `.on()` quedan duplicados y el `unsubscribe` pendiente termina cerrandolo. Lo correcto: en error / timeout solo bajar `ready`; al `SUBSCRIBED` siguiente volver a hacer `track()` de la presencia (vive en la conexion) y releer lo perdido; rearmar **solo** ante un `CLOSED` que no provoco uno mismo, y esperando a que el viejo salga de la lista. Ese es el patron de `src/shared/room/channel.ts`. `DodgeChannel` ya lo sigue (era la otra mitad de "desaparecen todos a mitad de la ronda" en Cannon Dodge, issue #164). `TempleChannel`, `InkChannel` y `RaceChannel` todavia rearman ante cualquier caida: tienen este problema latente y conviene migrarlos al patron de `RoomChannel` (no se toco ninguno: hay que probar cada juego).

Also: drive the heartbeat off `setInterval`, never off the `requestAnimationFrame` loop — browsers pause rAF in background tabs, so a still player would stop broadcasting and disappear for everyone else. `rocket-arena`, `typing-race` and `monopoly-mundial` still call `subscribe()` bare; they predate this and haven't been migrated (`car-race`'s `RaceChannel` was migrated: status callback + `ready`-gated `send()` + reopen with backoff, plus its heartbeat moved off the rAF loop onto a `setInterval` with an idle keepalive).

## Game server (tiempo real / autoritativo)

Servidor Node separado en `server/` (socket.io, deploy en Railway) para los
juegos de sala que necesitan un **arbitro autoritativo** que Supabase no puede
dar bien: tiempo real (PONG; rocket-arena a futuro) o validacion server-side no
spoofeable. **Complementa** la infra de salas de Supabase, no la reemplaza:
Supabase sigue siendo la fuente de verdad de lobby / marcador / rejoin; el server
solo maneja el **estado en-ronda en memoria** y **no toca la DB**. Plan de fondo:
`docs/server-realtime-plan.md`. **En uso: Bomba Palabra** (`word-bomb`, validacion
por turnos), **Cadena de Palabras** (`word-chain`, fork de Bomba con otra mecanica),
**PONG** (`pong`, fisica de tiempo real / PvP 1v1), **Basta** (`basta`, Tutti Frutti
por votacion, sin diccionario), **Impostor** (`impostor`, deduccion social: roles privados,
pistas por turno y votacion, sin diccionario), **Telefono Cortado** (`telefono-cortado`,
telefono descompuesto con dibujos: el server guarda las frases secretas y valida las
adivinanzas), **Manchon** (`paint-turf`, captura de territorio en tiempo real: el tablero es
estado compartido y lo arbitra el server), **Imitame** (`imitame`, clon de Mimic Party: arbitra
las fases y hace de relay de las tomas de voz), **Papa Caliente** (`hot-potato`, la mecha secreta
vive solo en el server, que ademas compensa la latencia de cada pase), **Derrumbe** (`derrumbe`,
TNT Run: el **piso** lo arbitra el server y el **movimiento** lo simula cada cliente, un hibrido
entre arbitro y relay), **Luz Roja, Luz Verde** (`luz-roja`, el server es duenio del semaforo y
del reloj; cada cliente juzga su propia eliminacion en rojo para no castigar la latencia),
**Pista Loca** (`pista-loca`, Block Party: el server arma el dibujo de
cada ronda y decide la musica, el color y el tiempo; cada cliente juzga su propia caida),
**Marea de Lava** (`marea-lava`, pared de plataformas con la lava subiendo: el server manda la
semilla de la torre y lleva el reloj de la lava), **Viborita** (`viborita`, clon de slither.io: el
server simula todo — movimiento, choques, turbo, bots — en una arena PUBLICA que se juega desde la
landing y en arenas de sala; es el unico juego del server que no es solo de sala), **La Cuerda** (`la-cuerda`, puente angosto con dos
cuerdas gigantes que aceleran: el server lleva el reloj del que sale el angulo de cada cuerda y
resuelve los empujones; cada cliente juzga su propio golpe), **Laser Show** (`laser-show`, escenario
redondo de programa de TV barrido por lasers: el server manda la semilla del show y el reloj, y
resuelve los empujones; cada cliente genera los lasers y juzga su propio toque), **Poolnight** (`poolnight`, pool de bar en equipos: el server es duenio de la mesa, las reglas, los turnos y los bots, y resuelve cada tiro de una vez con una funcion pura; el cliente solo evalua los tramos de movimiento), **Chori y Pan** (`chori-y-pan`, plataformero cooperativo por parejas: hibrido como Derrumbe — cada cliente simula su heroe y el server arbitra los mecanismos, las muertes y las llegadas de cada pareja; su modo local no usa el server), **Camaleon** (`camaleon`, escondidas con pintura: el server reparte los papeles de cada tanda, lleva el reloj, las bolitas, los encontrados y los puntos, y guarda y reenvia la pintura de cada uno; cada cliente simula su cuerpo y su punteria), **Neon Drift** (`car-race`, **relay** de
posiciones — no usa el server para arbitrar nada, ver abajo) **y Cannon Dodge** (`cannon-dodge`, el
mismo relay para los piratas de la isla). Ademas,
**Hornero** (`hornero`, todos en el mismo laberinto: el server es duenio del barro, la comida y los
bichos; cada cliente mueve su pajaro y juzga su propio choque; un jugador no usa el server) tambien
esta en el server, y **La Feria** (la sala 3D, `src/lobby3d/`) usa el namespace `/lobby` como relay de los
muñecos entre ronda y ronda, reloj compartido y guardian del record de su parkour
(`server/src/games/lobby.ts`).

**El server tambien sirve de relay, no solo de arbitro.** Neon Drift es el primer caso:
no necesita arbitro (cada cliente corre su propia carrera sobre un seed compartido), pero
el broadcast de Supabase le quedaba chico — topea ~100 mensajes/s por canal y una sala
llena lo rozaba (8 jugadores x 10/s = 80/s), con lo cual Realtime cerraba el socket y
**todos los rivales desaparecian de la pantalla**. Un relay en el server saca ese techo,
trae reconexion de socket.io de fabrica y permite subir la cadencia. Si otro juego de
canal efimero sufre lo mismo, este es el molde (`server/src/games/carrace.ts` es el sim
mas corto del server). Ojo: **es un motivo de volumen, no de "esta en un canal"** — ver
"Canales efimeros" abajo para cuales juegos califican y cuales no.

Estructura de `server/` (paquete propio, aislado del build de Vite, con su propio
`package.json` / `tsconfig.json` / `node_modules`, gitignoreado):
- `src/index.ts` — crea `io` + health check HTTP (`/health`, devuelve `{ ok: true }`,
  el tamano del diccionario y `clients` = sockets conectados ahora mismo, que es lo que
  usa el auto-update de la maquina self-hosted para no reiniciar con gente jugando; ver
  `docs/self-host.md`. **`clients` no cuenta la arena publica de Viborita**: es un mapa
  abierto que casi nunca queda vacio y con el el deploy no saldria nunca; esos
  jugadores reconectan solos tras el reinicio. El detalle viene aparte en `viborita`) + registra los namespaces de cada juego. Escucha en
  `PORT` (Railway lo inyecta), CORS a `ALLOWED_ORIGINS` (coma-separado; `*` en dev).
  El `/health` **manda sus propias cabeceras CORS** (echo del `Origin` si esta en
  `ALLOWED_ORIGINS`, `*` sin la lista): el `cors` del `Server` de socket.io solo cubre
  el handshake, no este handler HTTP, y la landing lo consulta desde el navegador
  (ver `src/shared/server-status.ts`). Si se le saca esa cabecera, el indicador de la
  landing pasa a decir "caido" con el server perfectamente vivo.
- `src/rooms.ts` — infra generica reutilizable: `GameRoom` (un socket.io room por
  `(namespace, code)`, mapeo nickname<->socket, broadcast) + `registerGame(io,
  namespace, joinEvent, parseJoin, makeSim)` que crea/descarta rooms y reenvia
  los eventos al `RoomSim` del juego (contrato `join` / `leave` / `message` /
  `dispose`). Para agregar otro juego server-side se implementa un `RoomSim` y se
  llama `registerGame` en su propio namespace. `join(nickname, roster, meta?)`
  recibe en `meta` el payload crudo del join, para el sim que necesite algo mas que
  nickname + roster (hoy solo Neon Drift, que lee la `round` de ahi); el que no lo
  usa declara `join(nickname, roster)` y listo.
- `src/protocol.ts` — tipos de mensajes (por juego: `wb:*` de Bomba Palabra,
  `wc:*` de Cadena de Palabras, `pg:*` de PONG, `bt:*` de Basta, `im:*` de Impostor,
  `tc:*` de Telefono Cortado, `cd:*` de Cannon Dodge, `pt:*` de Manchon, `mt:*` de Imitame, `hp:*` de Papa Caliente, `dr:*` de Derrumbe, `lr:*` de Luz Roja, Luz Verde, `pl:*` de Pista Loca, `ml:*` de Marea de Lava, `lc:*` de La Cuerda, `ls:*` de Laser Show, `bi:*` de Poolnight, `cp:*` de Chori y Pan, `cm:*` de Camaleon, `hr:*` de Hornero, `vb:*` de Viborita, `lb:*` de La Feria). **Se duplican en el cliente**
  (p.ej. `src/games/word-bomb/game/WordBombTransport.ts`,
  `src/games/word-chain/game/WordChainTransport.ts` y
  `src/games/pong/game/PongProtocol.ts`) por la regla de decoupling (no se
  comparte modulo entre `src/` y `server/`); si cambia el protocolo, tocar ambos
  lados.
- `src/dictionary.ts` — diccionario de espanol embebido
  (`an-array-of-spanish-words`, ~637k palabras) mas `src/extra-words.ts`,
  compartido por los dos juegos de palabras: normaliza (conserva la ñ, saca
  acentos) y precomputa **los fragmentos jugables** (`randomFragment`, para Bomba
  Palabra: subcadenas de 2-3 letras con >= 500 palabras) y **las letras iniciales
  sorteables** (`randomInitial` / `hasInitial`, para Cadena de Palabras: letras con
  >= 1000 palabras, o sea 22 — quedan afuera x, ñ e y). Vive solo en el server
  (validacion no spoofeable, sin peso en el bundle del front).
- `src/extra-words.ts` — array `EXTRA_WORDS` editable a mano: palabras que el
  diccionario base no trae (jerga, regionalismos). Se suman al set igual que el
  resto; requiere redeploy del server. Para agregar palabras se toca solo este
  archivo.
- `src/words-impostor.ts` — array `WORD_CATEGORIES`: banco de palabras secretas de Impostor,
  agrupadas por categoria (Comida, Animal, Lugar, ...). Palabras concretas y adivinables; la
  categoria es una pista deliberada, asi que las de una categoria se distinguen entre si.
  `pickWord(exclude)` sortea sin repetir en el partido. Vive solo en el server (no pesa en el
  bundle) y **no** usa el diccionario; requiere redeploy al editarlo.
- `src/places.ts` — array `PLACES`: paises, capitales, provincias argentinas y
  ciudades conocidas (~600). El corpus base es de lexico comun y aceptaba los
  toponimos que **por casualidad** son palabra comun (`chile` el aji, `lima` la
  fruta, `salta` y `quito` verbos, `argentina` adjetivo) y rechazaba el resto
  (`mexico`, `uruguay`, `madrid`), lo que en la mesa es indistinguible de un bug.
  Los nombres compuestos se **concatenan** al normalizar (`buenos aires` ->
  `buenosaires`), asi que se aciertan con o sin espacio. Nada de `ã` ni letras que
  la normalizacion borre (dejarian la palabra mutilada). Se ingiere junto con
  `EXTRA_WORDS`; requiere redeploy.
- `src/games/wordbomb.ts` — `WordBombSim`: turnos, mecha (deadline absoluto),
  vidas, palabras usadas, validacion y orden de eliminacion. Difunde `wb:state`
  en cada cambio; el cliente anima la mecha localmente entre snapshots. Ademas
  retransmite las **reacciones** (`wb:emote`): puro relay validado contra un
  allowlist de ids, con cooldown por jugador, que **no** viaja en `wb:state` (es
  efimera). Ver el `CLAUDE.md` de `word-bomb` para el detalle del flujo y el tuning.
- `src/games/wordchain.ts` — `WordChainSim`: **fork de Bomba Palabra** con otra
  mecanica. El reto es una **letra** y la palabra tiene que **empezar** con ella; su
  ultima letra es el reto del siguiente ("tronco" -> "o"). **Una sola vida**: el
  timeout elimina en el acto, y el que sigue hereda la misma letra (la cadena no
  avanzo). El reloj arranca en 12s y se acorta 200ms por eslabon, con piso de 5s.
  Las letras pobres se juegan igual (`fax` -> te toca la X); solo se sortea otra si
  la letra no tiene **ninguna** palabra detras. Difunde `wc:state`; mismas reacciones
  y tipeo que Bomba. Ver el `CLAUDE.md` de `word-chain`.
- `src/games/pong.ts` — `PongSim`: empareja la sala de a dos (un `Match` por par;
  el impar juega vs IA del server), corre la fisica de la pelota / colisiones /
  rampa / puntaje a ~60 fps y emite `pg:state` a cada jugador con su lado. La
  pelota queda congelada un `PREROLL_MS` (3s) para coincidir con el countdown del
  cliente. Las constantes de fisica estan duplicadas de `constants.ts` del juego.
  **Corre con paso FIJO** (`STEP_DT` + acumulador) y manda su reloj de simulacion en
  `pg:state.t`: ver "Interpolar sobre el reloj del server" abajo. Ver el `CLAUDE.md`
  de `pong` para el detalle.
- `src/games/basta.ts` — `BastaSim`: Basta / Tutti Frutti. Sortea una **letra** (de un
  set propio, **no** usa el diccionario), corre las fases (llenado -> alguien grita BASTA
  -> gracia -> votacion -> reveal) con `setTimeout` propio, guarda las respuestas de cada
  jugador (`bt:fill`) sin revelarlas en el llenado, recolecta los votos de rechazo
  (`bt:vote`: la hoja de tachados entera, mandada de una sola vez al confirmar, una por
  letra; tumba con mayoria de los demas) y computa el puntaje (unica 100 / repetida
  50 / vacia, tumbada o de una sola letra 0 — `MIN_ANSWER_LEN`, que ademas impide gritar
  BASTA con la letra suelta en las 7 celdas). La votacion **cierra apenas confirmaron todos los conectados**;
  su `VOTE_MS` (2 min) es solo un tope. Los votos crudos se difunden recien en el reveal (durante
  la votacion lo unico publico es el `voted` de cada jugador). Difunde `bt:state`; devuelve la hoja propia con `bt:you` al
  reconectar (F5 en el llenado). Un partido son 3 letras. Ver el `CLAUDE.md` de `basta`.
- `src/games/impostor.ts` — `ImpostorSim`: deduccion social. Sortea categoria + palabra
  (`words-impostor.ts`), reparte roles (2 impostores con 7+ jugadores, si no 1) y corre las fases
  (`reveal` -> `clues` por turnos -> `voting` -> `guess` condicional -> `result`) con `setTimeout`
  propio. El rol (palabra / impostor) viaja SOLO por el evento dirigido `im:you`, nunca en el
  broadcast `im:state` (no espiable); tambien se reenvia al reconectar (F5). Recolecta pistas
  (`im:clue`, rechazando con `im:reject` dirigido la pista repetida o la que canta la palabra),
  votos (`im:vote`) y la adivinanza del acusado (`im:guess`), y computa el puntaje por equipo
  (impostor gana 3, inocente 2, +1 al inocente que voto a un impostor). El impostor rota parejo
  entre los jugadores. Un partido son 3 rondas. Ver el `CLAUDE.md` de `impostor`.
- `src/games/telefonocortado.ts` — `TelefonoCortadoSim`: telefono descompuesto con dibujos.
  Corre las fases (`writing` -> `drawing` -> `guessing` -> `reveal`) con `setTimeout` propio,
  reparte las cadenas rotando los asientos (dibujas la frase del anterior, adivinas el dibujo
  del de dos atras, asi con 3+ jugadores nunca te toca lo tuyo) y **valida las adivinanzas
  server-side**: la frase a adivinar viaja SOLO por el evento dirigido `tc:you` (con la pista
  tipo ahorcado, letras ocultas como "_"), nunca en el broadcast `tc:state`, porque en el
  state se leeria desde las devtools. La adivinanza es **tolerante** (ignora articulos,
  acentos y espacios, y perdona errores de tipeo en proporcion al largo) y avisa si
  estuvo cerca. **Con 1-2 jugadores no hay fase de escritura**: las frases salen del banco
  del server, porque con dos el unico que podria adivinar una frase es el que la escribio.
  Las cadenas del reveal se difunden **de a una** (`tc:chain`): juntar 8 dibujos en un
  mensaje se acerca al `maxHttpBufferSize` de socket.io. Estado scopeado por **ronda**
  (`round` en el `tc:join`), igual que Neon Drift. Un partido es una vuelta completa. Ver
  el `CLAUDE.md` de `telefono-cortado`.
- `src/games/paintturf.ts` — `PaintTurfSim`: Manchon. Captura de territorio en
  tiempo real sobre una grilla de 35x23. Corre la simulacion con **paso fijo** a 50 Hz
  (acumulador + `STEP_DT`, y su `simTime` viaja en `pt:state.t`: ver "Interpolar
  sobre el reloj del server") y difunde cada **40 ms exactos de simTime**, con el
  chequeo del broadcast **adentro** del bucle de pasos: afuera, o contando
  despertares del timer, el espaciado sale irregular (medido: 60-80 ms) y ahi el
  buffer de interpolacion del cliente se queda seco y los rivales se ven a los
  tirones. El snapshot ademas **acusa el ultimo input** de cada jugador
  (`PtPlayerView.n`), que es lo que le permite al cliente reconciliar sin adivinar
  latencias (ver el `CLAUDE.md` del juego). Es autoritativo **porque la grilla
  es estado compartido**: si cada cliente simulara lo suyo, el orden de llegada de
  los mensajes decidiria quien se quedo con cada celda y cada pantalla tendria otro
  ganador. El cliente manda **input** (una direccion que el server normaliza), nunca
  su posicion — declararla, como hace la paleta de PONG, dejaria teletransportarse y
  pintar todo el tablero desde las devtools. La grilla entera viaja solo en el
  `pt:init` del join/reconexion (un caracter por celda); los snapshots llevan
  unicamente las celdas cambiadas. Estado scopeado por **ronda** (`round` en el
  `pt:join`), igual que Neon Drift. Ver el `CLAUDE.md` de `paint-turf`.
- `src/games/imitame.ts` — `ImitameSim`: Imitame (clon de Mimic Party). Sortea el sonido
  (solo el id: la definicion vive en el cliente), corre las fases (`intro` -> `listen` ->
  `ready` -> `record` -> `upload` -> `playback` por toma -> `wheel`) con `setTimeout`
  propio y es **relay de audio**: cada cliente sube su toma (mu-law crudo, binario por
  socket.io, tope 80 KB) con el puntaje que calculo el mismo, y al abrir la reproduccion
  el server reenvia todas las tomas a todos. Tambien sortea los audios de la
  biblioteca de la comunidad (tabla `imitame_clips` de Supabase, `supabase/imitame.sql`): el
  server no toca la DB, cada cliente le manda los ids en el `mt:join`. Reenvia ademas la
  senalizacion WebRTC del chat de voz del juego (`mt:rtc`). Decide la ruleta (bonus a la mitad de abajo de
  la tabla, sabotajes a la de arriba) y aplica su multiplicador. Ver el `CLAUDE.md` de
  `imitame`.
- `src/games/hotpotato.ts` — `HotPotatoSim`: Papa Caliente. Guarda la **mecha secreta** de
  cada papa (nunca viaja en `hp:state`), quien la tiene, la secuencia de flechas a marcar y
  las eliminaciones. La secuencia la resuelve el cliente sin red y solo viaja el pase
  terminado, con `at` = la hora del server que ese cliente veia al completarlo (offset de
  reloj como PONG, alimentado por `hp:pong`). El server lo toma acotado a
  `[llegada - LAG_COMP_MS, llegada]` y resuelve la explosion `LAG_COMP_MS` (250) despues de
  vencer la mecha, asi un pase que ya venia viajando todavia entra. Estado scopeado por
  **ronda**, igual que Neon Drift. Ver el `CLAUDE.md` de `hot-potato`.
- `src/games/derrumbe.ts` — `DerrumbeSim`: Derrumbe (TNT Run). **Hibrido a proposito**: el
  **piso** (4 capas de 25x25 recortadas en circulo) es autoritativo — cada cliente declara
  sus pasos (`dr:step`), el server programa la caida de cada bloque a `FALL_DELAY_MS`, los
  difunde en el snapshot (`f`) y una vez por segundo manda el tablero entero en hex
  (`doom`) para curar desacuerdos — pero el **movimiento** lo simula cada cliente y el
  server solo lo reenvia a 20 Hz (`dr:snap.p`), como Neon Drift. Reconciliar la fisica
  vertical de un plataformero 3D contra ~150 ms se siente pastoso, y la mecha del bloque
  ya absorbe la latencia. Valida lo que arruinaria la partida ajena: un paso tiene que caer
  a `STEP_TOLERANCE` de la ultima posicion declarada. Tambien decide el orden de
  eliminacion (`dr:dead`), la vuelta de honor del ultimo en pie (`LAP_MS`), el deterioro
  del piso a partir de los 40 s y el tope de 120 s. Al desconectarse, le prende la mecha
  a lo que el jugador tiene bajo los pies (recargar no es un escudo). Ver el `CLAUDE.md` de
  `derrumbe`.
- `src/games/luzroja.ts` — `LuzRojaSim`: Luz Roja, Luz Verde (la cancha de Squid Game). Duenio
  del **semaforo**: sortea cada verde entre tres perfiles de ritmo (rapido / medio / lento) y cada
  rojo, a veces manda un **amague** (`lr:tease`, solo animacion) y corta a los 45 s. La duracion
  del verde viaja en el estado y el cliente reparte la cancion en ella: el ritmo de la cancion ES
  el aviso. **Quien juzga moverse en rojo es cada cliente**, contando su margen desde que VE el
  rojo: juzgarlo en el server castigaria al que tiene peor conexion. El server si valida la
  llegada (`lr:fin` solo vale si la ultima posicion ya cruzo la linea), reenvia las posiciones a
  20 Hz y elimina al que no cruzo a tiempo. Ver el `CLAUDE.md` de `luz-roja`.
- `src/games/pistaloca.ts` — `PistaLocaSim`: Pista Loca (Block Party). Cada ronda son cuatro
  pasos: `dance` (suena la musica), `choose` (se pide un color con su tiempo, que se achica de
  5 s a 1.3 s), `drop` (cae todo lo que no es de ese color) y `reset` (la pista se rearma con otro
  dibujo). El server **arma el dibujo** (manchas, franjas, anillos o mosaico, cada vez con mas
  colores) y lo manda como string de 576 digitos; elige un color que este en al menos el 3% de
  la pista. **La caida la juzga cada cliente**: arranca su cuenta con el `choose` y hace caer su
  pista con el `drop`, que le llegan con la misma latencia. Puntaje: rondas completas aguantadas;
  termina cuando queda uno (con 2+ largando), se caen todos o se llega a 20 rondas. Tambien
  resuelve el **empujon** (`pl:push`): con enfriamiento propio, mide quien esta cerca y adelante
  del que empuja y le manda a cada uno, dirigido, el impulso (`pl:shove`); el vuelo lo simula el
  empujado. Ver el `CLAUDE.md` de `pista-loca`.
- `src/games/marealava.ts` — `MareaLavaSim`: Marea de Lava. Manda la **semilla** de la torre
  (cada cliente la genera identica, sin mandar ni una plataforma) y el `elapsed`; la altura de
  la lava es una funcion del tiempo (`lavaY`) duplicada en el cliente. Lleva el resultado de
  cada uno (quemado / cima, y la mejor altura), valida la cima contra la ultima posicion y, como
  red, elimina a quien quede 2 m por debajo de la lava (asi un desconectado cae solo, sin
  timers). Tope de 120 s. Ver el `CLAUDE.md` de `marea-lava`.
- `src/games/lacuerda.ts` — `LaCuerdaSim`: La Cuerda, **Marea de Lava con dos cuerdas en el lugar
  de la lava, mas el empujon de Pista Loca**. El puente es fijo (no hay semilla); el server lleva
  el reloj y el angulo de cada cuerda es una funcion del tiempo (`ropeAngle`) duplicada en el
  cliente. Lleva el resultado de cada uno (afuera / meta, y el mejor avance), valida la meta
  contra la ultima posicion y, como red, elimina al que declara haber caido al vacio y les pasa
  las cuerdas a los **desconectados** con su ultima posicion. Resuelve el **empujon** (`lc:push`)
  como Pista Loca, pero mas suave y solo sobre el puente: le manda a cada empujado, dirigido, el
  impulso (`lc:shove`) y el vuelo lo simula el empujado. Tope de 90 s: el que no cruzo queda
  afuera. Ver el `CLAUDE.md` de `la-cuerda`.
- `src/games/lasershow.ts` — `LaserShowSim`: Laser Show. Manda la **semilla** del show y el
  `elapsed` (negativo en la cuenta regresiva) y nada mas: los lasers (barridas, paredes y lluvia
  de rayos) son funciones del tiempo que **genera cada cliente** con la semilla (`buildShow`), asi
  que el server ni siquiera los conoce. Lleva el orden de eliminacion (`ls:dead`, que declara
  cada cliente), reenvia las posiciones a 20 Hz, resuelve el **empujon**
  de Pista Loca (`ls:push` -> `ls:shove` / `ls:pushfx`) y saca al desconectado a los 10 s. Cuando
  queda uno solo (con 2+ largando), le da una **vuelta de honor** de 5 s antes de cortar, asi el
  ultimo siempre suma mas segundos que el segundo. Tope de 150 s. Ver el `CLAUDE.md` de
  `laser-show`.
- `src/games/pool-bot-thinker.ts` + `pool-bot-worker.ts` — el bot de Poolnight piensa en un **worker thread** (uno solo, compartido por todas las salas). Node corre todas las salas en un hilo, y el bot "parejo" simula decenas de tiros por decision: en la netbook eso frenaba a la vez la fisica de PONG, Manchon y el resto (medido en una PC de escritorio: el peor bloqueo del hilo principal bajo de 35 ms a la resolucion del timer). Si el worker no arranca, se cae o no contesta en 2 s, el bot piensa en el hilo principal como antes. En dev (tsx) el worker carga el `.ts`; compilado, el `.js`.
- `src/games/pool.ts`, `pool-match.ts`, `pool-physics.ts`, `pool-bot.ts`, `pool-rack.ts` — Poolnight (namespace `/poolnight`, prefijo `bi:`). Cinco archivos con una responsabilidad cada uno: **`pool-physics.ts`** es `simulateShot`, una funcion **pura** (mismo estado + mismo tiro = mismo resultado) que resuelve un tiro entero de una vez, no en tiempo real: paso fijo con tiempo de impacto analitico y rozamiento en dos fases (desliza, despues rueda); **`pool-match.ts`** (`PoolMatch`) es el motor de reglas, tambien puro (la hora entra como parametro); **`pool-bot.ts`** elige tiros con bola fantasma y simulacion de variantes con error; **`pool-rack.ts`** arma el triangulo; **`pool.ts`** (`PoolSim`) es solo la capa de red: sockets, un tick de 100 ms para los relojes y los bots, y el armado de los mensajes. Un tiro viaja en UN mensaje (`bi:play`) con los **tramos** de movimiento de cada bola, que el cliente evalua analiticamente sin repetir la logica de colision. El formato se elige por la cantidad de humanos (1v1 / 2v2 / 4v4) y los lugares vacios los ocupan bots. Estado scopeado por **ronda**. Ver el `CLAUDE.md` de `poolnight`.
- `src/games/choripan.ts` — `ChoriPanSim`: Chori y Pan (namespace `/choripan`, prefijo `cp:`).
  **Hibrido como Derrumbe**: no conoce la geometria de los niveles (solo la lista de ids,
  `LEVEL_IDS`, duplicada del cliente). Arma las parejas con una mezcla sembrada por
  `code:round` (con un solo jugador, ese maneja los dos heroes; con cantidad impar, el que
  sobra **apuesta** a una pareja durante 12 s, la mira en vivo y se lleva su puntaje), sortea
  3 niveles que **rotan por codigo de sala** (`usedByCode`, afuera del sim como el record de
  La Feria) y por pareja lleva la union de los canales pisados y las palancas (`cp:mech`),
  reinicia la sala cuando muere cualquiera (`cp:die` -> `cp:reset`, con antirrebote) y la
  pasa cuando los dos estan en su puerta (`cp:door` -> `cp:level`). Las posiciones solo se
  reenvian (`cp:pos` -> `cp:peer`) al companero y a los que apostaron por esa pareja. Estado
  scopeado por **ronda**. Tope de 300 s. Ver el `CLAUDE.md` de `chori-y-pan`.
- `src/games/camaleon.ts` — `CamaleonSim`: Camaleon (namespace `/camaleon`, prefijo `cm:`).
  **Hibrido como Derrumbe**: arma las tandas para que cada uno busque una vez (`planTurns`),
  sortea un mapa distinto por tanda (solo conoce los ids, `MAP_IDS`), corre las fases
  (`waiting` -> `intro` -> `paint` -> `lock` -> `hunt` -> `reveal`) con su propio reloj, cuenta
  las bolitas y calcula los puntos. El movimiento lo simula cada cliente y el tiro lo calcula el
  que dispara, contra los triangulos de su pantalla; el server valida rol, fase, enfriamiento,
  bolitas y que las posiciones cierren. **Lo que un jugador no tiene que ver no se le manda**
  (`canSee`): el que busca no recibe ni posiciones ni pinturas hasta que arranca la busqueda. La
  pintura es binario opaco (`cm:paint`, ~0.5 KB): se guarda la ultima de cada uno, se reenvia sin
  abrirla y se le devuelve al que recarga. Estado scopeado por **partida** ademas de por ronda,
  porque la revancha vuelve a ser la ronda 1: el server le pone un numero (`match`) y cada pestana
  manda el de la suya al entrar (`isNew`). Todo el tuning esta en `CAMALEON_CONFIG`, que las pruebas
  pisan para correr una partida entera en segundos. Ver el `CLAUDE.md` de `camaleon`.
- `src/games/viborita.ts`, `viborita-arena.ts`, `viborita-config.ts`, `viborita-grid.ts`, `viborita-bot.ts` —
  Viborita (namespace `/viborita`, prefijo `vb:`). **No usa `registerGame`**: la arena publica no tiene codigo
  ni roster, es un mapa abierto que al llenarse (`maxSocketsPerArena`) abre otro; las de sala van
  por `CODIGO:ronda`. `viborita-config.ts` es **toda** la configuracion y viaja al cliente en el
  `vb:init`, asi que el front no duplica constantes de juego. Paso fijo de 40 Hz con snapshot en
  cada paso, un snapshot por cliente con culling por viewport, spatial hash para colisiones,
  prediccion con acuse de input como Manchon, rate limit por conexion (`Guard`) y bots con Utility
  AI. Es el unico juego del server con **compensacion de lag**: cada input dice que instante del
  server estaba dibujando el cliente y el choque de esa cabeza se juzga contra los cuerpos
  ajenos rebobinados a ese instante (tope de 300 ms), asi nadie muere por algo que en su
  pantalla no toco. Snapshots a 40 Hz y en **binario cuantizado** (`viborita-codec.ts`, duplicado
  en el cliente: una cabeza son 17 bytes en vez de ~45 en JSON), con interpolacion **adaptativa
  al jitter** medido en el cliente. Los snapshots llevan solo las CABEZAS: cada cliente arma los
  cuerpos con la estela de cabezas, y el cuerpo entero viaja solo cuando una viborita entra a su
  vista. Chequeos: `npm run check:viborita` y `npm run check:viborita-net`. Ver el `CLAUDE.md` de
  `viborita` (reemplazo a Agar, el clon de agar.io, antes de mergearse).
- `src/games/cannondodge.ts` — `CannonDodgeSim`: **relay puro** como el de Neon Drift, para
  los piratas de Cannon Dodge (`cd:pos`, con el nickname estampado por el server y un tope
  anti-inundacion de 30 ms por jugador). Recuerda la ultima posicion de cada pirata de la
  ronda y se la manda al que entra o reconecta, asi los quietos y los hundidos (que solo
  mandan un keepalive por segundo) aparecen en el acto. Estado scopeado por **ronda**. Ver
  el `CLAUDE.md` de `cannon-dodge`.
- `src/games/carrace.ts` — `CarRaceSim`: **relay puro**, el sim mas corto del server y el
  unico que no simula nada. Reenvia el snapshot de posicion de cada auto (`cr:pos`) al
  resto de la sala y estampa el nickname del socket emisor (asi nadie mueve el auto ajeno,
  cosa que el broadcast de Supabase no podia). Lo unico que recuerda es la **votacion de
  circuito de la ronda**: el `cr:map` ya anunciado se le reenvia a quien se conecte despues,
  que arregla el gotcha viejo del que entraba tarde y caia al circuito por seed en vez del
  votado. El estado esta scopeado por **ronda** (`round` viene en el `cr:join`): entre
  rondas los clientes navegan de una pagina a la otra y no todos a la vez, asi que el
  `GameRoom` puede sobrevivir con los votos de la ronda anterior adentro. Ver el `CLAUDE.md`
  de `car-race`.
- `src/games/hornero.ts` + `src/games/hornero/` — `HorneroSim`: Hornero (namespace `/hornero`, prefijo `hr:`). Corre la
  misma clase `World` que el cliente en modo `server`; `hornero/` es una **copia literal** de
  `src/games/hornero/game/{constants,levels,World}.ts` que se regenera con
  `sh server/scripts/sync-hornero.sh` (no editarla a mano). Paso fijo de 60 Hz y snapshot cada 3
  pasos. Ver el `CLAUDE.md` de `hornero`.
- `src/games/lobby.ts` — `LobbySim`: La Feria (la sala 3D, no es un juego). **Relay**
  como Neon Drift: reenvia `lb:pos` de cada muñeco estampando el nickname (con tope de
  ~28/s por jugador), recuerda la ultima posicion y el accesorio de cada uno para el que
  llega (`lb:init`), avisa entradas y salidas (`lb:hi` / `lb:bye`) y retransmite
  reacciones (`lb:emote`, con cooldown). Ademas contesta `lb:ping` con su hora (el reloj
  compartido de los obstaculos de La Torre) y guarda el **record de la torre** por codigo
  de sala (`lb:top` -> `lb:summit` / `lb:crown`) en un `Map` afuera del sim, porque el
  GameRoom se vacia cada vez que todos se van a jugar una ronda. Valida lo imposible
  (`MIN_CLIMB_MS`, `TOP_MIN_Y`, duplicados del cliente). No toca la DB. Ver
  `src/lobby3d/CLAUDE.md`.

### Interpolar sobre el reloj del server (no sobre la hora de llegada)

Regla para cualquier juego **de tiempo real arbitrado por el server** (hoy PONG y
Manchon; aplica al que venga, p.ej. rocket-arena si se retoma). Si el cliente dibuja entidades
interpolando snapshots, **el snapshot tiene que traer el reloj de la simulacion del
server** y la interpolacion tiene que correr sobre esa linea de tiempo, nunca sobre la
hora de llegada del paquete. Dos mitades, las dos obligatorias:

1. **Server: paso fijo + timestamp.** Nada de integrar la fisica con el tiempo real
   medido entre despertares del `setInterval`: el timer de Node no es preciso (en
   Windows la resolucion es de ~15.6 ms, asi que un `setInterval(16)` cae a 15.6 /
   31.2 ms de forma despareja) y ese jitter entra directo en la velocidad de las
   entidades. Acumulador + pasos de `STEP_DT` exactos, un reloj `simTime` que avanza
   en escalones, y ese `simTime` viaja en el snapshot (`pg:state.t` en PONG).
   **El broadcast tambien se paga con esa moneda**: la decision de emitir va
   **adentro** del bucle de pasos y se mide en `simTime`, con una cadencia que sea
   multiplo exacto del paso. Emitir "uno de cada N despertares" — o incluso medir
   `simTime` pero chequear afuera del bucle — deja el espaciado a merced del timer;
   medido en Manchon daba 60-80 ms cuando el cliente esperaba ~50, y con eso el
   buffer de interpolacion se queda seco y los rivales se congelan y saltan.
2. **Cliente: offset de reloj.** Fechar cada snapshot con `t + clockOffset`, donde
   `clockOffset` se estima con el **minimo** de `(llegada - t)` visto (la muestra que
   menos jitter comio), corregido lento hacia arriba por la deriva entre relojes.
   Descartar los que llegan fuera de orden. Y dejar **al menos dos espaciados de
   snapshot** de margen en el retraso de interpolacion: con uno solo, cualquier hipo
   de red seca el buffer.

3. **Cliente: reconciliar con acuse de input, nunca con un lerp.** Vale para todo
   juego donde el cliente predice su propia entidad. La correccion que parece obvia
   —interpolar la posicion propia hacia la del ultimo snapshot— es un elastico:
   el snapshot dice donde estabas hace media vuelta de red, asi que tira
   permanentemente hacia atras y cada cambio de direccion arrastra la trayectoria
   vieja. Medido en Manchon: al girar, el pincel recorria el **47%** de lo que
   deberia. Comparar contra "donde estaba yo cuando el server capturo" tampoco sirve
   (el desfase pasa a ser ida MAS vuelta, y se vuelve a medir igual en cada
   snapshot). Lo que funciona es que **cada input lleve un numero y el snapshot
   devuelva el ultimo aplicado**: el cliente parte de la posicion autoritativa y
   vuelve a aplicar los inputs posteriores con la misma fisica. Moviendose derecho no
   queda correccion, y solo se corrige lo que el cliente no predijo. Medido despues:
   99-103%. **Y las dos cuentas tienen que medir el tiempo igual**, o el pincel
   tiembla unos px en cada snapshot: el snapshot tiene que decir tambien cuanto del
   input acusado ya aplico el server (`a`), el server tiene que aplicar cada input
   con la misma duracion que tuvo en el cliente (un buffer de jitter que lo agenda
   por el reloj del cliente, no a la hora de llegada) y el cliente tiene que predecir
   con el vector enviado y el reloj del cuadro. Ver "El pincel propio tiembla" en el
   `CLAUDE.md` de `paint-turf` (medido: de 33-61 a 1-6 px/s de desvio).

Fechar el buffer con `performance.now()` de la llegada — como hacia PONG antes — mete
el jitter de entrega en la interpolacion: dos snapshots que llegan pegados describen un
tick entero de movimiento en un `span` de 2 ms, asi que la pelota se dibuja pegando un
salto y despues frenando. **Se ve como lag y no lo es**: mover el server a localhost no
lo arregla, solo lo arregla la linea de tiempo. Beneficio de yapa: el retraso de
interpolacion (`BALL_INTERP_DELAY`) deja de tener que cubrir la latencia (la absorbe el
offset) y solo cubre el espaciado de snapshots + jitter, asi que se puede bajar.

Ojo: esto **no** aplica a los juegos de canal efimero (car-race, cannon-dodge,
typing-race, monopoly-mundial, rocket-arena entre pares), que no tienen simulacion
autoritativa y suavizan a los rivales con un ease exponencial hacia el ultimo snapshot
(`x += (tx - x) * k`). Ese modelo es un filtro, no una interpolacion temporal: el jitter
de llegada no lo deforma, solo lo atrasa un poco. No hay nada que portar ahi.

Cliente: env `VITE_GAME_SERVER_URL` (documentada en `.env.example`). El juego
carga `socket.io-client` con **import dinamico** (no pesa en los juegos que no lo
usan). **Degradacion:** depende del juego. PONG degrada con gracia: sin
`VITE_GAME_SERVER_URL` la sala cae a un partido local vs IA por jugador (y solo
sigue siendo 1 jugador en la landing). Neon Drift tambien: sin server el enlace de sala
cae al broadcast de Supabase de siempre (`RaceChannel`), con su tope de mensajes y su
cadencia mas baja, pero la carrera es identica. Cannon Dodge igual, con su `DodgeChannel`. Bomba Palabra, Cadena de Palabras, Basta,
Impostor, Telefono Cortado, Manchon, Imitame, Papa Caliente, Derrumbe, Luz Roja, Pista Loca, Marea de Lava, La Cuerda, Laser Show, Poolnight, Camaleon y Viborita **no** pueden: existen por el server (en Bomba/Cadena porque el
diccionario vive ahi; en Basta e Impostor porque el server arbitra las fases, los votos y el
puntaje —y en Impostor tambien reparte los roles privados; en Telefono Cortado porque es el
unico que conoce las frases secretas y valida las adivinanzas; en Manchon porque el
tablero es estado compartido y sin arbitro cada pantalla tendria otro ganador; en Imitame porque
el server corre las fases y reparte las tomas de audio; en Papa Caliente porque la mecha tiene que
ser secreta y solo el server puede guardarla; en Derrumbe por lo mismo que en Manchon, con el piso; en Luz Roja porque el semaforo tiene que ser
el mismo para todos y solo el server lo puede sortear; en Pista Loca porque el dibujo, el color
y el ritmo tienen que ser los mismos para todos; en Marea de Lava porque la torre y la lava
tienen que ser las mismas para todos; en La Cuerda porque el reloj de las cuerdas tiene que ser el
mismo para todos; en Laser Show porque la semilla y el reloj del show tienen que ser los mismos
para todos; en Poolnight porque la mesa y las reglas tienen que ser las mismas para todos y los bots viven ahi; en Camaleon porque el
server reparte los papeles y el que busca no puede enterarse antes de tiempo de donde estan; en Viborita porque
el server simula la arena entera, tambien la publica de la landing), asi
que sin `VITE_GAME_SERVER_URL` muestran "no disponible" (excepcion deliberada y documentada a la
regla de degradacion del repo). Chori y Pan queda en el medio: su modo local (dos en la misma compu)
no toca el server y anda siempre; su sala si lo necesita, porque los mecanismos de cada pareja los
arbitra el server, y sin el muestra "no disponible".

**Elegir transporte se hace por CONFIGURACION, nunca en runtime.** Neon Drift y Cannon Dodge
son los que tienen dos enlaces posibles, y deciden mirando `isGameServerConfigured()`. La tentacion
es caer al otro transporte cuando la conexion falla (como hace PONG con su IA local), pero
aca seria un bug mudo: la env es la misma para todos los clientes del deploy, asi que si
uno solo cae a Supabase mientras el resto sigue en el server, la sala queda partida en dos
grupos que corren la misma carrera **sin verse**. Con el server configurado pero caido no
se ven los rivales y la carrera sigue igual (la votacion cae al `tallyWinner` determinista,
que da el mismo circuito en todos los clientes). Es el mismo riesgo de desacuerdo que ya
esta documentado para el par de URLs principal/respaldo.

**URL del server, respaldo y estado (`src/shared/server-status.ts`).** Modulo unico que
resuelve **a que server conectarse** y **si esta vivo**. Hay dos URLs: la principal
(`VITE_GAME_SERVER_URL`) y una de respaldo opcional (`VITE_GAME_SERVER_FALLBACK_URL`,
pensada para el par dominio propio / URL cruda de Railway). Se prueban **en orden**
contra el `/health` y gana la primera que contesta.

- `isGameServerConfigured()` — si hay al menos una URL. Es lo que usan los juegos para
  el cartel de "no disponible" (antes cada uno leia la env en su `constants.ts`), y lo que
  usa Neon Drift para elegir enlace de sala (server vs Supabase).
- `resolveGameServerUrl()` — la URL a la que conectarse, con caida al respaldo. **La
  llaman los veintidos juegos server-side** en su `connect()` (`word-bomb`, `word-chain`,
  `basta`, `impostor`, `telefono-cortado`, `pong`, `car-race`, `cannon-dodge`, `paint-turf`, `imitame`,
  `hot-potato`, `derrumbe`, `luz-roja`, `pista-loca`, `marea-lava`, `la-cuerda`, `laser-show`, `poolnight`, `chori-y-pan`, `hornero`, `camaleon`, `viborita`), que por eso es `async` y
  tiene un flag `connecting`
  contra la doble conexion en la ventana del `await`. Si el resolver viviera solo en la
  landing el respaldo seria decorativo: el chip diria "en linea" y los juegos seguirian
  pegandole al server muerto. **Con una sola URL configurada no chequea nada** (devuelve
  esa y que el socket falle como siempre): el health check extra solo se paga cuando hay
  respaldo. El resultado se cachea en `sessionStorage` (`mg:game-server-url`) para que un
  jugador no salte de server a mitad de partido.
- `checkGameServer()` — `{ status, url, pingMs, fallback }` para la UI. Cualquier falla
  (red, CORS, timeout de 8s) es `"offline"`: para el jugador es lo mismo. El timeout es
  generoso a proposito porque Railway duerme los servicios free y el primer request lo
  despierta.

**El `pingMs` descarta la primera medicion (`PING_SAMPLES`).** El primer fetch de la
pagina paga DNS + TCP + handshake TLS y da como el doble de lo real (medido contra
game.juegachos.com: 114 ms el primero, ~73 ms con la conexion abierta; el chip llegaba a
mostrar 183 ms). Ese numero no es la latencia del server sino la de **abrir la conexion**,
que es justo lo que el jugador no paga: el socket del juego se abre una vez y queda
abierto. Asi que la primera respuesta es calentamiento y se reportan las siguientes,
quedandose con el **minimo** (la muestra que menos jitter y menos slow-start de TCP comio,
o sea la latencia de la red y no la del navegador). Son 3 requests por chequeo, cada 60s.
**Las mediciones son solo para la pastilla**: `resolveGameServerUrl` (el camino de los
juegos) usa `firstLive()`, que solo busca cual contesta — no hay que encarecer el connect
de una ronda para pintar un numero.

**Las URLs se normalizan (`normalize`)**: se les completa el esquema si falta
(`game.juegachos.com` -> `https://game.juegachos.com`). Sin eso un host pelado en la env
se toma como URL **relativa** y el fetch termina en `<origen>/game.juegachos.com/health`,
o sea el server se ve caido estando vivo. No romper esto "simplificando" el trim.

**UI**: `src/main.ts` monta una pastilla en la barra de navegacion, a la izquierda del
campo del nombre (`.topbar__server`): punto verde "Servidor" + el **ping** (round-trip
del `/health`), ambar "Servidor de respaldo" cuando contesta el secundario, rojo
titilante "Servidor caido"; la URL y el ping van en el `title` y a menos de 640px queda
solo el punto. Se re-chequea cada 60s. **Solo aparece con al menos una URL configurada**
(si no, el estado es `"unknown"` y no se pinta nada: misma degradacion que el resto).

**Ojo con el respaldo**: la sala entera tiene que terminar en el **mismo** server o los
jugadores quedan en partidas separadas sin verse. Con la principal caida para todos,
todos caen al respaldo y coinciden; el riesgo es el desacuerdo transitorio (a uno le
falla el chequeo y a otro no), acotado por el cache de sesion. Y si las dos URLs apuntan
al **mismo deploy** (dominio propio + URL de Railway), el respaldo cubre una caida de la
capa de dominio/DNS, **no** que se caiga Railway.

Comandos del server (dentro de `server/`): `npm run dev` (tsx watch),
`npm run build` (tsc -> `dist/`), `npm start` (`node dist/index.js`), `npm run check:pool`
(91 chequeos de Poolnight sin red: fisica, reglas y bot; ~30 s), `npm run check:pool-net` (26
chequeos contra un server real en el proceso, en tiempo real: 2-3 min) y `npm run check:camaleon`
(104 chequeos de Camaleon sin red, con la partida acelerada; unos segundos). Los scripts viven en
`server/scripts/`, que `tsc` no compila (`include` es solo `src`): son verificaciones, el server
no tiene framework de tests. Deploy
Railway: root del servicio = `server/`, build `npm ci && npm run build`, start
`node dist/index.js`, setear `ALLOWED_ORIGINS` con el origin de Vercel.

Seguridad / trust: mismo nivel spoofeable ya aceptado en el repo (el cliente
declara su `code`/`nickname`); el server no escribe en Supabase y los puntajes se
siguen reportando por cada cliente a la DB como en el resto de las salas.

## Boton de volver al menu (`src/shared/backLink.ts`)

Todos los juegos usan el **mismo** boton para volver a la landing: la pastilla de la landing (crema `#efeee6`, borde de tinta, texto "← menú"), igual en cada juego, arriba a la izquierda. Antes cada juego tenia su `.back-link` con tipografia, color y posicion propios; se unifico a pedido del programador. Cada `games/<id>/index.html` lleva dos lineas:

```html
<a href="/" class="mg-back">&larr; menú</a>
<script type="module" src="/src/shared/backLink.ts"></script>
```

El `<a>` vive en el HTML (anda sin JavaScript y los bots lo siguen); el modulo le inyecta el estilo (paleta hardcodeada, como el `RoomOverlay`) y corta la propagacion de `pointerdown` / `touchstart` / `keydown`, asi tocarlo no arranca la partida. Va en `z-index: 10001`, por encima del `RoomOverlay`: se puede salir desde cualquier fase.

- **En una sala** (`?room=` en la URL) dice "← salir de la sala" y **pide confirmacion** (pedido del programador: que un toque sin querer no te saque de la ronda): el primer toque abre "¿salir de la sala? salir / seguir", que se cierra solo a los 5 s. Salir solo navega a `/` — no borra la fila del jugador; queda como desconectado y puede volver (ver "Que un jugador se desconecte no puede trabar la sala").
- **Celu parado (<=480px), en una sala:** el boton dice solo "← salir" y el strip de la sala (`.mg-room-strip`, en `RoomOverlay.ts`) va mas chico y contra la derecha; centrado se metia debajo del boton. Medido con 8 jugadores, "Ronda 12/20" y reloj: quedan 5px libres a 390px y 16px a 360px, asi que no hay lugar para alargar ninguno de los dos.
- **Posicion por juego.** El estilo de `.mg-back` **no** se pisa en el `style.css` del juego (el del modulo se inyecta despues y gana igual). Si en un juego la esquina esta ocupada, el juego mueve el boton con variables sobre `:root`: `--mg-back-top` / `--mg-back-left` / `--mg-back-right` / `--mg-back-bottom` (hoy Basta e Impostor arriba a la derecha; Poolnight, Monopoly y Minotauro en pantallas de menos de 1080px abajo a la izquierda; Camaleon en el celu parado, debajo de la barra de la sala). La otra salida, cuando el juego tiene una barra centrada arriba que en pantallas angostas llega hasta la esquina, es **bajar la barra** (`top: 52px`) en un media query del ancho donde choca: Conecta 4 y Typing Race (<=899px), Flash Math (<=719px), Dalgona (<=599px), Chori y Pan, Mini Golf y Penalty Keeper (<=479px); Wordle le abre lugar con `padding-top` en el `#app` (<=720px).
- **Como se verifico** (repetirlo al agregar un juego con HUD arriba): Playwright a 1280x800, 900, 720 y 390x844 (y 390x667), con la partida **ya arrancada** (Enter, esperar unos segundos) y no en la pantalla de inicio, que suele estar vacia arriba. Para detectar el choque hay que intersecar rectangulos de los elementos posicionados contra el del boton: `elementsFromPoint` no sirve porque casi todos los HUD tienen `pointer-events: none` y no aparecen.

## Shared UX pattern: Enter-to-start countdown

Every game starts the same way: from the start / game-over screen, Enter (or a tap) enters a `countdown` state that shows 3 / 2 / 1 / YA before play begins, then the run starts. The pattern is duplicated per game (not shared code, per the decoupling rule): each `Game.ts` has a `countdown` state plus `COUNTDOWN_LABELS` / `COUNTDOWN_STEP` constants and a `beginCountdown()`; each `Hud` has `showCountdown(text | null)`; each `style.css` has the `.countdown` label styling and `countdown-pop` keyframes. This is mandatory — every game must implement this pattern (see the Conventions rule above); new games are not complete without it.

In room mode there is no per-player Enter: `RoomMode` fires the game's `onStart` hook (see "Salas") the moment the round becomes `playing`, so `beginCountdown()` runs automatically and everyone starts together.

**Countdown sound.** Each of the 3 / 2 / 1 / YA labels plays a short 750 Hz sine blip (`SoundEffects.playCountdownTick()`, first defined in shell-game / El Trile and duplicated into every game's `SoundEffects.ts`). It fires once per label change, guarded by a `lastCountdownIndex` field that's reset to `-1` in `beginCountdown()`. New games should include it.

### El toque de arranque no puede colgar del canvas (el bug del overlay)

La otra mitad del patron: **el arranque tiene que entrar tambien por un toque**, porque en un celular no hay Enter. Y el gotcha es siempre el mismo, medido en 14 juegos (`block-paddle`, `circuit-breaker`, `penalty-keeper`, `reaction-time`, `rhythm-tap`, `shell-game`, `snake`, `stack-tower`, `timing-bar`, `wordle`, mas `click-the-number`, `sliding-puzzle`, `lights-out` y `tower-of-hanoi`, que ademas tienen un selector: ver abajo): el `pointerdown` estaba registrado **sobre el canvas**, y la pantalla de inicio / game over es un **overlay que lo tapa**. En desktop no se nota (arrancas con Enter y listo), pero en el telefono el toque moria en el overlay y el juego **no tenia forma de empezar** — quedaba invariablemente en la pantalla de inicio. Varios de esos `CLAUDE.md` ya prometian "Enter or tap to start": el listener existia, simplemente nunca recibia el evento.

Asi que el listener de arranque va **sobre el `container`** (que contiene al overlay; es lo que hacen `flappy-bird` y `stack-tower`) o **directo sobre el overlay** (`timberman`, `memory-match` con su `onOverlayTap`). Nunca sobre `this.canvas` ni sobre `renderer.domElement`.

Dos detalles que hacen que colgarlo del container sea seguro:

- **Usar `pointerdown`, no `click` ni `touchstart`.** El `LeaderboardPanel` compartido hace `stopPropagation` de **`pointerdown`** sobre su raiz (`src/shared/LeaderboardPanel.ts`), asi que tocar el campo del nombre o el boton de enviar no dispara el arranque. Con `click` no estas cubierto por esa proteccion, y con `mousedown` + `touchstart` juntos te comes el doble disparo en movil que obliga a andar con `preventDefault`.
- **El handler tiene que filtrar por estado.** Como ahora el listener ve los toques de toda la pantalla (incluidos los del gameplay: las teclas de `wordle`, los vasos de `shell-game`), la accion de arranque solo puede correr en los estados de menu (`ready` / `dead` / `gameOver` / `roundEnd`). Todos los juegos ya tenian ese `switch`; es lo que hace el cambio inofensivo.

**Jugable en celular (`mobile` en el `meta.ts`).** Para declarar `mobile: true` hacen falta las dos mitades: que se pueda **arrancar** con un toque (lo de arriba) y que se pueda **jugar** sin teclado fisico (puntero/tactil, botones en pantalla, o un teclado propio en pantalla como el de `wordle`). Los unicos tres `false` de hoy son `mecano`, `typing-race` y `hackerman`: escuchan `window keydown` sin ningun `<input>` en el DOM, asi que en un telefono el teclado virtual no aparece nunca y no hay con que jugarlos — eso no se arregla con un listener, pide rediseñar el input.

Como se verifica (es lo que se uso para auditar el roster): Playwright con `hasTouch: true` a 390x844, `page.touchscreen.tap()` en el medio de la pantalla, y mirar si aparece el `.countdown`. Si el tap no arranca pero `Enter` si, el juego tiene este bug. **Tocar en un solo punto fijo no alcanza**: ese punto puede caer justo sobre un control propio de la pantalla de inicio (el selector de circuitos de `car-race`) o sobre el panel de ranking, que corta la propagacion a proposito, y el juego se reporta roto estando sano. Probar varias alturas y dar por bueno el juego si arranca en alguna, que es lo que hace una persona con el dedo.

**Los juegos con selector (tamano / discos) son un caso aparte, y son los que se escapan de la auditoria.** `click-the-number`, `sliding-puzzle`, `lights-out` y `tower-of-hanoi` muestran botones de opcion (1-9 / 3x3 / 3 discos) en la pantalla de inicio, pero su handler **solo guarda la opcion** (`handleSelectSize` / `handleSelectDiscs` hacen `this.size = size` y nada mas): el unico arranque era `Enter`. En el telefono se podia elegir el tamano y despues no habia como empezar. El toque va sobre el container como en el resto, pero **exento el selector** (`e.target.closest(".overlay__size-selector")` / `".overlay__disc-selector"` devuelve temprano), asi tocar una opcion la elige y deja ver su record, y el toque en cualquier otro lado arranca. El hint de la pantalla de inicio tiene que decirlo ("toca la pantalla o presiona ENTER"): un toque que arranca desde cualquier lado menos los botones no se adivina.

**Al verificar, la senal tiene que ser el `.countdown`, nunca "cambio el texto de la pantalla".** Es el error que dejo pasar esos cuatro: tocar `1-9` marca el boton como activo y repinta el record de ese tamano, con lo cual el `innerText` cambia y una heuristica de "cambio algo" lo cuenta como arranque. Lo mismo pasa al reves con los overlays que se ocultan con `opacity: 0` en vez de `display: none` (`mini-frogger`): `innerText` sigue leyendo el cartel transparente, y un juego que arranco perfecto se reporta como roto. Medir el `.countdown` (o, en los que no lo tienen, el estado real del overlay) es lo unico que no miente.
