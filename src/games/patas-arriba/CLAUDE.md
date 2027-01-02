# Patas Arriba (`patas-arriba`)

Un gato corre solo entre dos ciudades enfrentadas. **Un boton da vuelta la gravedad**
(solo con las patas apoyadas) y pasa de una terraza a la de arriba. Se pierde al chocar
algo de frente, al tocar pinches o al caer al vacio, por abajo o por arriba. Un solo
modo sin fin que acelera. Puntaje = **metros** (`direction: "higher"`).

Replica la **mecanica** de G-Switch 3; nombre, arte, sonidos y tramos son propios. Se
juega solo y en salas. Quedaron afuera a proposito: campania, editor, y correr por
paredes o loops. Estetica: [DESIGN.md](DESIGN.md) ("Siete Vidas").

## Estructura

- `sim/` — **la simulacion**, pura y sin DOM. La usan el juego, los rivales y los
  scripts de Node (por eso adentro los imports llevan `.ts`).
- `net/` — lo que viaja en una sala y como se reconstruye a un rival.
- `render/` — dibujo por codigo. `game/` — estados, HUD, input, sonido.
- `scripts/patas-arriba/` (en la raiz del repo) — validaciones; ver abajo.

## Simulacion

Metodo aprobado por el programador (fila "Endless Runner" de
`SIMULATION_ARCHITECTURE.md`): **cinematica analitica a paso fijo + maquina de estados
jerarquica** (vivo: apoyado / en el aire; muerto).

- **120 pasos por segundo, todo en enteros** (subpixeles de 1/256). Nada de
  `Math.random`, trigonometria ni reloj adentro de `sim/`: el resultado depende solo de
  la semilla y de los numeros de paso en que se invirtio.
- **La x es funcion solo del numero de paso** (`track.ts`). El gato nunca frena, asi que
  en el paso `n` todos los jugadores estan en la misma x. De ahi sale casi todo: los
  tramos se disenan en tiempo, los andamios estan igual para todos al llegar, y para la
  red alcanzan los numeros de paso.
- **`Runner` es una sola clase** para el jugador, los rivales y el bot. `step(press)`
  devuelve si hubo inversion; repetir esos pasos como `press` da la misma partida.
- **Perdones**: `BUFFER_STEPS` / `COYOTE_STEPS` (100 ms antes de aterrizar / despues del
  borde), `LIP` (rozar un canto por menos de 10 px te sube) y `HEAD_FORGIVE`.
- **El toque usa el `timeStamp` del evento**, no la hora en que se lo atiende: cae en el
  mismo paso a 30, 60 o 120 Hz.
- **Tirones**: solo, un cuadro de mas de 120 ms no se le cobra al jugador; en sala si.
  Con la pestana oculta, solo se pausa; en sala el reloj sigue (lo empuja `netTick`).

## Tramos (`sim/chunks.ts`)

26 tramos a mano (contando la largada), elegidos por la semilla segun el nivel (uno
cada 11 s, 0 a 5), tambien espejados. **Las distancias van en PASOS, no en px**: el
tramo se estira solo con la velocidad y el tiempo de reaccion queda igual. Con la
dificultad los tiempos se achican de 100% a 76% (`SCALE_MIN`).

Al agregar o tocar uno: empieza y termina con piso y techo a la altura normal, y
despues correr **los dos** chequeos (`check-chunks` y `check-courses`).

## Sala

- `initRoomMode("patas-arriba", ...)`. El que pierde se queda mirando
  (`onReportedWaiting`): la camara sigue al que va mas adelante.
- **Nadie se adelanta**: todos van a la misma velocidad y gana el que dura mas. Dos que
  chocan contra lo mismo empatan en metros, y la sala ya reparte los empates.
- **No se mandan posiciones**, se mandan numeros de paso (`net/wire.ts`): inversiones,
  muerte y un aviso de vida por segundo. Cada mensaje repite las ultimas 12; a los
  200 ms de una inversion va una copia; y cada 4 avisos, mas todos los de la muerte, va
  la lista entera.
- **`Ghost` lleva dos corredores**: `base`, solo hasta lo confirmado, y `head`, el que
  se dibuja y puede adelantarse. Si una inversion llega tarde, `head` vuelve a `base` y
  repite. Por eso el recorrido final es siempre el del original.
- **Se dibujan 0.2 s en el pasado y en fila** (`LAG_FIRST` / `LAG_EACH`): corriendo a la
  misma x quedarian uno encima del otro. Al que largo un poco antes se lo acomoda en la
  fila; al que me saca mas de 3 s se lo muestra donde esta.
- En sala la camara se aleja y el gato propio va mas al medio (`ROOM_VIEW_*`,
  `ROOM_CAT_*`), para que los de atras entren en cuadro, tambien en el celular.
- `FlipChannel` sigue el patron de reconexion de `src/shared/room/channel.ts` (no el de
  `InkChannel`). Trafico medido con 8: ~14 mensajes/s, pico de ~28, contra ~100.
- `roomTimeLimitSec: 150`. Quieto se pierde solo a los ~2.4 s.
- No usa `roomRun.ts`: recargar solo hace perder lo que se llevaba.

## Rendimiento

Todo se dibuja una vez en canvas aparte al cambiar el tamano (`CatArt`, `CityArt`,
`Backdrop`) y durante la partida solo se copian pedazos. Sin `shadowBlur`, `filter` ni
objetos nuevos en el bucle: el recorrido y las particulas son arreglos tipados que se
reutilizan. `devicePixelRatio` hasta 2. `Quality` mide los cuadros y, si no llega, saca
en orden: particulas y brillo, hileras del fondo, resolucion.

## Verificaciones

```
node scripts/patas-arriba/check-chunks.ts          # cada tramo por separado
node scripts/patas-arriba/check-courses.ts 1000    # 1000 semillas de 150 s, exhaustivo
node scripts/patas-arriba/check-net.ts 200         # rival con demora, variacion y perdidas
node scripts/patas-arriba/estimate-runs.ts         # cuanto dura una partida (modelo)
node scripts/patas-arriba/qa.mjs                   # tres navegadores, con `npm run dev`
node scripts/patas-arriba/perf.mjs chromium 4      # 60 s con la CPU frenada 4x
node scripts/patas-arriba/fake-room.ts             # sala de 8 con un Supabase de mentira
node scripts/patas-arriba/cover.mjs                # regenera la portada
node scripts/patas-arriba/video.ts salida.mp4      # video de 30 s (el archivo no se versiona)
```

Los `.ts` corren directo con Node 22.18 o mas nuevo.

## Gotchas

- **`Math.sin` solo en `render/` y en la sacudida.** Si aparece en `sim/`, dos
  navegadores pueden dar metros distintos.
- **La cuenta es mas corta al reintentar** (`COUNTDOWN_STEP_AGAIN`): son 1.5 s en vez de
  3. En sala siempre es la larga.
- **Los andamios se dibujan en MI paso**, pero un rival va atras: `Rivals` le corrige la
  altura mientras esta parado en uno (`lift`), si no se lo veria flotar.
- **El titulo "ARRIBA" esta espejado por CSS**, con `aria-label` para lectores de
  pantalla.
