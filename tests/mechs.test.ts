import { describe, expect, it } from 'vitest';
import { FLIES, MECHS, formFor, mechsFor } from '../src/app/view/mechs';
import { loadoutFromIds } from '../src/sim/garage';
import { GIANTS } from '../src/sim/giant';
import { ASSET_INDEX } from '../src/app/assets/index.gen';

const fitted = (body: string) => loadoutFromIds({ arms: 'foam-arms', body, rig: 'foam-sword' });

describe('the mechs in each giant fight', () => {
  it('grows by one mech an episode, in story order', () => {
    expect(mechsFor('pilot')).toEqual(['kiln-mantis', 'tide-whirligig']);
    expect(mechsFor('previously-on')).toEqual(['kiln-mantis', 'tide-whirligig', 'volt-firefly']);
    expect(mechsFor('cliffhanger')).toEqual(['kiln-mantis', 'tide-whirligig', 'volt-firefly', 'grove-weevil']);
    expect(mechsFor('series-finale')).toEqual([...MECHS]);
    expect(mechsFor('no-such-giant')).toEqual([]);
    expect([...FLIES].every((m) => MECHS.includes(m))).toBe(true);
  });

  it('keeps the foam prop until four mechs lock together', () => {
    expect(formFor({ id: 'pilot' })).toBeNull();
    expect(formFor({ id: 'previously-on', fitted: fitted('steel-frame') })).toBeNull();
    expect(formFor({ id: 'cliffhanger', fitted: fitted('bounce-core') })).toBe('model:combo-no-pink');
  });

  it('lets the finale body pick the five-mech form', () => {
    expect(formFor({ id: 'series-finale' })).toBe('model:combo-a-colossus');
    expect(formFor({ id: 'series-finale', fitted: fitted('foam-body') })).toBe('model:combo-a-colossus');
    expect(formFor({ id: 'series-finale', fitted: fitted('steel-frame') })).toBe('model:combo-b-guardian');
    expect(formFor({ id: 'series-finale', fitted: fitted('bounce-core') })).toBe('model:combo-c-skyform');
  });

  it('ships a model for every mech and form it draws', () => {
    const uses = Object.keys(GIANTS).flatMap((id) => [...mechsFor(id).map((m) => `model:mech-${m}`), ...[0, 3, 6].map((b) => formFor({ id, fitted: b }))]);
    uses.filter((u): u is string => !!u).forEach((u) => expect(ASSET_INDEX, u).toHaveProperty(u));
  });
});
