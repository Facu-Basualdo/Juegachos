# Torre Infinita (`stack-tower`)

Apilar bloques con un solo boton (Espacio, clic o toque): el bloque cruza por encima de la
torre, se suelta, y lo que sobra se corta. Canvas 2D puro, sin assets: todo el papel se
dibuja por codigo. Direccion de arte en `DESIGN.md` ("Teatro de Papel"). No confundir con
Skyline (`city-bloxx`): aca los bloques son pliegos de papel, sin ventanas, y no hay grua ni
equilibrio.

## Reglas

- **Encastre**: el desvio se compara con `PERFECT_EPS` (6 unidades; la base mide 240). Adentro
  es perfecto y el bloque conserva el ancho; afuera se corta el sobrante; si queda menos de
  `MIN_OVERLAP` termina la partida.
- **Puntaje**: 1 por piso + 1 por perfecto. Nada mas (la racha no da puntos, da ancho).
- **Racha**: desde `STREAK_TO_GROW` (3) perfectos seguidos cada perfecto devuelve ancho
  (`growFor`: de 16 a 4 unidades, se agota con la altura), para los dos lados y sin pasarse
  nunca de la base. Las tres estrellas de la etiqueta lo muestran.
- **Movimientos** (`motion.ts`): `steady`, `pause` (se frena en las puntas; broches), `swing`
  (seno; globo) y `dart` (acelera durante el cruce; avioncito). Se estrenan de a uno en los
  pisos 10, 20 y 35 con un cartel, nunca salen dos seguidos y la tabla es fija por piso: igual
  para todos, tambien en sala. El lado de entrada se alterna.
- **Velocidad** (`speedFor`): sube de forma saturada mas una suba lineal chica
  (`SPEED_CREEP`), que es lo que hace finita cualquier racha. Cada franja de altura arranca
  con un respiro (0.86) y se apura (1.06) en 9 pisos.
- Ranking en **temporada 2** (`season` en `meta.ts`); el mejor local usa
  `stack-tower:best:2` y el mejor piso `stack-tower:best-floor:2` (la linea "Tu récord").

## Modulos (`game/`)

- `constants.ts` — todo el tuning. `bands.ts` — las franjas de altura.
- `motion.ts` y `Tower.ts` — las reglas, **puras** (sin DOM): se pueden simular en Node.
- `Game.ts` — estados, bucle, sala y ranking. `InputController.ts` — un boton.
- `Camera.ts` — paralaje por profundidad, seguimiento, golpe (resorte a paso fijo) y el
  retroceso final. `Renderer.ts` — la torre, el bloque que cruza y la lamina del final.
  `Effects.ts` — pedazos, papel picado, pelusa y etiquetas.
- `Hud.ts`, `SoundEffects.ts`.
- `art/paper.ts` — la "mesa de corte": formas, filo, sombra, grano y `PaperStock`, que hornea
  cada recorte una vez a la escala de la pantalla. `art/city.ts`, `sky.ts`, `space.ts`,
  `props.ts` — los recortes. `art/layout.ts` — que va donde. `art/Scenery.ts` — cielo y
  capas. `art/BlockArt.ts` — un bloque. `art/glyphs.ts` — letras y numeros recortados (solo
  estan las letras que se usan: T O R E I N F A Y y los digitos).

## Decisiones que no se ven en el codigo

- **El encastre se juzga a la hora del toque** (`event.timeStamp`), no en el ultimo cuadro:
  `Game.onPress` adelanta la simulacion hasta ese instante. A 30 fps un cuadro dura mas que la
  ventana del perfecto. Como la posicion es una funcion del tiempo y no se integra, el mismo
  guion de toques da el mismo resultado a cualquier fps.
- **El dibujo del encastre va atras de la regla**: el bloque flota 15 unidades y cae en 75 ms,
  pero el resultado ya esta decidido al tocar.
- **Las sombras suaves no se dibujan por cuadro**: `shadowBlur` es caro y ademas ignora la
  transformacion (por eso `Sheet` lo multiplica por la escala). Los recortes se hornean de a uno por
  cuadro al abrir. Un recorte nuevo tiene que entrar en `ALL_SPRITES` o se hornea en plena
  partida.
- **Paralaje**: `layerScale(depth)` es perspectiva real; sin eso, al retroceder la camara el
  fondo no acompana. El color de cada tira de cielo sale del piso que tiene detras
  (`Camera.floorAt`), asi la lamina final queda alineada con la torre.
- Una pieza con profundidad menor a 0.55 tarda demasiado en pasar y se ve desde franjas que
  no son la suya (el sol desde la calle).
- **Pantallas altas**: la camara arranca mas arriba, y `Scenery.drawFloaters` sube el decorado lo
  mismo (`raise`) para que en el celu no se vea el atardecer desde la vereda.
- **El estampado esta atado a la x del mundo**: bloque y pedazo cortado muestran cada uno su
  parte de la misma hoja.
- Las estrellas de la racha son una imagen de fondo y no un `clip-path`: animar un recorte daba un
  tiron de ~100 ms en el primer perfecto.
- La tarjeta final se mide (`Hud.freeArea`) para encuadrar la torre al costado (escritorio) o
  arriba (celu). Solo se mide con la partida terminada: obliga a recalcular el layout.
- **Toque**: el arranque va por `pointerdown` sobre el container (la pantalla de inicio tapa
  el canvas). Si la tarjeta tiene scroll, sobre ella se usa `click`, asi desplazarla no reinicia.
  Mantener apretada la tecla no repite (`e.repeat`).

## Sala

`initRoomMode("stack-tower", { getScore, onStart })`, una partida por ronda. Quieta no termina
nunca: por eso `roomTimeLimitSec: 180`.

## Curva medida

Simulando `Tower` con error de tiempo gaussiano (600 partidas; pisos p10 / mediana / p90):
55 ms: 17 / 22 / 27. 42 ms: 23 / 28 / 35. 30 ms: 33 / 41 / 50. 20 ms: 54 / 66 / 77. 13 ms:
91 / 109 / 127 (unos 78 s). 5 ms, ya inhumano: 401 / 454 / 504, y tambien termina.
