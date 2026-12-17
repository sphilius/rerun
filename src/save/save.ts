import { COLOURS, JOBS, type Colour, type JobId } from '../sim/battle';
/**
 * The local save: settings plus each episode's best result. Kept in
 * localStorage, which can be missing or throw (private windows, blocked
 * storage), so every read and write is guarded and the game runs without it.
 */
export const SAVE_VERSION = 2;
/** R8.13: the season's Greylings, the 2006 finale's audience: 71 units of three, the last of them Danny Myers's. */
export const GREYLINGS = 213;
const KEY = 'rerun.save';

export interface EpisodeRecord {
  bestScore: number;
  /** Share code of the best run, so it can be rewatched or sent to the Director's Room. */
  bestCode: string;
  /** Evermore's time slot for the best run (R3.8). */
  slot?: string;
  /** Ratings of the last won run, best or not: what sets next week's audience (R4.4). */
  lastRatings?: number;
  /** R8.13: the Greylings the last won run destroyed (ids); they never come home. */
  lost?: number[];
  /** R50: of those, the ones a hero finished on camera (Royce's notes count them; Achrom keeps their ash). */
  finished?: number[];
  /** R6, the finale: the ending of the best run, and every ending a won run has taken. */
  ending?: 'end' | 'record';
  endings?: ('end' | 'record')[];
}

/** An episode left part way: its seed and inputs (as a share code) and the step of the running order it was on. */
export interface InProgress {
  episode: string;
  code: string;
  step: number;
}

export interface Settings {
  /** Master volume, 0 to 1. R7 adds a level for each of music, voices and effects under it, and mute (M). */
  volume: number;
  music: number;
  voice: number;
  sfx: number;
  /** Mutes everything (M and the sound button). */
  muted: boolean;
  /** R34: each bus has its own mute too, under the master's. */
  musicMuted: boolean;
  voiceMuted: boolean;
  sfxMuted: boolean;
  skipIntro: boolean;
  /** Count down to the next episode on the end card (R3.6). */
  autoplay: boolean;
  /** Animation speed in fights: 1 or 2 (holding Space triples it). */
  speed: 1 | 2;
  textSize: 'normal' | 'large';
  /** Record how long each input and line takes, in this browser only (R3.9). */
  timings: boolean;
  /** R7.13: fights drawn on held frames with a hand-set wobble, like stop-motion; off draws every frame. */
  stopMotion: boolean;
  /** R20.6: Royce's rehearsal tips in the Pilot, and the ones already shown. */
  tips: boolean;
  tipsSeen: string[];
  /** R21: less motion in fights: no camera kicks, flashes, punch-ins or slow finisher, fewer sparks, a still vignette. The system's own preference counts too. */
  reducedMotion: boolean;
  /** R48: how much of the battle log shows: all of it, the last five lines, or none. */
  logView: 'full' | 'compact' | 'hidden';
  /** R62 (owner, 16 Dec): difficulty. Shots that pass or reach allies hurt them; on by default. */
  friendlyFire: boolean;
}

export function defaultSettings(): Settings {
  return { volume: 0.8, music: 0.5, voice: 1, sfx: 0.8, muted: false, musicMuted: false, voiceMuted: false, sfxMuted: false, skipIntro: false, autoplay: true, speed: 1, textSize: 'normal', timings: true, stopMotion: false, tips: true, tipsSeen: [], reducedMotion: false, logView: 'compact', friendlyFire: true };
}

/** The Garage (R5): parts bought with ratings, which stay bought, and the loadout last fitted, offered first next time. */
export interface GarageSave {
  owned: string[];
  /** A loadout code, 0 to 26 (src/sim/garage). */
  fitted: number;
  /** R8.15: the crew has been in the Garage after an episode, so a giant fight launches with what is fitted, with no Garage mid-fight. */
  prepared?: boolean;
  /** R10: the form picked last (a FormId), offered first where the fight has it. Bays bought are in `owned` as `bay:<form>`. */
  form?: string;
}

export interface SaveData {
  v: typeof SAVE_VERSION;
  settings: Settings;
  episodes: Record<string, EpisodeRecord>;
  inProgress: InProgress | null;
  garage: GarageSave;
  /** R6.8: share codes opened in the Director's Room, newest first (src/director/room.ts). */
  room: string[];
  /** R42: the crew's jobs, job points and rank picks (src/save/crew.ts). Absent: nobody has a job yet. */
  crew?: CrewSave;
}

/**
 * R42: what each hero has learned. Job points are kept per hero per job (FF
 * Tactics), so changing job loses nothing; `bank` holds what a hero earned with
 * no job, and goes to the first job they take. `picks` is the skill kept at each
 * rank of each job (0 none, 1 the first, 2 the second; XCOM's promotions).
 */
