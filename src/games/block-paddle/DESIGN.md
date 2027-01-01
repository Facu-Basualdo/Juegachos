# Vidrio y luz

Filosofía visual de Block Paddle. Todo lo que dibuja `game/render/` y el HUD responde a este documento.

El jugador está adentro de una nave de piedra, casi a oscuras, y lo único que se mueve es un punto de luz. Cada oleada es un **vitral**: piezas de vidrio cortadas a mano, unidas con plomo, colgadas en el vano central. La pelota no es una bolita blanca: es la lámpara de la escena. Cuando pasa cerca de una pieza la enciende desde atrás, y el color que la atraviesa se proyecta en el muro y en las columnas. Romper un vitral es apagar sus colores de a uno, hasta que queda la piedra sola y entra el siguiente.

**La luz atraviesa, no decora.** Ningún resplandor se pinta a mano: los haces de color salen de trazar el camino entre la pelota y el muro a través de las piezas que siguen en pie. Una pieza roja da un haz rojo; una pieza de hierro da sombra; un hueco deja pasar la luz blanca. Por eso el fondo cambia con cada rotura sin que nadie lo anime.

**Piedra apagada, vidrio vivo.** La arquitectura (columnas en haz, sillares, ventanas lancetas a los costados, rosetón arriba en el celular) está dos pasos más oscura de lo que pediría una ilustración. Es gris violáceo frío y nunca satura. El color saturado le pertenece al vidrio y a la luz que lo cruzó. El fondo ocupa toda la pantalla: la cancha es el vano central de un edificio, no una columna negra.

**El plomo es el dibujo.** Cada pieza lleva un borde oscuro con volumen y un corte interno propio. El tipo se lee por la **figura del plomo**, antes que por el color:

| Pieza | Figura | Qué dice |
| --- | --- | --- |
| Vidrio común | paño liso con uno o dos cortes de plomo | se rompe de un golpe |
| Vidrio biselado | doble marco con ingletes en las esquinas | aguanta; al golpearlo se raja |
| Ojo de fuego | medallón redondo con una llama que late | explota y arrastra a los vecinos |
| Reja de hierro | trama negra remachada, sin luz | no se rompe, solo cae con una explosión |

**Lo que salva y lo que mata.** Lo bueno cae en medallones claros con un ícono grande, siempre con el mismo marco ovalado que ninguna pieza del vitral usa. La barra es lo más claro de la mitad de abajo: bronce en las puntas, vidrio lechoso en el medio. Abajo de la barra hay oscuridad; no hace falta escribir que ahí se pierde. Las vidas son velas.

**Astillas, no confeti.** Al romperse, la pieza cae en triángulos translúcidos de su propio color, pesados, que giran y se apagan. Nada de estrellas ni chispas de feria. La sacudida es corta y solo para las explosiones; con `prefers-reduced-motion` no hay sacudida ni destello.

**Las horas.** Los vitrales recorren el día: la tonalidad de la piedra y la paleta de vidrios cambian con cada uno (amanecer, mediodía, tarde, noche) y vuelven a empezar. Es lo que da sensación de viaje sin cambiar las reglas.

**Letra de libro.** Una serif humanista (Palatino y parientes del sistema), en mayúsculas espaciadas para los títulos y con números grandes para el puntaje, del color de una vela. Nada de monoespaciada ni de texto con resplandor de neón. El HUD en escritorio se apoya en los muros laterales; en el celular vive en el tímpano, arriba de la cancha, y la zona de abajo queda libre para el dedo.
