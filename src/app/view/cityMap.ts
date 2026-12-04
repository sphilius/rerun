import type { SaveData } from '../../save/save';
import { DISTRICTS, SIGHTINGS, type DistrictDef, type SightingDef } from '../../sim/episode';
import { SEASON, hasAired, type SeasonEpisode } from '../../story';
import { sightingRatings } from './garage';
import { sightingRecord } from './sightingRecord';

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
    return { def, key: state === 'unseen' ? null : ++key, state, best: rec?.bestScore ?? null, lost: rec?.lost?.length ?? 0 };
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
