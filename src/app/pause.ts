/**
 * "Are you still watching?": the pause screen as the streaming gag. Esc backs
 * out one level and then pauses; three idle minutes pause too. Leaving for
 * Evermore aborts the episode's session, and every screen waiting on the
 * player rejects with ExitToHome and cleans up (progress is already saved).
 */
import { AUTO_BOT } from './autodrive';
export class ExitToHome extends Error {
  constructor() {
    super('back to Evermore');
    this.name = 'ExitToHome';
  }
}

/** What a screen needs from the episode around it: a signal that ends it, and a way to pause. */
export interface Session {
  signal: AbortSignal;
  pause(): void;
}

/** Calls `f` once if the signal aborts; returns a function that stops listening. */
export function onAbort(signal: AbortSignal | undefined, f: () => void): () => void {
  if (!signal) return () => undefined;
  if (signal.aborted) {
    queueMicrotask(f);
    return () => undefined;
  }
  signal.addEventListener('abort', f, { once: true });
  return () => signal.removeEventListener('abort', f);
}

export const IDLE_MS = 3 * 60 * 1000;

export type PauseReason = 'esc' | 'idle';

/** The words on the pause screen, by why it opened. */
export function pauseText(reason: PauseReason, show: string): { title: string; line: string } {
  return reason === 'idle'
    ? { title: 'Are you still watching?', line: `${show} paused after three quiet minutes. The city is still paying for the feed.` }
    : { title: 'Are you still watching?', line: `${show} is paused. Your progress is saved.` };
}

export interface PauseOptions {
  show: string;
  /** Opens the settings over the pause screen (R3.7). */
  settings?: () => Promise<void>;
  idleMs?: number;
}

/**
 * One episode's session: owns the abort controller, the pause overlay and the
 * idle timer. `end()` removes its listeners when the episode is over.
 */
export function startSession(root: HTMLElement, opts: PauseOptions): Session & { end(): void } {
  ensureStyles();
  const ctrl = new AbortController();
  let open = false;
  let idle = 0;
  const arm = () => {
    clearTimeout(idle);
    // A bot under `?bot=` never touches a key, so three idle minutes would pause a long bot run (the browser check's finale).
    if (AUTO_BOT) return;
    if (!ctrl.signal.aborted) idle = window.setTimeout(() => pause('idle'), opts.idleMs ?? IDLE_MS);
  };
  const activity = () => {
    if (!open) arm();
  };
  const pause = (reason: PauseReason) => {
    if (open || ctrl.signal.aborted) return;
    open = true;
    clearTimeout(idle);
    const t = pauseText(reason, opts.show);
    const shade = document.createElement('div');
    shade.className = 'ps-shade';
    const card = document.createElement('div');
    card.className = 'ps-card';
    const h = document.createElement('div');
    h.className = 'ps-title';
    h.textContent = t.title;
    const p = document.createElement('div');
    p.className = 'ps-line';
    p.textContent = t.line;
    const buttons = document.createElement('div');
    buttons.className = 'ps-buttons';
    const close = () => {
      window.removeEventListener('keydown', keys, true);
      shade.remove();
      open = false;
      arm();
    };
    const mk = (label: string, f: () => void) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = f;
      buttons.appendChild(b);
      return b;
    };
    const cont = mk('Continue watching', close);
    if (opts.settings) {
      const s = opts.settings;
      mk('Settings', () => {
        shade.style.visibility = 'hidden';
        window.removeEventListener('keydown', keys, true);
        void s().then(() => {
          shade.style.visibility = '';
          window.addEventListener('keydown', keys, true);
          cont.focus();
        });
      });
    }
    mk('Back to Evermore', () => {
      close();
      clearTimeout(idle);
      ctrl.abort();
    });
    // While paused, every key belongs to the pause screen.
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'Tab') {
        return;
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const b = document.activeElement;
        if (b instanceof HTMLButtonElement && buttons.contains(b)) b.click();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const all = Array.from(buttons.querySelectorAll('button'));
        const i = all.indexOf(document.activeElement as HTMLButtonElement);
        all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
        e.preventDefault();
      }
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', keys, true);
    card.append(h, p, buttons);
    shade.appendChild(card);
    root.appendChild(shade);
    cont.focus();
  };
  window.addEventListener('keydown', activity);
  window.addEventListener('pointerdown', activity);
  window.addEventListener('pointermove', activity);
  arm();
  return {
    signal: ctrl.signal,
    pause: () => pause('esc'),
    end: () => {
      clearTimeout(idle);
      window.removeEventListener('keydown', activity);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('pointermove', activity);
    },
  };
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.ps-shade { position: absolute; inset: 0; z-index: 50; background: #05050acc; display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; color: #f1ede6; backdrop-filter: blur(3px); }
.ps-card { width: min(520px, 90vw); display: flex; flex-direction: column; gap: 12px; }
.ps-title { font-weight: 900; font-size: clamp(26px, 3.2vw, 44px); }
.ps-line { font-size: clamp(14px, 1.2vw, 17px); opacity: 0.8; }
.ps-buttons { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; align-items: flex-start; }
.ps-buttons button { font: 700 16px system-ui, sans-serif; color: #f1ede6; background: transparent; border: 0; border-left: 3px solid transparent; padding: 6px 12px; cursor: pointer; text-align: left; }
.ps-buttons button:hover, .ps-buttons button:focus { border-left-color: #ffd27a; background: #ffffff12; outline: none; }
`;
  document.head.appendChild(s);
}
