import { RECENT_COLORS } from "./constants";
import { ICON, MANNEQUIN } from "./icons";
import { STICK_RANGE, type StickView } from "./InputController";
import { LOUPE_CELLS, cellHex } from "./Eyedropper";
import type { Tool } from "./Painter";
import { POSES } from "./poses";

/**
 * La cartelera del barrio (DESIGN.md): avisos en chapa esmaltada azul, botones y datos en
 * cartulina. Lo que se ve depende de la vista (`data-view` en la raiz, resuelto en el
 * CSS): pintarse, recorrer, buscar, escondido o mirando.
 *
 * No monta el `LeaderboardPanel`: es solo de sala.
 */
export type HudView = "none" | "paint" | "scout" | "seek" | "hide" | "caught" | "watch" | "reveal";

export interface HudEvents {
  pose(id: number): void;
  tool(tool: Tool): void;
  brush(i: number): void;
  bath(): void;
  undo(): void;
  color(hex: string): void;
  ready(): void;
  jump(): void;
  /** Mientras se mantiene apretado; 0 al soltar. */
  turn(dir: number): void;
  whistle(): void;
  aim(): void;
  watch(step: number): void;
}

export interface TableRow {
  seat: number;
  name: string;
  color: string;
  note: string;
  gain: number | null;
  total: number;
  mine: boolean;
}

export interface Hunted {
  name: string;
  color: string;
  found: boolean;
}

/** El cursor de la compu: copiar (gota), pintar una parte (punto) o el pincel (anillo de su tamaño). */
export type Cursor = { x: number; y: number; color: string | null } & (
  | { kind: "copy" | "paint"; word: string }
  | { kind: "brush"; radius: number }
);

const LOUPE_SIZE = 132;
/** Hasta donde baja la barra de la sala (RoomOverlay). */
const ROOM_STRIP = 36;

export class Hud {
  private readonly root = el("div", "cm");
  private readonly on: HudEvents;

  private readonly plate = el("div", "cm-plate");
  private readonly plateLabel = el("span", "cm-plate__label");
  private readonly plateClock = el("span", "cm-plate__clock");
  private readonly plateBar = el("i", "cm-plate__bar");

  private readonly tipEl = el("div", "cm-tip");
  private tip: string | null = null;
  private alert: string | null = null;
  private tipShown: string | null = null;
  private readonly swatch = button("cm-swatch", "Color elegido");
  private readonly chips: HTMLButtonElement[] = [];
  private readonly tools = el("div", "cm-tools");
  private readonly modes = el("div", "cm-modes");
  private readonly partsBtn = tool("cm-tool", ICON.parts, "Partes: pinta entera la parte que toques", "G", "Partes");
  private readonly brushBtn = tool("cm-tool", ICON.brush, "Pincel: dibujar a mano", "R", "Pincel");
  private readonly sizes: HTMLButtonElement[] = [];
  private readonly bathBtn = tool("cm-tool", ICON.whole, "Todo: pinta el cuerpo entero", "B", "Todo");
  private readonly undoBtn = tool("cm-tool", ICON.undo, "Deshacer", "Z", "Deshacer");
  private readonly readyBtn = button("cm-ready", "Listo");
  private readonly poses: HTMLButtonElement[] = [];
  private readonly poseStrip = el("div", "cm-poses");

  private readonly stick = el("div", "cm-stick");
  private readonly knob = el("i", "cm-stick__knob");
  private readonly jumpBtn = tool("cm-round cm-jump", ICON.jump, "Saltar", "");
  private readonly lensBtn = tool("cm-round cm-lens", ICON.lens, "Mirar de cerca", "");

  private readonly cross = el("div", "cm-cross");
  private readonly ammoEl = el("div", "cm-ammo");
  private ammoKey = "";
  private readonly huntedEl = el("div", "cm-hunted");
  private huntedKey = "";
  private readonly heatEl = el("div", "cm-heat");
  private readonly whistleBtn = button("cm-whistle", "Chiflar");
  private readonly whistlePts = el("span", "cm-whistle__pts");
  private readonly watchEl = el("div", "cm-watch");
  private readonly watchName = el("span", "cm-watch__name");
  private readonly arcs = el("div", "cm-arcs");

