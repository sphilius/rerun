import { COLOURS, RANK_JP, rankOf, type Colour, type Crew, type JobId } from '../sim/battle';
import type { CrewSave, SaveData } from './save';

/**
 * R42: the crew's progress in the save, and the crew a fight is built with.
 * Job points are paid outside the sim, after a won episode or sighting, like
 * the Garage's ratings; the sim only sees the jobs and picks (FightDef.crew).
 */
export const emptyCrew = (): CrewSave => ({ job: {}, jp: {}, picks: {}, bank: {} });

/** Job points for a won episode: 40, plus a tenth of its ratings. */
export const episodeJp = (ratings: number): number => 40 + Math.floor(Math.max(0, ratings) / 10);
/** Job points for a won sighting: 15, plus a tenth of its ratings. */
export const sightingJp = (ratings: number): number => 15 + Math.floor(Math.max(0, ratings) / 10);

/** A hero's job points in a job. */
export const jpOf = (cs: CrewSave | undefined, c: Colour, j: JobId): number => cs?.jp[c]?.[j] ?? 0;

/** The rank a hero has reached in a job, 0 to 3. */
export const rankIn = (cs: CrewSave | undefined, c: Colour, j: JobId): number => rankOf(jpOf(cs, c, j));

/** Job points still needed for the next rank in a job, or null at rank 3. */
export function toNextRank(cs: CrewSave | undefined, c: Colour, j: JobId): number | null {
  const r = rankIn(cs, c, j);
  return r >= RANK_JP.length ? null : RANK_JP[r]! - jpOf(cs, c, j);
}

/**
 * Pays job points to the heroes who fought: to each one's job, or into their
 * bank if they have none yet. Returns the save and the ranks newly reached.
 */
export function awardJp(save: SaveData, heroes: readonly Colour[], amount: number): { save: SaveData; ranked: { colour: Colour; job: JobId; rank: number }[] } {
  const cs = structuredClone(save.crew ?? emptyCrew());
  const ranked: { colour: Colour; job: JobId; rank: number }[] = [];
  for (const c of new Set(heroes)) {
    const j = cs.job[c];
    if (!j) {
      cs.bank[c] = (cs.bank[c] ?? 0) + amount;
      continue;
    }
    const before = rankOf(jpOf(cs, c, j));
    (cs.jp[c] ??= {})[j] = jpOf(cs, c, j) + amount;
    const after = rankOf(jpOf(cs, c, j));
    for (let r = before + 1; r <= after; r++) ranked.push({ colour: c, job: j, rank: r });
  }
  return { save: { ...save, crew: cs }, ranked };
}

/**
 * R46.5, Ironman (owner, 10 Dec: "an Ironman Mode that makes the first Job
 * selection permanent"): like XCOM's class, a Ranger's first job is kept for the
 * season. Skill picks are final either way (PICKS_FINAL). It can be switched on
 * or off only while nobody has taken a job yet, so it cannot be dodged later.
 */
export const ironmanOpen = (save: SaveData): boolean => {
  const cs = save.crew;
  return !cs || (!COLOURS.some((c) => cs.job[c]) && !COLOURS.some((c) => Object.keys(cs.jp[c] ?? {}).length));
};

/** Switches Ironman on or off. Refused (save unchanged) once a Ranger has a job. */
export function setIronman(save: SaveData, on: boolean): SaveData {
  if (!ironmanOpen(save)) return save;
  const cs = structuredClone(save.crew ?? emptyCrew());
  if (on) cs.ironman = true;
  else delete cs.ironman;
  return { ...save, crew: cs };
}

/** Whether a hero's job is fixed: Ironman, and they have one. */
export const jobLocked = (save: SaveData, c: Colour): boolean => !!save.crew?.ironman && !!save.crew.job[c];

/** Puts a hero in a job. The first job a hero takes gets the points they banked with none. Refused (save unchanged) under Ironman once they have one. */
export function setJob(save: SaveData, c: Colour, j: JobId | null): SaveData {
  if (jobLocked(save, c)) return save;
  const cs = structuredClone(save.crew ?? emptyCrew());
  if (j === null) delete cs.job[c];
  else {
    cs.job[c] = j;
    const bank = cs.bank[c] ?? 0;
    if (bank > 0) {
      (cs.jp[c] ??= {})[j] = jpOf(cs, c, j) + bank;
      delete cs.bank[c];
    }
  }
  return { ...save, crew: cs };
}

/**
 * R46 (owner, 9 Dec: "skill selection per level should be final"): a skill
 * kept at a rank stays kept, as in XCOM's promotions; the job itself can still
 * change between episodes, and each job keeps its own picks. One switch, so the
 * owner's final call is a one-line change.
 */
export const PICKS_FINAL = true;

/** The Pilot is the first episode; the crew board opens once it is won (R46, owner 9 Dec). */
export const CREW_UNLOCK_EPISODE = 'pilot';

/** Whether the crew board is open: after the Pilot is won. Before that every hero fights with the standard kit. */
export const crewUnlocked = (save: SaveData): boolean => !!save.episodes[CREW_UNLOCK_EPISODE];

/** Notes the crew board's walkthrough as seen. */
export function setToured(save: SaveData): SaveData {
  return { ...save, crew: { ...structuredClone(save.crew ?? emptyCrew()), toured: true } };
}

/** Keeps one of the two skills at a rank of a job (1 or 2). Refused (save unchanged) for a rank not reached, or one already picked while picks are final. */
export function setPick(save: SaveData, c: Colour, j: JobId, rank: number, pick: 1 | 2): SaveData {
  if (rank < 1 || rank > 3 || rankIn(save.crew, c, j) < rank) return save;
  if (PICKS_FINAL && save.crew?.picks[c]?.[j]?.[rank - 1]) return save;
  const cs = structuredClone(save.crew ?? emptyCrew());
  const p = [...(cs.picks[c]?.[j] ?? [0, 0, 0])] as [number, number, number];
  p[rank - 1] = pick;
  (cs.picks[c] ??= {})[j] = p;
  return { ...save, crew: cs };
}

/**
 * The crew a fight is built with: each hero's job and the picks of the ranks
 * they have reached, in order (a rank left unpicked ends the list, as the rules
 * id cannot skip one). Empty when nobody has a job.
 */
export function crewFor(save: SaveData): Crew {
  const cs = save.crew;
  const crew: Crew = {};
  if (!cs) return crew;
  for (const c of COLOURS) {
    const j = cs.job[c];
    if (!j) continue;
    const reached = rankIn(cs, c, j);
    const saved = cs.picks[c]?.[j] ?? [0, 0, 0];
    const picks: [number, number, number] = [0, 0, 0];
    for (let r = 0; r < reached && saved[r]; r++) picks[r] = saved[r]!;
    crew[c] = { job: j, picks };
  }
  return crew;
}

/** Ranks reached with no skill picked yet, for the Garage's badge. */
export function unpicked(save: SaveData): { colour: Colour; job: JobId; rank: number }[] {
  const out: { colour: Colour; job: JobId; rank: number }[] = [];
  const cs = save.crew;
  if (!cs) return out;
  for (const c of COLOURS) {
    const j = cs.job[c];
    if (!j) continue;
    const p = cs.picks[c]?.[j] ?? [0, 0, 0];
    for (let r = 1; r <= rankIn(cs, c, j); r++) if (!p[r - 1]) out.push({ colour: c, job: j, rank: r });
  }
  return out;
}
