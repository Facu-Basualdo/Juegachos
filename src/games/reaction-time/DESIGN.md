# Niebla de Largada

La direccion de arte de Reflex. Cada decision de `game/Scene.ts`, `game/gantry.ts` y `style.css` responde a esto.

Siete de la maniana en un autodromo. Hay niebla baja, el sol todavia es una mancha y el asfalto esta frio. Encima de la pista cuelga un portico de acero con cinco semaforos, y lo unico que importa en el mundo es cuando cambian. Reflex es **mirar esa maquina**, no mirar una pantalla que cambia de color.

**De dia.** La escena es clara: niebla gris verdosa, hormigon, pintura blanca gastada. La carcasa de los semaforos es lo unico casi negro, y por eso las luces se leen sin necesitar una noche alrededor. La luz general viene de arriba a la derecha (el sol detras de la niebla); cada pieza tiene su canto claro de ese lado y su sombra del otro.

**La niebla es el amplificador.** Una lampara prendida no se queda en su vidrio: tinie el aire y el piso. Con las rojas el aire se ensucia apenas; con las verdes se inunda la pantalla entera. Esa es la justificacion fisica de que el estimulo ocupe todo el campo visual, que es lo que un test de reflejos necesita.

**Cuatro momentos, cuatro siluetas.** Se distinguen en blanco y negro:

| Momento | Semaforo | Cartel | Aire |
| --- | --- | --- | --- |
| Esperar | lentes redondas prendidas arriba, matriz apagada | ESPERÁ, letra ambar sobre negro | quieto, apenas rojizo |
| Largar | redondas apagadas, **flechas** en la matriz de abajo | ¡YA!, letra negra sobre cartel encendido | inundado de verde |
| Salida en falso | **cruces** en la matriz, redondas alternadas | SALIDA EN FALSO con marco rayado | amarillento |
| Resultado | todo apagado | el tiempo en siete segmentos | limpio |

**El golpe no se anima.** El cambio a verde es un corte: un cuadro rojo, el siguiente verde entero. Ni transicion, ni encendido por columnas, ni rebote. Mientras se espera no se mueve absolutamente nada: cualquier movimiento seria una falsa alarma. La animacion vive despues de medir, nunca antes.

**El tablero es la viga.** Los cinco tiempos no flotan en una barra: estan atornillados al portico, cada casillero arriba de su semaforo, como el cronometraje de una pista. El casillero de la ronda en curso tiene una cuna encendida al costado. Al final, la planilla repite los cinco con una barra por tiempo para que la ronda lenta se vea sin leer.

**Dos tipografias.** Condensada de senializacion vial (familia DIN) para las palabras; siete segmentos ambar, dibujados por codigo, para todo numero medido. Un numero en siete segmentos es siempre un tiempo del jugador.

**Paleta.** Niebla `#b4bdba`, hormigon `#8d9694`, asfalto `#454b4d`, carcasa `#1b1f21`, acero `#d5d8d1`, ambar de tablero `#ffb52e`, rojo `#ff3a22`, verde `#16e06a`, amarillo de falta `#ffd028`. Nada de azul noche, nada de vidrio esmerilado.
