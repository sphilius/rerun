import { AUDIENCE_HIT, AUDIENCE_HP_PCT, AUDIENCE_MAX, type FightDef } from '../battle';
import type { GiantDef } from '../giant';
import type { EpisodeDef, PhaseDef } from './types';

/**
 * The ratings-feed dial (R4.4): the episode-3 reveal that the monsters feed on
 * being watched. Last week's ratings against last week's par set this week's
 * audience, 0 to 3. Each level makes the episode's monster tougher (in the fight
 * it also hits harder; the warm-up wave of Greylings is left alone), and a showy
 * final blow pay more. The level is built into the episode before it starts and
 * named in its rules id, so the simulation stays pure and a share code replays
 * the same monsters.
 */
export const AUDIENCE_NAMES = ['Cable access', 'A normal night', 'Must-see TV', 'Record ratings'] as const;

/** An episode before it with no won run counts as a normal night. */
export const DEFAULT_AUDIENCE = 1;

/** Last week's ratings against its par: under 60 % is level 0, under 90 % level 1, under 120 % level 2, else 3. */
export function audienceLevel(lastRatings: number | null | undefined, par: number): number {
  if (lastRatings === null || lastRatings === undefined) return DEFAULT_AUDIENCE;
  const pct = Math.floor((lastRatings * 100) / Math.max(1, par));
  return pct < 60 ? 0 : pct < 90 ? 1 : pct < 120 ? 2 : AUDIENCE_MAX;
}

const tougher = (hp: number, level: number): number => hp + Math.floor((hp * AUDIENCE_HP_PCT * level) / 100);
const harder = (hit: readonly [number, number], level: number): [number, number] => [hit[0] + AUDIENCE_HIT * level, hit[1] + AUDIENCE_HIT * level];

/** The episode built for an audience. Level 0, or an episode without the dial, is the episode as written. */
export function withAudience(ep: EpisodeDef, level: number): EpisodeDef {
  const a = Math.max(0, Math.min(AUDIENCE_MAX, Math.floor(level)));
  if (!ep.dial || a === 0) return ep;
  const phase = (p: PhaseDef): PhaseDef => {
    if (p.kind === 'battle') {
      // The Greylings are the crowd, not the monster: a warm-up wave is played as written.
      if (p.fight.monster.id === 'extras') return p;
      const fight: FightDef = { ...p.fight, audience: a, monster: { ...p.fight.monster, hp: tougher(p.fight.monster.hp, a), hit: harder(p.fight.monster.hit, a) } };
      return { kind: 'battle', fight };
    }
    const giant: GiantDef = { ...p.giant, audience: a, monster: { ...p.giant.monster, hp: tougher(p.giant.monster.hp, a) } };
    return { kind: 'giant', giant };
  };
  return { ...ep, audience: a, phases: ep.phases.map(phase) };
}

/** The audience level a rules id names (`ep-cliffhanger-a2` is 2, `ep-series-finale-a3-rab` is 3), or 0. */
export function audienceOfRulesId(rulesId: string): number {
  const m = /-a([0-9])(?:-r[a-j]*)?(?:-c[0-9a-q]{10})?(?:-x[0-9])?(?:-n)?$/.exec(rulesId);
  return m ? Number(m[1]) : 0;
}