  private readonly bannerEl = el("div", "cm-banner");
  private bannerTimer: number | null = null;
  private readonly cardEl = el("div", "cm-card");
  private readonly tableEl = el("div", "cm-table");
  private readonly lids = el("div", "cm-lids");
  private readonly lidsText = el("div", "cm-lids__text");
  private readonly countdownEl = el("div", "countdown");
  private readonly overlayEl = el("div", "cm-overlay");

  private readonly loupeEl = el("div", "cm-loupe");
  private readonly loupeCanvas = document.createElement("canvas");
  private readonly cursorEl = el("div", "cm-cursor");
  private readonly cursorWord = el("span", "cm-cursor__word");

  constructor(container: HTMLElement, on: HudEvents) {
    this.on = on;
    this.root.dataset.view = "none";
    this.root.classList.toggle("is-touch", window.matchMedia("(pointer: coarse)").matches);

    this.plate.append(this.plateLabel, this.plateClock, this.plateBar);
    this.plate.hidden = true;
    this.tipEl.hidden = this.heatEl.hidden = true;

    this.knob.style.transform = "translate(-50%, -50%)";
    this.stick.append(this.knob);
    this.lids.append(el("i", "cm-lids__top"), el("i", "cm-lids__bottom"), this.lidsText);
    for (const e of [this.bannerEl, this.cardEl, this.tableEl, this.overlayEl, this.loupeEl, this.cursorEl]) e.hidden = true;

    this.root.append(
      this.arcs,
      this.cross,
      this.lids,
      this.plate,
      this.heatEl,
      this.huntedEl,
      this.tipEl,
      this.paintPanel(),
      this.stick,
      this.moveButtons(),
      this.ammoEl,
      this.whistleButton(),
      this.watchPanel(),
      this.bannerEl,
      this.cardEl,
      this.tableEl,
      this.loupe(),
      this.cursor(),
      this.countdownEl,
      this.overlayEl,
    );
    container.append(this.root);
    // El ultimo que toco manda: una compu con pantalla tactil puede usar las dos cosas.
    window.addEventListener(
      "pointerdown",
      (e) => this.root.classList.toggle("is-touch", e.pointerType !== "mouse"),
      { capture: true },
    );
  }

  get touch(): boolean {
    return this.root.classList.contains("is-touch");
  }

  // ---------- Armado ----------

  private paintPanel(): HTMLElement {
    const panel = el("div", "cm-paint");

    const colors = el("div", "cm-colors");
    this.swatch.innerHTML = ICON.dropper;
    colors.append(this.swatch);
    for (let i = 0; i < RECENT_COLORS; i++) {
      const chip = button("cm-chip", "Color usado");
      press(chip, () => chip.dataset.hex && this.on.color(chip.dataset.hex));
      this.chips.push(chip);
      colors.append(chip);
    }

    // Las dos formas de pintar van juntas (se elige una); los tamaños, solo con el pincel.
    const sizes = el("div", "cm-sizes");
    [7, 12, 19].forEach((d, i) => {
      const b = button("cm-size", ["Pincel fino", "Pincel mediano", "Pincel gordo"][i]);
      b.innerHTML = `<i style="width:${d}px;height:${d}px"></i>`;
      press(b, () => this.on.brush(i));
      this.sizes.push(b);
      sizes.append(b);
    });
    press(this.partsBtn, () => this.on.tool("parts"));
    press(this.brushBtn, () => this.on.tool("brush"));
    press(this.bathBtn, () => this.on.bath());
    press(this.undoBtn, () => this.on.undo());
    this.modes.append(this.partsBtn, this.brushBtn, sizes);
    this.tools.append(this.modes, this.bathBtn, this.undoBtn);

    POSES.forEach((pose, i) => {
      const b = button("cm-pose", pose.name);
      b.innerHTML = `<canvas width="1" height="1"></canvas><span>${pose.name}</span><kbd>${(i + 1) % 10}</kbd>`;
      // `click` y no `pointerdown`: la tira se desliza con el dedo.
      b.addEventListener("click", () => this.on.pose(i));
      this.poses.push(b);
      this.poseStrip.append(b);
    });

    press(this.readyBtn, () => this.on.ready());
    panel.append(colors, this.tools, this.poseStrip, this.readyBtn);
    this.setReady(false, 0, 0);
    return panel;
  }

