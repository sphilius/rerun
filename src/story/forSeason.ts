import type { Scene } from './types';

/**
 * R50: what the season so far means for a scene. Royce's notes (episodes 2 to
 * 5) ask the crew to finish Greylings on camera; from episode 6 some lines
 * change with how many the player kept. The finale's count of who comes home
 * is filled into its captions.
 */
export interface SeasonFacts {
  /** Royce's notes kept: episodes won with as many finished as the note asked. */
  notesKept: number;
  /** Of the 213, how many come home (seasonSummary). */
  comingHome: number;
}

/** Most of the four notes kept: from this many on, the `kept` lines play, else the `ignored` ones. */
export const NOTES_KEPT_MANY = 2;

/** The scene as this season plays it: only the notes lines that fit, and {home} filled in. */
export function forSeason(scene: Scene, facts: SeasonFacts): Scene {
  const kept = facts.notesKept >= NOTES_KEPT_MANY;
  const lines = scene.lines
    .filter((l) => !l.notes || (l.notes === 'kept') === kept)
    .map((l) => (l.text.includes('{home}') ? { ...l, text: l.text.split('{home}').join(String(facts.comingHome)) } : l));
  return { ...scene, lines };
}
