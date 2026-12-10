/**
 * R47: the menu shell every screen outside a fight shares, after the owner's
 * ask for menus "as intuitive as Battlefield Hardline". What that comes down to:
 * one tab strip across the top that the shoulder keys (Q and E) walk; a strong,
 * single focus mark that never leaves you guessing what Enter will do; the key
 * prompts always on screen in a footer; and the focused thing driving the big
 * panel (the home banner follows the episode you are on). Colours come from the
 * palette tokens (palette.ts); this file only shapes. The screens keep their
 * own layouts; the rules here, scoped under the palette's root attribute so
 * they win over each screen's older styles, give them one type, one button and
 * one focus look.
 */
export const MENU_CSS = `
:root[data-palette] .hc-home, :root[data-palette] .st-shade, :root[data-palette] .ps-shade, :root[data-palette] .dr-room, :root[data-palette] .cm-map, :root[data-palette] .rr-panel, :root[data-palette] .op-titles, :root[data-palette] .rr-inv {
  font-family: var(--ui-body); color: var(--ui-text); }
:root[data-palette] .hc-home, :root[data-palette] .cm-map { background: var(--ui-bg); }
:root[data-palette] .dr-room { background: radial-gradient(circle at 20% 0%, var(--ui-bg-2), var(--ui-bg) 70%); }
:root[data-palette] .st-shade, :root[data-palette] .ps-shade { background: color-mix(in srgb, var(--ui-bg) 88%, transparent); }
:root[data-palette] .st-card, :root[data-palette] .hc-detail-card { background: var(--ui-bg-2); border: 1px solid var(--ui-edge); border-top: 3px solid var(--ui-accent); border-radius: var(--ui-radius); }
:root[data-palette] .st-title, :root[data-palette] .ps-title, :root[data-palette] .dr-title, :root[data-palette] .st-sub, :root[data-palette] .dr-shelf-title, :root[data-palette] .hc-row-title, :root[data-palette] .hc-tile-title, :root[data-palette] .rr-e-title {
  font-family: var(--ui-font); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
:root[data-palette] .st-label { font-family: var(--ui-font); font-weight: 500; letter-spacing: 0.03em; text-transform: uppercase; font-size: 15px; }
:root[data-palette] .st-row input, :root[data-palette] .st-row select, :root[data-palette] .st-mute input { accent-color: var(--ui-accent); }
:root[data-palette] .st-card button, :root[data-palette] .dr-room button, :root[data-palette] .hc-home button.hc-play, :root[data-palette] .hc-home button.hc-more, :root[data-palette] .rr-panel button {
  font-family: var(--ui-font); font-weight: 600; font-size: 15px; letter-spacing: 0.05em; text-transform: uppercase; border-radius: var(--ui-radius); }
:root[data-palette] .st-done, :root[data-palette] .hc-home .hc-play { background: var(--ui-accent); color: var(--ui-accent-ink) !important; border: 0; }
:root[data-palette] .st-alt, :root[data-palette] .dr-room button, :root[data-palette] .hc-home .hc-more { background: transparent; border: 1px solid var(--ui-edge); color: var(--ui-text); }
:root[data-palette] .ps-buttons button { font-family: var(--ui-font); font-weight: 500; text-transform: uppercase; letter-spacing: 0.05em; font-size: 18px; color: var(--ui-text); }
:root[data-palette] .ps-buttons button:hover, :root[data-palette] .ps-buttons button:focus { border-left-color: var(--ui-accent); background: color-mix(in srgb, var(--ui-accent) 14%, transparent); }
:root[data-palette] .hc-home button:focus-visible, :root[data-palette] .hc-home button:focus, :root[data-palette] .st-card :focus-visible, :root[data-palette] .dr-room :focus-visible, :root[data-palette] .rr-panel :focus-visible {
  outline: 2px solid var(--ui-accent); outline-offset: 3px; }
:root[data-palette] .dr-row { border-radius: var(--ui-radius); }
:root[data-palette] .dr-row.dr-new { border-color: var(--ui-accent-2); background: color-mix(in srgb, var(--ui-accent-2) 10%, transparent); }

/* The tab strip (home): Q and E walk it, Enter or a click opens. */
.ui-tabs { display: flex; align-items: stretch; gap: 2px; flex: 1; min-width: 0; }
.ui-tab { position: relative; background: none; border: 0; padding: 8px clamp(8px, 1vw, 16px); font-family: var(--ui-font); font-weight: 500; font-size: clamp(13px, 1.05vw, 16px); letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-dim); white-space: nowrap; }
.ui-tab:hover { color: var(--ui-text); }
.ui-tab.on { color: var(--ui-text); }
.ui-tab.on::after, .ui-tab:focus-visible::after, .ui-tab:focus::after { content: ''; position: absolute; left: 10%; right: 10%; bottom: 0; height: 3px; background: var(--ui-accent); }
:root[data-palette] .hc-home .ui-tab:focus, :root[data-palette] .hc-home .ui-tab:focus-visible { outline: none; color: var(--ui-text); }
.ui-tab.soon { opacity: 0.45; cursor: default; }
.ui-tab .ui-soon { font-size: 9px; letter-spacing: 0.1em; margin-left: 5px; color: var(--ui-accent-2); vertical-align: super; }
.ui-cap { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; padding: 0 5px; box-sizing: border-box; border-radius: 3px; border: 1px solid var(--ui-edge); background: var(--ui-bg-2); color: var(--ui-text); font-family: var(--ui-font); font-weight: 600; font-size: 12px; line-height: 1; letter-spacing: 0.02em; }
.ui-tabs > .ui-cap { align-self: center; }

/* The prompt footer: what each key does here, always in sight. */
.ui-prompts { position: fixed; left: 0; right: 0; bottom: 0; z-index: 8; display: flex; justify-content: flex-end; gap: clamp(12px, 1.6vw, 24px); padding: 8px clamp(16px, 4vw, 56px); background: color-mix(in srgb, var(--ui-bg) 94%, transparent); border-top: 1px solid var(--ui-edge); pointer-events: none; }
body:has(.hc-home) .rr-sound { top: auto; bottom: 8px; left: clamp(16px, 4vw, 56px); transform: none; z-index: 9; border-radius: 3px; font-family: var(--ui-font); letter-spacing: 0.06em; text-transform: uppercase; background: var(--ui-bg-2); border-color: var(--ui-edge); }
.ui-prompt { display: inline-flex; align-items: center; gap: 7px; font-family: var(--ui-font); font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ui-dim); }
`;

let styled = false;

/** Puts the shared menu rules on the page once. */
export function ensureMenuStyles(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.id = 'rr-menu-shell';
  s.textContent = MENU_CSS;
  document.head.appendChild(s);
}

/** A key cap, as the prompts and tabs draw it. */
export function keyCap(label: string): HTMLElement {
  const k = document.createElement('span');
  k.className = 'ui-cap';
  k.textContent = label;
  return k;
}

/** The footer of key prompts: pairs of keys and what they do. */
export function promptBar(items: readonly (readonly [string, string])[]): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'ui-prompts';
  for (const [keys, what] of items) {
    const p = document.createElement('span');
    p.className = 'ui-prompt';
    for (const k of keys.split(' ')) p.appendChild(keyCap(k));
    p.appendChild(document.createTextNode(what));
    bar.appendChild(p);
  }
  return bar;
}
