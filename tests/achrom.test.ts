import { describe, expect, it } from 'vitest';
import { greedyBot, playtest, randomBot, styleBot } from '../src/bots/bots';
import { ACHROM, BOSSES, BOSS_ROUNDS, battleRules, legalInputs, maskDamage, type BattleState } from '../src/sim/battle';
import { EPISODES } from '../src/sim/episode';
import { SCRIPTS } from '../src/story';
import { battleCues, gimmickLine } from '../src/app/view/model';

/** R8.11: Lord Achrom, the finale's last fight, before the choice. */
const achrom = BOSSES.achrom!;
const rules = battleRules(achrom);

describe('Lord Achrom (R8.11)', () => {
  it('comes after the Greylings and before the choice in the finale\'s second part (R12)', () => {
    const ep = EPISODES['series-finale']!;
    expect(ep.phases.map((p) => (p.kind === 'battle' ? p.fight.id : 'giant'))).toEqual(['mast-wave', 'achrom']);
    const order = SCRIPTS['series-finale']!.order;
    const fight = order.findIndex((s) => 'phase' in s && s.phase === 1);
    const choice = order.findIndex((s) => 'choice' in s);
    expect(fight).toBeGreaterThan(order.findIndex((s) => 'scene' in s && s.scene === 'on-air'));
    expect(choice).toBeGreaterThan(fight);
    expect(order[fight + 1]).toEqual({ scene: 'ultimatum' });
  });

  it('takes half from the front behind his mask, and all of it from the side or behind', () => {
    expect(maskDamage(achrom, 9, 'front')).toBe(9 >> ACHROM.frontShift);
    expect(maskDamage(achrom, 9, 'side')).toBe(9);
    expect(maskDamage(achrom, 9, 'back')).toBe(9);
    expect(maskDamage({ ...achrom, monster: { ...achrom.monster, gimmick: 'rerun' } }, 9, 'front')).toBe(9);
  });

  /** Plays to the end of round 3 with everyone suited; with `guard` everyone braces in that round. */
  function toDrain(guard: boolean): BattleState {
    let s = rules.init(5);
    s.heroes.forEach((h) => (h.morphed = true));
    while (s.round < ACHROM.every && s.outcome === 'ongoing') s = rules.step(s, legalInputs(s).find((i) => i.act === 'play')!);
    while (s.round === ACHROM.every && s.outcome === 'ongoing') {
      const legal = legalInputs(s);
      s = rules.step(s, (guard && legal.find((i) => i.act === 'guard')) || legal.find((i) => i.act === 'play')!);
    }
    return s;
  }

  it('drains the suit of the suited hero nearest him every third round, unless they braced', () => {
    const drained = toDrain(false);
    const ev = drained.events.find((e) => e.e === 'drain');
    expect(ev).toMatchObject({ held: false });
    const who = drained.heroes.find((h) => h.colour === ['red', 'blue', 'yellow', 'green', 'pink'][(ev as { hero: number }).hero])!;
    expect(who.morphed).toBe(false);
    expect(battleCues(drained.events)).toContainEqual({ kind: 'drain', hero: (ev as { hero: number }).hero });
    const held = toDrain(true);
    expect(held.events.find((e) => e.e === 'drain')).toMatchObject({ held: true });
  });

  it('warns of the drain on the HUD', () => {
    expect(gimmickLine(achrom, rules.init(1))).toMatch(/drains the nearest suit in 3 rounds/);
  });

  it('is a short duel: style wins in 4 to 6 rounds, in 2 to 3.5 minutes at the measured pace, and scores 1.5 times safe play', () => {
    const style = playtest(achrom, styleBot, 200);
    const greedy = playtest(achrom, greedyBot, 200);
    const random = playtest(achrom, randomBot, 100);
    expect(style.winRate).toBeGreaterThanOrEqual(0.85);
    // R40 (owner, 8 Dec): safe "step out of red and hit" play wins 50 to 70 % of the season's fights.
    expect(greedy.winRate).toBeGreaterThanOrEqual(0.5);
    expect(greedy.winRate).toBeLessThanOrEqual(0.7);
    expect(random.winRate).toBeLessThanOrEqual(0.1);
    expect(style.score.median).toBeGreaterThanOrEqual(1.5 * greedy.score.median);
    expect(style.rounds.median).toBeGreaterThanOrEqual(4);
    expect(style.rounds.median).toBeLessThanOrEqual(BOSS_ROUNDS);
    expect(style.winMinutes.median).toBeGreaterThanOrEqual(2);
    expect(style.winMinutes.median).toBeLessThanOrEqual(3.5);
  });
});
