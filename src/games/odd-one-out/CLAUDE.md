# Odd One Out (`odd-one-out`)

Juego de percepción: en una grilla de fichas del mismo color hay **una** con otra luminosidad. Tocarla suma un punto y devuelve tiempo; la grilla crece y la diferencia se achica. Puntaje = aciertos (más es mejor, `scoring` por defecto). Estética: carta de colores de una casa de pinturas, ver `DESIGN.md`.

## Módulos

- `game/Game.ts` — máquina de estados (`ready` -> `countdown` -> `playing` -> `gameOver`), reloj, sorteo de cada ronda, récord local y sala.
- `game/Hud.ts` — todo el DOM: la página (puntaje, lámina con su regla de tiempo, ficha técnica del tono), la lámina de la ronda, la pantalla de inicio y el cierre. Guarda las láminas jugadas (`Plate[]`) para armar el final.
- `game/FanDeck.ts` — el abanico de muestras en SVG (inicio: 12 tiras del círculo de matices; final: una tira por lámina jugada, las últimas 14, con la que te ganó asomada).
- `game/toneNames.ts` — nombre de catálogo por matiz, uno cada 15 grados.
- `game/SoundEffects.ts` — Web Audio: papel, placa de madera, golpe de nudillo.
- `game/constants.ts` — tuning.

## Reglas y tuning (`constants.ts`)

Arranca con 10 s (tope 12). Acierto +1,5 s; error -2 s y se sigue en la misma lámina. Grilla de 2x2 a 8x8, un lado más cada 3 aciertos. Fichas en HSL con saturación 72 y luminosidad 52; la distinta se corre `24 - 1,1 * aciertos` puntos de luminosidad (piso 5), más clara o más oscura al azar. Una partida quieta se termina sola a los 10 s: no necesita `roomTimeLimitSec`.

## La regla que no se rompe: la ficha es un color plano

**La dificultad ES la diferencia de tono**, así que el color que calcula `nextRound()` tiene que llegar a la pantalla sin tocar. En `.tile`, y en todos sus estados (`:hover`, `:active`, `is-miss`, revelado), no van degradés, texturas, brillos, `box-shadow: inset`, `filter`, `opacity`, `mix-blend-mode` ni nada encima. Tampoco nada que distinga a una ficha de otra que no sea su `background-color`: ni rotación al azar, ni código impreso, ni clase, ni atributo, ni orden de animación. Lo que hoy tienen (sombra de contacto de 1 px por fuera, esquina de 3 px) es idéntico en todas.

- El hover viejo usaba `filter: brightness(1.06)`: aclaraba la ficha bajo el mouse y ensuciaba la comparación. Ahora es un aro de tinta por fuera.
- `color-scheme: only light` y `forced-color-adjust: none` están para que ningún modo oscuro automático ni de alto contraste recoloree las fichas.
- La separación (`--gap`) y el tamaño de la zona de fichas (`--area`) son los de siempre (`76vmin`, tope 560 px): cambiarlos mueve la dificultad. Solo se achica en ventanas casi cuadradas de menos de ~800 px de alto, donde si no la lámina no entraría debajo de los datos. Detrás de las fichas el papel es un blanco parejo y todo lo que rodea es gris con r = g = b; las únicas notas de color durante la partida son el lápiz rojo de la regla y el `-2 s`, lejos de las fichas.
- El nombre del tono, el número de lámina y la diferencia son de la lámina entera (las dos pinturas comparten matiz): no delatan cuál es.
- Para verificarlo: capturar, leer los píxeles de cada ficha (un solo color en toda la superficie) y compararlos con el HSL rederivado del azar de la ronda. Medido en los niveles 0, 2, 5, 9, 14 y 20, en escritorio y a 390x844 con densidad 2: un solo color por ficha y a lo sumo 1/255 de diferencia por redondeo.

## Gotchas

- **El revelado del final** dura `GAME_OVER_REVEAL_MS`: el estado ya es `gameOver` pero el overlay todavía no está. `menuVisible` evita que un Enter en esa ventana reinicie. En el revelado las demás se achican, no se aclaran: así se ve la diferencia de verdad.
- La lámina nueva aparece entera en el mismo evento del acierto. La animación (`.sheet__turned`) es una hoja que sale por **detrás** del papel; no tapa fichas ni demora nada.
- El arranque por toque escucha `pointerdown` sobre el overlay. En el celular el final puede necesitar scroll: se arrastra desde el ranking, que corta la propagación.
- Dos composiciones: datos en los márgenes si la pantalla es apaisada, y en un renglón sobre la lámina si la relación de aspecto es menor a 6/5. El renglón arranca debajo del botón "menú".

## Modo sala

`initRoomMode("odd-one-out", { getScore, onStart })`. Una partida por ronda; reporta los aciertos al terminar el revelado. Sin estado para sobrevivir un F5: es `"higher"`, recargar solo pierde puntos.
