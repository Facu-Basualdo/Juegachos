import "./style.css";
import { Game } from "./game/Game";

const app = document.querySelector<HTMLDivElement>("#app")!;
try {
  new Game(app);
} catch (err) {
  // Sin WebGL no hay escena: mejor decirlo que dejar la pantalla negra.
  console.error(err);
  app.innerHTML = `<div class="overlay"><div class="overlay__card"><div class="overlay__title">La Pared</div><div class="overlay__subtitle">Tu navegador no pudo abrir los gráficos 3D. Probá activar la aceleración por hardware o usar otro navegador.</div></div></div>`;
}
