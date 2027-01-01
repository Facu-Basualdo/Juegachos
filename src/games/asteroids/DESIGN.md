# Fosforo

Direccion de arte de Asteroides. Toda decision de `game/view/` responde a este documento.

La pantalla no muestra el espacio: muestra un **tubo** que dibuja el espacio. Adentro hay un solo haz de electrones que recorre, sesenta veces por segundo, cada linea que existe. No hay rellenos, no hay sprites, no hay pixeles: hay trazos. Todo lo que se ve es consecuencia de como se mueve ese haz y de como el fosforo del vidrio se apaga despues de que paso. Si algo no se puede explicar como "el haz hizo esto", no va.

**El haz tiene velocidad, y la velocidad es brillo.** En los vertices el haz frena para doblar y quema un punto mas claro; en los tramos largos pasa rapido y deja una linea mas tenue. Los tamanios chicos se dibujan despacio y arden. Nada tiene un brillo parejo: una linea uniforme es un dibujo, una linea con nudos es un haz.

**El fosforo recuerda.** Lo que se mueve deja una estela que se apaga en decimas de segundo y vira de color mientras muere (primero se va el azul). La estela es informacion: dice de donde viene una roca y cuan rapido. Lo que esta quieto no la tiene.

**El halo se gana.** Solo florece lo que brilla de verdad. El resplandor sale del nucleo, decae rapido y nunca tapa la silueta. El centro de un trazo fuerte se quema hacia el blanco; el color vive en el borde.

**Cuatro fosforos, cada uno con un trabajo.**
- Blanco azulado: el jugador. La nave, sus disparos, sus numeros.
- Verde: la materia. Las rocas y el mundo inerte. Peligroso por masa, no por intencion.
- Rojo anaranjado: la intencion. Todo lo que te busca: platillo, cazador, mina y lo que tiran. Nada mas usa este color.
- Ambar: el regalo. Las capsulas y el tiempo que les queda.

**La forma dice lo mismo que el color**, para quien no los distingue y para el rabillo del ojo. Tus disparos son **rayas** que apuntan a donde van; los enemigos son **rombos huecos que giran**, lentos. Las rocas son poliedros de alambre sin eje; los enemigos son simetricos, maquinas; las capsulas son hexagonos con un glifo adentro. El radio de una mina se ve dibujado antes de que importe.

**Las rocas son cuerpos, no contornos.** Son poliedros de alambre que ruedan en tres dimensiones: la silueta arde, las aristas de adelante quedan a media voz y las de atras apenas se adivinan. Tienen peso: se empujan, rebotan, y cuando revientan se desarman en las mismas aristas que las dibujaban.

**Nada aparece: se traza.** Lo que entra al campo lo dibuja el haz arista por arista, y hasta que el trazo no cierra no lastima. El efecto y la regla de justicia son la misma cosa.

**La profundidad es silencio.** Detras hay estrellas en tres capas que se corren con la nave, una nebulosa de curvas de nivel y un planeta de alambre, todo a menos de una decima del brillo del juego. Tiene que sentirse si falta y no notarse si esta.

**El vidrio se ve una sola vez.** Curvatura leve, esquinas redondeadas, las puntas mas oscuras, un reflejo arriba. Las explosiones grandes levantan un instante el nivel de negro de todo el tubo, como una subida de tension. Sin lineas de barrido: un monitor vectorial no las tiene. Con movimiento reducido no hay sacudida ni destello.

**La letra tambien es haz.** Titulo, puntaje, oleada, cuenta regresiva y carteles usan un alfabeto propio de trazos rectos. El texto largo va en monoespaciada, chico y callado, como la serigrafia del gabinete. En el celu, los botones son el panel de mando de ese gabinete: chapa oscura debajo del tubo, y el tubo no pierde un pixel abajo de los pulgares.
