# Dunk Shot

Encestar la pelota de aro en aro arrastrando estilo gomera. Canvas 2D a pantalla completa, sin framework. La direccion de arte (cancha de barrio de noche) esta en `DESIGN.md`.

## Mecanica

- El campo mide 480 x 760 unidades y se ve siempre entero (`View.ts`): lo que sobra de la pantalla es escenario. La pelota descansa en el aro actual; arrastrar en cualquier parte y soltar la lanza al lado contrario (`LAUNCH_POWER` por px, tope `MAX_LAUNCH_SPEED`; menos de `MIN_DRAG` cancela).
- Fisica: gravedad, rebote en las paredes laterales (x = 0 y x = 480, el canto claro de las medianeras) y en las dos puntas del aro. La chapa, el brazo, la red y los aros que se van son solo dibujo.
- Enceste: la pelota cruza la linea del aro hacia abajo con el centro adentro de la abertura (`RIM_RADIUS - 12`). Volver a caer en el propio aro no suma ni corta nada.
- Puntaje: canasta normal = 1 y corta la racha. Perfecta (sin tocar ninguna punta de aro en el vuelo; la pared no la rompe) = `1 + racha`.
- El aro nuevo sale en la mitad opuesta, entre `HOOP_MIN_RISE` y `HOOP_MAX_RISE` mas arriba. Desde `HOOP_MOVE_START` canastas se mueve, con rampa de amplitud y velocidad.
- Se pierde cuando la pelota pasa `killY` (840 de la vista, o el borde visible si es mas bajo) o toca el piso de la cancha en los primeros aros: alli ya no habia forma de salvarla, el piso solo evita que lo atraviese.

## Modulos (`game/`)

- `Sim.ts` — fisica y reglas, sin DOM: se puede correr en Node. Avisa por `SimEvents`. Paso fijo de 1/120 s con acumulador; el dibujo interpola con `alpha`, asi el tiro es igual a 30 o a 165 Hz.
- `Hoop.ts` — datos del aro y `spawnTarget`. `AimGuide.ts` — velocidad del tiro y guia (integra el mismo paso que la fisica: los puntos caen exactos).
- `Scene.ts` — arma el cuadro y anima lo que no es fisica. Capas: `Backdrop` (cielo por altura, ciudad, paredon, piso), `Crossings` (sogas y cables entre paredes), `Facades` (las medianeras), `HoopView` + `Net`, `BallView`, `Particles`.
- `Game.ts` — estados, entrada, sala y ranking. `Hud.ts`, `SoundEffects.ts` (todo sintetizado). `paint.ts` — utilidades de dibujo.

## Decisiones no obvias

- **Pelota trabada.** Con un aro fijo pegado a la pared (`baseX` entre 80 y 95) queda un hueco mas chico que la pelota: apoyada en la pared y la punta no caia nunca y la partida quedaba colgada (medido: 16 de 30.000 tiros al azar). `unwedge` le pega un saltito hacia el aro despues de `WEDGE_TIME`; entra como canasta con aro tocado (1 punto).
- **Las medianeras se pintan por pisos** de 200 px, una sola vez, y se guardan mientras estan cerca; el piso que viene se pinta un cuadro antes. Que hay en cada tramo lo decide `SECTION` (departamentos, azotea, carteles, obra, torre). Adentro se mide en `u`, distancia hacia afuera desde el canto, asi el mismo codigo sirve para los dos lados.
- **El riel de un aro movil llega hasta donde llega el aro**: los topes amarillos estan en `baseX ± amp`. Si cambia el movimiento, cambia el riel solo.
- **La pelota se dibuja corrida de la fisica** (`BallView.ox/oy`) cuando se hunde en la red o se estira la gomera. El tiro sale siempre del punto real (`y + 8`).
- La red es Verlet con resorte hacia su forma de reposo; no toca la pelota.
- La racha prende: fuego desde 2, red encendida, y vecinos en las ventanas (`lamps` de cada piso, por racha). Nada pasa por delante del aro destino.
- `prefers-reduced-motion` apaga la sacudida y el destello de los reflectores.
- Despues de perder se ignora el toque `RESTART_LOCK` segundos, para no reiniciar sin querer.
- El arranque por toque va sobre el container (el overlay tapa al canvas). Cuenta 3/2/1/YA con su blip; ranking `hud.showRanking("dunk-shot", ...)` y sala `initRoomMode("dunk-shot", ...)` segun el patron del repo (`roomTimeLimitSec: 180`: quieto no termina nunca).

## Probar

`Sim` no depende del navegador: con `tsx` se comparo contra la fisica anterior en 30.000 tiros (mismo resultado en el 99,4%, mismas proporciones de perfectas / tocadas / perdidas) antes de tocar el dibujo. Repetirlo si se cambia el paso o las colisiones.
