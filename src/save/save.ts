/**
 * The local save: settings plus each episode's best result. Kept in
 * localStorage, which can be missing or throw (private windows, blocked
 * storage), so every read and write is guarded and the game runs without it.
 */
export const SAVE_VERSION = 2;
const KEY = 'rerun.save';

export interface EpisodeRecord {
  bestScore: number;
  /** Share code of the best run, so it can be rewatched or sent to the Director's Room. */
  bestCode: string;
  /** Halcyon's time slot for the best run (R3.8). */
  slot?: string;
}

/** An episode left part way: its seed and inputs (as a share code) and the step of the running order it was on. */
export interface InProgress {
  episode: string;
  code: string;
  step: number;
}

export interface Settings {
  volume: number;
  skipIntro: boolean;
  /** Count down to the next episode on the end card (R3.6). */
  autoplay: boolean;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  settings: Settings;
  episodes: Record<string, EpisodeRecord>;
  inProgress: InProgress | null;
}

export function emptySave(): SaveData {
  return { v: SAVE_VERSION, settings: { volume: 0.8, skipIntro: false, autoplay: true }, episodes: {}, inProgress: null };
}

/** Parses stored text. Anything unreadable or from an unknown version falls back to an empty save. */
export function parseSave(text: string | null): SaveData {
  if (!text) return emptySave();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return emptySave();
  }
  // Version 1 (R0 to R2) had settings and episodes only; it reads as version 2 with nothing in progress.
  if (!isRecord(raw) || (raw.v !== 1 && raw.v !== SAVE_VERSION)) return emptySave();
  const save = emptySave();
  const settings = isRecord(raw.settings) ? raw.settings : {};
  if (typeof settings.volume === 'number' && settings.volume >= 0 && settings.volume <= 1) {
    save.settings.volume = settings.volume;
  }
  if (typeof settings.skipIntro === 'boolean') save.settings.skipIntro = settings.skipIntro;
  if (typeof settings.autoplay === 'boolean') save.settings.autoplay = settings.autoplay;
  if (isRecord(raw.episodes)) {
    for (const [id, rec] of Object.entries(raw.episodes)) {
      if (isRecord(rec) && Number.isFinite(rec.bestScore) && typeof rec.bestCode === 'string') {
        save.episodes[id] = { bestScore: rec.bestScore as number, bestCode: rec.bestCode };
        if (typeof rec.slot === 'string') save.episodes[id]!.slot = rec.slot;
      }
    }
  }
  const ip = raw.inProgress;
  if (isRecord(ip) && typeof ip.episode === 'string' && typeof ip.code === 'string' && Number.isInteger(ip.step) && (ip.step as number) >= 0) {
    save.inProgress = { episode: ip.episode, code: ip.code, step: ip.step as number };
  }
  return save;
}

/** Records a finished run; keeps the old record unless the new score beats it. */
export function recordRun(save: SaveData, episode: string, score: number, code: string, slot?: string): SaveData {
  const prev = save.episodes[episode];
  if (prev && prev.bestScore >= score) return save;
  return { ...save, episodes: { ...save.episodes, [episode]: { bestScore: score, bestCode: code, ...(slot ? { slot } : {}) } } };
}

/** Notes where an unfinished episode stands, or clears it (null) when the episode ends. */
export function setInProgress(save: SaveData, ip: InProgress | null): SaveData {
  return { ...save, inProgress: ip };
}

export function loadSave(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): SaveData {
  try {
    return parseSave(storage?.getItem(KEY) ?? null);
  } catch {
    return emptySave();
  }
}

/** Returns false when the save could not be written; the game carries on regardless. */
export function writeSave(save: SaveData, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
