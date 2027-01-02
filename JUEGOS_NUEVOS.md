# Juegos nuevos: plan

Veintidós juegos confirmados por Matias el 2026-12-23, más una lista de candidatos vistos en Steam que todavía no eligió. Este archivo guarda la idea general de cada uno, lo que tienen que cumplir todos y cómo se revisan antes de darlos por terminados.

**Qué está decidido:** los veintidós juegos, que se jueguen solo y en sala, que anden bien en cualquier navegador y PC, que sean visualmente hermosos, y que los revisen agentes independientes.
**Qué es propuesta:** los detalles de reglas, puntajes, ids y orden de este documento. Se ajustan al arrancar cada juego.
**Estética y método de simulación:** aprobados por Matias el 2026-12-23, ver "Estética y simulación aprobadas". La de los juegos 18 a 22: ver "Estética oscura que se ve bien".

## Estado

| Orden propuesto | Juego | id propuesto | Dificultad | Estado |
| --- | --- | --- | --- | --- |
| 1 | La Pared | `la-pared` | Media | Con observaciones |
| 2 | Panzazo | `panzazo` | Media | Sin empezar |
| 3 | Al Borde | `al-borde` | Baja | Sin empezar |
| 4 | Jirafas | `jirafas` | Media | Sin empezar |
| 5 | Sonámbulos | `sonambulos` | Media | Sin empezar |
| 6 | Embolsados | `embolsados` | Baja | Sin empezar |
| 7 | Panqueque | `panqueque` | Baja | Sin empezar |
| 8 | El Peluquero | `el-peluquero` | Media | Sin empezar |
| 9 | Buscaoro | `buscaoro` | Baja | Terminado |
| 10 | Cambia Todo | `cambia-todo` | Media | Sin empezar |
| 11 | Mitad y Mitad | `mitad-y-mitad` | Baja | Sin empezar |
| 12 | Sacá la Mano | `saca-la-mano` | Baja | Sin empezar |
| 13 | Dos a la Vez | `dos-a-la-vez` | Baja | Sin empezar |
| 14 | ¿Cuántos Hay? | `cuantos-hay` | Baja | Sin empezar |
| 15 | Malabares | `malabares` | Baja | Sin empezar |
| 16 | Remá | `rema` | Baja | Sin empezar |
| 17 | La Mudanza | `la-mudanza` | Alta | Sin empezar |
| 18 | La Nona | `la-nona` | Media | Sin empezar |
| 19 | Cincelazo | `cincelazo` | Media | Sin empezar |
| 20 | Sin Instrucciones | `sin-instrucciones` | Media | Sin empezar |
| 21 | A Pulmón | `a-pulmon` | Baja | Sin empezar |
| 22 | Control de Calidad | `control-de-calidad` | Baja | Sin empezar |

## Dónde quedó

**En pausa desde el 2026-12-23, por pedido de Matias.** Hay 2 juegos hechos de 22: Buscaoro y La Pared. **El que sigue es Panzazo**, y no está empezado. Después, el orden de la tabla de arriba, con La Mudanza al final.

- **Dónde está el trabajo:** carpeta `../Juegachos-22`, rama `feature/22-juegos`. El commit de Buscaoro está subido al fork; el arreglo de Buscaoro y La Pared están commiteados sin subir. No hay PR.
- **Qué falta de La Pared:** ver "Cambios y pruebas a mano pendientes, por juego".
- **De dónde partir para el próximo:** copiar de `src/games/la-pared/game/` lo que no es del juego: `Loop.ts` (calidad que se adapta sola), `geo.ts`, `rng.ts`, `devRoom.ts` (sala de mentira con lag y pérdida, solo en desarrollo), `Rivals.ts` (mensajes de sala con número de orden) y el armado de luz y brillo de `Stage.ts`. La portada se hace con `scripts/covers/<id>/` y `node scripts/covers/shot.mjs <id>`.
- **Herramientas de prueba:** en `docs/herramientas-prueba/` de esa carpeta (no se versiona: `docs/` está ignorada). Son los scripts de navegadores, rendimiento, salas falsas y video, y la guía para los revisores. Las rutas de adentro apuntan a una carpeta temporal: hay que ajustarlas.

Lo que costó encontrar y vale para todos los que faltan:

1. **Dibujar todo una vez al cargar la página**, también lo que aparece poco. Si no, la primera vez que aparece se congela el juego hasta 2 segundos.
2. **Al bajar la calidad, no apagar luces con sombra ni saltear el brillo:** eso obliga a recompilar y congela. Se baja la resolución y se deja la sombra en intensidad cero.
3. **En sala, no borrar la partida guardada al reportar el puntaje.** Si la recarga corta el envío, el jugador empieza de nuevo.
4. **La semilla de sala incluye el cierre de la ronda**, para que la revancha no repita la partida.
5. **Un rival que se desconecta no puede terminar la partida de uno que sigue jugando.**
6. **Mirar las salas de 2, 3 y 4, no solo la de 8:** la cámara cambia y se cortan carteles y personajes.
7. **Los carteles grandes en el centro tapan lo que hay que mirar.** Van a un costado o en boca de un personaje.

