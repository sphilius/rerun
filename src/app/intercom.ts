import { BLEEP, barkUse, nextBark } from '../story/barks';
import { hasAsset } from './assets/assets';
import { audio } from './audio';

/**
 * R49.5 (owner, 9 Dec, item 23): Royce in the rangers' earpieces when a camera
 * goes dark. A small panel at the top right, styled as an intercom, shows his
 * words (each [bleep] a black bar) while the voice plays, or for a reading
 * time when the voice file is not made yet. Which bark plays next is kept per
 * set in this browser, so a player hears all eight before any repeats.
 */
const SEEN_KEY = (last: boolean) => `rr-barks-${last ? 'last' : 'first'}`;

function seen(last: boolean): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY(last)) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function markSeen(last: boolean, n: number): void {
  try {
    localStorage.setItem(SEEN_KEY(last), String(n));
  } catch {
    // Private mode: the barks just start over next visit.
  }
}

export const INTERCOM_CSS = `
.rr-intercom { position: absolute; top: 72px; right: 18px; width: min(34vw, 420px); padding: 10px 14px 12px; border-radius: 10px;
  background: linear-gradient(180deg, #1c1626ee, #0f0b16ee); border: 2px solid #e63946; box-shadow: 0 0 18px #e6394655;
  color: #f4ecff; font-size: clamp(12px, 1vw, 15px); line-height: 1.35; z-index: 40; pointer-events: none;
  animation: rr-intercom-in 180ms ease-out; }
.rr-intercom.rr-last { border-color: #ff2020; box-shadow: 0 0 26px #ff2020aa; }
.rr-intercom-who { font-size: 0.78em; letter-spacing: 0.08em; text-transform: uppercase; color: #ff8a8a; margin-bottom: 4px; display: flex; gap: 6px; align-items: center; }
.rr-intercom-who::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #ff3030; box-shadow: 0 0 6px #ff3030; animation: rr-intercom-blink 600ms steps(2) infinite; }
.rr-bleep { display: inline-block; width: 3.2em; height: 0.9em; background: #000; vertical-align: -0.1em; border-radius: 2px; }
@keyframes rr-intercom-in { from { transform: translateY(-8px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes rr-intercom-blink { 50% { opacity: 0.2; } }
`;

/** The bark's words, a black bar for each bleep (built from text nodes, never parsed as HTML). */
export function barkNode(text: string): HTMLElement {
  const p = document.createElement('div');
  text.split(BLEEP).forEach((part, i) => {
    if (i > 0) {
      const bar = document.createElement('span');
      bar.className = 'rr-bleep';
      bar.setAttribute('aria-label', 'bleep');
      p.appendChild(bar);
    }
    p.appendChild(document.createTextNode(part));
  });
  return p;
}

/** Plays Royce's next bark for a lost camera (`last`: the feed is cut) in `host`; resolves when it is done. */
export async function bark(host: HTMLElement, last: boolean, speed = 1): Promise<void> {
  const n = seen(last);
  const text = nextBark(last, n);
  markSeen(last, n + 1);
  const box = document.createElement('div');
  box.className = `rr-intercom${last ? ' rr-last' : ''}`;
  box.setAttribute('role', 'status');
  const who = document.createElement('div');
  who.className = 'rr-intercom-who';
  who.textContent = 'Royce Myers, on your earpiece';
  box.append(who, barkNode(text));
  host.appendChild(box);
  try {
    const use = barkUse(text);
    if (hasAsset(use)) await audio.say(use);
    else await new Promise((r) => setTimeout(r, (1200 + text.length * 45) / Math.max(speed, 1)));
    await new Promise((r) => setTimeout(r, 350));
  } finally {
    box.remove();
  }
}
