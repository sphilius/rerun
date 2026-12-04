import { loadSave, setSetting, writeSave, type Settings } from '../save/save';
import { fetchAsset, hasAsset } from './assets/assets';

/**
 * R7: the game's sound. Three buses (music, voices, effects) under a master
 * gain, on Web Audio. The browser only lets sound start after a key or a
 * click, so the context opens on the first one; until then, and wherever Web
 * Audio is missing, every call is silent and returns at once. Music ducks
 * under a voice. Nothing here touches the simulation.
 */

/** Where Evermore's loop starts in the theme: past the opening fanfare. */
export const HOME_LOOP_FROM = 4;

/** How loud music plays while someone speaks, as a share of its level. */
export const DUCK = 0.35;

/** The gain of each bus for the settings: master times the bus level, all zero when muted. */
export function busGains(s: Pick<Settings, 'volume' | 'music' | 'voice' | 'sfx' | 'muted'>): { music: number; voice: number; sfx: number } {
  const m = s.muted ? 0 : clamp(s.volume);
  return { music: m * clamp(s.music), voice: m * clamp(s.voice), sfx: m * clamp(s.sfx) };
}

const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

type Bus = 'music' | 'voice' | 'sfx';

class Engine {
  private ctx: AudioContext | null = null;
  private gains: Record<Bus, GainNode> | null = null;
  private duck: GainNode | null = null;
  private decoded = new Map<string, Promise<AudioBuffer | null>>();
  private music: { use: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private voice: AudioBufferSourceNode | null = null;
  private voiceDone: (() => void) | null = null;
  private wanted: { use: string; loop: boolean; from: number; length?: number } | null = null;
  /** R15.3: told whenever a sound starts, so the sound button can pulse with it. */
  onPlay: (() => void) | null = null;

  /** Opens the context on a user gesture. Safe to call any number of times. */
  unlock(): void {
    if (this.ctx || typeof window === 'undefined') return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.connect(ctx.destination);
      const duck = ctx.createGain();
      duck.connect(master);
      const mk = (to: AudioNode) => {
        const g = ctx.createGain();
        g.connect(to);
        return g;
      };
      this.gains = { music: mk(duck), voice: mk(master), sfx: mk(master) };
      this.duck = duck;
      this.ctx = ctx;
      this.apply(loadSave().settings);
      if (this.wanted) {
        const w = this.wanted;
        this.wanted = null;
        void this.playMusic(w.use, w);
      }
    } catch {
      this.ctx = null;
    }
  }

  apply(s: Settings): void {
    if (!this.ctx || !this.gains) return;
    const g = busGains(s);
    const t = this.ctx.currentTime;
    (Object.keys(g) as Bus[]).forEach((b) => this.gains![b].gain.setTargetAtTime(g[b], t, 0.03));
  }

  private buffer(use: string): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    if (!ctx || !hasAsset(use)) return Promise.resolve(null);
    let p = this.decoded.get(use);
    if (!p) {
      p = fetchAsset(use).then((b) => (b ? ctx.decodeAudioData(b.slice(0)).catch(() => null) : null));
      this.decoded.set(use, p);
    }
    return p;
  }

  /** Starts a music use (looping or not, from a second, for a length), fading out what played before. */
  async playMusic(use: string, opts: { loop?: boolean; from?: number; length?: number } = {}): Promise<void> {
    const loop = opts.loop ?? true;
    const from = opts.from ?? 0;
    if (!this.ctx) {
      this.wanted = { use, loop, from, ...(opts.length !== undefined ? { length: opts.length } : {}) };
      return;
    }
    if (this.music?.use === use && loop) return;
    this.stopMusic(0.4);
    const buf = await this.buffer(use);
    if (!buf || !this.ctx || !this.gains) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    if (loop) {
      src.loopStart = Math.min(from, buf.duration);
      src.loopEnd = buf.duration;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.3);
    src.connect(gain).connect(this.gains.music);
    if (opts.length !== undefined) {
      const end = ctx.currentTime + opts.length;
      gain.gain.setValueAtTime(1, Math.max(ctx.currentTime + 0.3, end - 0.6));
      gain.gain.linearRampToValueAtTime(0, end);
      src.start(0, from, opts.length);
    } else src.start(0, from);
    this.onPlay?.();
    this.music = { use, src, gain };
    src.onended = () => {
      if (this.music?.src === src) this.music = null;
    };
  }

  stopMusic(fade = 0.6): void {
    this.wanted = null;
    const m = this.music;
    if (!m || !this.ctx) return;
    this.music = null;
    const t = this.ctx.currentTime;
    m.gain.gain.cancelScheduledValues(t);
    m.gain.gain.setValueAtTime(m.gain.gain.value, t);
    m.gain.gain.linearRampToValueAtTime(0, t + fade);
    try {
      m.src.stop(t + fade + 0.05);
    } catch {
      /* already stopped */
    }
  }

  /** Speaks a voice use; resolves when it ends, is cut, or has no file. A new line cuts the last one. */
  async say(use: string | null): Promise<void> {
    this.hush();
    if (!use || !this.ctx) return;
    const buf = await this.buffer(use);
    if (!buf || !this.ctx || !this.gains || !this.duck) return;
    this.hush();
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gains.voice);
    this.duck.gain.setTargetAtTime(DUCK, ctx.currentTime, 0.08);
    this.voice = src;
    await new Promise<void>((resolve) => {
      this.voiceDone = resolve;
      src.onended = () => {
        if (this.voice === src) this.hush();
        resolve();
      };
      src.start();
      this.onPlay?.();
    });
  }

  /** Cuts the line being spoken, and lets the music back up. */
  hush(): void {
    const v = this.voice;
    this.voice = null;
    if (v) {
      try {
        v.stop();
      } catch {
        /* already stopped */
      }
    }
    if (this.ctx && this.duck) this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, 0.25);
    const done = this.voiceDone;
    this.voiceDone = null;
    done?.();
  }

  /** A one-shot effect. Silent without a file. */
  sfx(use: string, rate = 1): void {
    if (!this.ctx) return;
    void this.buffer(use).then((buf) => {
      if (!buf || !this.ctx || !this.gains) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.connect(this.gains.sfx);
      src.start();
      this.onPlay?.();
    });
  }
}

