import { IllegalInput, type Rules } from '../core';
import { nextInt, seedRng, type RngState } from '../rng';

/**
 * A stand-in ruleset for batch R0: one hero against one monster, so the replay
 * machinery has something real to run. Batch R1 replaces it with the morph meter
 * and colour mixing. Integer-only.
 */
export interface StubState {
  turn: number;
  heroHp: number;
  monsterHp: number;
  ratings: number;
  rng: RngState;
}

export type StubInput = { kind: 'strike' } | { kind: 'pose' };

export const stubRules: Rules<StubState, StubInput> = {
  id: 'stub',
  version: 1,
  init(seed) {
    return { turn: 0, heroHp: 30, monsterHp: 40, ratings: 0, rng: seedRng(seed) };
  },
  step(state, input) {
    if (state.heroHp <= 0 || state.monsterHp <= 0) throw new IllegalInput('the fight is over');
    let rng = state.rng;
    let { heroHp, monsterHp, ratings } = state;
    let roll: number;
    if (input.kind === 'strike') {
      [roll, rng] = nextInt(rng, 6);
      monsterHp -= 4 + roll;
      ratings += 1;
    } else if (input.kind === 'pose') {
      ratings += 5;
    } else {
      throw new IllegalInput(`unknown input ${JSON.stringify(input)}`);
    }
    if (monsterHp > 0) {
      [roll, rng] = nextInt(rng, 5);
      heroHp -= 2 + roll;
    }
    return { turn: state.turn + 1, heroHp, monsterHp: Math.max(monsterHp, 0), ratings, rng };
  },
  isOver(state) {
    return state.heroHp <= 0 || state.monsterHp <= 0;
  },
  score(state) {
    const won = state.monsterHp <= 0 && state.heroHp > 0;
    return won ? state.ratings * 10 + state.heroHp : 0;
  },
};
