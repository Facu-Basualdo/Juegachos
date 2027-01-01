# Block Paddle

Rompeladrillos de vitrales: la barra mantiene en el aire una pelota que es un punto de luz y va rompiendo las piezas de vidrio de cada vitral. Oleadas infinitas ("vitrales"), tres velas (vidas), mejoras en cápsulas y multiplicador por cadena de golpes. Dirección de arte en `DESIGN.md` ("Vidrio y luz"). Three.js solo como envoltorio de WebGL (todo son cuadrados con shaders propios, sin escena 3D).

Hasta la temporada 1 era una barra y una pelota sin nada que romper (un punto por rebote). Por eso el ranking lleva `season: "2"` y el mejor local se guarda en `block-paddle:best:2`.

## Módulos

- `main.ts` — monta `Game` en `#app`.
- `game/Game.ts` — estados (`ready -> countdown -> playing -> dead`), acumulador de paso fijo, traduce los avisos del mundo a sonido / partículas / HUD, sala y ranking.
- `game/sim/World.ts` — **la partida entera, sin DOM**: barra, pelotas, piezas, cápsulas, mejoras, oleadas, puntaje. Avisa por la interfaz `WorldEvents`.
- `game/sim/formations.ts` — los 12 patrones de vitral y el reparto de tipos de pieza. `game/sim/rng.ts` — azar con semilla.
- `game/InputController.ts` — teclado, mouse y dedo.
- `game/render/Renderer.ts` — las cuatro pasadas (luz, muro, piezas + barra, sprites). `shaders.ts` (GLSL), `wall.ts` (la arquitectura, pintada una vez por resize en un canvas 2D), `atlas.ts` (sprites), `SpriteBatch.ts`, `Effects.ts` (partículas y numeritos), `themes.ts` (paletas por vitral), `layout.ts` (encuadre).
- `game/Hud.ts`, `game/SoundEffects.ts`, `game/icons.ts` (íconos de mejoras, compartidos por cápsulas y HUD), `game/constants.ts` (todo el tuning).

## Reglas

- **Piezas:** paño común (1 golpe), biselado (2; 3 desde el vitral VI; muestra rajaduras), ojo de fuego (explota y rompe las 8 celdas de alrededor, rejas incluidas; en cadena con `FUSE_TIME`), reja de hierro (desde el III, no se rompe a golpes y nunca hay dos pegadas). El vitral se completa cuando no queda vidrio; las rejas no cuentan.
- **Cadena:** cada golpe a vidrio sin volver a la barra vale ×1, ×2, ... hasta ×10. Es **por pelota**; el HUD muestra la mejor cadena viva. Lo que rompe una explosión suma a la cadena de la pelota que la encendió.
- **Mejoras** (`POWER_TIME`): barra ancha, tres luces (hasta `MAX_BALLS`), imán (la pelota queda apoyada hasta 1.3 s), rayo (atraviesa), lenta y vela (solo sale si falta alguna y hasta el vitral X, `CANDLE_LAST_WAVE`, para que ninguna partida sea eterna). Las que duran se ven en el HUD con su barrita y parpadean al final; perder una vela las borra. Con todas las pelotas apoyadas el reloj no corre.
- **Curva:** cada vitral suma `BALL_SPEED_PER_WAVE` y angosta la barra; además cada rebote en la barra acelera un poco (`rally`, se reinicia con cada vitral y cada vela).

## Decisiones no obvias

**Paso fijo de 1/240 s.** `Game.advance` acumula tiempo y `World.step()` no recibe `dt`: a 30 o a 165 Hz sale el mismo resultado. La pelota avanza a lo sumo ~7 unidades por paso a la velocidad máxima (radio 8), así que no atraviesa nada. `BALL_SPEED_MAX` ya incluye el `rally`; si se sube por encima de ~1900, achicar `STEP`. El dibujo interpola la pelota entre pasos (`px`/`py`).

**Choque con la pieza más penetrada, y caja = celda entera.** La junta entre dos piezas daba rebotes de esquina falsos: se resuelve eligiendo la de mayor penetración, y la caja de choque no deja rendija entre vecinas (`CELL_GAP` es solo dibujo).

**Nunca se traba.** Cuatro candados: (1) `MIN_VERTICAL`, la pelota no puede ir casi horizontal; (2) `LOOP_BOUNCES`, tras 9 rebotes seguidos en pared o hierro se le tuerce el rumbo y a los `LOOP_BREAK_BOUNCES` la reja que toca cede; (3) `STALL_ASSIST`, a los 6 s sin romper nada la barra corrige el tiro hacia un vidrio cercano al que se apuntó; (4) `STALL_CRACK`, a los 12 s una pieza se rompe sola. Con 3 vidrios o menos, (3) y (4) tardan la mitad.

**Quieto se pierde.** La pelota sale sola a los 2 s (`SERVE_AUTO`) y nunca perfectamente vertical (`PADDLE_MIN_ANGLE`), así que una barra quieta no la sostiene: la partida termina en ~15-20 s. El `roomTimeLimitSec: 240` no es por eso, es para que un buen jugador no deje esperando a la sala.

**El dedo arrastra en relativo** (`TOUCH_GAIN`) desde cualquier parte, y en vertical se reserva lugar debajo de la cancha (`THUMB` en `layout.ts`) para no tapar la barra. Un toque corto y quieto suelta la pelota; un arrastre no.

**La luz se traza de verdad.** `LIGHT_FRAG` recorre la grilla celda por celda entre cada pelota (hasta 4) y cada punto del muro, multiplicando por el color del vidrio que cruza. Va a un render target de ~1/2.2 de resolución; la grilla es una textura de 9x11 que solo se sube cuando cambia `world.revision`.

**La pantalla de inicio juega sola** detrás del cartel (`Game.demo`, semilla fija, sin sonido).

**Arranque por toque:** el `pointerdown` va sobre el container, nunca sobre el canvas (ver el `CLAUDE.md` raíz). La cuenta 3/2/1/YA usa `World.warmUp()`: se arma el vitral y se puede acomodar la barra, nada más.

## Sala

`initRoomMode("block-paddle", { getScore, onStart })`. La semilla sale del código de sala y la ronda, así que todos rompen los mismos vitrales. Una partida por ronda.

## Números de referencia

Simulado con pilotos con error de mano y reacción (mediana): novato 3 a 4 min y vitral IV, casual ~6 min y VII, bueno ~8 min y XI. Las perillas que más mueven la duración son `BALL_SPEED_PER_WAVE`, `PADDLE_SHRINK_PER_WAVE` y el peso de `candle` en `POWER_WEIGHT`.
