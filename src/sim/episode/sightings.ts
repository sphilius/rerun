import { extras, type Colour, type FightDef } from '../battle';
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
  /** The episode that happens here, if any. */
  episode?: string;
  /** Where it sits on the map, in percent of its width and height. */
  at: readonly [number, number];
}

export const DISTRICTS: readonly DistrictDef[] = [
  { id: 'backlot', name: 'The Backlot', blurb: 'Where Chroma Crew! was shot, and where Solvent came back.', episode: 'pilot', at: [18, 64] },
  { id: 'funland', name: 'Funland', blurb: 'Party halls, a car wash, and Dolly every Saturday.', episode: 'previously-on', at: [40, 80] },
  { id: 'tower', name: 'Evermore Tower', blurb: "Royce Myers's glass tower, and its lobby.", episode: 'cliffhanger', at: [62, 30] },
  { id: 'stage4', name: 'Stage 4', blurb: 'The stage where it all went wrong in 2006.', episode: 'series-finale', at: [82, 58] },
  { id: 'arcade', name: 'The Old Arcade', blurb: 'Shuttered since the year the show was cancelled.', at: [34, 26] },
  { id: 'depot', name: 'The Tram Depot', blurb: 'The last tram out of the studio district, 2006.', at: [12, 30] },
];

export interface SightingDef {
  id: string;
  district: DistrictId;
  /** Opens once this episode has been won. */
  after: string;
  /** What the crew hears. */
  line: string;
  ep: EpisodeDef;
}

/** R11: a sighting's round cap: a short scene, like a wave, with a round more for the squads. */
export const SIGHTING_ROUNDS = 5;
export const SIGHTING_HP = 12;

const CREW: Record<string, Colour[]> = {
  pilot: ['red', 'blue'],
  'previously-on': ['red', 'blue', 'yellow'],
  cliffhanger: ['red', 'blue', 'yellow', 'green'],
  'series-finale': ['red', 'blue', 'yellow', 'green', 'pink'],
};

const SET_OF: Record<DistrictId, string> = { backlot: 'backlot', funland: 'garden', tower: 'lobby', stage4: 'stage4', arcade: 'lobby', depot: 'backlot' };

function sighting(district: DistrictId, n: number, after: string, units: readonly [number, number], line: string): SightingDef {
  const id = `side-${district}-${n}`;
  const fight: FightDef = { id, heroes: CREW[after]!, monster: extras(SIGHTING_HP), maxRounds: SIGHTING_ROUNDS, audience: 0, parts: [], set: SET_OF[district], squads: units };
  return { id, district, after, line, ep: { id, phases: [{ kind: 'battle', fight }], retries: RETRIES } };
}

/** Two sightings a week, in roster order. Units 0 to 5 belong to the episodes. */
export const SIGHTINGS: readonly SightingDef[] = [
  sighting('arcade', 1, 'pilot', [6, 7], 'Grey figures in the old arcade, standing at machines that have been dark for twenty years.'),
  sighting('depot', 1, 'pilot', [8, 9], 'A tram full of grey passengers, waiting for a driver who never came.'),
  sighting('funland', 1, 'previously-on', [10, 11], 'Greylings in party hats at Funland, singing to nobody.'),
  sighting('tower', 1, 'previously-on', [12, 13], "Evermore's night guards report a crowd in the lobby. Nobody came through the doors."),
  sighting('arcade', 2, 'cliffhanger', [14, 15], 'The arcade lights are on. The high score table says 2006.'),
  sighting('depot', 2, 'cliffhanger', [16, 17], 'The grey tram is back, and this time it is moving.'),
  sighting('backlot', 1, 'series-finale', [18, 19], 'After the finale, a last few wander the backlot, looking for the way out.'),
  sighting('stage4', 1, 'series-finale', [20, 21], 'Stage 4 is dark. The bleachers are not empty.'),
];

export const sightingById = (id: string): SightingDef | undefined => SIGHTINGS.find((s) => s.id === id);

/** The sightings open once `won` episodes have been won. */
export const openSightings = (won: (episode: string) => boolean): SightingDef[] => SIGHTINGS.filter((s) => won(s.after));
