import { describe, expect, it } from 'vitest';
import { emptySave, parseSave, recordRun, setPrepared, type SaveData } from '../src/save/save';
import { canBuyForm, garageBooks, openingForm, ownsForm, pickForm, preparedFit } from '../src/app/view/garage';
import { FORMS, formIndex } from '../src/sim/garage';
import { GIANTS } from '../src/sim/giant';

const withBest = (scores: Record<string, number>): SaveData =>
  Object.entries(scores).reduce((s, [id, n]) => recordRun(s, id, n, 'CODE'), emptySave());
const form = (id: Parameters<typeof formIndex>[0]) => FORMS[formIndex(id)]!;

/** R10.2: the Mecha Garage's bays, bought with season ratings like parts. */
describe('the Mecha Garage bays (R10.2)', () => {
  const ep3 = GIANTS.cliffhanger!;
  const ep4 = GIANTS['series-finale']!;

  it('keeps default forms open and charges the rest to the parts budget, once', () => {
    const s = withBest({ pilot: 180, 'previously-on': 250 });
    expect(ownsForm(s, form('broken-colossus'))).toBe(true);
    expect(ownsForm(s, form('siege-shell'))).toBe(false);
    const bought = pickForm(s, form('siege-shell'));
    expect(bought.garage.owned).toContain('bay:siege-shell');
    expect(bought.garage.form).toBe('siege-shell');
    expect(garageBooks(bought).spent).toBe(form('siege-shell').cost);
    expect(pickForm(bought, form('siege-shell')).garage.owned).toEqual(bought.garage.owned);
  });

  it('will not open a bay the budget does not cover', () => {
    const poor = withBest({ pilot: 50 });
    expect(canBuyForm(poor, form('guardian'))).toBe(false);
    expect(pickForm(poor, form('guardian'))).toBe(poor);
  });

  it('launches with the form picked last where the fight offers it and its bay is open, else the default', () => {
    const s = pickForm(withBest({ pilot: 180, 'previously-on': 250 }), form('ground-knight'));
    expect(openingForm(s, ep3)).toBe(formIndex('ground-knight'));
    expect(openingForm(s, ep4)).toBe(formIndex('ground-knight'));
    expect(openingForm(s, GIANTS.pilot!)).toBeUndefined();
    const sky = { ...s, garage: { ...s.garage, form: 'sky-trio' } };
    expect(openingForm(sky, ep3)).toBe(formIndex('broken-colossus'));
    expect(openingForm(sky, ep4)).toBe(formIndex('chroma-colossus'));
    expect(preparedFit(setPrepared(s), ep3)).toEqual({ titan: 'fit', loadout: 0, form: formIndex('ground-knight') });
    expect(preparedFit(s, GIANTS['previously-on']!)).toEqual({ titan: 'fit', loadout: 0 });
  });

  it('keeps the picked form through a save round trip', () => {
    const s = pickForm(withBest({ pilot: 180, 'previously-on': 250 }), form('siege-shell'));
    const back = parseSave(JSON.stringify(s));
    expect(back.garage.form).toBe('siege-shell');
    expect(back.garage.owned).toContain('bay:siege-shell');
  });
});