export interface CrewSave {
  job: Partial<Record<Colour, JobId>>;
  jp: Partial<Record<Colour, Partial<Record<JobId, number>>>>;
  picks: Partial<Record<Colour, Partial<Record<JobId, [number, number, number]>>>>;
  bank: Partial<Record<Colour, number>>;
  /** R46: the crew board's walkthrough has been seen (or skipped). */
  toured?: boolean;
  /** R46.5, Ironman (owner, 10 Dec): each Ranger's first job is theirs for the season. Chosen before anyone has a job. */
  ironman?: boolean;
}

export function emptySave(): SaveData {
  return { v: SAVE_VERSION, settings: defaultSettings(), episodes: {}, inProgress: null, garage: { owned: [], fitted: 0 }, room: [] };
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
  for (const k of ['music', 'voice', 'sfx'] as const) {
    const v = settings[k];
    if (typeof v === 'number' && v >= 0 && v <= 1) save.settings[k] = v;
  }
  for (const k of ['muted', 'musicMuted', 'voiceMuted', 'sfxMuted'] as const) {
    if (typeof settings[k] === 'boolean') save.settings[k] = settings[k];
  }
  if (typeof settings.skipIntro === 'boolean') save.settings.skipIntro = settings.skipIntro;
  if (typeof settings.autoplay === 'boolean') save.settings.autoplay = settings.autoplay;
  if (settings.speed === 1 || settings.speed === 2) save.settings.speed = settings.speed;
  if (settings.textSize === 'normal' || settings.textSize === 'large') save.settings.textSize = settings.textSize;
  if (typeof settings.timings === 'boolean') save.settings.timings = settings.timings;
  if (typeof settings.stopMotion === 'boolean') save.settings.stopMotion = settings.stopMotion;
  if (typeof settings.tips === 'boolean') save.settings.tips = settings.tips;
  if (typeof settings.reducedMotion === 'boolean') save.settings.reducedMotion = settings.reducedMotion;
  if (typeof settings.friendlyFire === 'boolean') save.settings.friendlyFire = settings.friendlyFire;
  if (settings.logView === 'full' || settings.logView === 'compact' || settings.logView === 'hidden') save.settings.logView = settings.logView;
  if (Array.isArray(settings.tipsSeen)) save.settings.tipsSeen = [...new Set(settings.tipsSeen.filter((x): x is string => typeof x === 'string' && x.length < 20))].slice(0, 20);
  if (isRecord(raw.episodes)) {
    for (const [id, rec] of Object.entries(raw.episodes)) {
      if (isRecord(rec) && Number.isFinite(rec.bestScore) && typeof rec.bestCode === 'string') {
        save.episodes[id] = { bestScore: rec.bestScore as number, bestCode: rec.bestCode };
        if (typeof rec.slot === 'string') save.episodes[id]!.slot = rec.slot;
        if (Number.isFinite(rec.lastRatings)) save.episodes[id]!.lastRatings = rec.lastRatings as number;
        if (Array.isArray(rec.lost)) save.episodes[id]!.lost = [...new Set(rec.lost.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < GREYLINGS))];
        if (Array.isArray(rec.finished)) {
          const lost = save.episodes[id]!.lost ?? [];
          const finished = [...new Set(rec.finished.filter((x): x is number => Number.isInteger(x) && lost.includes(x)))];
          if (finished.length) save.episodes[id]!.finished = finished;
        }
        if (rec.ending === 'end' || rec.ending === 'record') save.episodes[id]!.ending = rec.ending;
        if (Array.isArray(rec.endings)) {
          const seen = rec.endings.filter((x): x is 'end' | 'record' => x === 'end' || x === 'record');
          if (seen.length) save.episodes[id]!.endings = [...new Set(seen)];
        }
      }
    }
  }
  // R5 added the Garage to version 2: a save without it has nothing bought.
  const g = raw.garage;
  if (isRecord(g)) {
    if (Array.isArray(g.owned)) save.garage.owned = [...new Set(g.owned.filter((id): id is string => typeof id === 'string'))];
    if (Number.isInteger(g.fitted) && (g.fitted as number) >= 0 && (g.fitted as number) < 27) save.garage.fitted = g.fitted as number;
    if (g.prepared === true) save.garage.prepared = true;
    if (typeof g.form === 'string' && g.form.length < 40) save.garage.form = g.form;
  }
  // R6.8 added the Director's Room to version 2: a save without it has opened no codes.
  const crew = parseCrew(raw.crew);
  if (crew) save.crew = crew;
  if (Array.isArray(raw.room)) save.room = raw.room.filter((c): c is string => typeof c === 'string' && c.length > 0 && c.length < 2000).slice(0, 40);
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
  return { ...save, episodes: { ...save.episodes, [episode]: { ...prev, bestScore: score, bestCode: code, ...(slot ? { slot } : {}) } } };
}

