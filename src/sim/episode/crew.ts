import { crewCode, crewOfCode, type Crew } from '../battle';
import type { EpisodeDef, PhaseDef } from './types';

/**
 * R42: the crew's jobs and rank skills (src/sim/battle/jobs.ts), built into
 * every fight of the episode before it starts, like the dial's audience, and
 * named in the rules id (`-c` and two characters a hero), so a share code
 * replays the same crew anywhere. An empty crew is the episode as written.
 */
export function withCrew(ep: EpisodeDef, crew: Crew | undefined): EpisodeDef {
  if (!crewCode(crew)) return ep;
  const phase = (p: PhaseDef): PhaseDef => (p.kind === 'battle' ? { kind: 'battle', fight: { ...p.fight, crew } } : p);
  return { ...ep, crew, phases: ep.phases.map(phase) };
}

/** The crew a rules id names: undefined when it names none, null when its code is not a crew. */
export function crewOfRulesId(rulesId: string): Crew | undefined | null {
  const m = /-c([0-9a-q]{10})(?:-x[0-9])?(?:-n)?$/.exec(rulesId);
  return m ? crewOfCode(m[1]!) : undefined;
}
