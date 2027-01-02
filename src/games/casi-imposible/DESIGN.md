# Juguete de mesa

Direccion de arte de Casi Imposible. Cada decision visual de `Renderer.ts`, del HUD y de `style.css` responde a este documento. El original es una pantalla plana de Flash: un cuadrado rojo, circulos azules, zonas verdes y un piso a cuadros sobre lavanda. Ese codigo de colores ES el juego y no se toca; lo que cambia es de que esta hecho.

El nivel es un juguete de mesa caro, de esos que se inclinan para llevar una bolita al agujero. Un tablero grueso de baldosas esmaltadas apoyado sobre una mesa lisa, con un borde oscuro de madera laqueada que marca, sin discusion, hasta donde se puede ir. La camara lo mira casi desde arriba, apenas inclinada: lo suficiente para que las cosas tengan canto y sombra, nunca tanto como para que mientan sobre donde estan. El centro del cuadrado y el centro de las bolitas estan a la misma altura, asi la distancia que se ve es la distancia que hay.

La luz es de ventana, de dia, desde arriba a la izquierda, y las sombras son cortas y blandas. No hay neon, ni brillo flotando, ni oscuridad para dar drama: el drama lo pone el nivel. La crueldad es mas graciosa cuando el lugar es amable.

El rojo sos vos. Es el unico rojo de la pantalla y es el unico objeto con cara: dos ojos en la tapa que miran hacia donde vas y se abren grandes cuando una bolita pasa cerca. Es laca roja, con canto redondeado y un reflejo de ventana. Al morir se rompe en cubitos, y donde murio queda una manchita roja en la baldosa. Las manchas se acumulan: el tablero termina contando, sin una sola palabra, donde esta la parte dificil.

El azul mata. Son bolitas de vidrio cobalto, con una veta clara adentro que gira cuando ruedan, porque una bolita que rueda se lee como algo que viene y una que se desliza se lee como un dibujo. Nada mas en la pantalla es azul saturado.

El verde te guarda. Baldosas de esmalte verde. La meta esta apagada, casi gris, mientras falte una moneda, y se enciende cuando la agarraste la ultima: no hace falta un cartel que diga por que no termina el nivel. El oro es una moneda acostada que se bambolea como recien tirada sobre la mesa.

Los demas de la sala son papel, no juguete. Un cuadradito chato de color con su inicial, pegado al piso, sin volumen ni sombra, siempre por debajo de las bolitas, y que se borra cuando te pasa por encima. Estan para saber que no estas solo, no para esquivarlos.

La mesa cambia de color cada cinco niveles, y es la unica forma de decir que la cosa se puso seria: lavanda, arena, durazno, hielo, y despues se apaga la luz, grafito y noche. Rojo, azul, verde y oro quedan igual; de noche la bolita se aclara para que se siga viendo.

El texto es seco y tiene humor. Una tipografia sola, grotesca y gruesa, en tinta sobre la mesa, sin cajas ni paneles. Cada nivel tiene una frase corta al pie, como una nota del que lo armo. En el titulo, los puntos de las ies son los protagonistas: un cuadradito rojo y bolitas azules.

## Paleta

| Uso | Color |
| --- | --- |
| Vos | `#e5342b`, ojos `#fffdf7` y `#1c1633` |
| Bolita | `#1f49d8` de dia, `#4f8dff` de noche, veta `#a9c4ff` |
| Zona verde | `#5fc98a` y `#4fb87a`; meta apagada: la baldosa del capitulo mezclada con `#8fa597` |
| Moneda | `#f5b41a` |
| Lavanda (1 a 5) | mesa `#b9b5e8`, baldosas `#fbfaff` y `#dcd7f6`, borde `#2a2550` |
| Arena (6 a 10) | mesa `#e6c994`, baldosas `#fffaf0` y `#f1dfbb`, borde `#4a3418` |
| Durazno (11 a 15) | mesa `#efb39c`, baldosas `#fff7f2` y `#f9d8c9`, borde `#5a2430` |
| Hielo (16 a 20) | mesa `#9fcadb`, baldosas `#f7fcfe` y `#cfe6ef`, borde `#17384a` |
| Grafito (21 a 25) | mesa `#4b4e5c`, baldosas `#a3a7b8` y `#8d91a4`, borde `#1b1c24` |
| Noche (26 a 30) | mesa `#1d1930`, baldosas `#5d5580` y `#4c456c`, borde `#0b0914` |

## Lo que no

- Nada de brillo aditivo, bloom ni contornos luminosos.
- Ningun otro rojo ni azul saturado: ni en botones, ni en los colores de los rivales.
- Ningun cartel encima del tablero mientras se juega.
- Nada que se mueva y no mate, salvo las monedas.
