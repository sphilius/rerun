import { withAudience, audienceOfRulesId } from './audience';
import { EPISODES } from './episodes';
import { sightingById } from './sightings';
import { reelOfRulesId, takesReel, withReel } from './reel';
import { crewOfRulesId, withCrew } from './crew';
import { ashOfRulesId, takesAsh, withAsh, withoutAsh } from './ash';
import { episodeRulesId } from './rules';
import { friendlyFireOfRulesId, withFriendlyFire, withoutFriendlyFire } from './friendlyFire';
import type { EpisodeDef } from './types';

/**
 * Any episode from the rules id a share code carries (R6): the episode, built
 * for the audience and the reel the id names. Resume, the Director's Room and
 * a server check all build the episode this one way, so they agree. Returns
 * null for an id this build cannot make exactly (an unknown episode, a level or
 * reel it does not take), so a code never replays against the wrong monster.
 */
export function episodeFromRulesId(fullId: string): EpisodeDef | null {
  // R50: the ash count rides last; the rest of the id reads as it always has.
  // R62: the friendly-fire mark rides after it.
  const ff = friendlyFireOfRulesId(fullId);
  const ash = ashOfRulesId(withoutFriendlyFire(fullId));
  const rulesId = withoutAsh(withoutFriendlyFire(fullId));
  const m = /^ep-([a-z0-9-]+?)(?:-a[0-9])?(?:-r[a-j]*)?(?:-c[0-9a-q]{10})?$/.exec(rulesId);
  if (!m) return null;
  const base = EPISODES[m[1]!] ?? sightingById(m[1]!)?.ep;
  if (!base) return null;
  let ep = withAudience(base, audienceOfRulesId(rulesId));
  const reel = reelOfRulesId(rulesId);
  if (reel !== null) {
    if (!takesReel(base)) return null;
    ep = withReel(ep, reel);
  }
  const crew = crewOfRulesId(rulesId);
  if (crew === null) return null;
  if (crew) ep = withCrew(ep, crew);
  if (ash && !takesAsh(base)) return null;
  ep = withFriendlyFire(withAsh(ep, ash), ff);
  return episodeRulesId(ep) === fullId ? ep : null;
}
