import { describe, expect, it } from 'vitest';
import { FLIES, FORM_MODELS, MECHS, dockingMechs, formFor, mechsFor, propFor } from '../src/app/view/mechs';
import { FORMS, formIndex } from '../src/sim/garage';
import { loadoutFromIds } from '../src/sim/garage';
import { GIANTS } from '../src/sim/giant';
import { SCRIPTS } from '../src/story';
import { ASSET_INDEX } from '../src/app/assets/index.gen';

const fitted = (body: string) => loadoutFromIds({ arms: 'foam-arms', body, rig: 'foam-sword' });

describe('the mechs in each giant fight', () => {
  // R50 (owner, 12 Dec) changed this test on purpose: all five morphers flare in the Pilot, and a mech whose pilot walked away flies itself.
  it('brings all five mechs to every giant fight of the season', () => {
    for (const id of ['pilot', 'previously-on', 'cliffhanger', 'terms-and-conditions', 'finale-part-one', 'master-tape', 'series-finale']) expect(mechsFor(id)).toEqual([...MECHS]);
    expect(mechsFor('no-such-giant')).toEqual([]);
    expect([...FLIES].every((m) => MECHS.includes(m))).toBe(true);
  });

  it('brings each mech in the episode whose script wakes it', () => {
    const woken: Record<string, string> = { 'kiln-mantis': 'red mantis', 'tide-whirligig': 'blue water-beetle', 'volt-firefly': 'yellow firefly', 'grove-weevil': 'green weevil', 'aurora-moth': 'pink moth' };
    const order = ['pilot', 'previously-on', 'cliffhanger', 'terms-and-conditions', 'finale-part-one'];
    order.forEach((ep, i) => {
      const fresh = mechsFor(ep).filter((m) => !(i > 0 && mechsFor(order[i - 1]!).includes(m)));
      const text = JSON.stringify(SCRIPTS[ep]);
      fresh.forEach((m) => expect(text, `${ep} wakes ${m}`).toContain(woken[m]!));
    });
  });

  // R50 changed this test on purpose: the mechs climb into the foam prop in the Pilot only, then lock together.
  it('keeps the foam prop for the Pilot, then locks the five together', () => {
    expect(formFor({ id: 'pilot' })).toBeNull();
    expect(formFor({ id: 'previously-on', fitted: fitted('steel-frame') })).toBe('model:combo-b-guardian');
    expect(formFor({ id: 'previously-on' })).toBe('model:combo-a-colossus');
  });

  it('R36: draws the 2006 prop as the Colossus model, a little shorter, never as boxes', () => {
    const pilot = propFor(GIANTS.pilot!)!;
    expect(pilot).toEqual({ model: FORM_MODELS.colossus, height: 7.6 });
    expect(ASSET_INDEX).toHaveProperty(pilot.model);
    expect(pilot.height).toBeLessThan(8.4);
    expect(propFor({ id: 'pilot', fitted: loadoutFromIds({ arms: 'steel-fist', body: 'steel-frame', rig: 'spotlight' }) })).toEqual(pilot);
    expect(propFor(GIANTS['previously-on']!)).toBeNull();
    Object.values(GIANTS).forEach((g) => expect(!!propFor(g), g.id).toBe(formFor(g) === null));
    expect(propFor(GIANTS.cliffhanger!)).toBeNull();
    expect(propFor(GIANTS['series-finale']!)).toBeNull();
  });

  it('lets the finale body pick the five-mech form', () => {
    expect(formFor({ id: 'series-finale' })).toBe('model:combo-a-colossus');
    expect(formFor({ id: 'series-finale', fitted: fitted('foam-body') })).toBe('model:combo-a-colossus');
    expect(formFor({ id: 'series-finale', fitted: fitted('steel-frame') })).toBe('model:combo-b-guardian');
    expect(formFor({ id: 'series-finale', fitted: fitted('bounce-core') })).toBe('model:combo-c-skyform');
  });

  it('R10: shows the form picked in the bays, and docks only its mechs', () => {
    const ep3 = GIANTS.cliffhanger!;
    const ep4 = GIANTS['series-finale']!;
    expect(formFor(ep3)).toBe('model:combo-no-pink');
    expect(formFor(ep4)).toBe('model:combo-a-colossus');
    expect(formFor({ ...ep4, form: formIndex('guardian') })).toBe('model:combo-b-guardian');
    expect(formFor({ ...ep3, form: formIndex('siege-shell') })).toBe('model:combo-siege-shell');
    expect(dockingMechs({ ...ep3, form: formIndex('siege-shell') })).toEqual(['tide-whirligig', 'grove-weevil']);
    expect(dockingMechs({ ...ep4, form: formIndex('sky-trio') })).toEqual(['tide-whirligig', 'volt-firefly', 'aurora-moth']);
    expect(dockingMechs(GIANTS.pilot!)).toEqual(mechsFor('pilot'));
    expect(Object.keys(FORM_MODELS).sort()).toEqual(FORMS.map((f) => f.id).sort());
  });

  it('ships a model for every mech and form it draws', () => {
    const uses = [
      ...Object.keys(GIANTS).flatMap((id) => [...mechsFor(id).map((m) => `model:mech-${m}`), ...[0, 3, 6].map((b) => formFor({ id, fitted: b }))]),
      ...Object.values(FORM_MODELS),
    ];
    uses.filter((u): u is string => !!u).forEach((u) => expect(ASSET_INDEX, u).toHaveProperty(u));
  });
});
