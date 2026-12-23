# Camaleon (`camaleon`)

Escondidas con pintura, en 3D (Three.js), del genero de MECCHA CHAMELEON. Cada jugador
es un maniqui recien pintado de blanco en la casa de la abuela, el almacen o el club:
copia los colores de lo que lo rodea, se pinta el cuerpo, elige una pose y se queda quieto.
El que busca tiene pocas bolitas de pintura y les tira a lo que le parece raro. **Solo se
juega en salas** (de 2 a 8) y **necesita el game server**.

Estetica: ver [DESIGN.md](DESIGN.md) ("La Hora de la Siesta"). Todo se dibuja por codigo:
no hay modelos ni texturas bajadas; lo unico que se descarga es la luz horneada de cada mapa.

## La partida

Cada jugador busca **una sola vez**. Con 2 y con 4 son dos tandas; con el resto, tres
(`planTurns`). Cada tanda es un mapa distinto y pasa por estas fases, que manda el server:

| Fase | Dura | Que pasa |
| --- | --- | --- |
| `waiting` | hasta 12 s | Espera a que conecten todos; vencida, larga con los que haya (con uno solo espera 12 s mas y termina). |
| `intro` | 7 s | Mapa visto de arriba, cartel del rol y 3 / 2 / 1 / YA. |
| `paint` | 75 s (90 con dos tandas) | Los que se esconden caminan, posan y se pintan. El que busca recorre la casa **vacia** para memorizarla. Si todos marcan LISTO, se corta a los 3 s. |
| `lock` | 3.5 s | "Punto y coma": nadie se mueve mas, sale la ultima pintura y el que busca vuelve a la puerta con los ojos cerrados. |
| `hunt` | 60 a 90 s, segun cuantos escondidos por buscador | La busqueda. Cuando quedan 20 y 10 s chiflan solos los que siguen escondidos. |
| `reveal` | 3.2 s por cada uno que zafo (tope 11) + 4.5 s de tabla | La camara visita a los que se salvaron y despues van los puntos. |
| `over` | | Tabla final. |

- **Bolitas:** `5 + 2 x escondidos por buscador`; cada acierto devuelve la bolita y suma una.
- **Puntos del escondido:** 60 x la parte de la busqueda que aguanto, + 40 si zafo, + lo que
  gano **chiflando** (hasta 40): chiflar le dice al que busca mas o menos de donde vino, y
  vale 12 a menos de 3 m, 8 a menos de 6 y 4 mas lejos.
- **Puntos del que busca:** 100 x encontrados / escondidos, + 10 por cada uno que encontro
  el, + hasta 40 por el tiempo que sobro si los encontraron a todos.
- El ranking global cuenta **victorias** (`ranking: "wins"`): el puntaje depende de cuantos
  juegan. El que se quedo solo reporta `{ ranked: false }`.

Dos jugadores tardan unos 5 minutos y la partida mas larga posible son ~597 s. **No declara
`roomTimeLimitSec`** a proposito: el server cierra cada fase solo, tambien con todos quietos, y
con un tope la sala mostraba "10:40 min" en las instrucciones y otro reloj arriba de la partida.

## Arquitectura

- **Server** (`server/src/games/camaleon.ts`, namespace `/camaleon`, prefijo `cm:`):
  hibrido como Derrumbe. Es duenio de las tandas, el reloj, el mapa sorteado, la pintura de
  cada uno (guarda el binario sin abrirlo y lo reenvia), las bolitas, los encontrados y los
  puntos. No conoce la geometria de los mapas, solo sus ids. Todo el tuning esta en
  `CAMALEON_CONFIG`; el cliente lo recibe en el estado y no lo duplica.
- **Cliente:** simula su propio cuerpo (metodo aprobado por el programador: controlador
  cinematico de paso fijo contra cajas, sin motor de fisica) y el que tira calcula su propio
  tiro, un rayo exacto contra la malla de su pantalla. El server valida lo que arruinaria la
  partida ajena: rol, fase, enfriamiento, bolitas, que el tiro salga de donde esta el que
  dispara y que pegue donde esta plantado el otro.
- **Lo que no se puede ver no viaja.** Mientras los demas se pintan, el que busca no recibe
  ni posiciones ni pinturas (`canSee`): le llegan recien cuando arranca la busqueda. No
  alcanza con leer las devtools para saber donde estan.
