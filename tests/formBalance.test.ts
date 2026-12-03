import { describe, expect, it } from 'vitest';
import { EPISODES, withAudience } from '../src/sim/episode';
import { FOAM_LOADOUT, FORMS } from '../src/sim/garage';
import { giantPlaytest, greedyGiant, styleGiant, type GiantBot, type GiantReport } from '../src/bots/giantBots';
import type { GiantDef } from '../src/sim/giant';

/**
 * R10.3's done-when: the form choice changes the giant fight. Every form is
 * played by the style and greedy bots on their own parts and by the style bot
 * on the foam prop, against the fight's default form. Never loosen one to get
 * green; retune the forms instead.
 */
const SEEDS = 300;
const formGiants: [string, number, GiantDef][] = ['cliffhanger', 'finale-part-one'].flatMap((id) =>
  [0, 3].map((level) => [id, level, withAudience(EPISODES[id]!, level).phases.find((p) => p.kind === 'giant')!.giant] as [string, number, GiantDef]),
);
const players: [string, GiantBot][] = [
  ['style', styleGiant],
  ['greedy', greedyGiant],
  ['style on the foam prop', { ...styleGiant, fit: (_d, rng) => [FOAM_LOADOUT, rng] }],
];
const play = (def: GiantDef, bot: GiantBot, form: number): GiantReport => giantPlaytest(def, { ...bot, form: () => form }, SEEDS);

describe.each(formGiants)('forms: %s at audience level %i', (_id, _level, def) => {
  it.each(def.forms!.slice(1).map((f) => [FORMS[f]!.name, f] as const))('%s changes the fight against the default form', (_name, f) => {
    const moved = players.some(([, bot]) => {
      const a = play(def, bot, def.forms![0]!);
      const b = play(def, bot, f);
      return Math.abs(a.winRate - b.winRate) >= 0.05 || Math.abs(a.standingRate - b.standingRate) >= 0.05 || Math.abs(a.score.median - b.score.median) >= 5;
    });
    expect(moved).toBe(true);
  });

  it("the bots' own forms keep the giant budgets: style wins at least 85 %, greedy at least 80 %", () => {
    expect(giantPlaytest(def, styleGiant, SEEDS).winRate).toBeGreaterThanOrEqual(0.85);
    expect(giantPlaytest(def, greedyGiant, SEEDS).winRate).toBeGreaterThanOrEqual(0.8);
  });
});
