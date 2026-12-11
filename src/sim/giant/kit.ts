import type { GiantDef, GiantKit } from './types';

/** The gauge's band edges, as the ratings gauge draws them: under 60 % of par is losing viewers, then steady, trending, must-see. */
const BAND_EDGES = [60, 90, 120] as const;

/**
 * R59, the move economy from the episode so far: the ground fights' ratings against the giant's par set the
 * earned cards, colour mixes start the meter, downed heroes cost robot HP, kept cameras give a close-up and
 * spared Greylings a crowd lift. Pure and from the report card alone, so a replay rebuilds the same kit.
 */
export function kitFromReport(def: GiantDef, r: { ratings: number; mixesFound: readonly string[]; heroesDowned: number; camerasLost?: number; greylings?: { lost: readonly number[] } }): GiantKit {
  const pct = def.groundPar ? Math.floor((r.ratings * 100) / def.groundPar) : 100;
  const grade = (pct < BAND_EDGES[0] ? 0 : pct < BAND_EDGES[1] ? 1 : pct < BAND_EDGES[2] ? 2 : 3) as GiantKit['grade'];
  const mixes = r.mixesFound.length;
  return {
    grade,
    meter: Math.min(100, (mixes >= 4 ? 40 : mixes >= 2 ? 20 : 0) + (grade === 3 ? 20 : 0)),
    hpPct: Math.max(80, 100 - 10 * r.heroesDowned),
    closeups: (r.camerasLost ?? 0) === 0 ? 1 : 0,
    lifts: (r.greylings?.lost.length ?? 0) === 0 ? 1 : 0,
  };
}
