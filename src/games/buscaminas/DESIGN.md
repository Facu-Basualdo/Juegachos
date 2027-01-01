# Escritorio de 1995

Dirección de arte del Buscaminas. Elegida por el programador: homenaje al Buscaminas de Windows 95. Toda decisión visual de `style.css` y `game/view/` responde a este documento.

La pantalla no imita una app vieja: **es** un escritorio viejo. Fondo turquesa liso, una ventana gris, una barra de tareas con la hora de verdad. Nada flota ni se difumina: el inicio, la derrota y la victoria son cuadros de diálogo, porque en ese mundo todo lo que pasa se avisa con una ventana.

**El relieve es el único recurso.** Cada superficie está levantada o hundida, con luz desde arriba a la izquierda y cuatro tonos: blanco, `#dfdfdf`, `#808080` y casi negro. Lo que se aprieta está levantado, lo que se lee está hundido. Sin sombras suaves, degradados, transparencias ni esquinas redondeadas.

**Dieciséis colores.** Turquesa `#008080` para el fondo, gris `#c0c0c0` para las ventanas, azul marino `#000080` para títulos y selección. El color saturado se guarda para la información: los números con sus colores de siempre (1 azul, 2 verde, 3 rojo, 4 marino, 5 bordó, 6 turquesa, 7 negro, 8 gris), la bandera, los contadores y la mina pisada, que es la única casilla de fondo rojo.

**Píxeles enteros.** Números, bandera, mina y carita se dibujan punto por punto (`view/pixels.ts`), y cada punto mide una cantidad entera de píxeles reales. Un número con una pata más gorda que la otra rompe todo.

**La carita es el personaje.** Sonríe, se asusta mientras tenés apretado, muere y se pone anteojos. No hay otra animación de festejo.

**El movimiento es seco.** Las casillas se abren de golpe y el 3 / 2 / 1 / YA es un display que prende y apaga, no un número que crece. Lo único que dura es la derrota: las minas aparecen desde la que pisaste hacia afuera, para que se lea qué pasó.

**El humor va en el texto.** Perder abre el error de siempre: "Este programa efectuó una operación no válida y se cerró".

Los módulos compartidos (ranking, tarjetas de controles) se visten de ventana desde `style.css`: pestañas, listas blancas hundidas y selección azul. El botón de volver y los carteles de la sala son de Juegachos y quedan como en todos los juegos.

La portada (`public/covers/buscaminas.jpg`) está hecha con este mismo arte, con un tablero cuyos números cierran.
