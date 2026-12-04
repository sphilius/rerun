import type { SaveData } from '../save/save';
import { episodeCodec } from '../save/episodeCodec';
import { BadShareCode, decodeShareCode, normalise } from '../save/shareCode';
import { IllegalInput, runReplay } from '../sim/core';
import { AUDIENCE_NAMES, EPISODE_VERSION, SIGHTINGS, audienceOfRulesId, sightingById, episodeFromRulesId, episodeRules, reelOfRulesId, type EpisodeDef, type EpisodeInput, type ReportCard } from '../sim/episode';
import { MIXES } from '../sim/battle';
import { halcyonSlot } from '../rank/slot';
import { SEASON, SIGHTING_SCRIPTS } from '../story';

/**
 * The Director's Room (R6.8, cut line 1): every share code is checked by
 * re-running it from its seed before it is shown or watched, so a score in the
 * room is a score its inputs earned. Your own best runs and every code you have
 * opened are ranked per episode, on this machine only. Pure: the screen draws it.
 */
export type CodeProblem = 'not-a-code' | 'typo' | 'other-build' | 'unknown-episode' | 'old-build' | 'unfinished';

export interface CheckedRun {
  ok: true;
  /** The code as the end card writes it, grouped in fours. */
  code: string;
  episode: EpisodeDef;
  number: number;
  title: string;
  seed: number;
  inputs: EpisodeInput[];
  won: boolean;
  score: number;
  report: ReportCard;
  slot: string;
  audience: string;
  /** Loopwyrm's reel by name, for the finale. */
  reel: string[] | null;
  ending: 'end' | 'record' | null;
}

export interface BadCode {
  ok: false;
  problem: CodeProblem;
  message: string;
}

export const PROBLEMS: Record<CodeProblem, string> = {
  'not-a-code': 'That is not a RERUN share code.',
  typo: 'That code has a typo: one of its characters is wrong or missing.',
  'other-build': 'That code was made with a different build of RERUN, so it cannot replay in this one.',
  'unknown-episode': 'That code is for an episode this build does not have.',
  'old-build': 'That code was made with an older build of RERUN: the episode has changed since, so it cannot replay exactly.',
  unfinished: 'That code is a run that never finished. Only finished episodes go in the Director\'s Room.',
};

const bad = (problem: CodeProblem): BadCode => ({ ok: false, problem, message: PROBLEMS[problem] });

/** Re-runs a code from its seed and says what it proves, or why it cannot replay. */
export function checkCode(text: string): CheckedRun | BadCode {
  let replay;
  try {
    replay = decodeShareCode(text, episodeCodec);
  } catch (err) {
    if (err instanceof BadShareCode && /typo/.test(err.message)) return bad('typo');
    return bad('not-a-code');
  }
  if (!replay.rules.startsWith('ep-')) return bad('not-a-code');
  if (replay.version !== EPISODE_VERSION) return bad('other-build');
  const episode = episodeFromRulesId(replay.rules);
  if (!episode) return bad('unknown-episode');
  let run;
  try {
    run = runReplay(episodeRules(episode), replay);
  } catch (err) {
    if (err instanceof IllegalInput) return bad('old-build');
    return bad('not-a-code');
  }
  if (!run.over) return bad('unfinished');
  const season = SEASON.find((e) => e.id === episode.id);
  const won = run.state.outcome === 'won';
  const reel = reelOfRulesId(replay.rules);
  return {
    ok: true,
    code: grouped(text),
    episode,
    number: season?.number ?? 0,
    title: season?.title ?? SIGHTING_SCRIPTS[episode.id]?.title ?? episode.id,
    seed: replay.seed,
    inputs: replay.inputs,
    won,
    score: run.score,
    report: run.state.report,
    slot: halcyonSlot(run.state.report, season?.par ?? sightingById(episode.id)?.par ?? 1, won).slot,
    audience: episode.dial ? AUDIENCE_NAMES[audienceOfRulesId(replay.rules)]! : AUDIENCE_NAMES[0],
    reel: reel ? reel.map((id) => MIXES.find((m) => m.id === id)?.name ?? id) : null,
    ending: run.state.report.ending ?? null,
  };
}

export const grouped = (code: string): string => (normalise(code).match(/.{1,4}/g) ?? []).join('-');

/** The codes you have opened in the room, newest first, at most this many. */
export const ROOM_MAX = 40;

/** Keeps a code you opened (a valid one), newest first, once each. */
export function keepInRoom(save: SaveData, code: string): SaveData {
  const c = grouped(code);
  const room = [c, ...save.room.filter((x) => grouped(x) !== c)].slice(0, ROOM_MAX);
  return { ...save, room };
}

/** Takes a code out of the room. */
export function dropFromRoom(save: SaveData, code: string): SaveData {
  const c = grouped(code);
  return { ...save, room: save.room.filter((x) => grouped(x) !== c) };
}

export interface RoomEntry {
  run: CheckedRun;
  /** One of your own best runs (from your save), or a code you opened. */
  yours: boolean;
}

export interface RoomShelf {
  number: number;
  title: string;
  /** Best score first; a tie goes to your own run, then to the code opened first. */
  entries: RoomEntry[];
}

/** Every checked run in the room, per episode in season order then per sighting, best score first. Codes that no longer replay are left out. */
export function roomShelves(save: SaveData): RoomShelf[] {
  const seen = new Set<string>();
  const entries: RoomEntry[] = [];
  const add = (code: string, yours: boolean) => {
    const key = normalise(code);
    if (seen.has(key)) return;
    seen.add(key);
    const run = checkCode(code);
    if (run.ok) entries.push({ run, yours });
  };
  // R11: the sightings get shelves after the episodes, numbered 0.
  const playable = [...SEASON.map((e) => ({ id: e.id, number: e.number, title: e.title })), ...SIGHTINGS.flatMap((s) => [{ id: s.id, number: 0, title: SIGHTING_SCRIPTS[s.id]?.title ?? s.id }, ...(s.ambush ? [{ id: s.ambush.id, number: 0, title: `${SIGHTING_SCRIPTS[s.id]?.title ?? s.id} (ambush)` }] : [])])];
  for (const e of playable) {
    const best = save.episodes[e.id]?.bestCode;
    if (best) add(best, true);
  }
  for (const code of save.room) add(code, false);
  return playable.flatMap((e) => {
    const mine = entries.filter((x) => x.run.episode.id === e.id);
    if (!mine.length) return [];
    const sorted = mine.map((x, i) => ({ x, i })).sort((a, b) => b.x.run.score - a.x.run.score || Number(b.x.yours) - Number(a.x.yours) || a.i - b.i).map((s) => s.x);
    return [{ number: e.number, title: e.title, entries: sorted }];
  });
}

/** One line on what a checked run proves, for the room and the watch screen. */
export function runLine(run: CheckedRun): string {
  const parts = [
    run.won ? `Score ${run.score}` : 'The feed was cut (no score)',
    run.slot,
    `${run.report.retries} retake${run.report.retries === 1 ? '' : 's'}`,
    `audience: ${run.audience}`,
  ];
  if (run.reel) parts.push(`Loopwyrm's reel: ${run.reel.join(', ') || 'empty'}`);
  if (run.ending) parts.push(run.ending === 'end' ? 'the true ending' : 'record ratings');
  return parts.join(' · ');
}
