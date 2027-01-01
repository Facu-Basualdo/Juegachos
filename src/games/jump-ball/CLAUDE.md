# Bounce Rush (`jump-ball`)

Corredor infinito en 3D (Three.js) sobre islas flotantes al atardecer. La bola salta sola y
el jugador solo la lleva a izquierda o derecha para caer siempre en una isla. El que no le
emboca a ninguna se cae al mar de nubes. Arte: `DESIGN.md` ("Last Light Archipelago").

Puntaje = metros de la ultima isla pisada + 10 por gema (`POINTS_PER_GEM`). **Temporada 2**
del ranking (`season: "2"` en `meta.ts`, record local en `jump-ball:best:2`): antes se
contaban filas y los numeros no se comparan.

## Modulos

Logica (`game/`), sin nada de Three.js ni DOM, asi se puede simular en Node:

- `constants.ts`: todos los numeros. Ajustar aca primero.
- `pace.ts`: el ritmo como funciones puras del tiempo: duracion del salto, velocidad,
  distancia (integral exacta), dificultad y cuanto puede pedir un cruce.
- `course.types.ts`: `Row`, `Tile`, `Gem` y `tileX` (donde esta una isla en un instante).
- `patterns.ts`: los tramos (sendero, curva, zigzag, bifurcacion, galope, campo, hongos,
  desvio, lajas, balsas, zarzal, respiro) y la version facil de cada especial.
- `Course.ts`: encadena patrones desde una semilla y **comprueba cada uno**.
- `Run.ts`: una partida: avance, movimiento lateral, aterrizajes, gemas y muerte.
- `rng.ts`: mulberry32 y semilla desde texto.

Lo demas: `Game.ts` (estados y bucle), `InputController.ts`, `Hud.ts`, `SoundEffects.ts`,
`tips.ts` (aviso de cada especial, solo en las 3 primeras partidas que aparece).

Dibujo (`game/view/`): `atmosphere.ts` (paleta por momento del dia y uniforms compartidos
por todos los materiales), `worldMaterial.ts` (material unico de lo solido + `Batch`, la
malla instanciada que se rellena cada cuadro), `MeshBuilder.ts`, `pieces.ts` (baldosas y
gema), `landmarks.ts` (islas del paisaje), `IslandField.ts` (dibuja las filas), `Scenery.ts`
(paisaje en tres capas y nubes sueltas), `Sky.ts` (cupula y mar de nubes), `Ball.ts`,
`Trail.ts`, `LandingMarker.ts`, `Particles.ts`, `Halos.ts`, `CameraRig.ts`.

## Como funciona

**Todo el avance depende del tiempo.** El jugador no controla la velocidad, asi que el
segundo exacto en que se pisa cada fila (`row.t`) se conoce al generarla y `row.z` sale de
`distanceAt(row.t)`. El salto dura de 0,59 s al empezar a 0,38 s y despues de los 130 s se
sigue acortando despacio hasta 0,31. La bola esta siempre en `z = 0`; las filas se dibujan
en `distancia - row.z`.

**El recorrido se valida, no se supone.** `hopLoad` mide que parte del salto se va en cruzar
a fondo de una isla a otra, aterrizando comodo y no en el borde. `Course.passable` exige que
desde CADA isla pisable (tambien las de la ruta dificil) salga un salto que entre en
`loadLimit` (50% al principio, 80% como techo). Si un patron no pasa se vuelve a tirar; si
ninguna tirada sirve va `puente`, que en la practica no sale nunca. No hay callejones.

**Todo patron termina en UNA isla firme**, asi cualquiera sigue a cualquiera. Un patron nuevo
tiene que respetar eso, y agregarse a `OPTIONS` en `Course.ts` con sus pesos.

**Un solo test de suelo:** `tileUnder(row, x, t)` decide la muerte, el aro de aterrizaje y la
sombra. Si alguno usara su propia cuenta, la pantalla mentiria.

**Independiente de los fps:** `Run.advance` corta el paso en el instante exacto de cada
aterrizaje e interpola `x` en el de cada gema.

## Baldosas especiales

Cada una entra con una presentacion facil (`UNLOCK`, `LESSONS`) y recien despues se mezcla.

- **Hongo** (9 s): salto de dos tiempos, pasa por arriba de la fila siguiente. Las gemas en
  el aire son solo para el que salto desde el hongo.
- **Laja** (22 s): se rompe al pisarla **y se lleva a la siguiente de su hilera** (`column`),
  atadas por piedritas. Como la bola nunca vuelve atras, romperse sola no cambiaria nada: lo
  que obliga a decidir es la de adelante. Las gemas estan en una sola de las dos alternancias.
- **Balsa** (36 s): va y viene por una soga que muestra hasta donde llega.
- **Zarza** (52 s): pincha. Su zona es mas chica que el dibujo, y si se superpone con una isla
  gana la isla.

## Detalles que no son obvios

- **Aterrizaje:** el aro esta en la fila a la que va a caer la bola (dos adelante desde un
  hongo). Lleno sobre suelo, cortado y con cruz sobre el vacio o una zarza. En una balsa usa
  donde esta ahora, no donde va a estar: si no, el aro y el dibujo se contradicen.
- **No hay mapas de sombras.** El sol esta de frente y la sombra real caeria hacia la camara,
  que es justo la que no sirve para aterrizar.
- **Las instancias no pueden llevar escala negativa** (se dan vuelta las caras): la variedad
  sale de girar PI, por eso los puntos de los costados del contorno estan fijos en radio 1.
- **La largada ocupa los tres carriles** y `InputController.reset()` olvida el puntero al
  largar: nadie pierde por donde tenia el mouse cuando termino la cuenta.
- **El puntero se escucha en el container**, no en el canvas: el dedo que arranca se apoya en
  el overlay. Gana el ultimo control usado (una tecla suelta al mouse hasta que se mueva).
- **Camara:** `CameraRig` mezcla un plano apaisado y uno para el celu parado segun la
  proporcion. Si cambia `LANE_X`, revisar que los tres carriles entren a 390x844.
- **El dia dura 2900 m** y vuelve a empezar; depende de los metros.
- `prefers-reduced-motion` apaga la sacudida y la apertura del lente.

## Modo sala

`initRoomMode` con `getScore` / `onStart`, una partida por ronda. La semilla es
`codigo:ronda`, asi que **todos corren el mismo recorrido** (la revancha, que vuelve a la
ronda 1, lo repite). Quieto se pierde solo (entre 2 y 22 s medidos), no necesita
`roomTimeLimitSec`.

## Ajustar la dificultad

La logica corre en Node (empaquetar `Run.ts` con rolldown). Medido con un piloto con retraso
de reaccion, error de punteria y distracciones, 2000 partidas por perfil: novato, mediana
57 s; medio, 108 s; bueno, 204 s. Un piloto sin errores llega a 400 s en 300 de 300
semillas. Los perfiles son supuestos: sirven para comparar cambios, no para predecir a una
persona. Al tocar patrones o `pace.ts`, volver a medir las dos cosas: que el piloto perfecto
pase siempre y que el riesgo por tramo suba parejo.
