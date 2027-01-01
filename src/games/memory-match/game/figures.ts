/**
 * Las 18 figuras del mazo, dibujadas como una loteria antigua: trazo de tinta,
 * colores planos y rayado de grabado. Cada una tiene una silueta propia (se
 * distinguen en blanco y negro y a 50 px); el color solo acompania.
 *
 * Cada dibujo vive en una caja de 100 x 100. El trazo por defecto es la tinta; las
 * formas ponen su relleno. Sin ids adentro: la misma figura aparece dos veces.
 */

const INK = "#2b1a14";
const RED = "#b5342a";
const OCHRE = "#dda032";
const TEAL = "#2f7279";
const GREEN = "#5d8040";
const ROSE = "#e0937c";
const CREAM = "#fdf4de";
const BROWN = "#935c34";
const SKY = "#8fbcb8";

export interface Figure {
  name: string;
  /** Tono del fondo de la estampa. */
  tint: string;
  art: string;
}

/** Dibuja `half` y su espejo respecto del eje vertical del dibujo. */
const mirror = (half: string): string => `${half}<g transform="translate(100 0) scale(-1 1)">${half}</g>`;

const around = (n: number, body: (i: number) => string): string =>
  Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i} 50 50)">${body(i)}</g>`).join("");

const dot = (x: number, y: number, r: number, fill = INK): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
const star = (x: number, y: number, r: number, fill: string): string =>
  `<path transform="translate(${x} ${y}) scale(${r})" stroke-width="${2 / r}" d="M0-1 .26-.3 1-.28.42.17.62.88 0 .46-.62.88-.42.17-1-.28-.26-.3Z" fill="${fill}"/>`;

