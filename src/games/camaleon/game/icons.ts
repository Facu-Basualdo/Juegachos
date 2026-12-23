/** Iconos del HUD: trazo gordo de letrista, del color del texto que los rodea. */

const svg = (body: string, extra = ""): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;

export const ICON = {
  bucket: svg('<path d="M4.5 10.5 12 3.6l7 7.2-7.6 7.4a2 2 0 0 1-2.8 0l-4.2-4.3a2 2 0 0 1 .1-3.4Z"/><path d="M5 12h13" /><path d="M20.2 15.4c1.2 1.7 1.6 2.5 1.6 3.3a1.7 1.7 0 0 1-3.4 0c0-.8.5-1.6 1.8-3.3Z" fill="currentColor" stroke-width="1"/>'),
  bath: svg('<path d="M5 20V7.5a3.6 3.6 0 0 1 6.9-1.4"/><path d="M8.6 9.4a4.2 4.2 0 0 1 7.8-3.1Z" fill="currentColor"/><path d="M12.4 12.6v1.6M16.2 11v1.6M14.6 16v1.8M18.8 14.6v1.8M10.8 17.6v1.6"/>'),
  undo: svg('<path d="M8.5 4.5 4 9l4.5 4.5"/><path d="M4.4 9H14a5.5 5.5 0 0 1 0 11H9"/>'),
  turnLeft: svg('<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M17.6 1.8 17.3 6.4 12.8 6"/>', 'style="transform:scaleX(-1)"'),
  turnRight: svg('<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M17.6 1.8 17.3 6.4 12.8 6"/>'),
  jump: svg('<path d="M12 15V4.5"/><path d="M7 9.2 12 4l5 5.2"/><path d="M5.5 20h13"/>'),
  lens: svg('<circle cx="10.4" cy="10.4" r="6.4"/><path d="m15.4 15.4 5.4 5.4"/>'),
  whistle: svg('<path d="M3 9.4h9.2V6.6h3v2.8h.6a5.4 5.4 0 1 1-5.2 6.9L3 13.6Z"/><circle cx="15.6" cy="14.8" r="1.5" fill="currentColor"/><path d="M19.2 4.4l1.6-1.8M15.4 3.4 15 1.4M21.4 7.4l1.8-.5"/>'),
  left: svg('<path d="M14.8 5 8 12l6.8 7"/>'),
  right: svg('<path d="M9.2 5 16 12l-6.8 7"/>'),
  check: svg('<path d="m5 12.8 4.6 4.6L19.4 7"/>'),
  dropper: svg('<path d="m13.2 6.6 4.2 4.2"/><path d="M14.6 8 6 16.6 4.6 19.4l2.8-1.4L16 9.4"/><path d="M14.8 5.4c1.4-2.2 3.4-2.4 4.4-1.2s.8 3-1.4 4.4Z" fill="currentColor"/>'),
  mouse: svg('<rect x="6.6" y="2.8" width="10.8" height="18.4" rx="5.4"/><path d="M12 6.4v3.4"/>'),
};

/** Maniqui chico, para las listas de quien falta. */
export const MANNEQUIN =
  '<svg viewBox="0 0 16 24" aria-hidden="true"><path d="M8 1.2a2.7 2.9 0 1 1 0 5.8 2.7 2.9 0 0 1 0-5.8ZM5 8h6c1.6 0 2.4 1 2.4 2.4v5c0 1.5-1.9 1.5-1.9 0v-4h-.6v10.4c0 1.6-2.2 1.6-2.2 0v-6h-1.4v6c0 1.6-2.2 1.6-2.2 0V11.4h-.6v4c0 1.5-1.9 1.5-1.9 0v-5C2.6 9 3.4 8 5 8Z"/></svg>';
