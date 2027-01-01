# Saboneta

La direccion de arte de Crono Ciego. Cada decision de `game/watchArt.ts`, `game/desk.ts` y `style.css` responde a esto.

Una saboneta es un reloj de bolsillo con tapa: para ver la hora hay que abrirlo. Ese objeto ya contiene el juego entero. Alguien te da un tiempo escrito en una ficha, te deja mirar el cronometro un segundo y medio y **te cierra la tapa en la cara**. Todo lo demas es silencio hasta que apretas la corona.

**Un objeto, no un dibujo de un objeto.** Caja de plata con canto estriado, esfera de esmalte color hueso apenas abombada, aguja de acero pavonado azul, una ventanita donde corren los digitos. La luz es una sola, una lampara arriba a la izquierda: el brillo de la caja, la sombra de la aguja sobre la esfera y la del reloj sobre el cuero obedecen a esa lampara. Si una sombra apunta para otro lado, esta mal.

**La esfera da quince segundos por vuelta**, que es el rango del juego: el objetivo es siempre un lugar de la esfera, marcado con un triangulo bermellon. Al frenar, el error es un sector rayado entre la marca y la aguja: se ve cuanto y para que lado antes de leer el numero.

**La tapa es un corte.** Abierta en un cuadro, cerrada en el siguiente. No hay animacion de cierre porque una animacion dura algo, y todo lo que dura algo en este juego es una pista. Con la tapa puesta la imagen es una foto: nada late, nada respira, nada titila y nada se escribe en el DOM. Lo unico que dice la pantalla es lo que ya sabias: cual era el objetivo. La tapa si se abre con ganas al frenar, cuando el tiempo ya esta medido.

**El ojo cerrado.** La tapa esta grabada a torno (guilloche) y en el medio tiene un ojo cerrado. Es el unico chiste del juego y la unica ilustracion: dice "a ciegas" sin palabras.

**La burocracia del tiempo.** El objetivo viene en una ficha impresa con un casillero vacio que dice "Frenaste en". El resultado es un sello de goma encima, torcido, con el signo adelante. El ranking y los resultados van en la misma papeleria. Nada de paneles oscuros ni resplandores: la informacion esta en papel.

**Tipografia.** Didona (Bodoni / Didot) para numeros y titulos, como la esfera; Georgia para lo que se lee de corrido. Los numeros grandes, siempre en tinta sobre hueso.

**Paleta.** Cuero `#4a1d20`, nogal `#4b2e1c`, plata `#c9c8c2`, esmalte `#f6f0e0`, tinta `#2a211b`, pavonado `#27458c`, bermellon `#b8321f`. El bermellon es del objetivo y del error; nadie mas lo usa.
