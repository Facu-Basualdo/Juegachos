# Space Rush

(El título es "Space Rush"; el id sigue siendo `vector-rush` en todos lados: carpeta, rutas, ranking y sala.)

Nave en tercera persona por un corredor espacial. Se vuela en **cuatro direcciones** para pasar por adentro del **marco ámbar** de cada campo de rocas, hielo o chatarra, cada vez más rápido y más seguido. Cada campo suma 1; agarrar la **celda verde** que a veces hay adentro del marco suma 3 más. Estética: ver `DESIGN.md`.

Controles: flechas o WASD; con el dedo (o el mouse apretado) se arrastra y la nave vuela hacia ese lado respecto del centro de la pantalla.

**Temporada 2 del ranking** (`scoring.season` en `meta.ts`, récord local en `vector-rush-best:2`): cambiaron la curva y el puntaje. Si se vuelven a tocar de modo que las marcas dejen de compararse, subir las dos.

## Módulos

Puros (sin Three ni DOM, se pueden simular en Node):

- `game/constants.ts` — todo el tuning. **Empezar por acá.**
- `game/Pace.ts` — la curva de dificultad: velocidad, intervalo, ancho del carril y presión en función del **tiempo**, y `distanceAt` (la integral exacta de la velocidad).
- `game/Course.ts` — genera el recorrido por secuencias, con semilla.
- `game/shipMotion.ts` — la física de la nave en un eje (`stepAxis`) y cuánto alcanza en un intervalo (`reachIn`). La usan la nave y el generador.
- `game/layout.ts` — corredor apaisado o girado y distancia de la cámara.
- `game/Rng.ts` — PRNG sembrable y `hashSeed`.

Juego y vista:

- `game/Game.ts` — escena, estados, bucle, choque, sala.
- `game/FieldTrack.ts` — los campos en pantalla (reciclados), cruces y colisión.
- `game/LaneView.ts` — marcos, esquinas del próximo y pared rayada.
- `game/DebrisView.ts` — objetos de todos los campos en 4 `InstancedMesh`.
- `game/CellView.ts` — celdas de energía.
- `game/Player.ts`, `EngineTrail.ts`, `Explosion.ts` (bola de fuego y chispas), `Space.ts` (fondo), `Hud.ts`, `InputController.ts`, `SoundEffects.ts`, `dotTexture.ts`, `mathUtils.ts`.

## Dificultad: manda el tiempo entre campos

Lo que se elige es **cuántos segundos hay entre un campo y el otro** (`INTERVAL_*`, de 1.25 a 0.53); la separación en unidades sale de integrar la velocidad sobre ese intervalo. Todo sigue la misma intensidad `1 - exp(-t / 50)`: sube rápido el primer minuto (0.70) y suave después (0.91 a los dos minutos), sin tocar el techo.

Cada campo tiene su **distancia fija** sobre el recorrido y su `z` es esa distancia menos lo avanzado. No volver a una posición de aparición que se acumula: así estaba antes, no se compensaba con el avance, y la separación se iba de 38 a 256 unidades (de 1.1 a 3.3 s entre campos): el juego se vaciaba y se hacía más fácil.

## Recorrido: secuencias

`slalom` (lado a lado), `oleaje` (arriba y abajo), `escalera` (siempre para el mismo lado), `espiral`, `tunel` (angosto, seguido y casi derecho), `salto` (de una punta a la otra, con más tiempo) y `respiro` (ancho y tranquilo). Salen de una bolsa mezclada, sin repetir hasta pasar por todas, con un respiro cada dos. Cada una usa un solo tipo de objeto. El intervalo y el ancho relativos están en `SEGMENTS`.

**Siempre se puede pasar.** El carril se corre como mucho `reachIn(intervalo)`: lo que alcanza la nave aunque viniera a fondo para el otro lado (la inercia se come `2 / PLAYER_SMOOTHING`), menos `HUMAN_MARGIN` (0.14 s), y descontando lo que se achica el carril. Vale desde cualquier punto seguro del marco anterior. Una secuencia nueva no tiene que preocuparse: `Course.next` recorta el destino al final.

`PRESSURE_*` es qué parte de ese alcance se pide. Con eso y los intervalos se ajusta la dificultad sin romper la garantía.

## Celdas de energía: el riesgo

Van corridas del centro hacia el borde, del lado **más lejano** según de dónde se viene, y nunca son obligatorias. Al principio el carril es ancho y salen baratas; después quedan cerca del borde. Se probó primero premiar el roce del marco y se descartó: con la puntería de una persona (error de ~0.3 unidades) rozar a propósito es morir, y no convenía nunca.

## Colisión

El campo es una **pared entera** con un hueco: afuera del marco se choca aunque ahí no haya una roca. Los objetos son decorado; el rayado rojo es lo que muestra la pared. Se compara el casco (`PLAYER_HALF_*`, sin las alas) con el hueco, con `COLLISION_TOLERANCE` de perdón. La posición de la nave se interpola al instante exacto del cruce y `stepAxis` es la solución exacta, así que da igual a 30 que a 165 Hz.

## Pantalla parada

El corredor mide 18 x 12. En un celular parado no entraba y la nave se iba de la pantalla, así que con `aspect < 1` se gira a 12 x 18 y la cámara se aleja lo justo. Como la nave vuela igual en los dos ejes y el generador trabaja en eje **largo / corto** (no x / y), es la misma prueba. El giro se decide al largar; si se rota el teléfono en plena corrida solo se reencuadra.

## Detalles que no se ven

- **Overlay del game over 550 ms después del choque**, para ver la explosión. `menuVisible` bloquea el reinicio en esa ventana: sin eso se perdía el envío del puntaje.
- **El recorrido ya se ve durante la cuenta** 3/2/1/YA: se acerca despacio hasta la largada.
- **El canvas lleva `touch-action: none`**: sin eso el navegador puede quedarse con el arrastre y cortar el timón.
- **Nada brillante adentro del corredor que no sea información**: las estrellas nacen afuera, la estela se apaga antes de la cámara (`FADE_Z_*`) y el faro cae suave. Antes las tres cosas dejaban discos borrosos encima de los carriles.
- Los campos desaparecen apenas pasan la nave (`DESPAWN_BEHIND`), no la cámara.
- `prefers-reduced-motion`: sin sacudida, destello más bajo y título fijo.

## Sala

`initRoomMode("vector-rush", ...)`: una partida por ronda, puntaje a la sala. La semilla sale de `código:ronda`, así todos vuelan **el mismo recorrido**. Una nave quieta choca sola en pocos segundos (11 s como mucho en 2000 recorridos), por eso no declara `roomTimeLimitSec`.

## Números de referencia

Piloto simulado (una pulsación por carril, con demora y error al soltar), mediana de duración: novato 32 s, medio 70 s, bueno 157 s. Riesgo por campo del medio: 0.3% a los 15-30 s, 1.3% a los 45-60 s, 4.1% a los 90-120 s, 6.4% a los 2-3 minutos.
