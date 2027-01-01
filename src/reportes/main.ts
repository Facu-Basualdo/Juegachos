import "../style.css";
import "./style.css";
import { coverUrl, games } from "../games";
import { getSupabase } from "../shared/supabase";

/**
 * Pagina privada /reportes/: lo que mandan los jugadores (tabla `feedback`). No se
 * linkea desde ningun lado, pero lo que la protege no es eso: la base no devuelve nada
 * sin la clave (`feedback_inbox` en supabase/reportes.sql). La clave se pega una vez y
 * queda en el localStorage de este navegador.
 *
 * Todo lo que llega lo escribio un desconocido y esta pagina tiene la clave guardada:
 * se dibuja SIEMPRE con `textContent` (ver `el`), nunca con `innerHTML`.
 */

const KEY = "mg:reports-key";

type Kind = "bug" | "idea" | "game" | "other";

interface Message {
  id: number;
  created_at: string;
  kind: Kind;
  game_id: string | null;
  message: string | null;
  player: string | null;
  contact: string | null;
  source: string;
  room_code: string | null;
  context: Record<string, unknown> | null;
}

interface Vote {
  game_id: string;
  likes: number;
  dislikes: number;
  pct_like: number;
}

interface Inbox {
  messages: Message[];
  more: boolean;
  votes: Vote[];
}

const KIND_LABEL: Record<Kind, string> = { bug: "Problema", idea: "Idea", game: "Pedido de juego", other: "Otro" };
const SOURCE_LABEL: Record<string, string> = { gameover: "game over", room: "sala", landing: "página de feedback" };
const ERRORS = {
  key: "Esa clave no es la correcta.",
  setup: "Falta correr supabase/reportes.sql en el SQL Editor de Supabase.",
  net: "No se pudo leer la base. Probá de nuevo.",
  off: "Faltan las credenciales de Supabase en este deploy.",
};

const titles = new Map(games.map((g) => [g.id, g.title]));
const gameTitle = (id: string) => titles.get(id) ?? id;

const app = document.querySelector<HTMLDivElement>("#app")!;
const main = el("main", "page rep");
app.append(topbar(), main);

let inbox: Inbox = { messages: [], more: false, votes: [] };
let kindFilter: Kind | "" = "";
let gameFilter = "";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", className, text);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function topbar(): HTMLElement {
  const nav = el("nav", "topbar");
  const logo = el("a", "topbar__logo");
  logo.href = "/";
  const img = el("img");
  img.src = "/juegachos.png";
  img.alt = "JUEGACHOS";
  logo.append(img);
  const links = el("div", "topbar__links");
  const home = el("a", "", "Juegos");
  home.href = "/";
  links.append(home, el("a", "is-active", "Reportes"));
  nav.append(logo, links);
  return nav;
}

// ---------- Clave ----------

function savedKey(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function storeKey(key: string | null): void {
  try {
    if (key) localStorage.setItem(KEY, key);
    else localStorage.removeItem(KEY);
  } catch {
    // Sin storage hay que pegarla cada vez.
  }
}

async function fetchInbox(key: string, before: number | null): Promise<Inbox | keyof typeof ERRORS> {
  const supabase = getSupabase();
  if (!supabase) return "off";
  const { data, error } = await supabase.rpc("feedback_inbox", { p_key: key, p_before: before });
  if (!error) return data as Inbox;
  if (error.message?.includes("feedback_bad_key")) return "key";
  if (error.code === "PGRST202") return "setup";
  console.warn("[reportes]", error.code, error.message);
  return "net";
}

async function open(key: string): Promise<void> {
  main.replaceChildren(el("p", "rep-status", "Cargando..."));
  const res = await fetchInbox(key, null);
  if (typeof res !== "string") {
    storeKey(key);
    inbox = res;
    render(key);
    return;
  }
  // Solo una clave rechazada se olvida: un corte de red no obliga a pegarla de nuevo.
  if (res === "key") storeKey(null);
  renderGate(ERRORS[res], res === "key" ? "" : key);
}

function renderGate(error = "", key = ""): void {
  const form = el("form", "rep-gate");
  form.append(el("h1", "rep-title", "Reportes"), el("p", "rep-status", "Pegá la clave. Queda guardada en este navegador."));
  const input = el("input", "rep-gate__input");
  input.type = "password";
  input.autocomplete = "current-password";
  input.setAttribute("aria-label", "Clave");
  input.value = key;
  const submit = el("button", "fbp-send", "Entrar");
  submit.type = "submit";
  const note = el("p", "rep-gate__error", error);
  note.setAttribute("role", "alert");
  form.append(input, submit, note);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (value) void open(value);
  });
  main.replaceChildren(form);
  input.focus();
}

// ---------- Bandeja ----------

