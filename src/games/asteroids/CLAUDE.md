# Asteroides

Asteroids clásico con oleadas, enemigos y mejoras, dibujado como un monitor vectorial de
fósforo. Dirección de arte en `DESIGN.md` ("Fosforo"). Ranking en **temporada 2**
(`scoring.season`), mejor local en `asteroids:best:2`.

## Módulos (`game/`)

- `sim/` — **toda la partida, pura**: sin DOM, dibujo ni sonido, con el azar inyectado.
  - `World.ts` orquesta: nave, disparos, choques, ondas, cápsulas, oleadas. Publica lo que
    pasó en `world.events`; el juego lo consume y vacía después de cada `update`.
  - `rocks.ts` (masa, rebote elástico, partición), `enemies.ts` (IA), `waves.ts` (qué entra y
    cuándo en cada oleada), `torus.ts` (distancias con vuelta), `types.ts`.
- `view/` — el tubo. `BeamRenderer.ts` + `shaders.ts` (WebGL2), `Scene.ts` (mundo),
  `TubeHud.ts` (puntaje, vidas, oleada, mejoras y carteles), `RockMesh.ts`, `Debris.ts`,
  `Backdrop.ts`, `VectorFont.ts`, `shapes.ts`, `palette.ts`.
- `Effects.ts` traduce `world.events` a escombros, destello, sacudida, sonido y carteles.
- `Hud.ts` es solo el DOM de inicio / final / cuenta; `InputController.ts` junta teclado,
  mouse y panel táctil; `Game.ts` une todo y lleva los estados (`ready`, `countdown`,
  `playing`, `dying`, `gameover`).

## Reglas

- **Campo de área constante** (`FIELD_AREA`), con la forma de la pantalla: la escala cambia, la
  densidad y las velocidades no. Medido con piloto automático: escritorio y celu dan duraciones
  equivalentes. Los bordes dan la vuelta (toro) y todo se dibuja repetido en el borde opuesto.
- **3 vidas.** Se reaparece en el centro o en el punto más despejado, con protección que además
  se estira si al vencer hay algo encima (`INVULNERABLE_GRACE`).
- **Nada aparece encima de la nave**: todo entra a más de `SPAWN_MIN_DIST` (de donde está y de
  donde va a estar), se traza durante `TRACE_TIME` sin chocar, y si la nave se metió debajo
  `holdTraces` retrasa el cierre.
- **Rocas** con masa = r². Al partirse conservan el impulso y se abren a los costados del tiro.
  El coloso (tamaño 4) aguanta seis tiros y suelta dos grandes y dos medianas.
- **Enemigos**, cada uno con aviso: platillo (`cruise` / `aim`: anillo que se cierra y tiro con
  error; sus tiros no dan la vuelta), cazador (`stalk` / `lock` / `dash` / `recover`: marca la
  línea, deja de corregir los últimos 0.32 s y embiste; si choca una roca la parte y queda
  aturdido), mina (`idle` / `armed`: el radio se ve siempre). **Reventar una mina a tiros no
  lastima a la nave**, pero sí a rocas y enemigos.
- **Mejoras** (cápsulas ámbar): triple, rayo (atraviesa; comparten cañón), escudo (un golpe),
  cámara lenta (frena a todos menos a la nave), bomba (al tocarla). `DROP_GAP` espacia las
  cápsulas: sin eso, jugar bien era vivir mejorado y la partida no terminaba.
- **Oleadas**: seis ideas que se repiten con más cantidad (`waves.ts`) y velocidad creciente
  (`WAVE_SPEED_STEP`). Pasados `WAVE_PATIENCE` segundos llegan cazadores de refuerzo, que casi no
  pagan, no sueltan nada y no traban la oleada: no se puede farmear la última roca, y una nave
  quieta muere (medido: 40 a 65 s).
- `roomTimeLimitSec: 180` sigue: una partida buena dura mucho más que una ronda.

## Controles

Flechas / A-D, W / arriba, espacio. Mouse: la nave gira hacia el cursor **a su velocidad normal**
(no da ventaja), clic dispara, clic derecho acelera; girar con teclas suelta el apuntado hasta
volver a mover el mouse. El gatillo mantenido repite a `SHOT_COOLDOWN`. `tubePoint` deshace la
curva del vidrio: si se cambia la fórmula del shader (`SCREEN_FS`), cambiarla ahí también.

Celu: panel de mando. **Parado, el panel va debajo del tubo y le saca alto al campo** (los
pulgares no tapan nada); acostado los botones flotan en las esquinas. Se lee por cercanía, no por
elemento: se puede resbalar de un botón al otro y apoyar el pulgar entre acelerar y disparar
aprieta los dos.

## Render

Todos los trazos van en una sola llamada instanciada a un buffer de punto flotante; después
persistencia (media resolución), halo (dos niveles) y vidrio. Gotchas:

- La persistencia es `max(anterior * exp(-dt/tau), nuevo)`, no una suma: así no depende de los fps.
- El halo **achica promediando** (`DOWN_FS`) antes de desenfocar; saltearlo deja la letra a rayas.
- `setKnots(false)` saca los nudos de las puntas: para letra chica y curvas de muchos lados.
- Nada de `shadowBlur` ni canvas 2D. Sin WebGL2 se muestra un aviso.
- `watchSpeed` baja la resolución sola si el equipo no llega a 46 fps sostenidos.
- El puntaje no "corre": con la persistencia los dígitos se pisan.

## Sala

`initRoomMode("asteroids", { getScore, onStart })`: una partida por ronda, sin reintento, y
`reportScore` en vez del ranking, 1.25 s después de la última explosión. En pantallas angostas con
`?room=` el HUD baja para dejarle lugar a la tira de la sala.
