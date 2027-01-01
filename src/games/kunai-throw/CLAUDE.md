# Kunai Throw ("Kunai Strike")

Clavar kunais (espacio / clic / toque) en un tronco que gira sin que uno le pegue a otro. Estilo "Knife Hit". Canvas 2D a pantalla completa, sin framework. La direccion de arte (estampa de tinta, dojo en el bambu, luna) esta en `DESIGN.md`.

## Mecanica

- El kunai listo sale derecho hacia arriba; cuando la punta llega al borde de abajo del tronco se clava o choca. Vuela de a uno.
- El choque se resuelve por **angulo**, no por pixeles: el impacto es siempre en `IMPACT_ANGLE = PI/2`. Cada clavado guarda su angulo respecto de la madera (`rel`); si hay otro a menos de `COLLISION_ANGLE` del punto de impacto, termina la partida.
- Nivel completo al clavar `KUNAIS_BASE + nivel - 1`. Con el nivel sube la velocidad; desde el 3 invierte el giro, desde el 5 la velocidad late, y desde el 2 hay kunais ajenos ya puestos (hasta 6). Todo en `Log.setLevel()`.
- Limite teorico: con 0.2 rad de separacion entran a lo sumo 31 kunais, asi que pasado el nivel 20 no hay lugar aunque se tire perfecto. Viene de siempre; cambiarlo mueve la dificultad y el ranking.

## Modulos (`game/`)

- `Log.ts` — giro, patron por nivel y clavados. Reglas puras, sin dibujo (corre en Node).
- `Game.ts` — estados, entrada, sala y ranking. Le pasa a la escena un `Frame` por cuadro.
- `Scene.ts` — arma el cuadro y anima lo que no son reglas (golpe del tronco, estela, sello, contador). Capas: `Forest` (cielo, luna, montes, bambu, niebla, dojo, tarima), `Weather`, `LogArt`, `KunaiArt`, `Debris` (astillas, chispas, tronco partido).
- `moods.ts` — la luz, el clima y la madera de cada nivel; se repiten cada 6.
- `Hud.ts`, `SoundEffects.ts` (todo sintetizado), `ink.ts` (pincel y utilidades), `View.ts` (encuadre).

## Decisiones no obvias

- **El tronco nuevo esta en juego desde el primer instante**, igual que antes: la entrada (`LOG_ENTER`) y las dos mitades que caen son dibujo. Por eso las mitades van por detras del tronco nuevo y los kunais sueltos se borran rapido: si no, tapaban los ajenos del nivel que empieza.
- `onSplit` se llama **antes** de `log.setLevel`: necesita los clavados para tirarlos.
- **La luna esta puesta detras del tronco y es apenas mas grande que los kunais clavados**: es lo que da el contraste. Si se agrega algo al paisaje, que no entre en ese circulo.
- El contador esta en dos lugares: el sello del centro (donde mira el jugador) y la tira de papel de la izquierda, con una silueta por kunai (llena = queda, contorno = ya se tiro). La tira comprime el paso cuando el nivel pide muchos.
- Los ajenos se distinguen por forma (hoja ancha, remate cuadrado, cinta larga) ademas del color.
- `LogArt` pinta las 6 maderas al arrancar y `Forest` las capas: cambiar de nivel no pinta nada, solo mezcla colores durante `MOOD_FADE`.
- Al chocar, el puntaje se reporta en el acto pero el cartel espera `GAME_OVER_DELAY` (que se vea contra que pego) y el toque se ignora hasta `RESTART_LOCK`: quien venia tocando rapido reiniciaba sin ver su resultado. Mantener apretada una tecla no repite tiros (`e.repeat`).
- `prefers-reduced-motion` apaga la sacudida de la camara.
- Un solo `pointerdown`, sobre el container: sirve para arrancar y para tirar.
- Cuenta 3/2/1/YA con su blip; ranking `hud.showRanking("kunai-throw", ...)` y sala `initRoomMode("kunai-throw", ...)` segun el patron del repo (`roomTimeLimitSec: 180`: quieto no termina nunca).

## Tuning (`constants.ts`)

`COLLISION_ANGLE` (justicia del choque), `KUNAI_SPEED`, `KUNAIS_BASE`, `LOG_RADIUS` / `KUNAI_LENGTH` / `KUNAI_EMBED` (geometria). Tocar cualquiera cambia la dificultad del ranking.
