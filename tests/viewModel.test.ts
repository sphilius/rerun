import { describe, expect, it } from 'vitest';
import { FIGHTS, battleRules, legalInputs, inputKey, type BattleState } from '../src/sim/battle';
import { GIANTS, giantInputs, giantRules } from '../src/sim/giant';
import { battleCues, defaultHero, giantActions, giantCues, heroActions, heroCards, laughLine } from '../src/app/view/model';

const full = FIGHTS.full!;
const rules = battleRules(full);
/** Morphs heroes in colour order until all five are suited. */
function allMorphed(seed: number): BattleState {
  let s = rules.init(seed);
  for (let i = 0; i < 200 && s.heroes.some((h) => !h.morphed) && s.outcome === 'ongoing'; i++) {
    const legal = legalInputs(s);
    s = rules.step(s, legal.find((x) => x.act === 'morph') ?? legal.find((x) => x.act === 'play')!);
  }
  return s;
}

describe('battle screen model', () => {
  it('shows every hero of the fight, marking who has not run in yet', () => {
    const pilot = battleRules(FIGHTS.pilot!).init(1);
    const cards = heroCards(FIGHTS.pilot!, pilot);
    expect(cards.map((c) => [c.name, c.present, c.ready])).toEqual([
      ['Cal', true, true],
      ['Ingrid', false, false],
    ]);
    expect(defaultHero(pilot)).toBe(0);
  });

  it('offers every legal input of a hero, once, in at most six entries even with all five suited', () => {
    for (const seed of [1, 2, 3]) {
      const s = allMorphed(seed);
      for (const card of heroCards(full, s).filter((c) => c.ready)) {
        const menu = heroActions(s, card.colour);
        expect(menu.length).toBeLessThanOrEqual(6);
        const offered = menu.flatMap((o) => (o.targets ? o.targets.map((t) => t.input) : [o.input!]));
        const legal = legalInputs(s).filter((i) => i.hero === card.colour);
        expect(offered.map((i) => inputKey(i as never)).sort()).toEqual(legal.map(inputKey).sort());
      }
    }
  });

  it('numbers the entries from 1 and keeps F for the finale', () => {
    const menu = heroActions(rules.init(1), 0);
    expect(menu.map((o) => o.key)).toEqual(menu.map((_, i) => String(i + 1)));
  });

  it('tells the player how many ratings the round needs to keep Laugh Track from healing', () => {
    const s = rules.init(1);
    expect(laughLine(s)).toEqual({ earned: 0, needed: 15 });
  });

  it('turns events into cues for the stage', () => {
    let s = rules.init(1);
    s = rules.step(s, { hero: 0, act: 'morph' });
    expect(battleCues(s.events)).toContainEqual({ kind: 'hero-morph', hero: 0 });
  });

  it("lists the Colossus's moves on keys 1 to 4 and cues the aim", () => {
    const def = GIANTS.pilot!;
    const g = giantRules(def).init(1);
    const menu = giantActions(def, g);
    expect(menu.map((o) => o.input)).toEqual(giantInputs(def, g));
    expect(menu.map((o) => o.key)).toEqual(['1', '2', '3']);
    expect(giantCues(g.events)).toContainEqual({ kind: 'aim', target: g.aim });
  });
});

describe('end card', () => {
  it('lists ratings first, then the mission numbers', async () => {
    const { reportRows } = await import('../src/app/view/model');
    const { emptyReport } = await import('../src/sim/episode');
    const rows = reportRows({ ...emptyReport(), ratings: 120, mixesFound: ['violet'], buildingsSaved: 1 });
    expect(rows[0]).toEqual(['Ratings', '120']);
    expect(rows.find((r) => r[0] === 'Colour mixes found')![1]).toBe('1 (violet)');
    expect(rows.find((r) => r[0] === 'Buildings saved')![1]).toBe('1 saved, 0 lost');
  });
});

describe('The Rerun on the HUD (R6)', async () => {
  const { gimmickLine } = await import('../src/app/view/model');
  const { FIGHTS, battleRules } = await import('../src/sim/battle');
  const fight = { ...FIGHTS.rerun!, reel: ['violet', 'teal'] as const };
  it('names the next clip, the reel and how to boo it off', () => {
    const s = battleRules(fight).init(1);
    expect(gimmickLine(fight, s)).toBe('Rerun of Violet Lance in 3 rounds. A mix it has not seen boos it off. Reel (half ratings): Violet Lance, Teal Tide.');
    expect(gimmickLine(fight, { ...s, round: 3, freshMixes: ['amber'] })).toBe('Rerun of Violet Lance at the end of this round. Booed off: you showed it Amber Quake. Reel (half ratings): Violet Lance, Teal Tide.');
    expect(gimmickLine({ ...fight, reel: [] }, battleRules({ ...fight, reel: [] }).init(1))).toContain('Nothing on its reel yet');
  });
});
