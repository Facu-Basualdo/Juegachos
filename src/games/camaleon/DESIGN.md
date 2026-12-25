# La Hora de la Siesta

Direccion de arte de **Camaleon**. Cada decision visual (`maps/`, `textures.ts`, `Body.ts`, `World.ts`, `Hud.ts`, `style.css` y el horneado de luz) responde a este documento. El programador eligio **barrio argentino**: la casa de la abuela, el almacen y el club. Es un homenaje a esos lugares, sin marcas, logos ni personajes reales: todo producto, cartel y cuadro es inventado y se dibuja por codigo.

Son las tres de la tarde y el barrio duerme. Nadie habla, nada se mueve, y el sol entra inclinado por la ventana y dibuja su rectangulo en el piso. Esa quietud es el juego entero: el que se esconde tiene que ser una cosa mas de la casa, y el que busca es el unico que camina. Por eso ningun objeto del escenario se anima. Una cortina que flamea o un ventilador que gira le regalarian al ojo un movimiento que no significa nada, y aca todo movimiento significa "ahi hay alguien".

El estampado es el protagonista. Una casa de abuela es una coleccion de dibujos repetidos que nadie combino: empapelado de flores, baldosa calcarea, azulejo celeste, mantel a cuadros, colcha de crochet. Cada superficie importante lleva un motivo **grande, plano y de pocos colores**, porque alguien lo va a tener que copiar a mano, con el dedo, en un minuto. Si un dibujo necesita mas de cuatro colores o un trazo mas fino que un centimetro, no es un empapelado: es una trampa. Las superficies lisas existen, pero son el refugio facil y nunca son grandes.

La luz esta pintada en las cosas. Todo el escenario se hornea con luz rebotada de verdad (sol que entra por las ventanas, cielo, lamparas y el color que una pared le contagia a la otra) y despues queda quieto. No hay brillos ni reflejos que cambien al caminar, y eso no es una limitacion sino la regla que hace justo al juego: **el color que se ve en la pantalla es el color que hay que pintar**, desde cualquier angulo y en cualquier telefono. Una mancha de sol en el piso es, tambien, algo que se puede llevar pintado en la panza.

Los jugadores son maniquies de dibujo, los muñecos articulados que usan los artistas, sin cara y recien pintados de blanco. En ese mundo de colores calidos el blanco es un grito, y ese es el chiste con el que arranca cada tanda. El maniqui no recibe la luz de la casa: es pura pintura. Lo unico que conserva es un sombreado minimo en los bordes, que redondea el volumen: visto de frente el color es exacto contra cualquier pared, y ese borde que no se puede tapar es lo que lo delata a quien mira con paciencia. El que se esconde es, ademas, un muñeco de los de escritorio: le llega a la cintura al que busca. La casa le queda enorme, como le quedaba a uno a los cinco años, y por eso se mete abajo de la mesa y de la cama. El que busca usa el mismo cuerpo a tamaño de persona, pintado de su color, con gorro de papel de diario y un soplete de pintor.

Pintarse tiene que entenderse sin leer. Se toca una pared y el color sale volando a la mano; se toca el brazo y el brazo es de ese color. Antes de soltar, la parte se lo prueba. Un muñeco articulado ya viene dividido en piezas: esas piezas son los botones, y no hace falta dibujar otros. El pincel es para el que quiere firmar los detalles.

El color tiene un reparto fijo. La casa habla en crema, terracota, bordo, verde persiana, mostaza, celeste de azulejo y madera. Los colores de jugador, mas puros que cualquier pared, aparecen solo en lo que es de un jugador: su bolita de pintura, su mancha, su nombre. Una mancha de esas en la pared tiene que leerse como lo que es, un error a la vista de todos.

El HUD es la cartelera del barrio. Los avisos son chapa esmaltada azul con filete blanco, la de los nombres de las calles; los datos y botones son cartulina crema con borde de tinta y sombra dura, como el precio de una oferta. La letra es gorda y redonda, de letrista. Nada se apoya sobre el centro de la pantalla mientras alguien pinta o busca: ahi esta lo que hay que mirar. En el celular todo lo que se toca entra en el arco de los pulgares.

Las frases son las de jugar en la vereda. Cuando se acaba el tiempo de pintarse, "punto y coma, el que no se escondio se embroma". Cuando encuentran a alguien, "piedra libre para Ana, al lado de la heladera". El humor es ese: serio, de juego de verdad, dicho por gente quieta.

## Vocabulario concreto

| Token | Valor | Regla |
| --- | --- | --- |
| Cartulina | `#fbf1d8` | Fondo de chapitas y botones. Nunca blanco puro. |
| Tinta | `#2a1f1a` | Texto, bordes y sombras duras del HUD. |
| Chapa esmaltada | `#1c4c8c`, filete `#ffffff` | Solo avisos: rol, fase, piedra libre. |
| Verde persiana | `#2f7d4f` | Lo que ya esta bien: LISTO, a salvo. |
| Rojo ferrite | `#c0392b` | Apuro y falta: ultimos segundos, te encontraron. |
| Mostaza | `#e8aa24` | Lo elegido (la herramienta en la mano, la pose puesta, la parte que se va a pintar) y lo que se arriesga: el chiflido y sus puntos. |
| Maniqui | `#f6f3ec` | El blanco de imprimacion. Nada mas en la casa llega a ese valor. |
| Sombra del maniqui | 13% | Cuanto oscurecen los bordes del cuerpo, que no se pueden tapar. De frente, nada. Es dificultad, no adorno. |

Estampados: motivo de 10 a 40 cm, hasta cuatro colores planos, borde neto. El grano (veta, trama, junta) va por debajo del 6% de contraste, para que un gotero apoyado en cualquier parte devuelva un color util.

## Lo que no se hace

- Nada se mueve solo en el escenario.
- Nada de brillos, reflejos ni sombras en tiempo real: romperian la regla de "lo que ves es lo que pintas".
- Nada de contornos ni resaltados sobre un escondido hasta que lo encuentran o termina la tanda. La unica excepcion es el cuerpo propio, en la pantalla propia y mientras uno se pinta: se enciende la parte apuntada. Con el punto y coma se apaga, y desde ahi cada uno se ve tal como lo va a ver el que busca.
- Ninguna herramienta sin nombre: dibujo y palabra, siempre.
- Los colores de jugador no se usan en el escenario.
- Nada de emojis; los iconos son SVG o salen del propio maniqui.
