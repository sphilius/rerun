import { describe, expect, it } from 'vitest';
import {
  COLOURS,
  OFF_BOARD as FIGHTS,
  MIX,
  MIXES,
  RATINGS,
  battleRules,
  finaleReady,
  laughTrack,
  legalInputs,
  mixFor,
  type BattleState,
  type FightDef,
  type MixId,
  colourIndex,
  readyHeroes,
  type BattleAction,
  type BattleInput,
} from '../src/sim/battle';

/** Acts with the first ready hero in colour order, the way the R1.1 tests were written before you could pick the order. */
const first =
  (rules: { step(s: BattleState, i: BattleInput): BattleState }) =>
  (s: BattleState, a: BattleAction): BattleState =>
    rules.step(s, { hero: colourIndex(readyHeroes(s)[0]!), ...a } as BattleInput);

const fullDef = (over: Partial<FightDef> = {}): FightDef => ({
  ...FIGHTS.full!,
  monster: { ...laughTrack(500), hit: [6, 6] },
  ...over,
});
const rules = battleRules(fullDef());

/** A full-team state with everyone morphed and colour `a` up next. */
function ready(a: number, seed = 1): BattleState {
  const s = rules.init(seed);
  s.heroes.forEach((h, i) => {
    h.morphed = true;
    h.acted = i < a;
  });
  return s;
}
const mixAt = (a: number, b: number, s = ready(a)) => first(rules)(s, { act: 'mix', partner: b });
const pairOf = (id: MixId) => MIXES.find((m) => m.id === id)!.pair;
const useMix = (id: MixId, s?: BattleState) => mixAt(pairOf(id)[0], pairOf(id)[1], s ?? ready(pairOf(id)[0]));

describe('colour mixing', () => {
  it('has exactly one mix for each of the ten pairs', () => {
    expect(MIXES).toHaveLength(10);
    const pairs = new Set(MIXES.map((m) => m.pair.join('+')));
    expect(pairs.size).toBe(10);
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) expect(mixFor(b, a)).toBe(mixFor(a, b));
    expect(() => mixFor(2, 2)).toThrow(RangeError);
  });

  it('offers only the colours of morphed heroes who have not acted yet', () => {
    const s = rules.init(1);
    s.heroes[0]!.morphed = true;
    expect(legalInputs(s).some((i) => i.act === 'mix')).toBe(false);
    s.heroes[3]!.morphed = true;
    expect(legalInputs(s).filter((i) => i.act === 'mix')).toEqual([
      { hero: 0, act: 'mix', partner: 3 },
      { hero: 3, act: 'mix', partner: 0 },
    ]);
    s.heroes[3]!.acted = true;
    expect(legalInputs(s).some((i) => i.act === 'mix')).toBe(false);
    const unmorphedLead = rules.init(1);
    unmorphedLead.heroes[1]!.morphed = true;
    expect(legalInputs(unmorphedLead).some((i) => i.act === 'mix')).toBe(false);
  });

  it('spends both heroes turns', () => {
    const s = mixAt(0, 3);
    expect(s.heroes[0]!.acted).toBe(true);
    expect(s.heroes[3]!.acted).toBe(true);
    expect(s.heroes[1]!.acted).toBe(false);
  });

  it('Violet Lance is the heaviest single hit', () => {
    const s = useMix('violet');
    expect(500 - s.monster.hp).toBeGreaterThanOrEqual(MIX.violetHit[0]);
    expect(500 - s.monster.hp).toBeLessThanOrEqual(MIX.violetHit[1]);
    expect(MIX.violetHit[0]).toBeGreaterThan(Math.max(MIX.sunburstHit[1], MIX.amberHit[1]));
  });

  it('Sunburst burns at the end of each of the next rounds', () => {
    let s = useMix('sunburst');
    expect(s.monster.burn).toBe(MIX.sunburstRounds);
    while (s.round === 1) s = first(rules)(s, { act: 'distract' });
    expect(s.events).toContainEqual({ e: 'burn', dmg: MIX.sunburstBurn });
    expect(s.monster.burn).toBe(MIX.sunburstRounds - 1);
  });

  it('Amber Quake makes the monster skip its next attack', () => {
    let s = useMix('amber');
    while (s.round === 1) s = first(rules)(s, { act: 'play' });
    expect(s.events).toContainEqual({ e: 'stunned' });
    expect(s.events.some((e) => e.e === 'monster-hit')).toBe(false);
  });

  it('Ruby Rush grows with every different mix used', () => {
    const fresh = useMix('ruby');
    const s = ready(0);
    s.mixesUsed = ['violet', 'teal', 'lime'];
    const grown = useMix('ruby', s);
    expect(500 - fresh.monster.hp).toBe(MIX.rubyBase + MIX.rubyPerMix);
    expect(500 - grown.monster.hp).toBe(MIX.rubyBase + MIX.rubyPerMix * 4);
  });

  it('Seafoam Shield halves the next two attacks', () => {
    let s = useMix('seafoam');
    expect(s.monster.shield).toBe(MIX.seafoamHits);
    while (s.round === 1) s = first(rules)(s, { act: 'play' });
    expect(s.events).toContainEqual({ e: 'shielded', dmg: 1 });
    expect(s.monster.shield).toBe(1);
  });

  it('Teal Tide heals every standing hero', () => {
    const s = ready(1);
    s.heroes.forEach((h) => (h.hp = 10));
    const after = useMix('teal', s);
    expect(after.heroes.every((h) => h.hp === 10 + MIX.tealHeal)).toBe(true);
  });

  it('Lilac Lock doubles the next hit on the monster, once', () => {
    let s = useMix('lilac');
    expect(s.monster.exposed).toBe(true);
    const before = s.monster.hp;
    s = first(rules)(s, { act: 'strike' });
    const hit = s.events.find((e) => e.e === 'strike');
    expect(hit?.e === 'strike' && hit.dmg % 2).toBe(0);
    expect(before - s.monster.hp).toBe(hit?.e === 'strike' ? hit.dmg : -1);
    expect(s.monster.exposed).toBe(false);
  });

  it('Lime Spark refills the morph meter', () => {
    const s = ready(2);
    s.meter = 10;
    expect(useMix('lime', s).meter).toBe(10 + MIX.limeMeter);
  });

  it('Coral Confetti pays a ratings burst and heals the team a little', () => {
    const s = ready(2);
    s.heroes.forEach((h) => (h.hp = 20));
    const after = useMix('coral', s);
    expect(after.ratings).toBe(RATINGS.mix + MIX.coralRatings + RATINGS.newMix);
    expect(after.heroes.every((h) => h.hp === 20 + MIX.coralHeal)).toBe(true);
  });

  it('Mint Encore revives a downed hero, or fully heals the most hurt', () => {
    const s = ready(3);
    s.heroes[1]!.down = true;
    s.heroes[1]!.hp = 0;
    const revived = useMix('mint', s);
    expect(revived.heroes[1]!.down).toBe(false);
    expect(revived.heroes[1]!.hp).toBe(15);
    const t = ready(3);
    t.heroes[2]!.hp = 4;
    const healed = useMix('mint', t);
    const hit = healed.events.find((e) => e.e === 'monster-hit' && e.target === 2);
    expect(healed.heroes[2]!.hp).toBe(30 - (hit?.e === 'monster-hit' ? hit.dmg : 0));
  });

  it('pays a mix more than a strike, extra the first time, and half for a rerun in the next round', () => {
    const first = useMix('violet');
    expect(first.ratings).toBe(RATINGS.mix + RATINGS.newMix);
    const s = ready(0);
    s.mixesUsed = ['violet'];
    s.lastMix = 'violet';
    s.lastMixRound = 1;
    expect(useMix('violet', s).ratings).toBe(RATINGS.mix >> 1);
    const later = ready(0);
    later.round = 3;
    later.mixesUsed = ['violet'];
    later.lastMix = 'violet';
    later.lastMixRound = 1;
    expect(useMix('violet', later).ratings).toBe(RATINGS.mix);
    expect(RATINGS.mix).toBeGreaterThan(RATINGS.strike * 5);
  });

  it('pays flair when a mix lands the final blow', () => {
    const s = ready(0);
    s.monster.hp = 1;
    const won = useMix('violet', s);
    expect(won.outcome).toBe('won');
    expect(won.events).toContainEqual({ e: 'ratings', points: RATINGS.flairMix, why: 'flair' });
  });
});

