# Neon Drift (car-race)

Carrera 2D vista desde arriba, de noche y con la calle mojada. Solo = contrarreloj contra
tu propio fantasma; sala = todos corren el mismo circuito con posiciones en vivo.
Direccion de arte en [DESIGN.md](DESIGN.md) ("Asfalto Mojado").

## Mapa del codigo

| Archivo | Que hace |
| --- | --- |
| `game/RaceSim.ts` | La carrera sin pantalla: un paso fijo (`STEP_DT`, 1/120 s), paredes, obras, flechas, sectores y vueltas. Deja lo que paso en `events`. |
| `game/Car.ts` | Manejo, derrape, carga y turbo del auto. |
| `game/tracks.ts`, `obstacles.ts` | Circuitos (spline) y obras / flechas por seed. |
| `game/Remotes.ts`, `Ghost.ts` | Rivales y rebufo / fantasma local. |
| `game/Game.ts` | Estados, acumulador, sala, red, y pasar `events` a sonido y particulas. |
| `game/MapVote.ts` | Votacion de circuito de la ronda. |
| `game/Controls.ts`, `Hud.ts`, `SoundEffects.ts` | Teclado y botones / tablero y menus / audio. |
| `game/render/` | Todo el dibujo. `Renderer` ordena las capas; nada de ahi toca la simulacion. |

`RaceSim`, `Car`, `tracks` y `obstacles` no usan el DOM: se pueden empaquetar y correr en
Node. Asi se ajusto el manejo (pilotos automaticos, 6 circuitos). Repetirlo ante
cualquier cambio de fisica, anchos o trazados.

## Tiempo

Paso fijo con acumulador; el dibujo interpola entre los dos ultimos pasos. Mismo mando =
mismo resultado a 30, 60, 144 y 165 fps (medido: identico al centesimo de ms).

- **El cronometro es reloj de pared**, no pasos simulados: si la pestania se duerme, el
  auto avanza como mucho `MAX_CATCH_UP` pero el tiempo se cobra entero.
- El instante de cada sector sale del cruce exacto dentro del paso (`events.overshoot`).

## Manejo y derrape

- Sin derrape, el agarre come la velocidad de costado (`GRIP_*`).
- **Derrape** (Espacio / Shift / boton): arranca doblando a mas de `DRIFT_MIN_SPEED`. El
  volante ya no gira el auto: elige cuanto se cruza (`DRIFT_SLIP_*`), y la trayectoria
  dobla segun ese angulo (`DRIFT_BITE`). Contravolantear abre, apretar cierra.
- **La carga se mide en radianes doblados, no en segundos.** Mantener el boton en una
  recta no carga y ademas frena (`DRIFT_TOP`). Al soltar sale el turbo del nivel.
- **`DRIFT_TOP` y el turbo de nivel 1 estan atados**: si suben, culebrear en una recta
  pasa a ser mas rapido que ir derecho (469 px/s derecho; culebreando, 464 como mucho).
- El motor no empuja por encima del tope: lo que sobra de un turbo solo decae.
- `breakDrift` (pared u obra) tira la carga sin turbo.

Tiempos de un piloto automatico en los circuitos de solo, cada modo con sus mejores
parametros: sin derrape -> con derrape, y solo gas y volante contra la pared.

| Circuito | Sin | Con | Contra la pared |
| --- | --- | --- | --- |
| monaco (4 vueltas) | 58.5 s | 53.1 s | 88-91 s |
| shanghai | 30.3 | 30.5 | 50-53 |
| silverstone | 34.2 | 33.1 | 58-60 |
| red-dune | 47.7 | 46.1 | 73-79 |
| glacier-loop | 41.5 | 38.7 | 64-66 |
| magma-eight | 43.9 | 42.8 | 73-74 |

En Shanghai da lo mismo: es de curvones que casi se hacen a fondo. Derrapar SIEMPRE, sin
elegir la curva, pierde en los seis.

## Paredes y obras

- Pared al filo del asfalto: el auto se reubica en el borde, pierde por el golpe
  (`WALL_HIT_LOSS`) y por el roce (`WALL_SCRAPE_DRAG`).
  - **Gotcha**: la normal de la pared apunta HACIA AFUERA (del centro al auto), al reves
    que la de `Car.bounce`. Solo se corrige cuando `vn > 0`. Usar `Car.bounce` ahi pegaba
    el auto a la pared y era la causa del viejo "no puedo avanzar".
  - `alignNose` acomoda el morro a lo que toco: sin eso el auto quedaba casi parado
    empujando de punta.
- **Las obras son trapecios apoyados en la pared, con puntas a 45 grados.** Antes flotaban
  y el auto se encajaba en el hueco. `freeLane` descarta la que no deja paso y no hay
  ninguna en los primeros `FIRST_BARRIER` px.

## Circuitos

Cada `TrackDef` es una spline Catmull-Rom cerrada: `nodes` polares (no se cruza nunca) o
`waypoints` libres (monaco, shanghai y silverstone, sobre pistas de F1).

- **Anchos**: el limite no es el radio de curva sino que dos tramos distintos no se
  fusionen. Al tocar anchos o waypoints, volver a correr los pilotos.
- **`project` busca cerca del `s` anterior**, no el punto mas cercano de todo el circuito:
  donde la pista pasa al lado de si misma el progreso saltaria de tramo.
- Las vueltas exigen los tres sectores en orden (`SECTORS`): no se puede cortar.

## Seed