export const FIGURES: readonly Figure[] = [
  {
    name: "El Sol",
    tint: "#dcebe2",
    art:
      around(16, (i) =>
        i % 2
          ? `<path d="M46 24C41 17 53 12 49 4C58 10 47 16 54 24Z" fill="${RED}"/>`
          : `<path d="M44 25 50 2 56 25Z" fill="${OCHRE}"/>`,
      ) +
      `<circle cx="50" cy="50" r="27" fill="${OCHRE}"/><circle cx="50" cy="50" r="22" fill="#f0c25a" stroke-width="1.5"/>` +
      `${dot(38, 56, 4.5, ROSE)}${dot(62, 56, 4.5, ROSE)}<path d="M36 45q5-5 9 0M55 45q5-5 9 0M50 46v9q-3 2-5 1M42 61q8 7 16 0"/>${dot(41, 47, 2)}${dot(59, 47, 2)}`,
  },
  {
    name: "La Luna",
    tint: "#cfdde3",
    art:
      `<path d="M62 6A46 46 0 1 0 82 84C60 88 46 74 48 62 42 60 41 56 45 53 40 50 40 44 45 41 44 26 50 14 62 6Z" fill="#f3d684"/>` +
      `<path d="M17 38a40 40 0 0 0 11 42M24 30a42 42 0 0 0-1 8M25 48a38 38 0 0 0 14 32" stroke-width="1.6"/><path d="M31 42q6 6 12 1M41 66q5 3 9 0"/>${dot(33, 58, 4.5, ROSE)}` +
      star(75, 26, 11, CREAM) +
      star(86, 54, 7.5, CREAM) +
      star(66, 50, 5.5, CREAM),
  },
  {
    name: "El Pez",
    tint: "#f4dcc6",
    art:
      `<path d="M30 33C40 16 54 16 60 30ZM40 70C46 84 56 84 58 70Z" fill="${RED}"/><path d="M68 50C78 30 90 26 97 27 90 40 90 60 97 74 88 74 77 68 68 50Z" fill="${RED}"/><path d="M78 50 92 36M78 50 92 65M80 50H90" stroke-width="1.6"/>` +
      `<path d="M4 52C14 32 32 26 48 28 64 30 74 42 78 50 72 62 60 72 44 73 26 73 12 66 4 52Z" fill="${TEAL}"/>` +
      `<path d="M4 52C12 36 22 30 31 29 38 42 38 60 31 72 20 69 10 62 4 52Z" fill="${SKY}"/>` +
      `<path d="M43 38q6 5 0 10q6 5 0 10q6 5 0 9M53 36q6 5 0 10q6 5 0 10q6 5 0 11M63 42q5 4 0 8q5 5 0 10" stroke="${CREAM}" stroke-width="2"/>` +
      `<circle cx="20" cy="46" r="5" fill="${CREAM}"/>${dot(20, 46, 2.3)}<path d="M6 54q6 1 9 4"/>`,
  },
  {
    name: "La Llave",
    tint: "#f1d9cd",
    art:
      `<g transform="rotate(32 50 50)"><circle cx="50" cy="8" r="11" fill="${OCHRE}"/><circle cx="36" cy="24" r="11" fill="${OCHRE}"/><circle cx="64" cy="24" r="11" fill="${OCHRE}"/>` +
      `<circle cx="50" cy="8" r="4.5" fill="#f1d9cd"/><circle cx="36" cy="24" r="4.5" fill="#f1d9cd"/><circle cx="64" cy="24" r="4.5" fill="#f1d9cd"/><path d="M50 15 56 24 50 33 44 24Z" fill="${RED}"/>` +
      `<path d="M46 32H54V104H46Z" fill="${OCHRE}"/><path d="M42 36H58V42H42ZM43 50H57V55H43Z" fill="${OCHRE}"/><path d="M54 76H74V84H67V89H74V98H54Z" fill="${OCHRE}"/><path d="M49 57V100" stroke-width="1.5"/></g>`,
  },
  {
    name: "El Barco",
    tint: "#d6e6e0",
    art:
      `<path d="M48 4 66 9 48 15Z" fill="${RED}"/><path d="M48 4V70" stroke-width="4"/>` +
      `<path d="M52 18C74 26 82 44 82 60H52C58 46 58 32 52 18Z" fill="${CREAM}"/><path d="M44 22C36 40 24 52 10 58 24 62 36 62 44 60Z" fill="${ROSE}"/><path d="M57 30q12 8 17 24M36 46l6 8M27 53l5 6" stroke-width="1.6"/>` +
      `<path d="M8 68H92C88 80 82 88 76 90H24C16 86 11 78 8 68Z" fill="${BROWN}"/><path d="M12 76H88" stroke="${CREAM}" stroke-width="2.4"/>${dot(32, 83, 2.4, CREAM)}${dot(46, 83, 2.4, CREAM)}${dot(60, 83, 2.4, CREAM)}` +
      `<path d="M0 92q8-9 16 0t17 0 17 0 17 0 17 0 16 0V102H0Z" fill="${TEAL}"/>`,
  },
  {
    name: "El Mate",
    tint: "#e6e4bd",
    art:
      `<path d="M70 2 56 34" stroke-width="7.5"/><path d="M70 2 56 34" stroke="#cfc8b4" stroke-width="3.4"/><path d="M64 1 78 6" stroke-width="6"/>` +
      `<path d="M28 30C12 44 8 62 18 78 28 94 72 94 82 78 92 62 88 44 72 30Z" fill="${BROWN}"/>` +
      `<ellipse cx="50" cy="30" rx="25" ry="8.5" fill="#d2c9b2"/><ellipse cx="50" cy="30.5" rx="18" ry="5" fill="${GREEN}"/>` +
      `<path d="M14 56q9 7 18 0t18 0 18 0 18 0" stroke="${OCHRE}" stroke-width="4"/><path d="M15 66q9 7 17 0t18 0 18 0 17 0" stroke="${OCHRE}" stroke-width="2"/><path d="M24 42q-7 9-7 16" stroke="${ROSE}" stroke-width="3"/>` +
      `<path d="M34 90H66L70 98H30Z" fill="#d2c9b2"/>`,
  },
  {
    name: "El Cactus",
    tint: "#f5dfae",
    art:
      `<path d="M40 74V18a10 10 0 0 1 20 0V46H70V34a7.5 7.5 0 0 1 15 0V50a12 12 0 0 1-12 12H60V74Z" fill="${GREEN}"/><path d="M40 62H27A12 12 0 0 1 15 50V42a7.5 7.5 0 0 1 15 0v6H40Z" fill="${GREEN}"/>` +
      `<path d="M47 14V72M54 14V72M77 34V52M22 42V50" stroke="#c9d69a" stroke-width="2" stroke-dasharray="4 4"/>` +
      `<path d="M50 10C40 8 40-2 46 0 48-6 54-6 55 0 62-2 61 8 50 10Z" fill="${RED}"/>` +
      `<path d="M28 74H72L66 99H34Z" fill="${ROSE}"/><path d="M25 70H75V79H25Z" fill="${RED}"/><path d="M36 86l5 6 5-6 5 6 5-6 5 6" stroke="${CREAM}" stroke-width="2"/>`,
  },
  {
    name: "La Mariposa",
    tint: "#dfe6cd",
    art:
      mirror(
        `<path d="M48 44C40 16 18 6 6 12-2 18 4 44 16 52 28 58 42 54 48 50Z" fill="${RED}"/><path d="M48 52C34 54 18 60 14 72 12 86 26 96 36 88 44 80 48 64 48 56Z" fill="${OCHRE}"/>` +
          `<circle cx="20" cy="28" r="7" fill="${CREAM}"/>${dot(20, 28, 3)}<path d="M44 44C38 34 34 28 29 26M42 48C34 46 28 42 24 40" stroke-width="1.7"/><circle cx="28" cy="76" r="5" fill="${TEAL}"/><path d="M48 26C46 14 40 8 34 7"/>${dot(34, 7, 2.6)}`,
      ) + `<path d="M50 24C56 30 55 74 50 84 45 74 44 30 50 24Z" fill="${BROWN}"/><path d="M46 44H54M46 54H54M46.5 64H53.5" stroke-width="1.7"/>`,
  },
  {
    name: "La Corona",
    tint: "#e9d3d6",
    art:
      `<path d="M14 84 4 30 27 52 50 12 73 52 96 30 86 84Z" fill="${OCHRE}"/><path d="M27 52 34 78M73 52 66 78M50 12V40" stroke-width="1.6"/>` +
      `<circle cx="4" cy="26" r="5.5" fill="${RED}"/><circle cx="50" cy="8" r="6.5" fill="${RED}"/><circle cx="96" cy="26" r="5.5" fill="${RED}"/>` +
      `<path d="M50 42 58 54 50 66 42 54Z" fill="${TEAL}"/><path d="M12 76H88V92H12Z" fill="${RED}"/>${[24, 37, 50, 63, 76].map((x) => `<circle cx="${x}" cy="84" r="4" fill="${CREAM}" stroke-width="1.8"/>`).join("")}`,
  },
  {
    name: "La Campana",
    tint: "#f2e2bd",
    art:
      `<path d="M50 12C36 2 20 2 18 10 18 20 36 20 50 14 64 20 82 20 82 10 80 2 64 2 50 12Z" fill="${RED}"/><circle cx="50" cy="13" r="5.5" fill="${RED}"/>` +
      `<circle cx="50" cy="88" r="9" fill="${BROWN}"/><path d="M50 20C30 20 27 40 25 56 23 70 17 76 10 82H90C83 76 77 70 75 56 73 40 70 20 50 20Z" fill="${OCHRE}"/>` +
      `<path d="M27 48H73M24 62H76" stroke-width="2"/><path d="M36 30C33 36 32 41 32 44M31 68C30 72 28 75 26 78" stroke="${CREAM}" stroke-width="3.4"/><path d="M62 50V60M67 50V60M57 50V60M64 66 67 78M58 66 60 78" stroke-width="1.5"/>`,
  },
  {
    name: "El Hongo",
    tint: "#d9e3c4",
    art:
      `<path d="M38 54C40 70 36 84 30 94H70C64 84 60 70 62 54Z" fill="${CREAM}"/><path d="M58 64C58 76 60 84 63 90M53 66C53 76 54 84 56 90" stroke-width="1.5"/>` +
      `<path d="M4 56C4 24 26 6 50 6S96 24 96 56C82 64 66 60 50 60S18 64 4 56Z" fill="${RED}"/>` +
      `<circle cx="34" cy="28" r="8" fill="${CREAM}"/><circle cx="62" cy="22" r="6" fill="${CREAM}"/><circle cx="54" cy="44" r="7.5" fill="${CREAM}"/><circle cx="79" cy="42" r="6.5" fill="${CREAM}"/><circle cx="19" cy="47" r="5" fill="${CREAM}"/>` +
      `<path d="M14 96C16 88 18 86 20 82 21 88 22 90 24 96M74 96C77 90 80 86 80 80 83 87 84 92 86 96" fill="${GREEN}"/><path d="M6 97H94"/>`,
  },
  {
    name: "El Ancla",
    tint: "#cfe0e0",
    art:
      `<path d="M44 26H56V84H44Z" fill="${TEAL}"/><path d="M26 30H74V39H26Z" fill="${TEAL}"/>${dot(26, 34.5, 5.5)}${dot(74, 34.5, 5.5)}` +
      `<path d="M50 98C26 96 10 80 8 62L2 66 12 44 26 60 19 61C22 74 34 82 44 83H56C66 82 78 74 81 61L74 60 88 44 98 66 92 62C90 80 74 96 50 98Z" fill="${TEAL}"/>` +
      `<circle cx="50" cy="14" r="10.5" fill="${TEAL}"/><circle cx="50" cy="14" r="4.5" fill="#cfe0e0"/><path d="M48 42V80" stroke="${SKY}" stroke-width="2.4"/>` +
      `<path d="M56 10C74 6 80 20 68 28 56 36 40 44 40 56 40 66 60 66 64 74" stroke-width="6.5"/><path d="M56 10C74 6 80 20 68 28 56 36 40 44 40 56 40 66 60 66 64 74" stroke="${OCHRE}" stroke-width="3.2"/>`,
  },
  {
    name: "El Paraguas",
    tint: "#e7ddd0",
    art:
      `<path d="M50 4V84a9 9 0 0 1-18 0" stroke-width="7.5"/><path d="M50 4V84a9 9 0 0 1-18 0" stroke="${OCHRE}" stroke-width="3"/>` +
      `<path d="M4 54C6 26 26 10 50 10S94 26 96 54C88 46 80 46 73 54 66 46 58 46 50 54 42 46 34 46 27 54 20 46 12 46 4 54Z" fill="${TEAL}"/>` +
      `<path d="M50 10C36 18 28 34 27 54 34 46 42 46 50 54ZM50 10C80 16 92 34 96 54 88 46 80 46 73 54 72 34 64 18 50 10Z" fill="${RED}"/>` +
      `<path d="M14 70l-4 9M26 78l-4 9M76 66l-4 9M88 74l-4 9M68 84l-4 9" stroke="${TEAL}"/>`,
  },
  {
    name: "La Serpiente",
    tint: "#f3dcc0",
    art:
      `<path d="M28 20C60 2 92 20 76 38 64 50 24 42 20 60 16 80 62 70 78 78 90 84 86 96 74 95" stroke-width="18"/>` +
      `<path d="M28 20C60 2 92 20 76 38 64 50 24 42 20 60 16 80 62 70 78 78 90 84 86 96 74 95" stroke="${GREEN}" stroke-width="12.5"/>` +
      `<path d="M40 15C66 6 86 22 74 36 62 48 24 42 20 60 16 80 62 70 78 78" stroke="${OCHRE}" stroke-width="5" stroke-dasharray="5 8"/>` +
      `<path d="M10 30l-10 4M10 30l-7 9" stroke="${RED}" stroke-width="2.6"/><path d="M8 28C8 14 24 8 36 12 42 18 40 28 32 32 22 36 12 36 8 28Z" fill="${GREEN}"/><circle cx="23" cy="20" r="3.8" fill="${CREAM}" stroke-width="1.8"/>${dot(22, 20.5, 1.7)}`,
  },
  {
    name: "El Farol",
    tint: "#cdd6de",
    art:
      `<path d="M34 16C34-4 66-4 66 16" stroke-width="3.4"/><path d="M50 8 72 26H28Z" fill="${RED}"/><path d="M22 26H78V33H22Z" fill="${BROWN}"/>` +
      `<path d="M27 33H73L68 80H32Z" fill="#f8dc8c"/><path d="M50 40C62 54 60 70 50 72 40 70 38 54 50 40Z" fill="${RED}"/><path d="M50 53C56 60 55 69 50 70 45 69 44 60 50 53Z" fill="#fbe08a" stroke-width="1.6"/>` +
      `<path d="M40 33 42 80M60 33 58 80" stroke-width="2"/><path d="M28 80H72V86H28Z" fill="${BROWN}"/><path d="M22 86H78L82 97H18Z" fill="${RED}"/>` +
      `<path d="M14 42 4 38M12 56H1M14 70 4 75M86 42l10-4M88 56H99M86 70l10 5" stroke="${OCHRE}" stroke-width="3.4"/>`,
  },
  {
    name: "La Sandía",
    tint: "#dcebd2",
    art:
      `<path d="M2 34A48 48 0 0 0 98 34Z" fill="${GREEN}" transform="rotate(-10 50 50)"/><g transform="rotate(-10 50 50)"><path d="M9 34A41 41 0 0 0 91 34Z" fill="${CREAM}" stroke-width="1.6"/><path d="M15 34A35 35 0 0 0 85 34Z" fill="${RED}"/>` +
      `<path d="M12 62l6-5M26 76l4-7M50 82v-7M74 76l-4-7M88 62l-6-5" stroke="#cfe0a6" stroke-width="2.6"/>` +
      [[30, 42], [42, 41], [58, 41], [70, 42], [36, 53], [50, 52], [64, 53], [50, 62]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="3.8" fill="${INK}" stroke="none"/>`).join("") +
      `<path d="M70 34a8 8 0 0 1 16 0" fill="#dcebd2"/></g>`,
  },
  {
    name: "La Mano",
    tint: "#e4dfc2",
    art:
      `<path d="M32 74C26 62 12 56 8 48 6 42 13 39 18 43L32 54 27 20C26 11 37 9 39 18L44 42 45 10C45 1 57 1 57 10L58 42 64 15C66 7 76 9 75 18L70 47 79 32C83 26 91 30 88 37 82 52 76 62 70 76Z" fill="${ROSE}"/>` +
      `<path d="M38 52C46 46 58 46 66 54M36 62C46 58 54 62 60 70M46 72C44 64 46 56 52 50" stroke-width="1.7"/>` +
      `<path d="M28 74H74V84H28Z" fill="${CREAM}"/><path d="M26 84H76V100H26Z" fill="${TEAL}"/>${dot(51, 92, 3, OCHRE)}<path d="M34 75V83M41 75V83M48 75V83M55 75V83M62 75V83M69 75V83" stroke-width="1.5"/>`,
  },
  {
    name: "El Corazón",
    tint: "#f0e3c8",
    art:
      `<path d="M50 96C20 74 4 56 4 34 4 16 16 8 28 8 38 8 46 14 50 24 54 14 62 8 72 8 84 8 96 16 96 34 96 56 80 74 50 96Z" fill="${RED}"/>` +
      `<path d="M14 36C14 24 20 18 28 18" stroke="${ROSE}" stroke-width="4.5"/><path d="M84 44C80 58 70 70 58 79M88 34C88 38 88 40 87 42M76 46C72 56 64 64 56 70" stroke-width="1.6"/>` +
      `<path d="M2 80 30 62M62 42 90 24" stroke-width="7.5"/><path d="M2 80 30 62M62 42 90 24" stroke="${OCHRE}" stroke-width="3.2"/><path d="M98 18 84 20 91 32Z" fill="${CREAM}"/><path d="M12 74 0 70-6 80 4 92 14 86Z" fill="${TEAL}"/>`,
  },
];
