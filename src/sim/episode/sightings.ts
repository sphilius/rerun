import { extras, tileAt, type Colour, type FightDef } from '../battle';
import { RETRIES } from './episodes';
import type { EpisodeDef } from './types';

/**
 * R11: the city map's districts, and the Greyling sightings in them: short
 * optional side fights between episodes. A sighting is a one-phase episode
 * (`ep-side-<district>-<n>`), so replays and share codes work as for any
 * episode. Its Greylings come from the season roster that no episode uses
 * (units 6 and up), so destroying them keeps them from coming home.
 */
export type DistrictId = 'backlot' | 'funland' | 'tower' | 'stage4' | 'arcade' | 'depot';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  /** One line for the map. */
  blurb: string;
  /** The episodes that happen here, if any. */
  episodes?: readonly string[];
  /** Where it sits on the map, in percent of its width and height. */
  at: readonly [number, number];
}

export const DISTRICTS: readonly DistrictDef[] = [
  { id: 'backlot', name: 'The Backlot', blurb: 'Where Spectrum Five! was shot, and where Solvent came back.', episodes: ['pilot'], at: [18, 64] },
  { id: 'funland', name: 'Funland', blurb: 'Party halls, a car wash, and Dolly every Saturday.', episodes: ['previously-on'], at: [40, 80] },
  { id: 'tower', name: 'Evermore Tower', blurb: "Royce Myers's glass tower, and its lobby.", episodes: ['cliffhanger'], at: [62, 30] },
  { id: 'stage4', name: 'Stage 4', blurb: 'The stage where it all went wrong in 2006.', episodes: ['finale-part-one', 'series-finale'], at: [82, 58] },
  { id: 'arcade', name: 'The Old Arcade', blurb: 'Shuttered since the year the show was cancelled.', at: [34, 26] },
  { id: 'depot', name: 'The Tram Depot', blurb: 'The last tram out of the studio district, 2006.', at: [12, 30] },
];

/** R18: a plain sighting (find them, fight them), an investigation (clues first, then the fight) or a rescue (people trapped on the board). */
export type SightingKind = 'sighting' | 'investigation' | 'rescue';

export interface SightingDef {
  id: string;
  kind: SightingKind;
  district: DistrictId;
  /** Opens once this episode has been won. */
  after: string;
  /** The ratings the style bot's median run earns: the end card grades against it (R11.3). */
  par: number;
  ep: EpisodeDef;
  /** R18.2, an investigation: the same fight caught at the hide (the Greylings' backs to the crew), played when the crew works out where they are. */
  ambush?: EpisodeDef;
}

/** R18.2: the id of an investigation's ambush fight. */
export const ambushId = (id: string): string => `${id}-ambush`;

/** R11: a sighting's round cap: a short scene, like a wave, with a round more for the squads. */
export const SIGHTING_ROUNDS = 5;
export const SIGHTING_HP = 12;

const CREW: Record<string, Colour[]> = {
  pilot: ['red', 'blue'],
  'previously-on': ['red', 'blue', 'yellow'],
  cliffhanger: ['red', 'blue', 'yellow', 'green'],
  'finale-part-one': ['red', 'blue', 'yellow', 'green', 'pink'],
  'series-finale': ['red', 'blue', 'yellow', 'green', 'pink'],
};

const SET_OF: Record<DistrictId, string> = { backlot: 'backlot', funland: 'garden', tower: 'lobby', stage4: 'stage4', arcade: 'lobby', depot: 'backlot' };

function sighting(district: DistrictId, n: number, after: string, units: readonly [number, number], par: number, more: { kind?: SightingKind; trapped?: readonly number[]; set?: string } = {}): SightingDef {
  const id = `side-${district}-${n}`;
  const kind = more.kind ?? 'sighting';
  const fight: FightDef = {
    id,
    heroes: CREW[after]!,
    monster: extras(SIGHTING_HP),
    maxRounds: SIGHTING_ROUNDS,
    audience: 0,
    parts: [],
    set: more.set ?? SET_OF[district],
    squads: units,
    ...(more.trapped ? { trapped: more.trapped } : {}),
  };
  const def: SightingDef = { id, kind, district, after, par, ep: { id, phases: [{ kind: 'battle', fight }], retries: RETRIES } };
  if (kind === 'investigation') {
    const aid = ambushId(id);
    def.ambush = { id: aid, phases: [{ kind: 'battle', fight: { ...fight, id: aid, ambush: true } }], retries: RETRIES };
  }
  return def;
}

/** Two sightings after each of the first three episodes and one after each part of the finale, in roster order. Units 0 to 5 belong to the episodes. */
export const SIGHTINGS: readonly SightingDef[] = [
  sighting('arcade', 1, 'pilot', [6, 7], 57),
  sighting('depot', 1, 'pilot', [8, 9], 61),
  sighting('funland', 1, 'previously-on', [10, 11], 33),
  sighting('tower', 1, 'previously-on', [12, 13], 25),
  sighting('arcade', 2, 'cliffhanger', [14, 15], 36),
  sighting('depot', 2, 'cliffhanger', [16, 17], 30),
  sighting('backlot', 1, 'series-finale', [18, 19], 25),
  sighting('stage4', 1, 'finale-part-one', [20, 21], 40),
  // R18.4: an investigation and two rescues.
  sighting('arcade', 3, 'previously-on', [22, 23], 25, { kind: 'investigation' }),
  sighting('funland', 2, 'cliffhanger', [24, 25], 56, { kind: 'rescue', trapped: [tileAt(0, 0), tileAt(5, 1), tileAt(2, 3)] }),
  sighting('depot', 3, 'finale-part-one', [26, 27], 45, { kind: 'rescue', trapped: [tileAt(1, 0), tileAt(5, 3), tileAt(3, 2)] }),
];

/**
 * A sighting by the id of an episode it plays. An investigation's ambush id
 * gives the same sighting with the ambush as its episode, so its run is
 * scored, replayed and shared like any other.
 */
export function sightingById(id: string): SightingDef | undefined {
  const plain = SIGHTINGS.find((s) => s.id === id);
  if (plain) return plain;
  const inv = SIGHTINGS.find((s) => s.ambush?.id === id);
  return inv && { ...inv, ep: inv.ambush! };
}

/** R18.2: every episode id a sighting can be played under (its own, and its ambush). */
export const sightingIds = (s: SightingDef): string[] => (s.ambush ? [s.id, s.ambush.id] : [s.id]);

/** The sightings open once `won` episodes have been won. */
export const openSightings = (won: (episode: string) => boolean): SightingDef[] => SIGHTINGS.filter((s) => won(s.after));