- **Cada partida tiene un numero** (`match`), que pone el server y llega en el `cm:init`. La
  ronda sola no sirve para distinguirlas: despues de "Volver a la sala" la revancha vuelve a ser
  la 1, y el `GameRoom` puede seguir vivo con alguien mirando el tablero anterior. La pestaña lo
  guarda con `saveRoomRun` y lo manda al entrar: el que recarga vuelve a la suya (aunque ya haya
  terminado) y el que llega sin numero a una partida terminada arranca otra (`isNew` en el
  server). `RoomMode` borra ese recuerdo al terminar la sala, por eso la revancha entra limpia.
- El trafico es bajo: las posiciones van a 15/s como mucho y a 1/s quieto, y una pintura
  entera pesa ~0.5 KB (sale cada 1.6 s, solo si cambio).

En el cliente, `Game.ts` escucha al server y pasa de fase; `Hider`, `Seeker` y `Reveal`
tienen lo que hace cada uno; `Kit` es lo que comparten. `Actor` (en `Cast.ts`) es un jugador
en escena, propio o ajeno; `Body` es el maniqui que se dibuja; `World`, el escenario armado.

## La regla de oro: el color que se ve es el que hay que pintar

Todo el juego depende de esto, y casi todas las decisiones raras salen de aca:

- **No hay luces ni sombras en tiempo real, ni brillos ni niebla.** El escenario es textura x
  tinte x luz horneada (`MeshBasicMaterial`) y no cambia con el angulo. Agregar un reflejo, un
  tono de color al final o una luz que se mueve rompe el juego.
- **El gotero lee la pantalla** (`Eyedropper.ts`): redibuja y lee en la misma tarea, porque
  despues el navegador se queda con el buffer. Un toque devuelve el color **que mas se repite**
  en 5x5, no el del pixel exacto: en el borde entre dos colores ese pixel es una mezcla que no
  existe en el dibujo. Mantener apretado abre la lupa, que si elige el pixel del medio.
- **El cuerpo no recibe luz.** Se dibuja con su pintura tal cual y un sombreado minimo en los
  bordes, que es la sombra que lo delata y no se puede tapar.
- **Ese sombreado depende de donde se mira** (60% la camara, 40% una luz fija; `Body.ts`). Con
  la luz fija sola, el que se escondia contra una pared del lado de la sombra quedaba 6 a 12
  valores mas oscuro que ella aunque hubiera copiado bien el color, y el que estaba del otro
  lado no. Medido ahora en los tres mapas y las cuatro orientaciones: diferencia 0 en el
  medio del cuerpo, -4 a -11 en los bordes.

## La pintura (`Paint.ts`, `Painter.ts`, `Mannequin.ts`)

- Un buffer RGBA de 320 x 320 en la CPU que se sube como textura. El alfa no es
  transparencia: lleva las ranuras de las articulaciones.
- **Se pinta en 3D**: una bolita contra los puntos de cada pieza, no contra el dibujo del
  atlas, asi el trazo pasa del brazo al pecho sin costuras. Solo toma lo que mira a la camara.
- El borde es neto a proposito: es como se ven los estampados de la casa y hace que comprima
  bien. El codec es propio ("N veces este color" o "N iguales a la fila de arriba").
- **La pintura viaja como lista de texels**, asi que todos los navegadores tienen que repartir
  el atlas igual. Por eso ese reparto usa solo + - x / y raices: `Math.sin` y compania pueden
  dar otro ultimo decimal en Safari y correr una isla un texel. Lo mismo vale para el reparto
  de la luz (abajo). Si se tocan las piezas del maniqui no hay nada que migrar, porque las
  pinturas no se guardan.

## Los escenarios (`maps/`, `MapBuilder.ts`, `World.ts`)

Son datos: `MapBuilder` arma cajas, torneados y telas sin usar Three.js ni el DOM, porque lo
corren **dos** programas, el juego y el horneador de luz. Los materiales (`materials.ts`)
llevan el tamaño real de cada estampado y su color medio; el dibujo esta en `textures.ts`.

- **La luz se hornea** con `scripts/camaleon/bake.ts` (sol, cielo por las ventanas, lamparas y
  tres rebotes con color) y queda en `public/camaleon/<mapa>-<huella>.webp`. **Despues de
  tocar un mapa hay que volver a hornearlo**: ver [scripts/camaleon/README.md](../../../scripts/camaleon/README.md).
