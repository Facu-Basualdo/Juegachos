# La Pared (`la-pared`)

Programa de concursos de los 80: viene una pared de goma espuma con un agujero en forma de pose y hay que poner el cuerpo igual antes de que llegue. El que no encaja termina en la pileta con un patito. Three.js, solo (ranking) y en salas (misma pared para todos, sin game server). Estetica: ver [DESIGN.md](DESIGN.md) ("Sábado a la Noche").

## Controles

Flechas (o WASD) y ESPACIO; cada toque cambia **una** parte: ← brazo izquierdo y → brazo derecho (abajo, al costado, arriba, y vuelve), ↑ levanta una pierna, ↓ abre las piernas, ESPACIO agacha. En el celu, cinco botones abajo con el dibujo de cada pose, en el orden del cuerpo. Se mira **de atras**: la izquierda de la pantalla es el brazo izquierdo y nada esta espejado. Las primeras cuatro paredes las teclas flotan al lado de la parte que mueven.

## Archivos

- `game/poses.ts` — el corazon. Una pose son cinco valores; `skeleton()` saca las articulaciones y `holeOutline()` el contorno del agujero (marching squares sobre la distancia al cuerpo engordado). El muñeco, el agujero de la pared, la pantalla gigante y los dibujitos del HUD salen de la **misma** cuenta: no se pueden contradecir. `POSES` es la lista elegida a mano, en tres mazos de dificultad; la pose de descanso no esta, asi el que no toca nada pierde en la primera.
- `game/Show.ts` — la simulacion, pura. **Metodo aprobado por el programador** (2026-12-23): se compara la pose, no los pixeles. `buildShow(seed)` arma las `MAX_WALLS` paredes con su horario; `Show` lleva pose, paredes pasadas y eventos. Paso fijo de 1/120 s.
- `game/Stage.ts` — la escena: camara, pared, concursantes (`play` / `stuck` / `air` / `pool` / `dry`), pantalla, papelitos y chapuzones. `game/studio.ts` arma el estudio y las paredes; `game/models.ts` los concursantes (con resorte entre poses) y el conductor.
- `game/Rivals.ts`, `game/Hud.ts`, `game/SoundEffects.ts` (cortina de tecno-pop que se acelera), `game/Loop.ts` (paso fijo + calidad automatica, igual que Buscaoro), `game/devRoom.ts` (sala falsa: `?dev=NICK&roster=A,B&code=X&lag=300&loss=0.2`).

## Reglas y tuning (`constants.ts`)

- Cada pared tarda `TIME_FIRST * TIME_DECAY^i` con piso `TIME_MIN`, y desde ahi baja `TIME_CREEP` por pared hasta `TIME_FLOOR` (sin eso, el que aguantaba el ritmo llegaba siempre a las 40), mas `TIME_PER_KEY` por tecla que pide la silueta. Apretar al azar da 0 de mediana.
- Al pasar, el cuerpo vuelve a la pose de descanso.
- Trucos: `dark` (la pantalla gigante se queda sin señal), `late` (el agujero viene tapado hasta `LATE_AT`) y `swap` (en `SWAP_AT` cambia de silueta, o una de cada tres veces amaga y no cambia: si cambiara siempre convendria ignorar la primera). Nunca sale el mismo dos veces seguidas. El sonido de "listo" compara con la silueta que se **ve** (`shown()`), no con la que vale: si no, delataba el truco.
- Puntaje: `paredes * 1000 + estilo` (0-999, lo temprano que se clavo cada pose). El estilo solo desempata y no se muestra: el ranking dice "14 paredes".

## Salas

Semilla `la-pared:codigo:ronda:vencimiento` (el vencimiento cambia en cada revancha). Cada pantalla juzga a su propio jugador contra su propio reloj; viaja un solo tipo de mensaje con el estado completo (pose, paredes, puntaje, si se cayo) y un numero de orden, al cambiar algo (los cambios de pose se juntan, `SEND_GAP`) y cada 2 s. Medido con ocho: ~14/s jugando y 63/s con todos machacando teclas. Un rival que la sala da por ausente se descarta a los 4 s de silencio; uno presente, a los 14.

La ronda termina cuando no queda nadie, o cuando el ultimo en pie ya paso mas paredes que todos: no se lo hace seguir solo. Un corte de red ajeno **no** le cierra la partida al que sigue en pie (`STALE_PLAYING_MS`), y el que termino avisa `f: 2` para que nadie lo siga esperando. Despues va la foto final (`FINALE_TIME`) y recien ahi se reporta. El reporte de `pagehide` es un intento: el navegador lo puede cortar, asi que quien cierra la pestaña antes de la foto final puede perder su puntaje. Por eso `report()` **no** borra la partida guardada: al recargar se retoma caido y con su puntaje, en vez de jugar de nuevo.

El que ya se cayo puede chapotear con las flechas (cosmetico: viaja como `q`).

Recargar en una sala retoma con el reloj que corria, que se fija al empezar la cuenta; si en el medio paso una pared, cuenta como caida.

## Portada

`scripts/covers/la-pared/`, con los mismos modelos: `node scripts/covers/shot.mjs la-pared`.
