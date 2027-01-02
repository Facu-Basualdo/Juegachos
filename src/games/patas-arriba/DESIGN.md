# Patas Arriba — Direccion de arte: "Siete Vidas"

Un gato negro corre por las terrazas de Buenos Aires. Arriba, colgada del cielo, hay
otra ciudad igual pero dada vuelta. Abajo es la hora dorada; arriba ya es de noche.
En el medio, donde las dos luces se mezclan en una bruma rosada, corre el gato.

La direccion la eligio el programador entre tres propuestas (2026-12-23). Un gato
porque **siempre cae parado**: explica la mecanica sin una palabra.

## Principio

**Lo que se toca es oscuro con el canto iluminado. Lo que es fondo es claro, brumoso
y sin canto.** Es la regla que ordena todo lo demas. El ojo busca una sola linea, la
del borde de las terrazas (crema abajo, celeste de luna arriba), y todo lo que esta
detras de ella se retira hacia la bruma. Si algo del fondo empieza a confundirse con
un obstaculo, se aclara el fondo; nunca se le agrega brillo al obstaculo.

De un vistazo se leen tres cosas, en este orden: **donde esta el gato**, **donde se
termina la terraza** y **que hay adelante**.

## Paleta

Vive en `render/palette.ts`.

- **Cielo**: de `#5a5fb0` (arriba) a `#ffdf9e` (abajo), pasando por el rosa `#e7a7b8`.
- **Ciudad de abajo**: borra de vino, ladrillo y ciruela (`#5e2440`, `#6b2a35`,
  `#4c2450`), cornisa de teja `#d9694a` y canto de sol `#ffe6a6`.
- **Ciudad de arriba**: indigo, azul petroleo y violeta (`#1d1b4b`, `#142a52`,
  `#2b1a55`), cornisa `#5b78d8` y canto de luna `#b9dcff`.
- **Tres colores reservados**, que no aparecen en ningun otro lado:
  - **Turquesa** `#13d3c0`: yo. El collar y la estela.
  - **Rojo** `#ff3355`: lo que pincha.
  - **Amarillo** `#ffc21f` con rayas: lo que se mueve.
- **Rivales**: ocho siluetas de color liso, por asiento. Nunca turquesa.

## Vocabulario

- **El gato**: negro, con pechera, medias y punta de la cola blancas, ojo ambar y
  cascabel. Un **contorno crema** lo despega de cualquier fondo, de dia y de noche.
  Galopa estirandose y juntandose de verdad, no pedalea.
- **La vuelta**: se estira, se hace una bola, gira y saca las patas del otro lado. El
  cambio de arriba a abajo pasa adentro de la bola, donde no se nota.
- **Aterrizaje**: se aplasta contra las patas y levanta polvo.
- **Terrazas**: fachadas porteñas con balcones, persianas, macetas y alguien en la
  ventana. Una medianera tiene pintado el cartel del Cafe El Tejado.
- **Obstaculos**: chimeneas de ladrillo abajo, tanques de agua arriba, rejas con
  pinches, tablones que cuelgan de cables y andamios que suben y bajan.
- **Fondo**: tres hileras con Obelisco, cupulas, un Kavanagh, tanques y antenas. La mas
  cercana va lisa: cualquier cosa parada ahi parecia un obstaculo.
- **Huecos**: brillan. De cada calle sube bruma clara, y por eso se leen como vacio.
- **Huellitas**: un rastro de patas que muestra las dos primeras vueltas. Es el unico
  tutorial.
- **Perder**: el gato rebota (o sigue de largo) y su fantasmita sube. Una vida menos.
- **Titulo**: "PATAS" derecho y "ARRIBA" dado vuelta.
- **Tipografia**: geometrica pesada del sistema (Avenir Next, Futura, Century Gothic).
  Sin fuentes externas.

## Movimiento

Todo corre hacia la izquierda y nada mas se mueve porque si: motas de polvo en la luz y
rayitas de viento que aparecen con la velocidad. Al chocar, una sacudida de un tercio
de segundo. Con `prefers-reduced-motion` no hay sacudida, ni motas, ni viento, ni
voltereta, y el fondo se desplaza a la mitad.

## Que evitar

- **Adornos parados sobre las terrazas** (antenas, sogas con ropa, macetas): todo lo
  que asoma de la linea del piso tiene que ser un obstaculo de verdad.
- **Contornos o brillos en el fondo.**
- **Usar turquesa, rojo o amarillo de rayas** para decorar.
- **Neon, resplandores y `shadowBlur`**: la luz es la del cielo.
- **Una marca o un edificio real con su nombre**: son siluetas de homenaje.
- **Emojis** (regla del repo).