describe('the Spectrum Finale', () => {
  const low = (seed = 1) => {
    const s = ready(0, seed);
    s.meter = MIX.finaleCost;
    s.monster.hp = MIX.finaleHit;
    return s;
  };

  it('opens only with all five morphed, nobody acted, the meter paid and the finish in reach', () => {
    expect(finaleReady(low())).toBe(true);
    const unmorphed = low();
    unmorphed.heroes[4]!.morphed = false;
    expect(finaleReady(unmorphed)).toBe(false);
    const healthy = low();
    healthy.monster.hp = MIX.finaleHit + 1;
    expect(finaleReady(healthy)).toBe(false);
    const poor = low();
    poor.meter = MIX.finaleCost - 1;
    expect(finaleReady(poor)).toBe(false);
    const late = low();
    late.heroes[0]!.acted = true;
    expect(finaleReady(late)).toBe(false);
    const four = battleRules({ ...fullDef(), heroes: COLOURS.slice(0, 4) }).init(1);
    four.heroes.forEach((h) => (h.morphed = true));
    four.meter = 100;
    four.monster.hp = 1;
    expect(finaleReady(four)).toBe(false);
  });

  it('always ends the fight, with the biggest flair bonus', () => {
    const won = first(rules)(low(), { act: 'finale' });
    expect(won.outcome).toBe('won');
    expect(won.monster.hp).toBe(0);
    expect(won.events).toContainEqual({ e: 'ratings', points: RATINGS.flairFinale, why: 'flair' });
    expect(won.ratings).toBe(RATINGS.finale + RATINGS.flairFinale + RATINGS.win);
  });
});

describe('mixes and the finale under a picked order', () => {
  it('give the same mix whichever of the pair calls it', () => {
    const a = rules.step(ready(0), { hero: 0, act: 'mix', partner: 1 });
    const b = rules.step(ready(0), { hero: 1, act: 'mix', partner: 0 });
    expect(a.monster.hp).toBe(b.monster.hp);
    expect(a.mixesUsed).toEqual(b.mixesUsed);
  });

  it('let only the lead hero call the finale', () => {
    const s = ready(0);
    s.meter = MIX.finaleCost;
    s.monster.hp = MIX.finaleHit;
    expect(legalInputs(s).filter((i) => i.act === 'finale')).toEqual([{ hero: 0, act: 'finale' }]);
    expect(() => rules.step(s, { hero: 2, act: 'finale' })).toThrow();
  });
});
