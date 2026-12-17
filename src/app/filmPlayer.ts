import { audio, MUSIC_TRIM } from './audio';
import { DEV_TOOLS } from './devtools';
import { ExitToHome, onAbort, type Session } from './pause';

/**
 * R61: the episode intro and outro films, played as video files (VP9, no sound of their own) over the game's own
 * music, so the song follows the mixer's music level. R61.7 (owner's size lines, 17 Dec): they are not in the build;
 * they stream from the GitHub Pages site (folder `films/`, published from `site/films/`, like the trailers), the same
 * address for the Pages copy and the itch copy. With no network the video errors at once and the caller falls back. Skip (the button, a click anywhere, S or Enter)
 * ends a film; Esc opens the pause menu. If the file is missing or will not play within a few seconds, the film
 * resolves `false` at once and the caller shows what it showed before.
 */
export interface FilmCaption {
  text: string;
  /** Seconds into the film it shows, and until. */
  from: number;
  to: number;
}

export interface FilmOptions {
  /** The music use played from its start with the film. */
  music: string;
  /** The film's length in seconds: the music and the safety stop are cut to it. */
  seconds: number;
  /** Captions laid over the film (the episode's card over the intro's last bars). */
  captions?: readonly FilmCaption[];
}

/** How long a film may take to be ready before the caller's fallback plays instead (it streams, so a little longer). */
export const FILM_READY_MS = 8000;

/** Where the films stream from. A build with the dev tools takes `?films=<base url>` to try a local copy. */
export const FILM_BASE = 'https://sphilius.github.io/rerun/films/';
export const FILM_FILES: Readonly<Record<string, string>> = { 'film:intro': 'intro.webm', 'film:outro': 'outro.webm' };

/** The address of a film, or null for one that does not exist. */
export function filmUrl(use: string, search = typeof location === 'undefined' ? '' : location.search): string | null {
  const file = FILM_FILES[use];
  if (!file) return null;
  const local = DEV_TOOLS ? new URLSearchParams(search).get('films') : null;
  return (local ?? FILM_BASE) + file;
}

/** Plays a film to its end or until skipped; resolves whether it played. */
export function playFilm(root: HTMLElement, use: string, opts: FilmOptions, session?: Session): Promise<boolean> {
  const url = filmUrl(use);
  if (!url) return Promise.resolve(false);
  ensureStyles();
  const el = document.createElement('div');
  el.className = 'rr-film-play';
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  const button = document.createElement('button');
  button.className = 'rr-film-skip';
  button.textContent = 'Skip';
  const caps = (opts.captions ?? []).map((c) => {
    const d = document.createElement('div');
    d.className = 'rr-film-cap';
    d.textContent = c.text;
    el.appendChild(d);
    return { c, d };
  });
  el.prepend(video);
  el.appendChild(button);
  root.appendChild(el);
  return new Promise((resolve, reject) => {
    let started = false;
    let over = false;
    const timers: number[] = [];
    const cleanup = () => {
      over = true;
      timers.forEach((t) => clearTimeout(t));
      window.removeEventListener('keydown', onKey);
      video.pause();
      video.removeAttribute('src');
      video.load();
      el.remove();
    };
    const off = onAbort(session?.signal, () => {
      if (started) audio.stopMusic(0.6);
      cleanup();
      reject(new ExitToHome());
    });
    const finish = (played: boolean, stopMusic: boolean) => {
      if (over) return;
      off();
      if (stopMusic) audio.stopMusic(0.8);
      cleanup();
      resolve(played);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S' || e.key === 'Enter') {
        e.preventDefault();
        if (started) finish(true, true);
      } else if (e.key === 'Escape') session?.pause();
    };
    const begin = () => {
      if (started || over) return;
      started = true;
      void video.play().catch(() => finish(false, true));
      void audio.playMusic(opts.music, { loop: false, from: 0, length: opts.seconds + 0.5, level: 1 / MUSIC_TRIM });
      timers.push(window.setTimeout(() => button.classList.add('on'), 600));
      timers.push(window.setTimeout(() => finish(true, false), (opts.seconds + 3) * 1000));
      const tick = () => {
        if (over) return;
        const t = video.currentTime;
        for (const { c, d } of caps) d.classList.toggle('on', t >= c.from && t < c.to);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    window.addEventListener('keydown', onKey);
    button.onclick = () => started && finish(true, true);
    el.onclick = () => started && finish(true, true);
    video.addEventListener('canplaythrough', begin, { once: true });
    video.addEventListener('ended', () => finish(true, false), { once: true });
    video.addEventListener('error', () => finish(started, started), { once: true });
    timers.push(window.setTimeout(() => (started ? undefined : video.readyState >= 3 ? begin() : finish(false, false)), FILM_READY_MS));
  });
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.rr-film-play { position: absolute; inset: 0; z-index: 6; background: #000; cursor: pointer; display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; color: #f4f1ea; }
.rr-film-play video { width: 100%; height: 100%; object-fit: contain; }
.rr-film-cap { position: absolute; bottom: 14vh; left: 0; right: 0; text-align: center; font-size: clamp(18px, 2vw, 30px); font-weight: 700; text-shadow: 0 2px 10px #000, 0 0 2px #000; opacity: 0; transition: opacity 0.5s; }
.rr-film-cap.on { opacity: 1; }
.rr-film-skip { position: absolute; right: clamp(16px, 4vw, 56px); bottom: clamp(16px, 6vh, 64px); padding: 10px 22px; border-radius: 6px; border: 2px solid #f4f1ea; background: #0b0a10cc; color: #f4f1ea; font: 700 16px system-ui, sans-serif; cursor: pointer; opacity: 0; transition: opacity 0.4s; }
.rr-film-skip.on { opacity: 1; }
.rr-film-skip:hover, .rr-film-skip:focus { background: #f4f1ea; color: #0b0a10; }
`;
  document.head.appendChild(s);
}
