# Neon Vortex (`neon-cylinder`)

Una esfera rueda por adentro de un túnel y tiene que pasar por la abertura de cada disco que viene. Izquierda / derecha giran (control directo, sin inercia, a propósito: es lo simple que funciona); **saltar** cruza al lado opuesto. El túnel cambia de zona cada ~17 s. La dirección de arte está en `DESIGN.md`.

Revisión de 2027-01: generador nuevo, salto táctil, zonas, núcleos. El ranking arrancó de cero (`season: "2"` en `meta.ts`, mejor local en `neon-cylinder-best:2`).

## Controles

- Girar: flechas / A D, o mantener apretado un lado de la pantalla (manda el último dedo apoyado).
- Saltar: Espacio (también arriba / W), o el botón SALTAR (`data-jump`). Es un botón y no un "toque corto" porque en el juego rápido las correcciones de giro son toques de una décima y cada una sería un salto sin querer.

## Puntaje

- 1 por disco.
- 5 por **núcleo** (rombo lima): siempre fuera de la línea fácil, a mitad de camino entre dos discos o adentro de una rendija angosta (patrón `horquilla`).
- 2 extra por pasar **por el ojo**: cruzar un disco justo en el medio de un salto, por el agujero central (ventana de ~85 ms). Errarle es chocar, salvo que la abertura de salida o la de llegada cubra.

## Módulos

Simulación, sin DOM ni Three (`game/course/`, se puede correr entera en Node):

- `difficulty.ts`: velocidad, compás, tamaño de abertura, reacción y tolerancia de giro en función del segundo de partida. **Ajustar acá primero.** `distanceAt` es la integral exacta de `speedAt`: si cambia una, cambia la otra.
- `patterns.ts`: los 11 patrones como pasos relativos, desde qué segundo sale cada uno y cuáles son propios de cada zona.
- `reach.ts`: cuánto tarda la maniobra de un disco al siguiente, y el choque (`fits`).
- `Course.ts`: arma el recorrido desde una semilla (PRNG en `rng.ts`).
- `Run.ts`: una partida (avance, salto, choques, núcleos, puntaje), con pasos de 1/120 s como mucho.
- `Pilot.ts`: piloto automático con reacción, puntería y distracciones. Juega la demo de la pantalla de inicio y sirve para probar el generador.

Dibujo (`game/view/`): `Stage` (renderer, bloom, calidad adaptativa), `Atmosphere` (uniforms compartidos de zona), `glsl.ts` (cielos y utilidades), `Tunnel`, `GateField`, `OrbField`, `Ball`, `Trail`, `Sparks`, `CameraRig`, `zones.ts` (paletas, tramas, melodías).

`Game.ts` une todo y lleva los estados (`ready` / `countdown` / `playing` / `dying` / `gameover`); `Hud.ts`, `InputController.ts`, `SoundEffects.ts`.

## Cómo se garantiza que siempre se puede pasar

Cada disco tiene **hora de llegada**, no posición: la distancia sale de `distanceAt(hora)`. El tiempo entre dos discos es el mayor entre el compás del patrón y `reacción + worstManeuver`, que es la maniobra más cara desde **cualquier** punto por el que se pudo pasar el disco anterior (bordes y rendija del premio incluidos), girando o saltando. Entonces no hay callejones sin salida ni hace falta validar después. Las rendijas con premio y los núcleos a mitad de camino también suman su propio tiempo. (Antes la separación se acumulaba sin descontar el avance: pasaba de 25 a 155 unidades y el juego se vaciaba.)

Números con 400 semillas por perfil (piloto en `Pilot.ts`): reacción 0,32 s, mediana 29 s; 0,23 s, 58 s; 0,17 s, 108 s; casi perfecto, más de 5 min. Discos cada 0,88 s al arrancar, 0,62 s al minuto, 0,51 s a los 5 min, y siempre a 17-25 unidades. Una partida quieta muere sola antes de los 8 s (por eso no declara `roomTimeLimitSec`). Si se toca la dificultad, repetir esa simulación.

## Gotchas

- **NaN + bloom = pantalla negra.** Con MSAA, un triángulo chico evalúa el centro del píxel afuera de sí mismo y los varyings se extrapolan; un `pow` de un negativo da NaN y el bloom lo desparrama a toda la pantalla. Todo fragmento sale por `safe()` o acota sus varyings.
- Nada de backticks en los comentarios de GLSL: cierran el template string.
- **El cielo es función de la pantalla** (`sky()`), no un objeto: la niebla y los huecos de la pared lo muestran directo. Por eso el tubo es opaco y no hay orden de transparencias.
- Las zonas van de a dos en los uniforms (`[0]` actual, `[1]` la que viene) y se separan por distancia (`uBoundary`).
- `GateField` dibuja todos los discos en una llamada: cada gajo macizo es una instancia de una malla de tamaño 1 que el shader curva. El disco sobra hacia afuera (`OUTER_RADIUS`) y la pared lo recorta, así encaja en los tubos hexagonales.
- El ángulo lógico cambia al **empezar** el salto; `Run.radial` da la posición sobre la cuerda. Durante el salto valen la abertura de salida (primer 62%) y la de llegada (último 62%).
- El choque usa una esfera más chica que la que se ve (`HIT_HALF_ANGLE`).
- En vertical la cámara se aleja y abre el campo para que entre el aro completo (`CameraRig.resize`).
- Calidad: si el promedio baja de ~42 fps, `Stage.probe` baja la resolución y después apaga el bloom.
- `prefers-reduced-motion`: sin sacudida, balanceo ni empuje del campo visual.

## Modo sala

`initRoomMode("neon-cylinder", ...)`. En sala la semilla sale de `código:ronda`, así todos corren el mismo túnel. Una partida por ronda; al morir reporta con `room.reportScore`. `getScore` devuelve 0 antes de arrancar porque ahí `run` es la demo.
