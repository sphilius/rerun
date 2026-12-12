import { loadSave, setSetting, writeSave, type Settings } from '../save/save';
import { fetchAsset, hasAsset } from './assets/assets';
import { ASSET_INDEX } from './assets/index.gen';
import { CROSSFADE, musicCues, musicTracks, repeatFrom, seamless, type MusicPlace } from './view/music';

/**
 * R7: the game's sound. Three buses (music, voices, effects) under a master
 * gain, on Web Audio. The browser only lets sound start after a key or a
 * click, so the context opens on the first one; until then, and wherever Web
 * Audio is missing, every call is silent and returns at once. Music ducks
 * under a voice. Nothing here touches the simulation.
 */

/**
 * R34: the music bus sits this far under its slider. The music files are
 * mastered about 6 dB louder than the voices and effects (theme -11 LUFS,
 * voices and effects -15 to -20), so at equal sliders music sits under them.
 */
export const MUSIC_TRIM = 0.5;

/** How loud music plays while someone speaks, as a share of its level. */
export const DUCK = 0.35;

/** The gain of each bus for the settings: master times the bus level (music under its trim), zero when the bus or everything is muted. */
export function busGains(s: Pick<Settings, 'volume' | 'music' | 'voice' | 'sfx' | 'muted' | 'musicMuted' | 'voiceMuted' | 'sfxMuted'>): { music: number; voice: number; sfx: number } {
  const m = s.muted ? 0 : clamp(s.volume);
  return {
    music: s.musicMuted ? 0 : m * clamp(s.music) * MUSIC_TRIM,
    voice: s.voiceMuted ? 0 : m * clamp(s.voice),
    sfx: s.sfxMuted ? 0 : m * clamp(s.sfx),
  };
}

const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

type Bus = 'music' | 'voice' | 'sfx';

/** Seconds two footfalls must be apart to both be heard. */
export const STEP_GAP = 0.07;
/** A person's footfall: a short scuff in the mids. */
export const STEP_LIGHT = { peak: 1.3, decay: 0.08, freq: 900, q: 1.2 } as const;
/** A giant's or a monster's footfall: a longer low thud, with a falling tone under it. */
export const STEP_HEAVY = { peak: 0.35, decay: 0.24, freq: 160, q: 0.9 } as const;