function render(key: string): void {
  const head = el("header", "rep-head");
  const actions = el("div", "rep-head__actions");
  actions.append(
    button("rep-btn", "Actualizar", () => void open(key)),
    button("rep-btn", "Olvidar la clave acá", () => {
      storeKey(null);
      renderGate();
    }),
  );
  head.append(el("h1", "rep-title", "Reportes"), actions);

  const list = el("div", "rep-list");
  const filters = el("div", "rep-filters");
  const paint = () => {
    paintFilters(filters, paint);
    const shown = inbox.messages.filter((m) => (!kindFilter || m.kind === kindFilter) && (!gameFilter || m.game_id === gameFilter));
    list.replaceChildren(...shown.map(messageCard));
    if (!shown.length) list.append(el("p", "rep-status", inbox.messages.length ? "Nada con ese filtro." : "Todavía no llegó ningún mensaje."));
    if (inbox.more) {
      const more = button("rep-btn rep-more", "Cargar más viejos", async () => {
        more.disabled = true;
        const res = await fetchInbox(key, inbox.messages[inbox.messages.length - 1].id);
        if (typeof res === "string") {
          more.disabled = false;
          more.textContent = ERRORS[res];
          return;
        }
        inbox = { ...res, messages: [...inbox.messages, ...res.messages] };
        paint();
      });
      list.append(more);
    }
  };
  paint();

  const messages = el("section", "rep-messages");
  messages.append(filters, list);
  const columns = el("div", "rep-columns");
  columns.append(messages, votesPanel());
  main.replaceChildren(head, columns);
}

function paintFilters(root: HTMLElement, repaint: () => void): void {
  const pill = (kind: Kind | "", label: string) => {
    const n = kind ? inbox.messages.filter((m) => m.kind === kind).length : inbox.messages.length;
    const b = button("rep-pill", `${label} ${n}`, () => {
      kindFilter = kind;
      repaint();
    });
    b.setAttribute("aria-pressed", String(kindFilter === kind));
    return b;
  };
  const select = el("select", "rep-select");
  select.setAttribute("aria-label", "Filtrar por juego");
  select.append(new Option("Todos los juegos", ""));
  const ids = [...new Set(inbox.messages.flatMap((m) => (m.game_id ? [m.game_id] : [])))];
  ids.sort((a, b) => gameTitle(a).localeCompare(gameTitle(b), "es"));
  for (const id of ids) select.append(new Option(gameTitle(id), id));
  select.value = gameFilter;
  select.addEventListener("change", () => {
    gameFilter = select.value;
    repaint();
  });
  root.replaceChildren(pill("", "Todo"), pill("bug", "Problemas"), pill("idea", "Ideas"), pill("game", "Pedidos"), pill("other", "Otros"), select);
}

function messageCard(m: Message): HTMLElement {
  const card = el("article", "rep-card");
  const top = el("div", "rep-card__top");
  top.append(el("span", `rep-kind rep-kind--${m.kind}`, KIND_LABEL[m.kind] ?? m.kind));
  if (m.game_id) {
    if (titles.has(m.game_id)) {
      const img = el("img", "rep-card__cover");
      img.src = coverUrl(m.game_id);
      img.alt = "";
      img.loading = "lazy";
      top.append(img);
    }
    top.append(el("b", "", gameTitle(m.game_id)));
  }
  const time = el("time", "rep-card__time", new Date(m.created_at).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" }));
  time.dateTime = m.created_at;
  top.append(time);
  card.append(top, el("p", "rep-card__text", m.message ?? ""));

  if (m.contact) {
    const contact = el("p", "rep-card__contact", "Responder a: ");
    contact.append(el("b", "", m.contact));
    card.append(contact);
  }
  const ctx = m.context ?? {};
  const meta = [
    m.player ?? "sin nombre",
    `desde ${SOURCE_LABEL[m.source] ?? m.source}${m.room_code ? ` ${m.room_code}` : ""}`,
    ...[ctx.device, ctx.os, ctx.browser, ctx.screen].filter(Boolean).map(String),
  ];
  const metaLine = el("p", "rep-card__meta", meta.join(" · "));
  if (ctx.ua) metaLine.title = String(ctx.ua);
  card.append(metaLine);
  return card;
}

function votesPanel(): HTMLElement {
  const panel = el("aside", "rep-votes");
  panel.append(el("h2", "rep-votes__title", "Pulgares por juego"));
  if (!inbox.votes.length) {
    panel.append(el("p", "rep-status", "Todavía no votó nadie."));
    return panel;
  }
  const table = el("table");
  const headRow = table.createTHead().insertRow();
  for (const label of ["Juego", "Sí", "No", "Gustó"]) {
    const th = el("th", "", label);
    th.scope = "col";
    headRow.append(th);
  }
  const body = table.createTBody();
  for (const v of inbox.votes) {
    const row = body.insertRow();
    for (const value of [gameTitle(v.game_id), String(v.likes), String(v.dislikes), `${v.pct_like}%`]) row.insertCell().textContent = value;
  }
  panel.append(table);
  return panel;
}

const key = savedKey();
if (key) void open(key);
else renderGate();