## Prioridad: la computadora

Decidido por Matias el 2026-12-23, para todos los juegos de este plan: **se prioriza que se vean bien en computadora, que es donde se van a jugar.** En celular no se van a jugar, así que no se ajusta ni se revisa ahí. Los juegos nuevos van con `mobile: false`. Donde más abajo este documento pide celular, manda esta sección.

Las pruebas y las revisiones se hacen en tamaños de computadora: 1280x720, 1366x768, 1440x900, 1920x1080 y ultra ancha (2560x1080).

## La idea de fondo

La referencia es Playus: minijuegos de cerca de un minuto, con una sola mecánica, que se entienden al instante. Se toma el formato; nombres, arte, sonidos y niveles son propios.

1. **Ver a los demás es parte de la diversión.** En sala están todos en la misma escena, y mirar al resto da risa, información o presión.
2. **El lag no cambia ningún resultado.** Cada cliente juega y juzga lo suyo. No hay contacto entre jugadores.
3. **Pocos botones.** Flechas y espacio, con su equivalente táctil.
4. **Sirve solo y en sala.** Solo se juega por récord; en sala, contra los demás.

## Qué tienen en común los elegidos

Sirve como filtro para ideas nuevas. No todos cumplen todo, pero sí la mayoría.

1. **Una tarea conocida llevada al ridículo.** Se entiende sin explicar porque todos la vieron alguna vez.
2. **La gracia está en cuándo.** Casi siempre es una sola acción y elegir el momento.
3. **Arriesgar paga.** Se puede jugar seguro, pero el que gana se la jugó.
4. **Fallar es lo más divertido.** El error se ve de lejos y da risa, no bronca.
5. **Mirar a los demás sirve.** Da presión, información o ganas de imitar.
6. **Hay un remate.** Un desfile, un jurado o una imagen final donde se comparan todos.

## Los veintidós juegos

### 1. La Pared

Viene una pared con un agujero en forma de silueta. Hay que poner el cuerpo en esa pose antes de que llegue; el que no encaja se va al agua.

- **Controles:** cada flecha cambia una parte del cuerpo (brazo izquierdo, brazo derecho, levantar una pierna, abrir las piernas) y espacio agacha.
- **En sala:** todos en fila frente a la misma pared. Se ve la pose de los demás, así que copiarse sirve, o engaña. El que cae se queda mirando.
- **Solo:** paredes pasadas, cada vez más rápidas y con menos tiempo para leer la silueta.
- **Puntaje:** paredes pasadas (más es mejor).
- **Red:** solo viajan los cambios de pose y la caída.
- **Cuidado con:** que cada silueta se lea de un vistazo. Usar una lista de poses elegidas a mano, no todas las combinaciones. La pose inicial nunca puede servir para pasar, así el que no toca nada pierde solo.

### 2. Panzazo

Salto de trampolín: girás en el aire y tenés que entrar derecho al agua. Más vueltas dan más puntos, y calcular mal termina en panzazo.

- **Controles:** espacio salta, izquierda y derecha giran.
- **En sala:** se tiran todos a la vez, cada uno desde su trampolín. Después el jurado muestra los puntajes de a uno. Son tres saltos, cada vez desde más alto.
- **Solo:** suma de los tres saltos.
- **Puntaje:** vueltas completas más calidad de la entrada (más es mejor).
- **Red:** el momento del salto, los cambios de giro y el puntaje final de cada salto.
- **Cuidado con:** el que no salta. Cada salto tiene un tiempo límite y, si vence, el personaje cae solo. El jurado tampoco puede quedar esperando a un desconectado.

### 3. Al Borde

Un carrito de supermercado va hacia un precipicio. Gana el que frena más cerca del borde, y el que se cae suma cero.

- **Controles:** mantener espacio acelera, soltar frena.
- **En sala:** carriles paralelos y largada común. Ver que otro todavía no frenó empuja a arriesgar de más. Son cinco rondas con distinto piso: normal, hielo, barro y bajadas.
- **Solo:** suma de las cinco rondas.
- **Puntaje:** cercanía al borde, sumada en las cinco rondas (más es mejor).
- **Red:** cuándo apretó y cuándo soltó cada uno. El recorrido se reconstruye igual en todas las pantallas.
- **Cuidado con:** que no se sienta igual a Al Centro (`timing-bar`). La diferencia es el envión, el piso y ver a los demás. Cada ronda tiene tiempo límite.

### 4. Jirafas

El cuello de tu jirafa crece sin parar. Lo guiás para comer frutas y esquivar ramas, pájaros y aviones.

