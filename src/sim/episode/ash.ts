import { ASH } from '../battle';
import type { EpisodeDef, PhaseDef } from './types';

/**
 * R50, Achrom's ash soldiers (owner's season, 12 Dec): every Greyling the crew
 * finished on camera is ash Achrom keeps, and in episodes 7 and 8 he sends some
 * of it back. Like the dial's audience, the count is built into the episode
 * before it starts and named in the rules id (`-x` and a digit, after any crew
 * code), so a share code replays the same board on anyone's machine.
 */
export const ASH_EPISODES: readonly string[] = ['master-tape', 'series-finale'];

/** Whether an episode takes ash soldiers. */
export const takesAsh = (ep: EpisodeDef): boolean => ASH_EPISODES.includes(ep.id);

/** How many ash soldiers stand up for this many finished Greylings: one for each, up to ASH.max. */
export const ashFor = (finished: number): number => Math.max(0, Math.min(ASH.max, Math.floor(finished)));

/** The ash count a rules id names: 0 when it names none. */
export function ashOfRulesId(rulesId: string): number {
  const m = /-x([0-9])$/.exec(rulesId);
  return m ? Number(m[1]) : 0;
}

/** The rules id with the ash count taken off its end, so the other suffixes read as before. */
export const withoutAsh = (rulesId: string): string => rulesId.replace(/-x[0-9]$/, '');

/** The episode with its ash soldiers on the board of its first fight with Greylings. An episode that takes none, or a count of 0, is returned as it is. */
export function withAsh(ep: EpisodeDef, count: number): EpisodeDef {
  const n = ashFor(count);
  if (!n || !takesAsh(ep)) return ep;
  let placed = false;
  const phase = (p: PhaseDef): PhaseDef => {
    if (placed || p.kind !== 'battle' || !p.fight.squads?.length) return p;
    placed = true;
    return { kind: 'battle', fight: { ...p.fight, ash: n } };
  };
  return { ...ep, ash: n, phases: ep.phases.map(phase) };
}
