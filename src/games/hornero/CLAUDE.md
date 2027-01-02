# Hornero (`hornero`)

Laberinto en grilla de 15x13: un hornero junta toda la comida del patio mientras lo persiguen. Un picotazo levanta una hilera de barro hasta el primer obstaculo; si adelante ya hay barro, rompe la hilera entera. Pedido el 2026-12-23 (el programador paso un juego de Poki como referencia de genero, con libre albedrio): personajes, arte, patios, sonido y reglas extra son propios. **No sumar nombres, personajes ni mapas de otro juego.** Direccion de arte en `DESIGN.md`.

## Archivos

- `game/World.ts` — todas las reglas, **sin DOM**: `step(dt)` a paso fijo y una lista `events` que el Game vacia. Se puede correr en Node (asi se balanceo, con un bot).
- `game/levels.ts` — los 12 patios en ASCII y las oleadas de comida como patrones simetricos. Despues del 12 vuelven a empezar, espejados vuelta por medio, mas rapidos y con un tordo extra.
- `game/Renderer.ts` + `game/Sprites.ts` — canvas 2D, todo por codigo. Piso y bloques se pintan una vez por tamaño; por cuadro solo se copian.
- `game/Arena.ts` + `game/HorneroProtocol.ts` — el mapa compartido de la sala.
- `game/Rivals.ts` + `game/RivalBoards.ts` — la sala cuando no hay game server.
- `game/Input.ts` — teclado (pila de teclas por jugador) y joystick flotante.
- `game/devRoom.ts` — sala falsa para desarrollo: `?dev=A&roster=A,B,C&code=X`, una pestaña por nombre.

## Reglas que no se ven a simple vista

- **Don Overo** esta en todos los patios (no figura en el mapa): sale de la esquina mas lejana a los `OVERO_DELAY` segundos y persigue siempre, embistiendo el barro. No se lo puede hornear, solo demorar o dormir. Lo pidio el programador: que se vea a alguien persiguiendote, y que se vea tambien en los patios ajenos.
- **Barro fresco / cocido**: a los `BAKE_TIME` segundos se cuece y aguanta mas del doble. Conviene poner la pared antes de necesitarla.
- **Hornear**: sapo, lagarto y gato con los cuatro lados tapados durante `TRAP_TIME` quedan horneados, dan puntos y vuelven a los 14 s.
- **Charco**: se pisa, pero no se puede construir.
- **Noche**: a los 100 s sale la lechuza, que vuela sobre todo y acelera. Junto con Don Overo hace que una partida quieta termine sola (medido: 19 s). Morir de noche devuelve 20 s de luz.
- **Morir no reinicia el patio**: se vuelve al nido con 2.6 s de gracia y lo comido queda comido.
- **La vaquita escapa** del hornero que se le acerca (`SCARE_DIST`); la mariposa salta de celda y la lombriz se esconde.
- **Combo**: comer dentro de `COMBO_WINDOW` multiplica hasta x5.
- **Ayudas**: el mate acelera; el sol de siesta duerme a todos menos a la lechuza.
- Se puede arrancar desde los patios 1 / 4 / 7 / 10 si ya se llego (`hornero:reached`), siempre con el puntaje en cero.
- De a dos en el teclado (WASD + espacio, flechas + Enter) comparten vidas y **no** suman al ranking; se cuenta cuanto comio cada uno.

## Portada

`public/covers/hornero.jpg` se dibuja por codigo: `node scripts/hornero/cover.mjs` (SVG exportado con Playwright).

## Fluidez

- Paso fijo de 120 Hz con dibujo interpolado. El sobrante de cada celda pasa a la siguiente (`advance`): sin eso hay un tiron en cada cruce.
- Media vuelta en el medio de la celda; quieto, un toque corto solo gira (`TURN_HOLD`) para poder apuntar el barro; los toques hechos en movimiento se guardan `TAP_BUFFER`.
- El joystick favorece el eje en uso: sin eso titila en las diagonales.
- Medido con la CPU frenada x4 en el patio 12: 0.7 ms de dibujo por cuadro.

## Salas: todos en el mismo mapa

Pedido del programador (2026-12-23): todos en el mismo mapa, un bicho que los persigue, al que choca queda afuera, y mapas distintos. Los jugadores se ven pero no se tocan.

- **Necesita el game server** (namespace `/hornero`, prefijo `hr:`, `server/src/games/hornero.ts`). Hibrido como Derrumbe: el barro, la comida y los bichos son del server; cada cliente mueve su hornero sin esperar y **juzga su propio choque** contra lo que ve, asi la latencia no mata a nadie por algo que no vio. Red: con un bicho encima 0.7 s el server lo saca igual (pestaña en segundo plano), y al desconectado a los 10 s.
- **`World.ts`, `levels.ts` y `constants.ts` estan copiados en `server/src/games/hornero/`.** Despues de tocarlos correr `sh server/scripts/sync-hornero.sh` y redesplegar el server. `WorldMode` dice quien manda sobre que (`solo` / `server` / `client`).
- `Arena.ts` es el cliente: interpola sobre el reloj del **server**, 110 ms en el pasado; el barro propio y la comida que uno pisa se adelantan y vencen a los 0.6 s si el server no los confirma.
- Don Overo elige **una** presa por vez (`hunt`, cada `HUNT_TIME`): flecha roja sobre ella y la barra encendida si es uno. Acelera durante toda la ronda (`RAGE_PER_S`).
- Limpio el patio, los que siguen pasan juntos al siguiente. El primer mapa de cada ronda se sortea entre los seis mas faciles (`shift`).
- Puntaje: 50 por segundo en pie + 20 por comida; el ultimo en pie sigue 4 s mas, asi siempre suma mas que el segundo. Tope 180 s. No va al ranking global (`roomRanked: false`): no se compara con el de un jugador.
- Eliminado, se reporta en el acto y se sigue mirando el mapa (`onReportedWaiting`).

**Sin `VITE_GAME_SERVER_URL`** (se elige por configuracion, no cuando falla la conexion: la sala quedaria partida) cada uno juega su propio patio con la misma semilla y ve los ajenos en miniatura: `Rivals.ts` + `RivalBoards.ts`, una foto de ~200 bytes 4 veces por segundo por `broadcastLive`.

Para probar: server con `PORT=3999 npm run dev`, vite con `VITE_GAME_SERVER_URL=http://localhost:3999`, y una pestaña por jugador con `?dev=A&roster=A,B&code=TEST1`.

Verificado con cuatro navegadores contra un server local: el barro quedo identico en las cuatro pantallas durante 80 s y tres mapas, un F5 a mitad de ronda vuelve a su asiento, y los puntajes respetan el orden de eliminacion.
