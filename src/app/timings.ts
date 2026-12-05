/**
 * Playtest timings (R3.9): how long a person takes on each kind of moment, so
 * the fight-length model runs on real numbers (R29: the owner's 5 Dec medians
 * replaced the guess of 4 s to choose plus 3 s to play out a hero input,
 * 1.5 plus 3 s a monster attack and 4 s a story line). Recorded by the screens with the wall clock, never inside the
 * simulation. Kept in this browser only, under its own key; Settings shows a
 * summary to copy. Off when the setting is off or a bot is playing.
 */
import { DEV_TOOLS } from './devtools';

export type TimingKind = 'hero' | 'giant' | 'playback' | 'playback-monster' | 'line' | 'episode' | 'garage';

export const TIMING_KINDS: readonly TimingKind[] = ['hero', 'giant', 'playback', 'playback-monster', 'line', 'episode', 'garage'];

export const TIMING_LABELS: Record<TimingKind, string> = {
  hero: 'Choosing a hero move',
  giant: 'Choosing a Colossus move',
  playback: 'A move playing out',
  'playback-monster': 'A move playing out, with monster attacks',
  line: 'Reading a story line',
  episode: 'A whole episode (minutes)',
  garage: 'Building the Colossus in the Garage (R5)',
};

/** Samples longer than this are someone away from the keyboard, not thinking, and are dropped (whole episodes excepted). */
export const MAX_SAMPLE_MS = 120_000;
export const MAX_SAMPLES = 400;
const KEY = 'rerun.timings';

export type Timings = Record<TimingKind, number[]>;

export function emptyTimings(): Timings {
  return { hero: [], giant: [], playback: [], 'playback-monster': [], line: [], episode: [], garage: [] };
}

/** Adds one sample, dropping away-from-keyboard ones and keeping the newest MAX_SAMPLES. */
export function addSample(t: Timings, kind: TimingKind, ms: number): Timings {
  if (!Number.isFinite(ms) || ms < 0) return t;
  if (kind !== 'episode' && ms > MAX_SAMPLE_MS) return t;
  const list = [...t[kind], Math.round(ms)].slice(-MAX_SAMPLES);
  return { ...t, [kind]: list };
}

export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export interface TimingRow {
  kind: TimingKind;
  label: string;
  count: number;
  /** Median in seconds (minutes for whole episodes), or null with no samples. */
  median: number | null;
}

export function summarise(t: Timings): TimingRow[] {
  return TIMING_KINDS.map((kind) => {
    const m = median(t[kind]);
    return { kind, label: TIMING_LABELS[kind], count: t[kind].length, median: m === null ? null : kind === 'episode' ? m / 60000 : m / 1000 };
  });
}

/** The text the Copy button puts on the clipboard, for the owner to paste into the thread. */
export function timingsText(t: Timings): string {
  const rows = summarise(t).map((r) => `${r.label}: ${r.median === null ? 'no samples' : `${r.median.toFixed(1)} ${r.kind === 'episode' ? 'min' : 's'} median`} (${r.count})`);
  return ['RERUN playtest timings', ...rows].join('\n');
}

export function parseTimings(text: string | null): Timings {
  const t = emptyTimings();
  if (!text) return t;
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    for (const k of TIMING_KINDS) {
      const v = raw?.[k];
      if (Array.isArray(v)) t[k] = v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0).slice(-MAX_SAMPLES);
    }
  } catch {
    return emptyTimings();
  }
  return t;
}

// ---------- browser side ----------

let enabled = false;

/** Called by the shell from the saved setting (and with false while a bot plays). */
export function setTimingsEnabled(on: boolean): void {
  // R32: a dev tool, so the release build never records.
  enabled = DEV_TOOLS && on;
}

export function loadTimings(): Timings {
  try {
    return parseTimings(typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY));
  } catch {
    return emptyTimings();
  }
}

export function clearTimings(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: nothing to clear.
  }
}

export function record(kind: TimingKind, ms: number): void {
  if (!enabled) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(addSample(loadTimings(), kind, ms)));
  } catch {
    // Storage blocked: timings are a convenience.
  }
}

/** Starts a stopwatch; calling the result records the time since. */
export function stopwatch(kind: TimingKind): () => void {
  const t0 = performance.now();
  return () => record(kind, performance.now() - t0);
}
