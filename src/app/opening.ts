import { CAST, SHOW, cardOf, type EpisodeScript } from '../story';
import { ExitToHome, onAbort, type Session } from './pause';
import { startTitleCard } from './titleCard';
import { audio, MUSIC_TRIM } from './audio';
import { assetUrl, hasAsset } from './assets/assets';
import { playFilm } from './filmPlayer';

/** Seconds the opening titles run when not skipped. */
export const OPENING_SECONDS = 8.5;

/** R7.18: the opening titles play the sung theme's first bars when it ships, else the instrumental. */
export function openingTheme(has: (use: string) => boolean = hasAsset): string {
  return has('music:theme-song') ? 'music:theme-song' : 'music:theme';
}

/**
 * The show's opening titles, streaming style: the logo, the original cast
 * called one by one in their colours, the transformation word, then the
 * episode card. "Skip intro" (the button, a click anywhere, S or Enter) jumps to the episode.
 * The theme plays under it (R7).
 */
/** R61: the intro film (the theme song whole, cut on its words) and the outro film (the end-of-episode song). */
export const INTRO_FILM = 'film:intro';
export const INTRO_SECONDS = 60;
export const OUTRO_FILM = 'film:outro';
export const OUTRO_SECONDS = 68.5;
/** R61: the episode's card shows over the intro's last shot, the title in the sky, from "one thing" to the end. */
export const INTRO_CARD_FROM = 54.6;

/** R61: the intro film when it ships and plays; else the R7 titles below. */
export async function playOpening(root: HTMLElement, script: EpisodeScript, skip: boolean, session?: Session): Promise<void> {
  if (skip) return;
  const card = `Episode ${script.number}: "${script.title}"`;
  if (hasAsset(INTRO_FILM) && (await playFilm(root, INTRO_FILM, { music: openingTheme(), seconds: INTRO_SECONDS, captions: [{ text: card, from: INTRO_CARD_FROM, to: INTRO_SECONDS + 1 }] }, session))) return;
  return playTitles(root, script, session);
}

function playTitles(root: HTMLElement, script: EpisodeScript, session?: Session): Promise<void> {
  ensureStyles();
  const stop = startTitleCard(root, false);
  const el = div('op-titles');
  const logo = text('op-logo', SHOW.name);
  const roll = div('op-roll');
  const word = text('op-word', SHOW.word);
  const card = text('op-card', `Episode ${script.number}: "${script.title}"`);
  const button = document.createElement('button');
  button.className = 'op-skip';
  button.textContent = 'Skip intro';
  const art = div('op-art');
  const cardUrl = assetUrl(`card:${cardOf(script.episode)}`);
  if (cardUrl) art.style.backgroundImage = `linear-gradient(0deg, #07070ccc 0, transparent 45%), url("${cardUrl}")`;
  el.append(art, logo, roll, word, card, button);
  root.appendChild(el);
  const hex = ['#e63946', '#2f6fde', '#f4c430', '#2fa84f', '#ee6fb0'];
  return new Promise((resolve, reject) => {
    const timers: number[] = [];
    const at = (s: number, f: () => void) => timers.push(window.setTimeout(f, s * 1000));
    const cleanup = () => {
      audio.stopMusic(0.8);
      timers.forEach((t) => clearTimeout(t));
      window.removeEventListener('keydown', onKey);
      el.remove();
      stop();
    };
    const off = onAbort(session?.signal, () => {
      cleanup();
      reject(new ExitToHome());
    });
    const done = () => {
      off();
      cleanup();
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S' || e.key === 'Enter') {
        e.preventDefault();
        done();
      } else if (e.key === 'Escape') session?.pause();
    };
    window.addEventListener('keydown', onKey);
    button.onclick = done;
    el.onclick = done;
    // R34: the titles play the theme at its own level, over the music trim, with nothing under it.
    void audio.playMusic(openingTheme(), { loop: false, from: 0, length: OPENING_SECONDS + 0.5, level: 1 / MUSIC_TRIM });
    at(0.6, () => button.classList.add('on'));
    at(0.2, () => logo.classList.add('on'));
    CAST.forEach((c, i) => {
      at(1.6 + i * 0.9, () => {
        const name = div('op-name');
        name.style.setProperty('--c', hex[i]!);
        name.append(text('op-col', c.colour), text('op-who', c.name));
        roll.appendChild(name);
        requestAnimationFrame(() => name.classList.add('on'));
      });
    });
    at(6.3, () => {
      roll.classList.add('off');
      logo.classList.remove('on');
      word.classList.add('on');
    });
    at(6.3, () => cardUrl && art.classList.add('on'));
    at(7.3, () => card.classList.add('on'));
    at(OPENING_SECONDS, done);
  });
}

function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const d = div(cls);
  d.textContent = t;
  return d;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.op-titles { position: absolute; inset: 0; z-index: 6; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; font-family: system-ui, sans-serif; color: #f4f1ea; }
.op-titles > div { opacity: 0; transition: opacity 0.5s, transform 0.5s; }
.op-titles > div.on { opacity: 1; }
.op-titles > .op-art { position: absolute; inset: 0; background-size: cover; background-position: center; transition: opacity 0.9s; }
.op-logo { font-weight: 900; font-size: clamp(40px, 7vw, 120px); letter-spacing: 0.02em; text-shadow: 0 6px 30px #000; transform: scale(0.9); }
.op-logo.on { transform: scale(1); }
.op-roll { opacity: 1 !important; display: flex; gap: clamp(10px, 2vw, 32px); flex-wrap: wrap; justify-content: center; min-height: 64px; }
.op-roll.off { opacity: 0 !important; }
.op-name { opacity: 0; transform: translateY(14px); transition: opacity 0.4s, transform 0.4s; border-top: 4px solid var(--c); padding-top: 6px; text-align: center; }
.op-name.on { opacity: 1; transform: none; }
.op-col { font-size: 12px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: var(--c); }
.op-who { font-size: clamp(14px, 1.4vw, 20px); font-weight: 700; text-shadow: 0 2px 8px #000; }
.op-word { position: absolute; font-weight: 900; font-style: italic; font-size: clamp(48px, 9vw, 150px); background: linear-gradient(90deg,#e63946,#2f6fde,#f4c430,#2fa84f,#ee6fb0); -webkit-background-clip: text; background-clip: text; color: transparent; transform: scale(1.4); filter: drop-shadow(0 4px 14px #000); }
.op-word.on { transform: scale(1); }
.op-card { position: absolute; bottom: 14vh; font-size: clamp(18px, 2vw, 30px); font-weight: 700; }
.op-skip { position: absolute; right: clamp(16px, 4vw, 56px); bottom: clamp(16px, 6vh, 64px); padding: 10px 22px; border-radius: 6px; border: 2px solid #f4f1ea; background: #0b0a10cc; color: #f4f1ea; font: 700 16px system-ui, sans-serif; cursor: pointer; opacity: 0; transition: opacity 0.4s; }
.op-skip.on { opacity: 1; }
.op-skip:hover, .op-skip:focus { background: #f4f1ea; color: #0b0a10; }
`;
  document.head.appendChild(s);
}