- **Controles:** izquierda y derecha.
- **En sala:** los cuellos crecen juntos y se cruzan sin chocarse. Al final la cámara se aleja y muestra el enredo completo.
- **Solo:** hasta qué altura llegás.
- **Puntaje:** altura, más un extra por fruta (más es mejor).
- **Red:** solo los cambios de dirección.
- **Cuidado con:** el costo de dibujar ocho cuellos largos. Lo que ya creció no se recalcula en cada cuadro. El cuello propio siempre se distingue del resto.

### 5. Sonámbulos

Se ve un camino por los techos durante tres segundos y se apaga la luz. Todos caminan de memoria.

- **Controles:** flechas, un paso por vez.
- **En sala:** todos salen a la vez por el mismo camino y se ven en la oscuridad. Donde se cae uno, los demás aprenden que ahí no hay piso.
- **Solo:** caminos cada vez más largos y con menos tiempo para mirarlos.
- **Puntaje:** tramos superados (más es mejor).
- **Red:** cada paso y cada caída.
- **Cuidado con:** que esperar a que se caigan los demás no sea siempre la mejor jugada. Cada tramo tiene tiempo límite y llegar antes suma. Diferenciarlo de Constelación y de Minotauro.

### 6. Embolsados

Carrera de embolsados. Hay que saltar con ritmo; el que se apura se va de cara al piso.

- **Controles:** espacio, justo al tocar el piso.
- **En sala:** carriles paralelos y largada común. Se ve quién agarró ritmo y quién está en el suelo.
- **Solo:** hasta dónde llegás antes de que se acabe el tiempo.
- **Puntaje:** metros recorridos, más un extra por el tiempo que sobra al llegar (más es mejor).
- **Red:** cada salto y cada caída.
- **Cuidado con:** que apretar sin parar nunca sea más rápido que hacerlo bien. Necesita `roomTimeLimitSec`, porque el que no salta no termina.

### 7. Panqueque

Revoleás el panqueque y lo atajás con la sartén. Más alto da más vueltas y más puntos, pero puede quedar pegado al techo o caerte en la cabeza.

- **Controles:** mantener espacio carga el tiro y soltar lo lanza; izquierda y derecha mueven la sartén.
- **En sala:** todos en la misma cocina, cada uno en su hornalla. Se ve volar el panqueque de cada uno y cuánto arriesga.
- **Solo:** puntos en un minuto.
- **Puntaje:** vueltas atajadas (más es mejor).
- **Red:** cada tiro, con su fuerza, y cómo terminó.
- **Cuidado con:** que arriesgar y jugar seguro den resultados parecidos si se juegan bien. Si una de las dos siempre gana, pierde la gracia.

### 8. El Peluquero

Le cortás el pelo a un cliente para que quede como en la foto. Al final desfilan todos los cortes, uno al lado del otro.

- **Controles:** las flechas mueven la máquina y espacio corta.
- **En sala:** todos con el mismo cliente y la misma foto. Se espía el corte ajeno en chiquito, y el desfile final es el remate.
- **Solo:** clientes atendidos, cada vez con cortes más raros.
- **Puntaje:** parecido con la foto (más es mejor). No tocar nada vale cero.
- **Red:** el avance del corte a baja frecuencia y el resultado final.
- **Cuidado con:** que el puntaje coincida con lo que se ve. Si un corte parece mejor que otro, tiene que puntuar mejor.

### 9. Buscaoro

Un gancho se balancea bajo tierra. Lo soltás en el momento justo para sacar oro y no piedras. Lo pesado tarda más en subir.

