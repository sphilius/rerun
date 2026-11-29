import { describe, expect, it } from 'vitest';
import { describeEvent, describeInput } from '../src/app/battleText';
import { BOTS, runBot } from '../src/bots/bots';
import { FIGHTS, battleRules, legalInputs, type BattleState } from '../src/sim/battle';

describe('debug screen text', () => {
  it('describes every event and every input the bots meet, in words with no em-dash or "undefined"', () => {
    const seen = new Set<string>();
    for (const fight of Object.values(FIGHTS)) {
      const rules = battleRules(fight);
      for (const bot of BOTS) {
        for (let seed = 1; seed <= 10; seed++) {
          let s: BattleState = rules.init(seed);
          for (const input of runBot(fight, bot, seed).inputs) {
            for (const i of legalInputs(s)) {
              const text = describeInput(s, i);
              expect(text).not.toMatch(/undefined|NaN|—/);
            }
            s = rules.step(s, input);
            for (const e of s.events) {
              const text = describeEvent(e);
              expect(text).not.toMatch(/undefined|NaN|—/);
              seen.add(e.e);
            }
          }
        }
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(15);
  });
});
