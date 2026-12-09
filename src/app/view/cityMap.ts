import type { SaveData } from '../../save/save';
import { DISTRICTS, SIGHTINGS, type DistrictDef, type DistrictId, type SightingDef } from '../../sim/episode';
import { SEASON, hasAired, type SeasonEpisode } from '../../story';
import { sightingRatings } from './garage';
import { sightingRecord } from './sightingRecord';
import { isSlipping } from './renewal';

/**
 * What the City map (R11.3) shows, from the season and the save: each district
 * with its episode pin and its Greyling sightings. Pure, so it is tested
 * without a browser; cityMap.ts only draws it.
 */
export type SightingState = 'open' | 'cleared' | 'unseen';

export interface SightingPin {
  def: SightingDef;
  /** The number key that plays it, counted over the open and cleared ones in map order. */
  key: number | null;
  state: SightingState;
  best: number | null;
  /** How many of its Greylings were destroyed in its last won run. */
  lost: number;
  /** R44: open while a later episode is already won, so it costs Renewal. */
  slipping: boolean;
}

export interface DistrictView {
  def: DistrictDef;
  episodes: { ep: SeasonEpisode; aired: boolean; best: number | null }[];
  sightings: SightingPin[];
}

export interface CityModel {
  districts: DistrictView[];
  /** Sightings won, and how many are sighted so far. */
  cleared: number;
  sighted: number;
  /** What the sightings have put in the Garage budget. */
  ratings: number;
  /** The first open sighting not yet won, for the map's main button. */
  next: SightingDef | null;
}

export function cityModel(save: SaveData): CityModel {
  const won = (id: string) => (save.episodes[id]?.bestScore ?? null) !== null;
  let key = 0;
  const pins = SIGHTINGS.map((def): SightingPin => {
    const rec = sightingRecord(save, def);
    const state: SightingState = !won(def.after) ? 'unseen' : rec ? 'cleared' : 'open';
    return { def, key: state === 'unseen' ? null : ++key, state, best: rec?.bestScore ?? null, lost: rec?.lost?.length ?? 0, slipping: state === 'open' && isSlipping(save, def) };
  });
  const districts = DISTRICTS.map((def): DistrictView => {
    return {
      def,
      episodes: SEASON.filter((e) => def.episodes?.includes(e.id)).map((ep) => ({ ep, aired: hasAired(ep.id), best: save.episodes[ep.id]?.bestScore ?? null })),
      sightings: pins.filter((p) => p.def.district === def.id),
    };
  });
  return {
    districts,
    cleared: pins.filter((p) => p.state === 'cleared').length,
    sighted: pins.filter((p) => p.state !== 'unseen').length,
    ratings: sightingRatings(save),
    next: pins.find((p) => p.state === 'open')?.def ?? null,
  };
}

/** A sighting's pin by its number key. */
export const pinByKey = (model: CityModel, key: number): SightingPin | undefined =>
  model.districts.flatMap((d) => d.sightings).find((p) => p.key === key);

/**
 * R20.1: the city's roads between districts (both ways), and the tram line.
 * The crew's van drives these from the district it was last in to the one
 * picked. Positions come from DISTRICTS[].at.
 */
export const ROADS: readonly (readonly [DistrictId, DistrictId])[] = [
  ['depot', 'arcade'],
  ['depot', 'backlot'],
  ['arcade', 'tower'],
  ['arcade', 'backlot'],
  ['backlot', 'funland'],
  ['funland', 'stage4'],
  ['tower', 'stage4'],
];
export const TRAM: readonly DistrictId[] = ['depot', 'arcade', 'tower', 'stage4'];

/** The districts the van passes through from `from` to `to`, both ends included (fewest roads). */
export function routeBetween(from: DistrictId, to: DistrictId): DistrictId[] {
  const prev = new Map<DistrictId, DistrictId | null>([[from, null]]);
  const queue: DistrictId[] = [from];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === to) break;
    for (const [a, b] of ROADS) {
      const next = a === at ? b : b === at ? a : null;
      if (next && !prev.has(next)) {
        prev.set(next, at);
        queue.push(next);
      }
    }
  }
  if (!prev.has(to)) return [from];
  const path: DistrictId[] = [];
  for (let at: DistrictId | null = to; at; at = prev.get(at) ?? null) path.unshift(at);
  return path;
}

/** A district is in fog until an episode there has aired or a sighting there has come in. */
export const fogged = (d: DistrictView): boolean => !d.episodes.some((e) => e.aired) && d.sightings.every((p) => p.state === 'unseen');

/** The week the season is in: one more than the episodes won. */
export const weekOf = (save: SaveData): number => SEASON.filter((e) => (save.episodes[e.id]?.bestScore ?? null) !== null).length + 1;