- **Controles:** espacio suelta el gancho.
- **En sala:** todos los mineros en fila en la superficie, cada uno con una copia de la misma mina. Se ve qué saca cada uno: una pepita, una heladera vieja o un hueso.
- **Solo:** valor juntado en un minuto.
- **Puntaje:** valor de lo que sacaste (más es mejor).
- **Red:** cada tiro y qué enganchó.
- **Cuidado con:** que elegir importe. Lo grande vale más pero gasta tiempo, y tiene que haber sorpresas buenas y malas. Inspirado en [Gold Miner: Party Rush](https://store.steampowered.com/app/4815320/): la mecánica es la referencia; el arte, los objetos y el nombre son propios.

### 10. Cambia Todo

Cada diez segundos cambia la regla: no pares, no saltes, no pises el verde, andá solo para la izquierda. El que no la cumple pierde vida.

- **Controles:** izquierda, derecha y espacio para saltar.
- **En sala:** misma arena y misma regla para todos, sin chocarse. Se ve quién se confundió y siguió con la regla vieja.
- **Solo:** cuánto aguantás, con reglas cada vez más raras y combinadas.
- **Puntaje:** segundos aguantados (más es mejor).
- **Red:** solo los cambios de control de cada jugador.
- **Cuidado con:** que la regla se entienda en un segundo: cartel grande, dibujo y un aviso antes del cambio. Una de las dos primeras siempre es "no pares", así el que no toca nada pierde solo. Inspirado en [Move or Die](https://store.steampowered.com/app/323850/).

### 11. Mitad y Mitad

Aparece un objeto y hay que cortarlo justo al medio: una pizza, una guitarra, un cactus. El cuchillo se mueve solo y vos elegís cuándo baja.

- **Controles:** espacio corta.
- **En sala:** todos cortan lo mismo y los resultados aparecen juntos: 49,8 %, 47 %, 12 %.
- **Solo:** diez objetos, cada vez con formas más raras.
- **Puntaje:** cercanía a la mitad exacta, sumada en todos los cortes (más es mejor).
- **Red:** el resultado de cada corte.
- **Cuidado con:** medir el área real de la figura, no el ancho, y mostrar las dos partes para que el porcentaje se crea. Las formas irregulares lo separan de Al Centro. Cada corte tiene tiempo límite.

### 12. Sacá la Mano

Tenés la mano en la mesa y un martillo amaga con caer. Cuanto más tarde la sacás, más puntos. Si te pega, cero, y la mano queda enorme y roja.

- **Controles:** espacio saca la mano.
- **En sala:** todas las manos en la misma mesa. Uno se asusta con un amague y los demás dudan.
- **Solo:** cuántos martillazos aguantás.
- **Puntaje:** qué tan tarde la sacaste, sumado por ronda (más es mejor).
- **Red:** cuándo la sacó cada uno y si le pegaron.
- **Cuidado con:** que cada cliente mida contra el martillo que ve en su propia pantalla, nunca contra el de otro. Los amagues salen de una semilla, iguales para todos. Sacarla con un amague vale cero, y el que no toca nada recibe el golpe.

### 13. Dos a la Vez

Manejás dos muñecos que corren por caminos distintos. Una tecla hace saltar a cada uno.

- **Controles:** izquierda hace saltar a uno y derecha al otro. En celular, cada mitad de la pantalla.
- **En sala:** todos corren los mismos dos caminos. Se ve a quién se le cruzaron las manos. Gana el último en pie.
- **Solo:** cuánto aguantás, cada vez más rápido.
- **Puntaje:** metros recorridos (más es mejor). Si choca cualquiera de los dos, se termina.
- **Red:** cada salto, con el momento y cuál de los dos fue.
- **Cuidado con:** que se puedan mirar los dos caminos a la vez, así que van cerca y con colores bien distintos. Empieza alternando y recién después se superponen los obstáculos. Siempre tiene que ser posible pasar.

### 14. ¿Cuántos Hay?

Pasa un montón de pingüinos por un segundo y hay que decir cuántos eran.

- **Controles:** arriba y abajo cambian el número; espacio confirma.
- **En sala:** todos ven lo mismo y las respuestas aparecen juntas, con la correcta al final.
- **Solo:** diez rondas, cada vez con más cantidad, movimiento y distracciones.
- **Puntaje:** cercanía a la cantidad real, sumada en todas las rondas (más es mejor).
- **Red:** la respuesta de cada ronda, que se muestra recién cuando contestaron todos o venció el tiempo.
- **Cuidado con:** que no se pueda contar de a uno: tiene que ser a ojo. Medir el error en proporción, porque errarle por dos en diez no es lo mismo que en cien. Cada ronda tiene tiempo límite, y no contestar vale cero.

### 15. Malabares

Caen pelotas y las atajás con la mano izquierda o la derecha. Cada tanto se suma algo más: un pollo de goma, una motosierra, un pez.

- **Controles:** izquierda y derecha, una para cada mano, justo cuando el objeto llega.
- **En sala:** todos en fila en el circo, con los mismos objetos y en el mismo orden. Se ve quién va por cinco y a quién se le cayó todo encima.
- **Solo:** cuánto aguantás.
- **Puntaje:** atajadas hechas (más es mejor). Tres objetos caídos y se termina.
- **Red:** cada atajada o caída, con su momento.
- **Cuidado con:** que nunca lleguen dos objetos a la misma mano a la vez. Apretar sin parar no puede servir: hacerlo a destiempo deja la mano ocupada un instante.

### 16. Remá

Una tecla para cada remo. Si no alternás bien, el bote dobla y terminás girando en círculos.

- **Controles:** izquierda y derecha, una para cada remo. En celular, cada mitad de la pantalla.
- **En sala:** una regata con largada común, cada uno en su carril.
- **Solo:** hasta dónde llegás antes de que se acabe el tiempo.
- **Puntaje:** metros recorridos, más un extra por el tiempo que sobra al llegar (más es mejor).
- **Red:** cada remada, con su momento.
- **Cuidado con:** que gane el ritmo y no el que aprieta más rápido: una remada antes de terminar la anterior casi no empuja. Diferenciarlo de Embolsados: acá además hay que mantener el rumbo. Necesita `roomTimeLimitSec`, porque el que no rema no termina.

### 17. La Mudanza

Una camioneta lleva heladera, sillón y tele apilados en el techo por una calle llena de pozos. Gana el que llega con más cosas.

- **Controles:** derecha acelera, izquierda frena.
- **En sala:** todos en la misma calle, viéndose como siluetas. Se ve volar la heladera de otro justo donde te toca pasar a vos.
- **Solo:** cuánto salvás y en cuánto tiempo.
- **Puntaje:** valor de lo que llegó, y el tiempo desempata (más es mejor).
- **Red:** posición a baja frecuencia y un aviso cuando se cae algo. Los muebles ajenos se animan en cada pantalla y son solo visuales.
- **Cuidado con:** la física de la pila, que es lo más difícil de toda la lista. Tiene que ser estable y perder cosas de forma creíble. Necesita `roomTimeLimitSec`, porque el que no acelera no termina nunca.

### 18. La Nona

Referencia elegida por Matias: *Table Manners*, de [Machine Party](https://store.steampowered.com/app/4108000/), donde se comen arvejas mientras un asesino lee el diario. En la nuestra es día 29, hay ñoquis y no se come hasta que la Nona lo diga. Ella teje en la cabecera; cuando levanta la vista, hay que estar quieto o vuela el cucharón.

- **Controles:** mantener espacio carga ñoquis en el tenedor y soltar los come.
- **La decisión:** cuantos más cargás, más tardás en masticar, y masticar también cuenta como moverse.
- **En sala:** todos en la misma mesa, con la misma Nona. Se ve el plato de cada uno y quién quedó con los cachetes llenos cuando ella miró.
- **Solo:** platos terminados, con una Nona cada vez más desconfiada.
- **Puntaje:** ñoquis comidos, más un extra por terminar antes (más es mejor). Un cucharonazo te deja afuera.
- **Red:** cada carga, cada bocado y cada cucharonazo.
- **Cuidado con:** que cada cliente juzgue contra la Nona que ve en su pantalla, con el mismo guion sembrado para todos. Tiene que avisar antes de mirar (frena las agujas, suspira) y también amagar. Diferenciarlo de Luz Roja, Luz Verde: acá la gracia es cuánto te animás a cargar. Necesita `roomTimeLimitSec`, porque el que no come no termina.

### 19. Cincelazo

Referencia elegida por Matias: *Chisel Gauntlet*, de Machine Party, donde se memoriza un cubo de 3x3x3 al que le faltan piezas y se talla uno igual. En la nuestra es un concurso de esculturas de hielo.

- **Controles:** las flechas eligen el cubito y espacio lo saca. Entregar es un botón más al que se llega con las flechas.
- **En sala:** todos los talleres en ronda, a la vista. Se puede espiar el bloque del de al lado, pero capaz está mal. El que entrega mal o tarde se cae al agua helada con su escultura. Gana el último en pie.
- **Solo:** esculturas acertadas, cada vez con más piezas y menos tiempo para mirarlas.
- **Puntaje:** esculturas acertadas (más es mejor).
- **Red:** cada cubito sacado y cada entrega.
- **Cuidado con:** que elegir un cubito en 3D con flechas sea obvio: el elegido se ilumina y nunca queda tapado. Solo se piden piezas que se vean desde la cámara. El modelo se muestra desde el mismo ángulo que el bloque propio.

### 20. Sin Instrucciones

Referencia: *Firearm Factory*, de Machine Party, donde gana el primero en armar un arma con piezas sueltas. En la nuestra se arma una silla contrarreloj y sin manual.

- **Controles:** izquierda y derecha eligen la pieza, arriba la gira y espacio la coloca.
- **En sala:** todos arman la misma silla, cada uno en su banco de trabajo. Al final se sientan todos a la vez y se ve cuál aguanta y cuál se desarma.
- **Solo:** muebles armados, cada vez con más piezas y alguna que sobra.
- **Puntaje:** piezas bien puestas, más un extra por tiempo si el mueble aguanta (más es mejor).
- **Red:** cada pieza colocada y el resultado final.
- **Cuidado con:** que se entienda por qué se rompió: la pieza mal puesta es la que cede primero. La caída es una animación según los errores, no física libre, así se ve igual en todas las pantallas. Tiene tiempo límite.

### 21. A Pulmón

Referencia: el juego de fumar de Machine Party, donde se equilibra inhalar y exhalar. En la nuestra se infla un colchón soplando.

- **Controles:** mantener espacio toma aire y soltar sopla.
- **La decisión:** más aire infla más, pero si te pasás te mareás y perdés tiempo.
- **En sala:** todos inflando en ronda. Se ve crecer cada colchón y quién quedó mareado en el piso.
- **Solo:** cuánto inflás en 45 segundos.
- **Puntaje:** aire soplado (más es mejor).
- **Red:** cada soplido, con su fuerza, y cada mareo.
- **Cuidado con:** que el punto justo cambie a medida que te cansás, así no se repite siempre el mismo ritmo. El límite se nota en la cara del personaje, no solo en una barra.

### 22. Control de Calidad

Referencia: *The Filter*, de Machine Party, donde se clasifica lo que pasa por una cinta. En la nuestra pasan empanadas: las buenas siguen y las falladas se tiran.

- **Controles:** izquierda tira, derecha deja pasar.
- **En sala:** todos con la misma cinta y las mismas empanadas, cada uno en su puesto. Se ve quién tira las buenas y quién deja pasar un zapato.
- **Solo:** cuánto aguantás, con la cinta cada vez más rápida.
- **Puntaje:** aciertos (más es mejor). Tres errores y quedás afuera.
- **Red:** cada decisión.
- **Cuidado con:** que la falla se vea bien: abierta, quemada, mordida o que ni siquiera es una empanada. La dificultad viene de la velocidad y la variedad, nunca de que no se distinga. No decidir cuenta como error, así el que no toca nada pierde solo.

## Estética y simulación aprobadas

Aprobadas por Matias el 2026-12-23, todas juntas. **Orden real:** Buscaoro primero, después la tabla, La Mudanza al final. Se trabaja en `../Juegachos-22`, rama `feature/22-juegos`, un commit por juego, sin push ni PR hasta que Matias lo pida.

| Juego | Cómo se ve | Color que manda | Cómo suena |
| --- | --- | --- | --- |
| La Pared | 3D. Estudio de TV de los 80, pared de goma espuma, concursantes en enterito de lycra, pileta | Rosa chicle y turquesa | Sintetizador de programa de TV y tribuna |
| Panzazo | 2D. Afiche deportivo de los 60, formas planas, jurado con carteles | Celeste pileta y naranja | Silbato y eco de natatorio |
| Al Borde | 3D de pocas caras. Acantilado al atardecer, carritos de súper con su cliente adentro | Coral y lila | Ruedita chillona y viento |
| Jirafas | 2D. Papel recortado con sombras: de la sabana a las nubes y al espacio | Ocre y verde selva | Marimba |
| Sonámbulos | Techos en isométrico, cuento infantil en acuarela, gente en pijama | Azul noche, ventanas amarillas | Cajita de música y ronquidos |
| Embolsados | 2D. Kermés de pueblo en paño lenci y arpillera, con costuras a la vista | Verde pasto | Bombo y tuba |
| Panqueque | 2D. Dibujo animado de 1930 en blanco y negro, con un solo color | Amarillo manteca | Piano ragtime |
| El Peluquero | 2D. Barbería de barrio con fileteado porteño, cliente de frente y cabezón | Rojo barbería y dorado | Maquinita y radio con tango |
| Buscaoro | 3D, por pedido de Matias del 2026-12-23 (era una lámina 2D). Corte de terreno tallado, oro de metal, luz de farol real | Berenjena y oro | Cadena, pico y banjo |
| Cambia Todo | 2D. Cartel de señalización suizo: la pantalla entera cambia de color con cada regla | Un color pleno por regla | Batería seca que cambia de compás |
| Mitad y Mitad | 2D. Vitrina de pastelería: todo lo que se corta es torta por dentro (la guitarra, el cactus, el zapato) | Menta y crema | Cuchillo y campanita |
| Sacá la Mano | 2D. Historieta pop con tramas de puntos y "¡PAF!" gigantes | Rojo y amarillo | Martillo chillón y trombón |
| Dos a la Vez | 2D. Impresión a dos tintas sobre papel, una tinta por muñeco | Azul y naranja flúo | Un instrumento por muñeco |
| ¿Cuántos Hay? | 2D. Hielo casi vacío, mucho blanco, pingüinos gorditos | Blanco glaciar | Pasitos, graznidos y silencio |
| Malabares | 2D. Teatrillo de títeres de circo, telón y candilejas | Bordó y dorado | Organillo |
| Remá | 2D. Grabado japonés de un río del Delta al amanecer | Verde río y durazno | Agua, remos y tambor |
| La Mudanza | 3D de costado. Barrio de casas bajas como maqueta de juguete, siesta de domingo | Cielo claro y naranja | Motor cansado y cumbia de radio |

**Base común de simulación:** paso fijo separado del dibujo y la misma semilla para toda la sala. Cada pantalla juzga a su propio jugador y por la red viajan solo eventos. Ninguno necesita el game server.

| Juegos | Método |
| --- | --- |
| Panzazo, Panqueque, Embolsados, Malabares, Dos a la Vez | Parábola exacta por fórmula, más máquina de estados. En Dos a la Vez, un verificador asegura que siempre se pueda pasar |
| Al Borde | Aceleración y frenada por fórmula, con distinta fricción según el piso |
| Buscaoro | Péndulo por fórmula y máquina de estados del gancho; la velocidad de subida depende del peso |
| Jirafas | Curva a paso fijo, choques con grilla espacial; el cuello ya crecido queda dibujado y no se recalcula |
| Remá | Cuerpo rígido en el plano (Euler semi-implícito), con impulso por remada y freno del agua |
| La Mudanza | Física propia de cajas con contactos e impulsos, sin librería |
| ¿Cuántos Hay? | Bandada (boids) con grilla espacial |
| Cambia Todo | Plataformas simples a paso fijo; cada regla es una condición que se cumple o no |
| La Pared | Lista de poses elegidas a mano; se compara la pose, no los píxeles |
| Sacá la Mano, La Nona, Control de Calidad | Guion sembrado en el tiempo, más máquina de estados |
| Sonámbulos, Cincelazo, Sin Instrucciones | Lógica de grilla y piezas, sin física; las caídas son animaciones según el error |
| El Peluquero | Grilla de pelo comparada celda por celda con la foto |
| Mitad y Mitad | Recorte de polígonos y área exacta |
| A Pulmón | Dos variables, aire y cansancio, a paso fijo; el límite se mueve con el cansancio |

## Cambios y pruebas a mano pendientes, por juego

Se completa al terminar cada uno: qué cambió respecto de la idea original y qué no se pudo probar con Playwright (Safari real y un celular real, siempre).

**Todos en 3D (Three.js):** decisión de Matias del 2026-12-23, después de ver Buscaoro. La tabla de arriba sigue valiendo para la escena, el color y el sonido de cada juego; donde dice 2D, ahora es 3D.

### Buscaoro

- **Cambios:** tres capas de 20 segundos, cada una más rica y más peligrosa; una racha que multiplica hasta por tres; y la basura se puede soltar con otro toque.
- **Revisión:** aprobaron fluidez, comprensión y diversión. Visual y errores no aprobaron en la primera vuelta; se corrigió lo que marcaron, y Matias lo dio por terminado antes de la segunda vuelta. La portada nueva tampoco pasó por revisión.
- **Detalles que quedaron:** en celular con 8 jugadores, los carteles tapan parte de la cara de los rivales y algunos montos de la fila final se tocan; el cartel del puesto propio es muy chico.
- **Arreglo posterior:** en sala, recargar en la fila del final hacía empezar la partida de nuevo. Ahora vuelve terminada y con su puntaje.
- **Falta probar a mano:** Safari real, un celular real y una sala real por internet.

### La Pared

- **Cambios:** paredes con trampa (sin aviso previo, con el agujero tapado un momento o que cambia de pose a último momento); los empates se definen por estilo, o sea por acomodarse antes; y un conductor que avisa y comenta.
- **Revisión:** aprobaron fluidez, comprensión, diversión, y errores y sala. **Visual no aprobó en las tres vueltas**; por eso queda con observaciones. En la última solo quedaba el cartel "LA PARED" cortado en salas de 2 a 4. Se corrigió y se miró en capturas de 1920x1080 con 2, 3 y 4 jugadores, pero ningún revisor lo volvió a ver.
- **Límite conocido:** en sala, si alguien ya se cayó y cierra la pestaña antes de la foto final, puede perder su puntaje.
- **Falta probar a mano:** Safari real, una PC con Windows y una sala real por internet. Las salas se probaron con jugadores falsos, de hasta 8.

## Estética oscura que se ve bien

Elegida por Matias el 2026-12-23 para La Nona, Cincelazo, Sin Instrucciones, A Pulmón y Control de Calidad: el estilo oscuro de Machine Party, **pero sin que quede tan oscuro y que se vea bien en cualquier computadora**.

**El clima:** juego de PlayStation 1. Modelos simples, texturas gastadas, lugares raros, humor negro. En el repo ya hay una referencia: La Feria (`src/lobby3d/DESIGN.md`), que mantiene nítidos los carteles que hay que leer.

**Para que se vea bien (propuesta de cómo lograrlo):**

- El fondo es oscuro; lo que importa está iluminado. Personajes, manos, objetos y peligros tienen luz propia o un borde claro.
- Nada necesario para jugar queda en negro sobre negro.
- El grano, las sombras y el borde oscurecido son suaves y nunca tapan la acción. Textos y carteles van nítidos.
- Cada jugador se distingue por color y forma, también en miniatura.
- Se prueba con el brillo de la pantalla bajo, en un monitor común, en una notebook, en un celular y con luz de día. Si hay que subir el brillo para jugar, no está aprobado.
- El agente visual revisa además capturas oscurecidas a propósito, para simular un monitor malo.
- Los cinco comparten el estilo, pero cada uno tiene su lugar y su color dominante.

**Tono:** da miedo y risa a la vez. Propuesta: sin sangre, con castigos de dibujo animado.

**Propio, no copiado:** de Machine Party se toman las mecánicas y el clima como referencia. Personajes, escenarios, textos, sonidos y nombres son nuestros; nada de sus sombreros, su pistola ni sus decorados.

## Candidatos vistos en Steam (sin confirmar)

Adaptaciones de party games de Steam a nuestro estilo: sin contacto, sin depender del lag, con flechas y espacio. **No empezar ninguno hasta que Matias lo elija.** Son nombres e ideas propias; del juego de Steam se toma solo la inspiración.

| Candidato | Inspirado en | Idea | En sala |
| --- | --- | --- | --- |
| El Machete | [Worst Class Ever](https://store.steampowered.com/app/5175310/) y [Finals Week](https://store.steampowered.com/app/4715160/) | Copiás en un examen mientras el profesor camina entre los bancos | Toda el aula a la vista; se ve a quién pescan |
| El Queso | [Cheese Rolling](https://store.steampowered.com/app/3809440/) | Corrés cuesta abajo atrás de un queso, esquivando y rodando | Misma ladera, todos a los tumbos |
| La Murga | [Bits & Bops](https://store.steampowered.com/app/1929290/) | Seguís el ritmo con un solo botón | Todos bailan en fila; el que le erra hace el paso mal |

Diferencias a cuidar: El Machete quedó muy parecido a La Nona, así que conviene hacer solo uno de los dos. La Murga se parece a Beat Fever.

## Lo que tienen que cumplir todos

### Se entiende
- Alguien que nunca lo vio entiende qué hacer mirando la pantalla de inicio y jugando diez segundos.
- Al perder queda claro por qué.

### Se ve hermoso
- Cada juego tiene su `DESIGN.md`, con una estética elegida por Matias antes de programar.
- Personajes con vida: anticipación, rebote, caída y festejo. La derrota tiene que dar risa.
- Lo importante siempre se distingue del fondo, también con ocho jugadores en pantalla.

### Anda fluido en todos lados
- Chrome, Safari, Firefox y Edge, en compu y en celular.
- Meta: 60 cuadros por segundo estables en una PC común, y aprovechar pantallas de 120 Hz.
- La simulación va separada del dibujo: se juega igual a 30, 60 o 120 Hz.
- Si el equipo no llega, baja sola la calidad visual, nunca la jugabilidad.
- Sin archivos pesados ni librerías nuevas sin consultarlo.

### Reglas del repo
- Se sigue completa la lista "Adding a new minigame" del `CLAUDE.md`.
- El método de simulación se propone según `SIMULATION_ARCHITECTURE.md` y se espera el OK antes de programar.
- El tráfico de sala se calcula con ocho jugadores antes de elegir cómo mandarlo.

## Cómo se hace cada juego

Se hacen **todos, de a uno**. No se empieza el siguiente hasta terminar el actual.

**Una sola vez, al principio:** proponer juntos la estética de los juegos 1 a 17 y el método de simulación de los 22. Matias aprueba.

**Con cada juego:**

1. Hacer una versión jugable mínima, sin arte final, y probarla hasta que sea divertida.
2. Completar arte, sonido, sala, ranking y celular.
3. Probarlo jugando de verdad con Playwright, solo y en sala.
4. Pasar la revisión de agentes independientes.
5. Hacer la portada por código, con el arte del propio juego.
6. Actualizar la tabla de estado y hacer un commit solo de ese juego. **Push y PR solo cuando Matias lo pide.**
7. Dejar en la carpeta Descargas de Matias un video de 30 segundos que muestre cómo es el juego (pedido el 2026-12-23): `~/Downloads/<id>.mp4`. No va al repo.

## Revisión por agentes independientes

La hacen agentes que no programaron el juego. Reciben el juego y los criterios de abajo, no la opinión de quien lo hizo. No editan código: informan problemas con pasos para reproducirlos y capturas o números.

Matias pidió que sean los mejores juegos de Juegachos en cuatro cosas: **visual, fluidez, intuitivo y divertido**. Cada una la aprueba un agente distinto.

| Agente | Qué revisa | Aprueba si |
| --- | --- | --- |
| Comprensión | Entra sin leer el código ni este plan, mira el inicio y juega | Explica bien objetivo, controles y por qué perdió |
| Diversión | Juega varias partidas y compara con los mejores juegos de Juegachos | Hay decisiones, tensión y un remate; perder da ganas de volver a jugar, y mirar a los demás suma |
| Visual | Capturas y partida en compu y celular, contra el `DESIGN.md` | Es lindo, coherente y legible; nada tapado, cortado ni borroso |
| Errores | Código, consola, casos raros: recargar, cambiar de pestaña, tocar todo a la vez | Sin errores en consola ni formas de trabar o romper la partida |
| Rendimiento y navegadores | Fluidez medida y mismo resultado en Chromium, Firefox y WebKit | Cumple la meta, con números reales |
| Sala | Partida con varios jugadores, demora, desconexión y un jugador quieto | Todos se ven bien, nadie traba la ronda y el lag no cambia resultados |

- Los problemas graves se corrigen siempre. Los menores se corrigen o se le cuentan a Matias.
- Después de corregir, revisa **otro agente nuevo**, no el mismo.
- El de rendimiento corre solo: si comparte la compu con los demás, sus números no sirven.
- WebKit de Playwright no es Safari. Antes de cerrar hay que probar en Safari real y en un celular real, y decir qué quedó sin probar.

## Pendientes generales

- Actualizar el `.env` local con los valores nuevos de Supabase. Sin eso no se pueden probar las salas en la compu de Matias.
