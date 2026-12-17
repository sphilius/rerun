import { MIXES, RERUN, type MixId } from '../battle';
import type { EpisodeDef, PhaseDef } from './types';

/**
 * Loopwyrm's reel (R6): the mixes it has seen you use, built into the episode
 * before it starts, like the dial's audience, and named in the rules id
 * (`-r` and one letter per mix, a to j in the order of MIXES), so a share code
 * replays the same monster on anyone's machine.
 */
export const REEL_LETTERS = 'abcdefghij';

/** Whether an episode has Loopwyrm in it, and so takes a reel. */
export const takesReel = (ep: EpisodeDef): boolean => ep.phases.some((p) => p.kind === 'battle' && p.fight.monster.gimmick === 'rerun');

/** A reel as the sim takes it: known mixes only, each once, at most RERUN.reelMax, in the order given. */
export function cleanReel(reel: readonly string[]): MixId[] {
  const out: MixId[] = [];
  for (const id of reel) {
    if (out.length >= RERUN.reelMax) break;
    if (MIXES.some((m) => m.id === id) && !out.includes(id as MixId)) out.push(id as MixId);
  }
  return out;
}

export const reelCode = (reel: readonly MixId[]): string => reel.map((id) => REEL_LETTERS[MIXES.findIndex((m) => m.id === id)]).join('');

/** The reel a rules id names, or null when it names none. */
export function reelOfRulesId(rulesId: string): MixId[] | null {
  const m = /-r([a-j]*)(?:-c[0-9a-q]{10})?(?:-x[0-9])?(?:-n)?$/.exec(rulesId);
  if (!m) return null;
  return cleanReel([...m[1]!].map((ch) => MIXES[REEL_LETTERS.indexOf(ch)]!.id));
}

/** The episode with Loopwyrm built on this reel. An episode without Loopwyrm is returned as it is. */
export function withReel(ep: EpisodeDef, reel: readonly string[]): EpisodeDef {
  if (!takesReel(ep)) return ep;
  const clean = cleanReel(reel);
  const phase = (p: PhaseDef): PhaseDef => (p.kind === 'battle' && p.fight.monster.gimmick === 'rerun' ? { kind: 'battle', fight: { ...p.fight, reel: clean } } : p);
  return { ...ep, reel: clean, phases: ep.phases.map(phase) };
}