export const audio = new Engine();

let installed = false;
/** Opens sound on the first key or click, and makes M toggle mute anywhere outside a text box. */
export function installAudio(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const unlock = () => audio.unlock();
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('click', (e) => {
    if ((e.target as HTMLElement | null)?.closest?.('button')) audio.sfx('sfx:ui');
  });
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (!muteKey(e.key, t?.tagName ?? '', !!document.querySelector('.rr-screen'))) return;
    toggleMute();
    showSound();
  });
  // R15.3: a sound button in sight from the first click: it says sound is on, pulses as sounds play, and mutes.
  window.addEventListener('pointerdown', showSound, true);
  window.addEventListener('keydown', showSound, true);
  window.addEventListener('click', showSound);
  audio.onPlay = () => {
    const b = soundButton();
    if (!b) return;
    b.classList.remove('live');
    void b.offsetWidth;
    b.classList.add('live');
  };
}

/** M mutes anywhere but a text box and the battle screen, where M moves the hero (R15.3); the sound button works everywhere. */
export function muteKey(key: string, tag: string, battleOpen: boolean): boolean {
  return (key === 'm' || key === 'M') && tag !== 'INPUT' && tag !== 'TEXTAREA' && !battleOpen;
}

/** What the sound button says. */
export function soundLabel(muted: boolean): string {
  return muted ? 'Sound off' : '\u266A Sound on';
}

function soundButton(): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>('.rr-sound');
}

function showSound(): void {
  let b = soundButton();
  if (!b) {
    b = document.createElement('button');
    b.className = 'rr-sound';
    b.title = 'Mute or unmute (M outside a fight)';
    b.onclick = (e) => {
      e.stopPropagation();
      toggleMute();
      showSound();
    };
    const s = document.createElement('style');
    s.textContent = `
.rr-sound { position: fixed; left: 50%; top: 4px; transform: translateX(-50%); z-index: 50; padding: 2px 10px; border-radius: 999px; border: 1px solid #ffffff40; background: #0b0a10b3; color: #f4f1ea; font: 600 11px system-ui, sans-serif; cursor: pointer; opacity: 0.75; }
.rr-sound:hover { opacity: 1; }
.rr-sound.off { color: #ffffff88; }
.rr-sound.live { animation: rr-sound-live 0.6s ease-out; }
@keyframes rr-sound-live { 0% { box-shadow: 0 0 0 0 #ffd27aaa; opacity: 1; } 100% { box-shadow: 0 0 0 10px #ffd27a00; } }
`;
    document.head.appendChild(s);
    document.body.appendChild(b);
  }
  const muted = loadSave().settings.muted;
  b.textContent = soundLabel(muted);
  b.classList.toggle('off', muted);
}

export function toggleMute(): boolean {
  const save = loadSave();
  const next = setSetting(save, 'muted', !save.settings.muted);
  writeSave(next);
  audio.apply(next.settings);
  return next.settings.muted;
}