  private moveButtons(): HTMLElement {
    const box = el("div", "cm-moves");
    const left = tool("cm-round cm-turn", ICON.turnLeft, "Girar a la izquierda", "");
    const right = tool("cm-round cm-turn", ICON.turnRight, "Girar a la derecha", "");
    hold(left, (down) => this.on.turn(down ? 1 : 0));
    hold(right, (down) => this.on.turn(down ? -1 : 0));
    press(this.jumpBtn, () => this.on.jump());
    press(this.lensBtn, () => this.on.aim());
    box.append(left, right, this.jumpBtn, this.lensBtn);
    return box;
  }

  private whistleButton(): HTMLElement {
    const label = el("span", "cm-whistle__label");
    label.textContent = "Chiflar";
    const icon = el("span", "cm-whistle__icon");
    icon.innerHTML = ICON.whistle;
    this.whistleBtn.append(icon, label, this.whistlePts, el("i", "cm-whistle__cool"));
    press(this.whistleBtn, () => this.on.whistle());
    return this.whistleBtn;
  }

  private watchPanel(): HTMLElement {
    const prev = tool("cm-round", ICON.left, "Mirar a otro", "");
    const next = tool("cm-round", ICON.right, "Mirar a otro", "");
    press(prev, () => this.on.watch(-1));
    press(next, () => this.on.watch(1));
    this.watchEl.append(prev, this.watchName, next);
    return this.watchEl;
  }

  private loupe(): HTMLElement {
    this.loupeCanvas.width = this.loupeCanvas.height = LOUPE_CELLS;
    this.loupeEl.append(this.loupeCanvas, el("i", "cm-loupe__cell"));
    return this.loupeEl;
  }

  private cursor(): HTMLElement {
    this.cursorEl.append(el("i", "cm-cursor__mark"), this.cursorWord);
    return this.cursorEl;
  }

  // ---------- Vista ----------

  /** Aparecio, cambio o se fue un cartel: lo que queda libre (`band`) ya no es lo mismo. */
  onBand: () => void = () => {};

  /** Franja del medio de la pantalla que no tapa ningun cartel, de arriba a abajo. */
  get band(): { top: number; bottom: number } {
    const { clientWidth: w, clientHeight: h } = this.root;
    let top = ROOM_STRIP;
    let bottom = h;
    for (const e of [this.plate, this.tipEl, this.poseStrip, this.whistleBtn]) {
      const r = e.getBoundingClientRect();
      if (r.height === 0 || r.left > w / 2 || r.right < w / 2) continue;
      if (r.top + r.bottom < h) top = Math.max(top, r.bottom);
      else bottom = Math.min(bottom, r.top);
    }
    return { top, bottom };
  }

  setView(view: HudView): void {
    if (this.root.dataset.view === view) return;
    this.root.dataset.view = view;
    this.setCursor(null);
    this.setLoupe(null);
    this.arcs.replaceChildren();
  }

  /** `null` esconde la chapa. `left` en ms; `k`, lo que falta de la fase (0..1). */
  setPlate(label: string | null, left = 0, k = 1): void {
    if (this.plate.hidden !== (label === null)) {
      this.plate.hidden = label === null;
      this.onBand();
    }
    if (label === null) return;
    const total = Math.max(0, Math.ceil(left / 1000));
    setText(this.plateLabel, label);
    setText(this.plateClock, `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`);
    this.plateBar.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
    this.plate.classList.toggle("is-urgent", total <= 10);
  }

  /** Ayuda de una linea. `html` propio, nunca texto de un jugador. */
  setTip(html: string | null): void {
    this.tip = html;
    this.showTip();
  }

  /** Aviso que le gana a la ayuda mientras dure (se corto la conexion). */
  setAlert(html: string | null): void {
    this.alert = html;
    this.showTip();
  }

  private showTip(): void {
    const html = this.alert ?? this.tip;
    if (html === this.tipShown) return;
    this.tipShown = html;
    this.tipEl.hidden = html === null;
    if (html !== null) this.tipEl.innerHTML = html;
    this.onBand();
    if (html !== null) replay(this.tipEl, "is-new");
  }

  // ---------- Pintarse ----------

  setColors(color: string | null, recent: string[]): void {
    this.swatch.classList.toggle("is-empty", color === null);
    this.swatch.style.setProperty("--c", color ?? "transparent");
    // Los dibujos de las herramientas llevan el color puesto.
    if (color) this.tools.style.setProperty("--c", color);
    else this.tools.style.removeProperty("--c");
    this.chips.forEach((chip, i) => {
      const hex = recent[i];
      chip.hidden = !hex;
      chip.dataset.hex = hex ?? "";
      chip.style.setProperty("--c", hex ?? "transparent");
      chip.classList.toggle("is-on", hex !== undefined && hex === color);
    });
  }