/** Notes a won run's ratings for the dial, whether or not it is the best (R4.4). Needs the episode's record, so call it after recordRun. */
export function noteRatings(save: SaveData, episode: string, ratings: number): SaveData {
  const rec = save.episodes[episode];
  if (!rec) return save;
  return { ...save, episodes: { ...save.episodes, [episode]: { ...rec, lastRatings: ratings } } };
}

/** R8.13: notes which Greylings the last won run destroyed. Needs the episode's record, so call it after recordRun. */
export function noteLost(save: SaveData, episode: string, lost: readonly number[], finished: readonly number[] = []): SaveData {
  const rec = save.episodes[episode];
  if (!rec) return save;
  const next: EpisodeRecord = { ...rec, lost: [...lost] };
  delete next.finished;
  const kept = finished.filter((id) => lost.includes(id));
  if (kept.length) next.finished = kept;
  return { ...save, episodes: { ...save.episodes, [episode]: next } };
}

/**
 * R6: notes the ending a won finale took: kept with the best run when it is the
 * best (call after recordRun), and added to the endings seen either way.
 */
export function noteEnding(save: SaveData, episode: string, ending: 'end' | 'record', best: boolean): SaveData {
  const rec = save.episodes[episode];
  if (!rec) return save;
  const endings = rec.endings?.includes(ending) ? rec.endings : [...(rec.endings ?? []), ending];
  return { ...save, episodes: { ...save.episodes, [episode]: { ...rec, endings, ...(best ? { ending } : {}) } } };
}

/** Changes one setting. */
export function setSetting<K extends keyof Settings>(save: SaveData, key: K, value: Settings[K]): SaveData {
  return { ...save, settings: { ...save.settings, [key]: value } };
}

/** Notes a bought part (R5). The budget check is the Garage's (src/app/view/garage.ts). */
export function ownPart(save: SaveData, id: string): SaveData {
  if (save.garage.owned.includes(id)) return save;
  return { ...save, garage: { ...save.garage, owned: [...save.garage.owned, id] } };
}

/** Notes the loadout fitted last, to offer it first next time (R5). */
export function setFitted(save: SaveData, loadout: number): SaveData {
  return { ...save, garage: { ...save.garage, fitted: loadout } };
}

/** R10: notes the form picked last, to offer it first next time. */
export function setForm(save: SaveData, form: string): SaveData {
  return { ...save, garage: { ...save.garage, form } };
}

/** R8.15: notes that the crew went to the Garage after an episode, so the next giant fight launches as fitted. */
export function setPrepared(save: SaveData): SaveData {
  return save.garage.prepared ? save : { ...save, garage: { ...save.garage, prepared: true } };
}

/** Erases progress and records but keeps the settings. */
export function resetProgress(save: SaveData): SaveData {
  return { ...emptySave(), settings: save.settings };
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

/** R42: a stored crew, keeping only known heroes, jobs and in-range numbers. */
function parseCrew(raw: unknown): CrewSave | undefined {
  if (!isRecord(raw)) return undefined;
  const out: CrewSave = { job: {}, jp: {}, picks: {}, bank: {} };
  const isJob = (j: unknown): j is JobId => typeof j === 'string' && (JOBS as readonly string[]).includes(j);
  const count = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e7;
  for (const c of COLOURS) {
    if (isRecord(raw.job) && isJob(raw.job[c])) out.job[c] = raw.job[c] as JobId;
    if (isRecord(raw.bank) && count(raw.bank[c])) out.bank[c] = raw.bank[c] as number;
    const jp = isRecord(raw.jp) ? raw.jp[c] : undefined;
    const picks = isRecord(raw.picks) ? raw.picks[c] : undefined;
    for (const j of JOBS) {
      if (isRecord(jp) && count(jp[j])) (out.jp[c] ??= {})[j] = jp[j] as number;
      const p = isRecord(picks) ? picks[j] : undefined;
      if (Array.isArray(p) && p.length === 3 && p.every((x) => x === 0 || x === 1 || x === 2)) (out.picks[c] ??= {})[j] = [p[0], p[1], p[2]] as [number, number, number];
    }
  }
  if (raw.toured === true) out.toured = true;
  if (raw.ironman === true) out.ironman = true;
  return out;
}
