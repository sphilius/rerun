import { describe, expect, it } from 'vitest';
import { OFF_BOARD as FIGHTS, battleRules, laughTrack, mixOf, suitOf, type BattleState, type FightDef } from '../src/sim/battle';
import { hashState } from '../src/sim/hash';
import { heroCards } from '../src/app/view/model';

/** R4.1: a hero can wear a suit of another colour (Inklash retunes them), and a mix is made from the two suits. */
const def: FightDef = { ...FIGHTS.trio!, monster: { ...laughTrack(500), hit: [1, 1] } };
const rules = battleRules(def);

function morphedTrio(): BattleState {
  const s = rules.init(3);
  for (const h of s.heroes) h.morphed = true;
  return s;
}

describe('suits (R4.1)', () => {
  it('a hero with no suit field wears their own colour', () => {
    const s = rules.init(1);
    expect(s.heroes.map(suitOf)).toEqual([0, 1, 2]);
    expect(s.heroes.every((h) => !('suit' in h))).toBe(true);
  });

  it('a mix follows the suits, not the people', () => {
    const s = morphedTrio();
    expect(mixOf(s, { hero: 0, act: 'mix', partner: 1 })!.id).toBe('violet');
    s.heroes[1]!.suit = 3; // Ingrid in Green
    expect(mixOf(s, { hero: 0, act: 'mix', partner: 1 })!.id).toBe('amber');
    const after = rules.step(s, { hero: 0, act: 'mix', partner: 1 });
    expect(after.events.find((e) => e.e === 'mix')).toMatchObject({ mix: 'amber', hero: 0, partner: 1 });
    expect(after.mixesUsed).toEqual(['amber']);
  });

  it('a suit field changes the state hash only when it is set', () => {
    const a = rules.init(5);
    const b = rules.init(5);
    expect(hashState(a)).toBe(hashState(b));
    b.heroes[0]!.suit = 4;
    expect(hashState(a)).not.toBe(hashState(b));
  });

  it('a hero running in takes a free suit when their own colour is being worn', () => {
    const late: FightDef = { ...def, heroes: ['red', 'blue', 'yellow', 'green'], arrivals: { green: 2 } };
    const r = battleRules(late);
    let s = r.init(2);
    s.heroes[0]!.suit = 3; // Marco already in Green
    for (const h of [0, 1, 2]) s = r.step(s, { hero: h, act: 'play' });
    const theo = s.heroes.find((h) => h.colour === 'green')!;
    expect(suitOf(theo)).toBe(0);
    expect(new Set(s.heroes.map(suitOf)).size).toBe(4);
  });

  it('the hero card names the suit when it is not the hero\'s own', () => {
    const s = morphedTrio();
    s.heroes[2]!.suit = 4;
    const card = heroCards(def, s)[2]!;
    expect(card.colourName).toBe('Yellow');
    expect(card.suitName).toBe('Pink');
  });
});
