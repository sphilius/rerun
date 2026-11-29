import { describe, expect, it } from 'vitest';
import { BOTS, runBot, spread } from '../src/bots/bots';
import { runReplay } from '../src/sim/core';
import { FIGHTS, battleRules } from '../src/sim/battle';

describe('bots', () => {
  it('play only legal inputs and always finish a fight', () => {
    for (const fight of Object.values(FIGHTS)) {
      for (const bot of BOTS) {
        for (let seed = 1; seed <= 15; seed++) {
          const run = runBot(fight, bot, seed);
          const rules = battleRules(fight);
          const r = runReplay(rules, { rules: rules.id, version: rules.version, seed, inputs: run.inputs });
          expect(r.over).toBe(true);
          expect(r.score).toBe(run.score);
        }
      }
    }
  });

  it('reproduce exactly from a seed', () => {
    for (const bot of BOTS) expect(runBot(FIGHTS.full!, bot, 42)).toEqual(runBot(FIGHTS.full!, bot, 42));
  });

  it('summarise a spread', () => {
    expect(spread([5, 1, 3, 2, 4])).toEqual({ min: 1, p25: 2, median: 3, p75: 4, max: 5, mean: 3 });
    expect(spread([]).median).toBe(0);
  });
});