  setTools(tool: Tool, brush: number, canUndo: boolean): void {
    this.partsBtn.classList.toggle("is-on", tool === "parts");
    this.brushBtn.classList.toggle("is-on", tool === "brush");
    this.modes.classList.toggle("has-sizes", tool === "brush");
    this.sizes.forEach((b, i) => b.classList.toggle("is-on", i === brush));
    this.undoBtn.classList.toggle("is-off", !canUndo);
  }

  /** El color recien copiado vuela de donde se toco hasta la muestra: asi se ve que quedo en la mano. */
  flyColor(x: number, y: number, hex: string): void {
    const box = this.swatch.getBoundingClientRect();
    const tx = box.left + box.width / 2;
    const ty = box.top + box.height / 2;
    const drop = el("i", "cm-fly");
    drop.style.setProperty("--c", hex);
    this.root.append(drop);
    const at = (px: number, py: number, scale: number): Keyframe => ({ transform: `translate(${px}px, ${py}px) scale(${scale})` });
    const fly = drop.animate([at(x, y, 0.5), at(x + (tx - x) * 0.25, y + (ty - y) * 0.25 - 26, 1.2), at(tx, ty, 0.9)], { duration: 360, easing: "ease-in-out" });
    fly.onfinish = () => {
      drop.remove();
      replay(this.swatch, "is-new");
    };
  }

