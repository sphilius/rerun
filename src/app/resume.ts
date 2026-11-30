import { runReplay } from '../sim/core';
import { EPISODE_VERSION, audienceOfRulesId, episodeFromRulesId, episodeRules, withAudience, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import type { InProgress } from '../save/save';
import { episodeCodec } from '../save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../save/shareCode';
import type { EpisodeScript } from '../story';

/** Where an episode starts: a fresh seed at the first step, or a saved run part way through. */
export interface EpisodeStart {
  seed: number;
  inputs: EpisodeInput[];
  step: number;
  state: EpisodeState;
  resumed: boolean;
}

/** The episode a saved run was built for: the same audience level (R4.4) and reel (R6) its code names. */
export function episodeForSaved(base: EpisodeDef, ip: InProgress): EpisodeDef {
  try {
    const rules = decodeShareCode(ip.code, episodeCodec).rules;
    const ep = episodeFromRulesId(rules);
    // An episode outside the season (a test's) still takes the audience its id names, as in R4.
    return ep && ep.id === base.id ? ep : withAudience(base, audienceOfRulesId(rules));
  } catch {
    return base;
  }
}

export function freshStart(ep: EpisodeDef, seed: number): EpisodeStart {
  return { seed, inputs: [], step: 0, state: episodeRules(ep).init(seed), resumed: false };
}

/**
 * Picks up a saved episode by replaying its inputs from its seed: the sim is
 * deterministic, so this lands on exactly the state it was left in. Returns
 * null for a save that is for another episode, an old version, a step the
 * script does not have, or inputs the rules refuse.
 */
export function resumeFrom(ep: EpisodeDef, script: EpisodeScript, ip: InProgress): EpisodeStart | null {
  if (ip.episode !== ep.id || ip.step >= script.order.length) return null;
  try {
    const rules = episodeRules(ep);
    const replay = decodeShareCode(ip.code, episodeCodec);
    if (replay.version !== EPISODE_VERSION) return null;
    const run = runReplay(rules, replay);
    if (run.over) return null;
    return { seed: replay.seed, inputs: replay.inputs, step: ip.step, state: run.state, resumed: true };
  } catch {
    return null;
  }
}

export function progressOf(ep: EpisodeDef, seed: number, inputs: readonly EpisodeInput[], step: number): InProgress {
  return { episode: ep.id, code: encodeShareCode({ rules: episodeRules(ep).id, version: EPISODE_VERSION, seed, inputs: [...inputs] }, episodeCodec), step };
}