- **Solo: fija por circuito** (`solo:<id>`). Si las obras cambiaran en cada carrera, ni el
  fantasma ni el ranking compararian lo mismo.
- **Sala**: `obs:<hash(codigo:ronda)>`, igual para todos. El circuito sale de la votacion;
  la seed solo da el que se usa si nadie vota. Ojo: esas carreras tienen otras obras y
  entran al mismo ranking que las de solo.

## Fantasma

Solo en modo solo. Se guarda la carrera entera del record (`ghostKey(id)`, unos 2-3 KB):
una pose cada `GHOST_EVERY_STEPS` pasos y el parcial de cada sector, contra el que se
muestra la diferencia. No choca ni da rebufo.

## Rebufo

`Remotes.updateDraft`: pegado detras de un rival que va para el mismo lado, el tope y la
aceleracion suben de a poco. **No agrega nada al protocolo**: la velocidad, el derrape, el
humo y el turbo de los rivales se deducen de sus posiciones.

## Controles

- En pantalla tactil **acelera solo**: con dos pulgares, uno dobla y el otro derrapa o
  frena; un acelerador ocupaba el pulgar del derrape. El freno manda sobre el acelerador.
  Una tecla de manejo apaga el automatico y tocar un boton lo vuelve a prender.
- El volante es una sola pieza: el pulgar se desliza de un lado al otro sin levantarse.
- **Largar**: Enter o un toque. Espacio no, porque es el derrape. El toque cuenta al
  levantar el dedo y solo si no se movio, porque el menu se desplaza en el celular.
- El listener de teclas ignora los `input` (el nombre del ranking lleva w, a, s, d) y los
  botones enfocados del menu.
- **Camara** (tecla C o el boton del menu, se recuerda): `north` o `chase`. Sin preferencia,
  `chase` en pantalla parada, para ver venir la curva, y `north` en apaisada.

## Render

- El piso se cocina en baldosas (`Ground`, 512 px de mundo, cantidad acotada) y se adelanta
  una por cuadro. Props, autos y carteles son sprites. Particulas en arreglos fijos.
- Los edificios se extruyen con perspectiva de un punto. `tallFor` los hace mas bajos cuanto
  mas cerca de la calle: ninguno puede taparla.
- En sala, la cinta del `RoomOverlay` ocupa arriba: `.in-room` y `renderer.topInset` bajan
  el reloj y el minimapa.

## Ranking

Una tabla por circuito (`variants` en [meta.ts](meta.ts)) y **temporada 2**: con el derrape
los tiempos de antes no se comparan. Las claves locales llevan `:2` por lo mismo (`bestKey`,
`ghostKey`). En el menu el ranking sigue al circuito elegido; si es el recien corrido se
muestra con el puntaje (`lastResult`).

## Modo sala: votacion

`MapVote`: el anfitrion cierra cuando votaron todos o a los 12 s y anuncia con `sendMap`.
Si el anuncio no llega, cada uno calcula el mismo ganador (mismos votos, desempate por
seed). Con game server, el que entra tarde recibe el circuito ya anunciado; sobre Supabase
el anuncio es efimero y puede caer al de la seed.

## Modo sala: el enlace de posiciones

Cada cliente corre su carrera y difunde su posicion. Dos transportes detras de `RaceLink`
([RaceTransport.ts](game/RaceTransport.ts)), elegidos en `openLink()`:

| | Cuando | Cadencia |
| --- | --- | --- |
| [RaceSocket](game/RaceSocket.ts): game server, `/carrace` | hay `VITE_GAME_SERVER_URL` | `NET_SEND_SERVER_MS` (60 ms) |
| [RaceChannel](game/RaceChannel.ts): broadcast de Supabase | sin game server | `NET_SEND_MS` (100 ms) |

- **Se elige por configuracion, nunca en runtime.** Caer al otro porque a este cliente le
  fallo la conexion partiria la sala en dos grupos que no se ven. Con el server caido no se
  ven los rivales y la carrera sigue.
- El server es un relay: esta porque 8 jugadores x 10/s rozaba el tope de Supabase (~100
  mensajes/s por canal) y al pasarse desaparecian todos. **No bajar `NET_SEND_MS` de 100.**
- `RaceChannel` se suscribe con callback de estado: una caida baja `ready`, que frena
  `send()`, y rearma con espera. Los votos no se frenan: son uno por jugador.
- **El heartbeat va sobre `setInterval`, no sobre el rAF**, que se frena en segundo plano.
  `emitPos` saltea el snapshot repetido y baja a un keepalive (`NET_IDLE_MS`).
- El progreso propio se compara redondeado igual que el que viaja: si no, un empate en la
  grilla se rompia al reves en cada pantalla.

## Modo sala: F5 no reinicia la carrera

Circuito, vuelta e instante de largada van a `sessionStorage` (`roomRun.ts`) al largar y en
cada vuelta. Al recargar se saltea la votacion y se retoma.

- **El reloj no se reinicia**: `startEpoch` es hora de pared. Sin eso, recargar mejoraba el
  tiempo.
- El auto vuelve a la grilla y rehace los sectores de la vuelta en curso.
- **Gotcha:** `placeAtGrid` deja `s` justo antes de la meta. El resume solo pisa `lap`: con
  `s` en 0 no se detectaria el cruce.

`roomTimeLimitSec: 240`: la peor carrera de piloto en 20 seeds de sala por circuito fue de
70 s, y solo apretando gas sin doblar nunca se llega en 115 s.
