# Luz de los escenarios de Camaleon

El juego no calcula luz: usa la que deja horneada `bake.ts` en `public/camaleon/`. El programa
arma los mismos mapas que el juego (`src/games/camaleon/game/maps/`), tira rayos de sol, de
cielo por las ventanas y de lamparas, hace tres rebotes que se llevan el color de lo que tocan,
y guarda un WebP de 1024 x 1024 por mapa (~170 KB).

## Uso

Desde la raiz del repo. Hace falta Python 3 con Pillow (`pip install Pillow`) para escribir el
WebP; `tsx` ya viene en `server/` (`npm ci` ahi una vez).

```bash
server/node_modules/.bin/tsx scripts/camaleon/bake.ts            # los tres mapas
server/node_modules/.bin/tsx scripts/camaleon/bake.ts casa       # uno solo
server/node_modules/.bin/tsx scripts/camaleon/bake.ts --check    # controla que esten al dia
BORRADOR=1 server/node_modules/.bin/tsx scripts/camaleon/bake.ts casa
```

Un mapa tarda alrededor de un minuto y medio en una PC de 12 hilos (usa todos menos tres). Con
`BORRADOR=1` sale en unos segundos, con ruido: sirve para acomodar cosas, no para commitear.

## Cuando hay que hornear

Siempre que cambie algo que toca la luz: un mueble nuevo o corrido de lugar, una ventana, una
lampara, un tinte, el color medio de un material. Se commitean juntos el WebP y `horneado.json`.

`--check` dice, por mapa:

- `ok`: la luz corresponde al mapa de ahora.
- `FALTA`: cambio el reparto y no hay archivo para este mapa. El juego anda igual, con luz plana.
- `VIEJA`: el archivo existe pero el mapa cambio despues (algo se corrio de lugar o de color). El
  juego **no puede** darse cuenta: se verian las sombras donde estaban antes.
- `BORRADOR`: se horneo con `BORRADOR=1`.

Hay dos huellas porque hacen cosas distintas. La del nombre del archivo (`layoutHash`) la vuelve a
calcular el navegador, asi que solo mira cuentas que dan igual en todos: el reparto de las piezas en
la imagen. La de `horneado.json` la calcula solo Node y mira todo (posiciones, colores, luces).

## Colores medios

Para que una pared bordo tiña de bordo lo que tiene al lado, `materials.ts` guarda el color medio
de cada estampado (`avg`). Si se cambia un dibujo de `textures.ts` hay que medirlo de nuevo. Con el
server de desarrollo andando, en la consola del navegador, parado en cualquier pagina del juego:

```js
const { PAINTERS, paintCanvas } = await import("/src/games/camaleon/game/textures.ts");
for (const id of Object.keys(PAINTERS)) {
  const c = paintCanvas(id);
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += lin(d[i + k]);
  console.log(id, "#" + sum.map((s) => srgb(s / (d.length / 4)).toString(16).padStart(2, "0")).join(""));
}
```

El promedio va en luz lineal, no sobre los valores de pantalla: es lo que de verdad rebota.
