import type { EpisodeRecord, SaveData } from '../../save/save';
import { sightingIds, type SightingDef } from '../../sim/episode';

/**
 * R18.2: a sighting's record in the save. An investigation can be won as its
 * plain fight or as the ambush, under two episode ids; the better run stands
 * for the sighting (its best score, and who was lost in it).
 */
export function sightingRecord(save: SaveData, def: SightingDef): EpisodeRecord | undefined {
  return sightingIds(def)
    .map((id) => save.episodes[id])
    .filter((r): r is EpisodeRecord => r !== undefined)
    .reduce<EpisodeRecord | undefined>((a, r) => (!a || r.bestScore > a.bestScore ? r : a), undefined);
}