  setPose(id: number): void {
    this.poses.forEach((b, i) => {
      const on = i === id;
      if (b.classList.contains("is-on") === on) return;
      b.classList.toggle("is-on", on);
      if (on) this.poseStrip.scrollTo({ left: b.offsetLeft - (this.poseStrip.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    });
  }

  /** En este lugar esa pose no entra. */
  refusePose(id: number): void {
    replay(this.poses[id], "is-no");
  }

  setPoseImages(images: ImageData[]): void {
    images.forEach((img, i) => {
      const canvas = this.poses[i].querySelector("canvas")!;
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext("2d")!.putImageData(img, 0, 0);
    });
  }

  setReady(on: boolean, count: number, total: number): void {
    this.readyBtn.classList.toggle("is-on", on);
    const text = on ? (count < total ? `Esperando ${count}/${total}` : "Listos") : "Listo";
    const html = `${on ? ICON.check : ""}<span>${text}</span>${on ? "" : "<kbd>Enter</kbd>"}`;
    if (this.readyBtn.dataset.html === html) return;
    this.readyBtn.dataset.html = html;
    this.readyBtn.innerHTML = html;
  }

  setCursor(at: Cursor | null): void {
    this.cursorEl.hidden = at === null;
    if (!at) return;
    this.cursorEl.dataset.kind = at.kind;
    this.cursorEl.style.setProperty("--d", `${at.kind === "brush" ? Math.max(3, at.radius).toFixed(1) : 13}px`);
    this.cursorEl.style.setProperty("--c", at.color ?? "transparent");
    this.cursorEl.style.transform = `translate(${at.x}px, ${at.y}px)`;
    setText(this.cursorWord, at.kind === "brush" ? "" : at.word);
  }

  /** Lupa del gotero, arriba del dedo. */
  setLoupe(at: { x: number; y: number; cells: Uint8Array } | null): void {
    this.loupeEl.hidden = at === null;
    if (!at) return;
    const c = this.loupeCanvas.getContext("2d")!;
    const img = c.createImageData(LOUPE_CELLS, LOUPE_CELLS);
    for (let i = 0; i < LOUPE_CELLS * LOUPE_CELLS; i++) {
      img.data.set([at.cells[i * 3], at.cells[i * 3 + 1], at.cells[i * 3 + 2], 255], i * 4);
    }
    c.putImageData(img, 0, 0);
    this.loupeEl.style.setProperty("--c", cellHex(at.cells, (LOUPE_CELLS * LOUPE_CELLS) >> 1));
    const half = LOUPE_SIZE / 2;
    const x = Math.max(half + 6, Math.min(window.innerWidth - half - 6, at.x));
    // Sin lugar arriba, va al costado del dedo.
    const above = at.y - half - 58;
    const y = above > half + 6 ? above : at.y;
    const side = above > half + 6 ? 0 : at.x > window.innerWidth / 2 ? -(half + 50) : half + 50;
    this.loupeEl.style.transform = `translate(${x + side - half}px, ${Math.max(6, y - half)}px)`;
  }

  // ---------- Caminar ----------

  setStick(view: StickView | null): void {
    this.stick.classList.toggle("is-held", view !== null);
    if (!view) {
      this.stick.style.transform = "";
      this.knob.style.transform = "translate(-50%, -50%)";
      return;
    }
    const box = this.stickRest;
    this.stick.style.transform = `translate(${view.originX - box.x}px, ${view.originY - box.y}px)`;
    const dx = view.x - view.originX;
    const dy = view.y - view.originY;
    const k = Math.min(1, STICK_RANGE / (Math.hypot(dx, dy) || 1));
    this.knob.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`;
  }

  /** Centro del joystick en reposo. */
  get stickRest(): { x: number; y: number; r: number } {
    const r = this.stick.offsetWidth / 2;
    return { x: this.stick.offsetLeft + r, y: this.stick.offsetTop + r, r };
  }

  // ---------- Buscar ----------

  setAmmo(left: number, color: string): void {
    const key = `${left}${color}`;
    if (key === this.ammoKey) return;
    this.ammoKey = key;
    this.ammoEl.style.setProperty("--c", color);
    const balls = Math.min(12, Math.max(0, left));
    this.ammoEl.innerHTML = `<b>${Math.max(0, left)}</b><span>${"<i></i>".repeat(balls)}</span>`;
    this.ammoEl.classList.toggle("is-low", left <= 2);
  }

  setHunted(list: Hunted[]): void {
    const key = list.map((h) => `${h.name}${h.found}`).join("|");
    if (key === this.huntedKey) return;
    this.huntedKey = key;
    this.huntedEl.innerHTML = list
      .map((h) => `<div class="cm-hunted__one${h.found ? " is-found" : ""}" style="--c:${h.color}">${MANNEQUIN}<span>${escapeHtml(h.name)}</span></div>`)
      .join("");
  }

  setAim(zoomed: boolean): void {
    this.lensBtn.classList.toggle("is-on", zoomed);
    this.cross.classList.toggle("is-zoomed", zoomed);
  }

  setCross(visible: boolean): void {
    this.cross.classList.toggle("is-off", !visible);
  }

  kick(): void {
    replay(this.cross, "is-kick");
  }

  dry(): void {
    replay(this.ammoEl, "is-no");
  }

  /** De donde vino un chiflido: `angle` 0 = adelante, positivo a la derecha. */
  addArc(strength: number): (angle: number) => void {
    const arc = el("div", "cm-arc");
    arc.innerHTML = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="M-17.1 -47A50 50 0 0 1 17.1 -47" /><path d="M-13 -40.2A42.2 42.2 0 0 1 13 -40.2" /></svg>';
    arc.style.setProperty("--k", (0.45 + 0.55 * strength).toFixed(2));
    this.arcs.append(arc);
    arc.addEventListener("animationend", () => arc.remove());
    return (angle) => (arc.style.rotate = `${angle}rad`);
  }

  // ---------- Escondido ----------

  setHeat(level: number | null): void {
    this.heatEl.hidden = level === null;
    if (level === null) return;
    this.heatEl.dataset.level = String(level);
    setText(this.heatEl, ["Frío", "Tibio", "Caliente", "¡Te quemás!"][level]);
  }

  /** `cool`: 1 recien usado, 0 disponible. `pts`: lo que daria ahora. */
  setWhistle(pts: number, cool: number, full: boolean): void {
    setText(this.whistlePts, full ? "tope" : `+${pts}`);
    this.whistleBtn.style.setProperty("--cool", cool.toFixed(3));
    this.whistleBtn.classList.toggle("is-off", cool > 0);
  }

  /** Numerito que sube desde el boton de chiflar. */
  pop(text: string): void {
    const e = el("div", "cm-pop");
    e.textContent = text;
    e.addEventListener("animationend", () => e.remove());
    this.root.append(e);
  }

  setWatch(name: string, color: string, more: boolean): void {
    setText(this.watchName, `Mirando a ${name}`);
    this.watchName.style.setProperty("--c", color);
    this.watchEl.classList.toggle("is-single", !more);
  }

  // ---------- Avisos ----------

  /** Chapa grande. `title` y `sub` son texto. `ms` 0 = queda hasta la siguiente. */
  banner(title: string | null, sub = "", ms = 2600, tone: "blue" | "red" | "green" = "blue"): void {
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = null;
    if (title === null) {
      this.bannerEl.hidden = true;
      return;
    }
    this.bannerEl.hidden = false;
    this.bannerEl.dataset.tone = tone;
    this.bannerEl.innerHTML = `<div class="cm-banner__title">${escapeHtml(title)}</div>${sub ? `<div class="cm-banner__sub">${escapeHtml(sub)}</div>` : ""}`;
    replay(this.bannerEl, "is-new");
    if (ms > 0) this.bannerTimer = window.setTimeout(() => (this.bannerEl.hidden = true), ms);
  }

  /** Cartel del rol, sobre la maqueta. Los textos ya vienen escapados. */
  showCard(card: { kicker: string; title: string; body: string; tone: "hide" | "seek" | "out" } | null): void {
    this.cardEl.hidden = card === null;
    if (!card) return;
    this.cardEl.dataset.tone = card.tone;
    this.cardEl.innerHTML = `<div class="cm-card__kicker">${card.kicker}</div><h1>${card.title}</h1><p>${card.body}</p>`;
    replay(this.cardEl, "is-new");
  }

  showTable(title: string | null, rows: TableRow[] = [], kicker = ""): void {
    this.tableEl.hidden = title === null;
    if (title === null) return;
    const list = rows
      .map(
        // Los empatados comparten el puesto.
        (r, i) => `
      <li class="${r.mine ? "is-mine" : ""}" style="--c:${r.color};--i:${i}">
        <b>${1 + rows.filter((o) => o.total > r.total).length}</b><i></i>
        <span class="cm-table__name">${escapeHtml(r.name)}<small>${escapeHtml(r.note)}</small></span>
        <em>${r.gain === null ? "" : `+${r.gain}`}</em><strong>${r.total}</strong>
      </li>`,
      )
      .join("");
    this.tableEl.innerHTML = `${kicker ? `<div class="cm-table__kicker">${escapeHtml(kicker)}</div>` : ""}<h2>${escapeHtml(title)}</h2><ol>${list}</ol>`;
    replay(this.tableEl, "is-new");
  }

  /** Ojos cerrados del que busca, contando. */
  setLids(closed: boolean, text = ""): void {
    this.lids.classList.toggle("is-closed", closed);
    if (this.lidsText.textContent === text) return;
    this.lidsText.textContent = text;
    replay(this.lidsText, "is-new");
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }
    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    replay(this.countdownEl, "is-shown");
  }

  /** Pantalla completa: esperando, sin conexion, solo en salas. */
  showMessage(message: { title: string; body: string; action?: { label: string; onClick: () => void } } | null): void {
    this.overlayEl.hidden = message === null;
    if (!message) return;
    this.overlayEl.innerHTML = `
      <div class="cm-message">
        <h1>${message.title}</h1>
        <div>${message.body}</div>
        ${message.action ? `<button type="button" class="cm-message__btn">${message.action.label}</button>` : ""}
      </div>`;
    if (message.action) this.overlayEl.querySelector("button")!.addEventListener("click", message.action.onClick);
  }
}

// ---------- Ayudas ----------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  return e;
}

/**
 * Boton que nunca toma el foco: con el foco puesto, la barra espaciadora (saltar, chiflar)
 * lo volveria a apretar.
 */
function button(className: string, label: string): HTMLButtonElement {
  const b = el("button", className);
  b.type = "button";
  b.tabIndex = -1;
  b.title = label;
  b.setAttribute("aria-label", label);
  b.addEventListener("mousedown", (e) => e.preventDefault());
  return b;
}

function tool(className: string, icon: string, label: string, key: string, word = ""): HTMLButtonElement {
  const b = button(className, label);
  b.innerHTML = `${icon}${word ? `<span>${word}</span>` : ""}${key ? `<kbd>${key}</kbd>` : ""}`;
  return b;
}

/** Responde al apoyar el dedo, no al levantarlo. */
function press(b: HTMLElement, run: () => void): void {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    run();
  });
}

function hold(b: HTMLElement, run: (down: boolean) => void): void {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    run(true);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(type, () => run(false));
}

/** Vuelve a disparar una animacion CSS. */
function replay(e: HTMLElement, className: string): void {
  e.classList.remove(className);
  void e.offsetWidth;
  e.classList.add(className);
}

function setText(e: HTMLElement, text: string): void {
  if (e.textContent !== text) e.textContent = text;
}

export function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
