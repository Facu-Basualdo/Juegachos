# Casi Imposible

Replica del clasico *The World's Hardest Game* (Snubby Land, 2007) con niveles, nombre y arte propios: un cuadrado rojo cruza un tablero esquivando bolitas azules que se mueven siempre igual. 30 niveles, muertes infinitas. Se juega solo y en salas. Direccion de arte: `DESIGN.md` ("Juguete de mesa").

## Reglas

- Flechas / WASD, velocidad constante **por eje** (en diagonal va mas rapido, como el original). En el celu, joystick flotante **analogico**: el pulgar necesita afinar.
- Tocar una bolita mata: se vuelve a la ultima zona verde (salida o punto de control). Las bolitas **no se reinician**, siguen su ritmo.
- Las zonas verdes son refugio: adentro no se muere. Entrar a una guarda la posicion y las monedas; al morir se pierden las que no se guardaron.
- La meta no hace nada hasta tener todas las monedas (se ve gris y se enciende).
- `FORGIVE` (0.03 casillas) achica apenas la bolita para la colision: a favor del jugador y por debajo de lo que se nota.

## Archivos

- `game/Level.ts` — formato del nivel (mapa de texto + bolitas), `ballAt` y `touches`. **Las bolitas son funciones puras del tiempo**, sin estado ni integracion: `line` (ida y vuelta), `orbit` (molinetes) y `loop` (circuitos).
- `game/levels.ts` — los 30 niveles, en orden de dificultad **medida** (ver abajo).
- `game/Sim.ts` — las reglas de un nivel, sin DOM ni dibujo. Paso fijo de 120 Hz.
- `game/Game.ts` — el flujo: inicio, cuenta regresiva, cartel del nivel, muerte, final y sala.
- `game/Renderer.ts` — Three.js, camara ortografica casi cenital. Si el equipo no llega a unos 48 cuadros por segundo baja solo la resolucion y despues las sombras (`watchSpeed`). `game/chapters.ts`: el color de mesa cada 5 niveles.
- `game/Progress.ts` — avance en `localStorage` (`mg:casi-imposible:progress`): menos muertes por nivel.
- `game/score.ts` — el puntaje. `game/roomLevels.ts` — el sorteo de la sala. `game/Rivals.ts` — los demas jugadores.
- `game/devRoom.ts` — sala falsa para desarrollo: `?dev=NICK&roster=A,B,C`, una pestaña por nombre.

## Tocar o agregar niveles

```
server/node_modules/.bin/tsx scripts/casi-imposible/check-levels.ts [n]
server/node_modules/.bin/tsx scripts/casi-imposible/human-bot.ts [n]
```

- **`check-levels.ts` es obligatorio despues de tocar un nivel o la fisica.** Recorre posicion x tiempo y encuentra una solucion o demuestra que no la hay (en 50 s). La pide con *holgura* (bolitas agrandadas y +-50 ms de error), porque un nivel que solo se pasa cuadro a cuadro no es dificil sino injusto: asi se detectaron "Hacé la ola" y el ultimo en su primera version. Despues reproduce la solucion en `Sim`, con el mapa acostado y parado. Tambien avisa si una bolita se sale del piso o entra a una zona verde.
- **`human-bot.ts`** juega cada nivel con errores de persona (reacciona tarde, mira poco adelante, calcula mal) y cuenta muertes. No predice las tuyas, pero **ordena** los niveles: hoy va de menos de 1 a unas 28. La holgura del otro script no sirve para eso, porque un planificador perfecto pasa casi todo igual de facil.
- **`SPEED` = 4 no es un numero cualquiera**: a 120 Hz da 1/30 de casilla por paso, y tres pasos son 0.1, la grilla del verificador. Con otra velocidad hay que cambiar tambien la grilla.
- Una ola de columnas (`x * fase`) se puede surfear solo si avanza mas lento que el jugador: `v / (2 * largo * fase) < SPEED`.
- Las zonas verdes tienen que ser **rectangulos**: se reaparece en el centro.

## Celular

- En vertical el nivel se dibuja **parado**, y las casillas quedan casi al doble. Se transpone el dato (`transpose`), no la camara: asi luz, sombras, joystick y colisiones no se enteran. Si se gira el telefono en plena partida, `Sim.flippedInto` pasa el estado al otro mapa.
- El toque de arranque se escucha en el container y dispara **al soltar, si el dedo no se movio**: la pantalla de inicio scrollea (grilla + ranking) y con `pointerdown` a secas scrollear arrancaba la partida.

## Puntaje y ranking

- `encodeRun(niveles, muertes)`, `higher`: mandan los niveles pasados y desempatan las muertes (menos es mejor). Solo cuentan las muertes de niveles **pasados**, asi seguir intentando nunca baja la marca.
- La campaña no tiene game over: se corta con Esc / "plantarse", que es donde va el ranking. Se puede rejugar un nivel pasado para bajarle las muertes; vale la mejor. Si no se paso nada nuevo, el ranking se muestra sin anotar otra partida.

## Salas

- 5 niveles sorteados, uno por tramo de dificultad e iguales para todos (semilla: codigo + ronda + vencimiento). Gana el que pasa mas; si empatan, el que murio menos en los que paso.
- `roomTimeLimitSec: 180` es obligatorio: parado en el verde no se muere nunca.
- `roomRanked: false`: 5 niveles sorteados no se comparan con la campaña de 30.
- **Ver a los demas sin que molesten** (pedido del programador): calcos chatos en el piso con la inicial y el color de cada uno, sin sombra, debajo de las bolitas, que se borran al acercarse (`ghostAlpha`); solo se ven los que estan en tu mismo nivel. El riel de abajo muestra por que nivel va cada uno. Cada jugador tiene **sus** bolitas: el fantasma puede pasar "a traves" de una, porque en su pantalla estaba en otro lado. Los colores evitan rojo, azul, verde y dorado, que ya significan algo.
- En vivo por `broadcastLive`, 4 veces por segundo y solo si cambio algo. La posicion viaja siempre con el mapa **acostado**: uno puede estar en vertical y otro no.
- F5: `roomRun.ts` guarda nivel y muertes; se retoma en la salida del nivel, con las muertes ya pagadas.