- La huella del nombre (`layoutHash`) resume el reparto de la luz. Si alguien agrega un mueble
  y no hornea, el archivo no existe y se juega con luz plana (hay aviso en la consola) en vez
  de con las sombras de otra cosa. Un mueble **corrido de lugar** no cambia esa huella: eso lo
  agarra `bake.ts --check`, que compara el contenido entero.
- Las paredes, pisos y techos chocan como cajas; los tiros van contra los triangulos que se
  ven. El nombre de cada objeto (`prop("la heladera", ...)`) sirve para el "piedra libre para
  Ana, al lado de la heladera".
- **Agregar un mapa:** un archivo en `maps/`, su entrada en `maps/index.ts`, su id en `MAP_IDS`
  del server, y hornearlo. Hacen falta al menos 6 lugares de largada para escondidos y 3 para
  los que buscan (lo que da una sala de 8); los de hoy tienen 7 y 4. Con tres mapas nunca se repite
  dentro de una partida; con menos, dos tandas seguidas pueden caer en el mismo y anda igual.

## Moverse y posar (`Walker.ts`, `poses.ts`)

- Caminando el cuerpo choca como una **columna angosta** (`WALK_SHAPE`). Con los brazos
  incluidos mide 0.59 m y se trababa de costado en todas las puertas. Al quedarse parado,
  `ease` saca de a poco los brazos de la pared.
- Con una pose puesta choca con las bolitas de **esa pose**: acostado entra abajo de la cama y
  con los brazos abiertos no pasa por una puerta. `fit` prueba girar y correrse un poco para que
  entre, sin pasar nunca al otro lado de una pared; si no entra, la pose se rechaza.
- Las poses de pared (`wall: true`) se pegan de espaldas a la que tengan cerca, y se vuelven a
  pegar al terminar de acomodarse.
- Las extremidades se definen por hacia donde apuntan, no con angulos, y cada pose se apoya sola
  en su punto mas bajo. Los iconos de las poses son el propio maniqui dibujado una vez al cargar.

## Camara y controles

- **Escondido:** orbita. Si hay una pared en el medio la camara se adelanta, y en un rincon
  apretado (abajo de la cama) deja de acercarse y el plano cercano recorta lo que tapa: siempre
  se tiene que poder ver para pintarse. Otro jugador pegado a la camara no se dibuja (`covers`).
  Al largar (`CameraRig.open`) prueba 17 giros y elige el que menos imagen tapa: midiendo solo la
  distancia libre, la punta de una gondola o un marco de puerta ocupaba hasta el 42% de la pantalla.
- **El que busca:** primera persona. El soplete va en una escena aparte dibujada encima, asi no
  se mete en las paredes.
- **Compu, pintandose:** WASD, Espacio salta, Q / E gira, clic en la casa copia el color, clic y
  arrastrar sobre el cuerpo pinta, boton derecho gira la vista, rueda acerca, 1 a 0 las poses,
  R pincel, G balde, B baño, Z deshacer, Enter LISTO. **Escondido:** Espacio o F chifla.
  **Buscando:** un clic captura el mouse y despues tira; el derecho acerca.
- **Celu, pintandose:** joystick, un dedo que arranca **sobre el cuerpo** pinta, afuera gira la
  vista, un toque copia el color, mantener abre la lupa y dos dedos acercan. **Buscando:** joystick
  a la izquierda, arrastrar mira y un **toque corto tira adonde se toco**, con 11 px de perdon
  porque el dedo tapa lo que se apunta.
- Un segundo dedo que cae antes de los 200 ms convierte la pincelada en pellizco y la deshace.
- Chrome niega la captura del mouse durante un segundo y pico despues de Escape. Ese rechazo no
  cuenta como "este navegador no deja" (que pasa a mirar arrastrando): con otro clic anda.

## Pantalla

