# Buscaoro (`buscaoro`)

Un carpincho minero, un gancho que se balancea y 60 segundos. Un solo boton: ESPACIO (o un toque) suelta el gancho; si lo que trae es basura, otra vez lo suelta. Three.js. Se juega solo (ranking) y en salas (cada uno en su pantalla, misma mina, sin game server). Mecanica inspirada en Gold Miner; arte, objetos y nombre propios. Estetica: ver [DESIGN.md](DESIGN.md) ("El Corte").

## Archivos

- `game/Dig.ts` — la simulacion, pura (sin dibujo ni red): `step(dt)`, `press()` y una lista de `events`. **Metodo aprobado por el programador** (2026-12-23): pendulo por formula cerrada (`swingAngle`, un seno aplanado para que la velocidad angular sea casi pareja) + maquina de estados del gancho (`swing` / `out` / `back` / `descend` / `stun`), paso fijo de 1/120 s.
- `game/Mine.ts` — los objetos (`ITEMS`: radio, valor, velocidad de subida, si es basura), las recetas de cada capa y `buildLayer(seed, layer)`, puro y sembrado. El topo se mueve con `moleX(item, t)`, tambien por formula.
- `game/Stage.ts` — la escena: camara, luces, objetos, efectos y las dos escenas del final. Lee el estado de `Dig` y no decide nada. `game/world.ts` arma la pared tallada, el piso, los cerros, el cielo, los fosiles y los cristales; `game/models.ts` los objetos, el carpincho, la zorra y el torno; `game/geo.ts` ruido y ayudas de geometria. Todo por codigo, sin archivos.
- `game/Rivals.ts` — los demas de la sala: solo se animan con lo que avisan.
- `game/Loop.ts` — paso fijo + `Quality`: si el equipo no llega baja por escalones la resolucion, el brillo y las sombras, **mira si sirvio** y si no (pantalla de 50 Hz, ahorro de bateria) vuelve atras; si despues sobra tiempo, sube. Nunca toca la jugabilidad. Todos los escalones usan los mismos programas de GPU (`Stage.setQuality`): apagar `castShadow` o saltear el composer recompilaba materiales y congelaba 2 s la partida.
- `game/devRoom.ts` — sala falsa de desarrollo: `?dev=NICK&roster=A,B&code=X&lag=300&loss=0.2`, una pestaña por nickname.

## Escena 3D: lo que no se ve en el codigo

- **Camara descentrada** (`moveCamera`): se escribe la matriz de proyeccion a mano (`elements[8]` y `[9]`) para que el plano z = 0, donde pasa todo el juego, quede siempre derecho y a escala aunque la camara se mueva. El balanceo es solo paralaje. `project()` da el pixel de un punto y con eso el HUD ubica los textos.
- **Pocas mallas**: las partes de cada modelo que comparten material se juntan con color por vertice (`merge` + `paint`). Los halos, las chispas y el humo son `InstancedMesh`.
- **`warm()`** dibuja una vez todos los modelos y las tres capas al cargar la pagina: sin eso, el primer uso de cada material trababa un cuadro.
- El brillo (`UnrealBloomPass`) va a un cuarto de resolucion a proposito.
- Al bajar de capa se mueve la tierra, no la camara: el carpincho, el pasto y los nichos quedan quietos.
- Medido en una M5 con GPU: 100-120 cuadros por segundo a 1280x800@2 y en vertical @3, tambien con la CPU frenada 4x.

## Reglas y tuning (`constants.ts`)

- Tres capas de 20 s: a los 20 y 40 s, apenas el gancho esta arriba, el ascensor baja (`descend`, 1.1 s) a una capa mas rica y mas peligrosa. El balanceo se acelera un poco por capa.
- **Racha** (`STREAK_STEP` 0.5, tope x3): cada cosa que vale `GOOD_VALUE` (50) o mas suma; errarle, traer basura hasta arriba o volar un barril la corta. **Tirar la basura no la corta** (cuesta tiempo, que ya es bastante). Existe por balance: sin ella, apretar sin mirar rendia el 70% de lo que saca un jugador medio. Medido con 300 partidas por bot: no tocar 0, apretar sin parar ~3050, jugador medio ~6550, muy bueno ~7200, perfecto ~8500 (mediana).
- `REEL_EMPTY` es lento a proposito: errarle cuesta tiempo.
- **Solo la basura se puede soltar** (`junk`): un doble toque nunca tira oro. `RELEASE_GUARD` evita soltarla con el mismo golpe.
- `buildLayer` vuelve a sortear una capa si al empezar quedan menos de 3 cosas buenas a tiro, y deja despejado el tunel del topo mientras se pueda.
- La heladera es basura (se puede soltar) pero un tercio de las veces trae $700: soltarla y cuidar la racha, o traerla y jugarsela, es la apuesta. El cofre puede traer murcielagos (aturden).
- Lo que cuelga cuando se acaba el tiempo no cuenta.

## Salas

Semilla `buscaoro:codigo:ronda:vencimiento`: todos la misma mina. El vencimiento de la ronda es el mismo en todas las pantallas y cambia en cada revancha; sin el, "Volver a la sala" repetia la mina. Por el canal de la sala viajan solo eventos (`h` engancho, `m` nada, `b` llego arriba, `x` exploto, `r` solto, `p` recordatorio cada 2 s), ~1 por segundo por jugador: con 8 son unos 10/s. Todos llevan el puntaje completo y un numero de orden, asi uno perdido o desordenado no importa. Al terminar se espera hasta 8 s el final de los demas, se muestra la fila de montañas (`PODIUM_TIME`) y recien ahi se reporta: si se reportara antes, la sala taparia el final.

Recargar en una sala retoma con el reloj que corria (`roomRun.ts`): sin eso, el que recarga conoce la mina y tiene un minuto entero de nuevo. Se guardan tambien los ids de lo ya sacado: si la mina se rellenara, recargar serviria para cobrar dos veces lo mismo.

Con la pestaña oculta el tiempo sigue corriendo en sala (intervalo de `Loop`) y se pausa jugando solo. La partida termina sola al minuto; `roomTimeLimitSec: 90` es la red.

## Portada

Por codigo, con los mismos modelos: `scripts/covers/buscaoro/` y `node scripts/covers/shot.mjs buscaoro`.
