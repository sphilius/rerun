import { FIGHTS, type BattleState, type FightDef } from '../../sim/battle';
import { episodeRules, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../../sim/episode';

/**
 * R15.2, the Pilot's "Tonight on Spectrum Five!" cold open: before the titles, a
 * few guided turns from later that night, Marco and Ingrid already suited up on
 * the backlot against Solvent. A strike lands, Ingrid plays to the cameras and
 * the ratings jump, then the two mix their colours into Violet Lance. It is a
 * taste of the fight, played on the real rules, and it is not part of the
 * episode: nothing is scored, saved or shared.
 */
export const COLD_OPEN_FIGHT: FightDef = { ...FIGHTS.pilot!, id: 'cold-open', arrivals: {} };

export const COLD_OPEN: EpisodeDef = { id: 'cold-open', phases: [{ kind: 'battle', fight: COLD_OPEN_FIGHT }], retries: 0 };

/** The seed whose rolls land the guided strike and the guided mix (tests/frontload.test.ts plays it). */
export const COLD_OPEN_SEED = 2;

/** Mid-board, where the camera sees it best: Solvent facing south, Marco in front of it and Ingrid at his shoulder, close enough for Violet Lance. */
export const COLD_OPEN_TILES = { monster: 14, red: 20, blue: 19 } as const;

/** The cold open's state: the fight's start with both heroes suited, in place and with meter to spend. */
export function coldOpenStart(): EpisodeState {
  const s = episodeRules(COLD_OPEN).init(COLD_OPEN_SEED);
  const b = s.battle!;
  for (const h of b.heroes) {
    h.morphed = true;
    h.tile = COLD_OPEN_TILES[h.colour as 'red' | 'blue'];
  }
  b.monster.tile = COLD_OPEN_TILES.monster;
  b.monster.facing = 2;
  b.monster.aims = [[COLD_OPEN_TILES.blue, COLD_OPEN_TILES.red, COLD_OPEN_TILES.red + 1]];
  b.meter = 60;
  return s;
}

/** The guided path: Marco strikes, Ingrid poses, then Marco mixes with Ingrid. */
export const COLD_OPEN_PATH: readonly EpisodeInput[] = [
  { hero: 0, act: 'strike' },
  { hero: 1, act: 'play' },
  { hero: 0, act: 'mix', partner: 1 },
];

export interface Coach {
  /** What the banner says. */
  text: string;
  /** The menu button to light up, by its label. */
  match: RegExp;
}

/** The banner and the lit button for where the cold open stands; null once the guided turns are done. */
export function coachFor(b: BattleState, picking: string | null): Coach | null {
  if (b.outcome !== 'ongoing') return null;
  const [red, blue] = b.heroes;
  if (!red || !blue) return null;
  if (b.round === 1 && !red.acted) return { text: 'Tonight on Spectrum Five! Marco and Ingrid against Solvent, live. Click Strike.', match: /^Strike/ };
  if (b.round === 1 && !blue.acted) return { text: 'Now play to the cameras: click Pose, and watch the ratings climb.', match: /^Pose/ };
  if (b.round === 2 && !red.acted) {
    return picking?.startsWith('Mix')
      ? { text: 'Red and blue make violet. Pick Violet Lance with Ingrid.', match: /^Violet Lance/ }
      : { text: 'Now mix your colours: click Mix..., then Ingrid.', match: /^Mix/ };
  }
  return null;
}

/** The cold open ends once the mix has played, or after a few turns whatever was picked. */
export function coldOpenOver(s: EpisodeState, turns: number): boolean {
  const b = s.battle;
  return !b || b.outcome !== 'ongoing' || b.mixesUsed.length > 0 || turns >= 4;
}

/** The line that hands over to the episode proper. */
export const COLD_OPEN_OUT = 'Rewind. This afternoon, before anyone believed the morphers still worked.';
