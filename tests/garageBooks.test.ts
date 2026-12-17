import { describe, expect, it } from 'vitest';
import { emptySave, parseSave, recordRun, setPrepared, type SaveData } from '../src/save/save';
import { buyPart, canBuy, canFit, fitLoadout, garageBooks, nextPart, nextGarageGiant, openingLoadout, owns, partIn, spentOn } from '../src/app/view/garage';
import { PARTS, loadoutFromIds, partById } from '../src/sim/garage';

const withBest = (scores: Record<string, number>): SaveData =>
  Object.entries(scores).reduce((s, [id, n]) => recordRun(s, id, n, 'CODE'), emptySave());

describe('the Garage books', () => {
  it('make the budget the season score minus what was spent', () => {
    const s = withBest({ pilot: 190, 'previously-on': 280 });
    expect(garageBooks(s)).toEqual({ season: 470, sightings: 0, spent: 0, budget: 470 });
    const bought = buyPart(s, 'steel-frame');
    expect(garageBooks(bought)).toEqual({ season: 470, sightings: 0, spent: 140, budget: 330 });
    expect(spentOn(['steel-fist', 'nope'])).toBe(PARTS.arms[1]!.cost);
  });

  it('only count each episode once: replaying for a lower score adds nothing, a new best adds the difference', () => {
    const s = withBest({ pilot: 190 });
    expect(garageBooks(recordRun(s, 'pilot', 150, 'X')).budget).toBe(190);
    expect(garageBooks(recordRun(s, 'pilot', 230, 'X')).budget).toBe(230);
  });

  it('buy a part only when the budget covers it, once, with no refunds', () => {
    const poor = withBest({ pilot: 100 });
    expect(canBuy(poor, partById('steel-fist')!)).toBe(true);
    expect(buyPart(poor, 'wrecking-arm')).toBe(poor);
    const one = buyPart(poor, 'steel-fist');
    expect(one.garage.owned).toEqual(['steel-fist']);
    expect(buyPart(one, 'steel-fist')).toBe(one);
    expect(canBuy(one, partById('steel-fist')!)).toBe(false);
    expect(buyPart(one, 'scaffold-brace')).toBe(one);
    expect(buyPart(one, 'no-such-part')).toBe(one);
  });

  it('always own the foam prop, and fit only loadouts whose parts are all owned', () => {
    const s = withBest({ pilot: 200 });
    expect(owns(s, PARTS.body[0]!)).toBe(true);
    expect(canFit(s, 0)).toBe(true);
    const fist = loadoutFromIds({ arms: 'steel-fist', body: 'foam-body', rig: 'foam-sword' });
    expect(canFit(s, fist)).toBe(false);
    expect(fitLoadout(s, fist)).toBe(s);
    const b = fitLoadout(buyPart(s, 'steel-fist'), fist);
    expect(b.garage.fitted).toBe(fist);
    expect(openingLoadout(b)).toBe(fist);
    expect(openingLoadout({ ...s, garage: { owned: [], fitted: fist } })).toBe(0);
    expect(partIn(fist, 'arms').id).toBe('steel-fist');
  });

  it('name the cheapest part not yet bought', () => {
    expect(nextPart(emptySave())!.id).toBe('steel-fist');
    const all = { ...emptySave(), garage: { owned: ['steel-fist', 'wrecking-arm', 'steel-frame', 'bounce-core', 'spotlight', 'scaffold-brace'], fitted: 0 } };
    expect(nextPart(all)).toBeNull();
  });

  it('survive in the save, and an R4 save without a Garage has nothing bought', () => {
    const s = fitLoadout(buyPart(withBest({ pilot: 300 }), 'spotlight'), loadoutFromIds({ arms: 'foam-arms', body: 'foam-body', rig: 'spotlight' }));
    expect(parseSave(JSON.stringify(s)).garage).toEqual(s.garage);
    const r4 = parseSave(JSON.stringify({ v: 2, settings: {}, episodes: {}, inProgress: null }));
    expect(r4.garage).toEqual({ owned: [], fitted: 0 });
    const messy = parseSave(JSON.stringify({ v: 2, garage: { owned: ['spotlight', 3, 'spotlight'], fitted: 99 } }));
    expect(messy.garage).toEqual({ owned: ['spotlight'], fitted: 0 });
  });
});

describe('the Garage line on Evermore and the end card', () => {
  it('says what there is to spend and what it buys', async () => {
    const { budgetLine } = await import('../src/app/view/garage');
    expect(budgetLine(withBest({ pilot: 200 }))).toBe('Garage: 200 ratings to spend, enough for the Steel fist (90).');
    expect(budgetLine(withBest({ pilot: 50 }))).toBe('Garage: 50 ratings to spend. The cheapest part left, the Steel fist, needs 90.');
    const all = { ...withBest({ pilot: 900 }), garage: { owned: ['steel-fist', 'wrecking-arm', 'steel-frame', 'bounce-core', 'spotlight', 'scaffold-brace'], fitted: 0 } };
    expect(budgetLine(all)).toBe('Garage: every part bought. 110 ratings left over.');
  });
});

describe('the Garage at the end of an episode (R8.15)', () => {
  it("opens after each episode for the next aired episode's Garage giant, and not after the finale", () => {
    expect(nextGarageGiant('pilot')?.id).toBe('previously-on');
    expect(nextGarageGiant('previously-on')?.id).toBe('cliffhanger');
    // R50: eight episodes; The Notes has no giant, so the Garage after episode 5 prepares for Spoolwick's.
    expect(nextGarageGiant('cliffhanger')?.id).toBe('terms-and-conditions');
    expect(nextGarageGiant('terms-and-conditions')?.id).toBe('series-finale');
    expect(nextGarageGiant('finale-part-one')?.id).toBe('master-tape');
    expect(nextGarageGiant('the-notes')?.id).toBe('master-tape');
    expect(nextGarageGiant('master-tape')).toBeNull();
    expect(nextGarageGiant('series-finale')).toBeNull();
    expect(nextGarageGiant('nope')).toBeNull();
  });

  it('keeps whether the crew has been to the Garage, so a fight launches as fitted', () => {
    const s = emptySave();
    expect(s.garage.prepared).toBeUndefined();
    const p = setPrepared(s);
    expect(p.garage.prepared).toBe(true);
    expect(setPrepared(p)).toBe(p);
    expect(parseSave(JSON.stringify(p)).garage.prepared).toBe(true);
    expect(parseSave(JSON.stringify({ v: 2, garage: { owned: [], fitted: 0, prepared: 'yes' } })).garage.prepared).toBeUndefined();
  });
});