El HUD usa variables de borde (`--l`, `--r`, `--b`, con el recorte de la camara del celu) y
`--top`, el alto de la barra de la sala. Hay tres disposiciones: compu, celu parado y celu
acostado (hasta 520 px de alto). `Game.layout()` corre la imagen para que lo que se mira quede en
el medio de lo que dejan libre los botones. En el celu parado el boton de volver baja de la barra
de la sala con `--mg-back-top`, pero solo jugando (`cm-live` en `<html>`): en las instrucciones no
hay barra y tapaba el titulo. Con 5 o mas jugadores, la tabla acostada va en dos columnas. En el
celu mas angosto acostado (hasta 600 px) la barra de la sala llena llegaba al boton de salir y a las
herramientas: ahi se corre 24 px, y los colores usados van en una sola fila.

## Recargar, cortes y final

- **F5:** el server devuelve lugar, pose y pintura propios. En un corte de red la pagina sigue
  viva y manda ella (`onInit` distingue los dos casos por la tanda).
- La pintura final se reintenta hasta que sale: el server la acepta hasta 4 s dentro de la
  busqueda. El LISTO apretado sin conexion se reenvia al volver. A los 30 s sin conexion se da
  la partida por perdida, se reporta lo que habia y **se cierra el socket**: si volviera la red,
  el server le daria un rol a alguien que ya no juega.
- Si se van todos los que buscan, la tanda se corta a los 8 s sin que los escondidos pierdan
  nada; si queda uno solo, termina la partida.
- **El puntaje se reporta 3.4 s despues de terminar** (`FINAL_MS`): con el ultimo reporte la sala
  tapa todo con sus resultados y la tabla final no se llegaba a ver.

## Rendimiento

Medido con 8 jugadores y la pantalla de un celu: 33 a 53 dibujos y 80 a 120 mil triangulos por
cuadro. Las piezas del escenario se juntan por material y cada maniqui es una sola malla con las
matrices de sus 17 piezas como uniforme. Si un equipo no llega a 40 cuadros por segundo baja la
resolucion de a poco (`tune`). Armar un mapa cuesta unas decimas de segundo de CPU: el primero se
arma durante el cartel de rol y el siguiente mientras se mira la tabla.

## Duplicado entre cliente y server

`CamaleonProtocol.ts` (con `server/src/protocol.ts`), los ids de mapas, la cantidad de poses (10),
los tiempos de la presentacion (`Reveal.ts`), el tope y el enfriamiento del chiflido, y los puntos
que muestra el boton de chiflar. Si cambia uno, tocar los dos lados.

## Probar sin Supabase (`devRoom.ts`)

`/games/camaleon/?dev=Ana&roster=Ana,Beto&code=TEST` en **dev**, una pestaña (o un celu) por
nickname con el mismo `code` y `roster`, contra un game server local. Para volver a jugar, el mismo
link con `&round=2`. El puntaje va a la consola y a `window.__camaleonScore`. En el build queda
eliminado. Ojo: una pestaña tapada por otra no dibuja, asi que conviene poner las ventanas al lado.

Las reglas del server se chequean con `npm run check:camaleon` (dentro de `server/`): 104 chequeos
sin red, con la partida entera acelerada, en unos segundos.

## Movil

`mobile: true`, verificado **en emulacion** (Playwright con touch: 360 x 640 y 390 x 844 parado,
568 x 320 a 844 x 390 acostado y tablet, con 2 y con 8 jugadores), no en un telefono real.

El `howTo` tiene **dos tarjetas** a proposito: con cuatro, en un celu con las barras del navegador
(390 x 664) el boton LISTO quedaba 135 px abajo de la pantalla. Caminar, posar y tirar los explica
el juego en el momento (`LESSON` en `Hider.ts`, `seekerTips` en `Game.ts`).

## Gotchas

- **`readRenderTargetPixels` deja enlazado el buffer sin antialias.** En `PoseIcons` hay que volver a
  pedir el render target antes de cada dibujo: si no, desde el segundo icono salian dentados.
- `frustumCulled = false` en el maniqui: la pose mueve los vertices en el shader y la esfera de la
  geometria no sirve.
- `World.raycast` no reserva memoria hasta el resultado, y `CollisionWorld.around` **reusa su lista**:
  no guardarla entre llamadas.
- Los encontrados llegan por dos lados, el tiro (`cm:shot`) y el estado. El estado manda, pero espera
  0.7 s para que la bolita llegue antes que el cartel.
- Las letras de los carteles se pintan en canvas: `MapLoader` espera las fuentes (hasta 2.5 s) antes de
  armar el mapa, o salian en Arial.