class Engine {
  private ctx: AudioContext | null = null;
  private gains: Record<Bus, GainNode> | null = null;
  private duck: GainNode | null = null;
  private decoded = new Map<string, Promise<AudioBuffer | null>>();
  private music: { key: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private token = 0;
  /** The list whose first track is still loading, if any. */
  private pending: string | null = null;
  private handover = 0;
  private turn = new Map<string, number>();
  private voice: AudioBufferSourceNode | null = null;
  private voiceDone: (() => void) | null = null;
  private wanted: { key: string; tracks: readonly string[]; opts: { loop?: boolean; start?: number; length?: number; level?: number } } | null = null;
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
        void this.playList(w.key, w.tracks, w.opts);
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

  /** Starts one music use (looping or not, from a second, for a length), crossfading from what played before. */
  playMusic(use: string, opts: { loop?: boolean; from?: number; length?: number; level?: number } = {}): Promise<void> {
    return this.playList(use, [use], { ...opts, start: opts.from ?? 0 });
  }

  /** R34: the music for a place (src/app/view/music.ts): its cue's tracks in turn, crossfading, or quiet when it has none. */
  playPlace(place: MusicPlace): Promise<void> {
    const tracks = musicTracks(musicCues(place), hasAsset, Object.keys(ASSET_INDEX));
    if (!tracks.length) {
      this.stopMusic(1.5);
      return Promise.resolve();
    }
    return this.playList(tracks.join('|'), tracks, {});
  }

  /**
   * Plays tracks one after another, each handing over to the next (or to its
   * own start) with a CROSSFADE-second overlap. A list already playing carries
   * on. Each new entry to a list starts on its next variant, so fights in a
   * row do not open on the same bars.
   */
  private async playList(key: string, tracks: readonly string[], opts: { loop?: boolean; start?: number; length?: number; level?: number }): Promise<void> {
    const loop = opts.loop ?? true;
    if (!this.ctx) {
      this.wanted = { key, tracks, opts };
      return;
    }
    if (loop && this.music?.key === key) {
      // Back to what is playing: a change still loading (a skipped scene's music) is called off.
      if (this.pending !== null) {
        this.token++;
        this.pending = null;
      }
      return;
    }
    this.pending = key;
    let i = loop ? (this.turn.get(key) ?? 0) % tracks.length : 0;
    if (loop) this.turn.set(key, i + 1);
    const level = opts.level ?? 1;
    const play = async (use: string, from: number, token: number): Promise<void> => {
      const next = tracks[(i + 1) % tracks.length]!;
      const buf = await this.buffer(use);
      if (token !== this.token) return;
      this.pending = null;
      if (!buf || !this.ctx || !this.gains) return;
      if (loop) void this.buffer(next);
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const fade = this.music ? CROSSFADE : 0.3;
      this.fadeOut(this.music, fade);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const at = Math.min(from, Math.max(0, buf.duration - 0.1));
      // Looping is a safety net: a late handover (a hidden tab) wraps instead of going quiet.
      src.loop = loop;
      if (loop) {
        src.loopStart = Math.min(repeatFrom(use), at);
        src.loopEnd = buf.duration;
      }
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + fade);
      src.connect(gain).connect(this.gains.music);
      if (opts.length !== undefined) {
        const end = t + opts.length;
        gain.gain.setValueAtTime(level, Math.max(t + fade, end - 0.6));
        gain.gain.linearRampToValueAtTime(0, end);
        src.start(0, at, opts.length);
      } else src.start(0, at);
      this.onPlay?.();
      const playing = { key, src, gain };
      this.music = playing;
      src.onended = () => {
        if (this.music === playing) this.music = null;
      };
      if (!loop || (tracks.length === 1 && seamless(use))) return;
      const left = buf.duration - at - CROSSFADE;
      if (left < CROSSFADE) return;
      // Hands over only while this track is still the one playing and nothing else is on its way; else it loops on.
      this.handover = window.setTimeout(() => {
        if (this.music !== playing || this.pending !== null) return;
        i = (i + 1) % tracks.length;
        void play(tracks[i]!, repeatFrom(tracks[i]!), ++this.token);
      }, left * 1000);
    };
    await play(tracks[i]!, opts.start ?? repeatFrom(tracks[i]!), ++this.token);
  }

  private fadeOut(m: { src: AudioBufferSourceNode; gain: GainNode } | null, fade: number): void {
    if (!m || !this.ctx) return;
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

  stopMusic(fade = 0.6): void {
    this.wanted = null;
    this.pending = null;
    this.token++;
    clearTimeout(this.handover);
    this.fadeOut(this.music, fade);
    this.music = null;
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

  private noise: AudioBuffer | null = null;
  private lastStep = -1;

  /**
   * Jam feedback (Teyra, 9 Dec: "no footstep sounds, and since you walk a lot"): one footfall, made on the spot from
   * filtered noise, so it needs no file. A light scuff for people, a low thud with a body under it for a giant or a
   * monster (`heavy`). Steps closer together than STEP_GAP play as one, so a squad walking at once is not a drum roll.
   */
  step(heavy = false): void {
    if (!this.ctx || !this.gains) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (t - this.lastStep < STEP_GAP) return;
    this.lastStep = t;
    if (!this.noise) {
      const n = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.4), ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    const shape = heavy ? STEP_HEAVY : STEP_LIGHT;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(shape.peak, t + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t + shape.decay);
    env.connect(this.gains.sfx);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = shape.freq * (0.8 + Math.random() * 0.4);
    band.Q.value = shape.q;
    src.connect(band).connect(env);
    src.start(t, Math.random() * 0.2, shape.decay + 0.02);
    if (heavy) {
      const body = ctx.createOscillator();
      body.frequency.setValueAtTime(70, t);
      body.frequency.exponentialRampToValueAtTime(38, t + shape.decay);
      body.connect(env);
      body.start(t);
      body.stop(t + shape.decay + 0.02);
    }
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
