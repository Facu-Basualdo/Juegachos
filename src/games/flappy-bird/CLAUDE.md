# Flappy Bird

El clásico de un botón, contado como un cuaderno de viaje: un benteveo aletea (espacio / clic / toque) entre columnas mientras el paisaje cambia de lugar y de hora. Canvas 2D, sin Three.js y sin archivos externos: todo se pinta por código. Dirección de arte en `DESIGN.md`.

## Reglas

- Gravedad 1900 e impulso -560: **el tacto de siempre, no tocarlo**. Chocar una columna o el suelo termina la partida. El techo es un banco de nubes: frena, no mata.
- Cada columna suma 1 y cada fruta 1 más. La fruta nunca es obligatoria: está pegada a un borde del hueco, corrida de la recta entre dos huecos, o de a tres en los respiros.
- Medallas (`MEDALS`): bronce 10, plata 25, oro 50, gran viajero 100.
- **Temporada 2** del ranking (`season: "2"` en `meta.ts`) y récord local en `flappy-bird:best:2`.

## Módulos (`game/`)

- `constants.ts`: todo el tuning. **Tocar acá primero.**
- `sim/`: la partida pura, sin dibujo. `Run` (pájaro, choques, puntaje a paso fijo de 1/120 s), `Course` (genera el recorrido con semilla), `pace` (curva de dificultad y límite de altura entre columnas), `rng`.
- `Game.ts`: estados `ready → countdown → playing → falling → dead`, reloj, sala. `Fall.ts`: la caída después del choque (sólo visual).
- `Hud.ts`: portada, cuenta, puntaje, papelito con el nombre del lugar y hoja final con medalla y ranking.
- `view/Scenery.ts`: paisaje por tramos. `view/landscapes/`: los cuatro lugares. `view/light.ts`: las cinco horas. `view/brush.ts`: el pincel (todo lo pintado sale de ahí). `view/columnArt.ts`, `fruitArt.ts`, `medalArt.ts`, `BirdView.ts`, `Particles.ts`, `lettering.ts` (alfabeto propio), `Renderer.ts` (compone), `Viewport.ts` (escala).

## Dificultad

`pace.ts` sube con las columnas pasadas y se aplana contra un techo: velocidad 190 → 240, hueco 226 → 164, separación 272 → 308. Las primeras columnas además casi no cambian de altura (`WARMUP_*` en `Course.ts`).

Los tramos entran de a uno en el orden de `INTRO`: libre, escalera, vaivén (columnas que suben y bajan), pares, zigzag, con respiros en el medio; después salen de una bolsa mezclada, siempre con un respiro entre uno y otro. Pasada la columna 45 las escaleras también se mueven un poco.

**Que siempre se pueda pasar** sale de `maxDelta`: cuánto puede cambiar la altura según el tiempo de aire entre dos columnas. Medido con un planificador (40 recorridos de 110 columnas, máximo 5 aleteos por segundo, 7 unidades de margen extra): ninguno imposible, y todas las frutas alcanzables sin morir. Con 12 de margen (20 recorridos) tampoco. Con un piloto que planea ~1 s y erra el toque al azar (error típico 42 / 28 / 16 ms) las medianas dan 7 / 36 / 82 columnas. La muerte por columna del mejor sube de 0,3% al principio a ~4% después de la 100. Si se toca `pace.ts`, `maxDelta` o un tramo, hay que volver a medirlo.

## Decisiones que no se ven

- **El pájaro es el origen.** `run.dist` es su posición en el mundo; la pantalla decide dónde dibujarlo (`view.birdX`). Por eso la partida es idéntica en cualquier ventana: nada de la simulación conoce el ancho. En pantalla angosta se ven 385 unidades hacia adelante y en ancha hasta 760 (`MAX_AHEAD`, a partir de ahí el pájaro se corre al centro).
- **En un celular parado sobra alto** y se reparte entre cielo y suelo (`EXTRA_SKY`); la franja jugable tiene siempre 624 unidades. Las columnas de arriba se pintan más largas para llegar al borde.
- **Paso fijo + interpolación.** Un aleteo se aplica en el paso siguiente al cuadro en que llegó, así que entre distintos fps puede correrse un paso (8 ms) y nada más.
- **Choca lo que se ve:** tapa (76) y cuerpo (66) son rectángulos distintos, y el círculo que choca (15) es menor que el dibujado (17).
- **El paisaje se pinta mientras se vuela.** Cada tramo (12 columnas) son lienzos que se repiten cada 1600 unidades; el siguiente lo pinta un generador con pocos ms por cuadro. Cuando la primera columna del tramo nuevo entra en pantalla, `Scenery` lo trae con la pincelada y avisa por `onArrive` (nombre del lugar y sonido). Las columnas de los tramos viejos se guardan aparte hasta que salen de pantalla.
- `Brush.at` repite lo que asoma por un borde del lienzo **con la misma semilla**, si no las dos mitades no casan. Todo lo que se dibuje en una hoja que se repite tiene que pasar por ahí.
- Durante la cuenta la distancia es negativa y llega a 0 con el YA: el suelo no pega un salto al arrancar. La partida arranca con un aleteo de regalo.
- El game over llega con `setTimeout` (`GAME_OVER_DELAY_MS`) y no con el bucle: en una pestaña de fondo no hay cuadros y en una sala el puntaje tiene que salir igual.
- En la hoja final, si no entra entera, un arrastre del dedo la corre y sólo un toque reinicia (`InputController.scrolls`).

## Salas

`initRoomMode("flappy-bird", ...)`: la semilla sale de `código:ronda`, así todos vuelan el mismo recorrido. Una partida por ronda; el puntaje se reporta con `reportScore`. Una partida quieta termina sola (se cae), no necesita `roomTimeLimitSec`.
