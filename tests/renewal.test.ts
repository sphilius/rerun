import { describe, expect, it } from 'vitest';
import { emptySave, noteLost, noteRatings, recordRun } from '../src/save/save';
import { SIGHTINGS } from '../src/sim/episode';
import { SEASON } from '../src/story';
import { RENEWAL_ANSWERED, RENEWAL_FAIR, RENEWAL_HIT, RENEWAL_SLIP, RENEWAL_START, RENEWAL_WEAK, renewalFor, renewalLine, tierOf } from '../src/app/view/renewal';

const won = (save: ReturnType<typeof emptySave>, id: string, ratings: number) => noteRatings(recordRun(save, id, ratings, 'C'), id, ratings);
const pilot = SEASON[0]!;
const second = SEASON[1]!;
const pilotSighting = SIGHTINGS.find((s) => s.after === pilot.id)!;

describe('R44: the Renewal meter', () => {
  it('a fresh save sits on the bubble, with nothing pushing it', () => {
    const r = renewalFor(emptySave());
    expect(r.value).toBe(RENEWAL_START);
    expect(r.name).toBe('On the bubble');
    expect(r.reasons).toEqual([]);
    expect(renewalLine(r)).toMatch(/Win episodes/);
  });

  it('a won episode pushes it up, more at or over par', () => {
    expect(renewalFor(won(emptySave(), pilot.id, pilot.par)).value).toBe(RENEWAL_START + RENEWAL_HIT);
    expect(renewalFor(won(emptySave(), pilot.id, Math.ceil(pilot.par * 0.8))).value).toBe(RENEWAL_START + RENEWAL_FAIR);
    expect(renewalFor(won(emptySave(), pilot.id, 1)).value).toBe(RENEWAL_START + RENEWAL_WEAK);
  });

  it('an answered sighting pushes it up', () => {
    const save = won(won(emptySave(), pilot.id, pilot.par), pilotSighting.id, 50);
    expect(renewalFor(save).value).toBe(RENEWAL_START + RENEWAL_HIT + RENEWAL_ANSWERED);
  });

  it('a sighting only slips once a later episode is won without answering it', () => {
    const afterPilot = won(emptySave(), pilot.id, pilot.par);
    expect(renewalFor(afterPilot).slipping).toEqual([]);
    const movedOn = won(afterPilot, second.id, second.par);
    const open = SIGHTINGS.filter((s) => s.after === pilot.id);
    const r = renewalFor(movedOn);
    expect(r.slipping).toEqual(open.map((s) => s.id));
    expect(r.value).toBe(RENEWAL_START + 2 * RENEWAL_HIT - open.length * RENEWAL_SLIP);
    const answered = won(movedOn, pilotSighting.id, 50);
    expect(renewalFor(answered).slipping).not.toContain(pilotSighting.id);
  });

  it('destroyed Greylings cost a point a squad, and the reasons lead with the biggest', () => {
    const save = noteLost(won(emptySave(), pilot.id, pilot.par), pilot.id, [1, 2, 3, 4, 5, 6, 7]);
    const r = renewalFor(save);
    expect(r.value).toBe(RENEWAL_START + RENEWAL_HIT - 2);
    expect(r.reasons[0]!.delta).toBe(RENEWAL_HIT);
    expect(r.reasons[1]).toEqual({ label: '7 Greylings destroyed on air', delta: -2 });
  });

  it('stays between 0 and 100, and the tiers split at 25, 50 and 75', () => {
    const all = [...SEASON.map((e) => [e.id, e.par * 2] as const), ...SIGHTINGS.map((s) => [s.id, 99] as const)].reduce((s, [id, n]) => won(s, id, n), emptySave());
    expect(renewalFor(all).value).toBeLessThanOrEqual(100);
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(tierOf)).toEqual(['watch', 'watch', 'bubble', 'bubble', 'trending', 'trending', 'likely', 'likely']);
  });
});

describe('R44: the City map marks the sightings left behind', () => {
  it('flags an open sighting as slipping only after a later episode is won', async () => {
    const { cityModel } = await import('../src/app/view/cityMap');
    const pins = (save: ReturnType<typeof emptySave>) => cityModel(save).districts.flatMap((d) => d.sightings).filter((p) => p.def.after === pilot.id);
    const afterPilot = won(emptySave(), pilot.id, pilot.par);
    expect(pins(afterPilot).every((p) => p.state === 'open' && !p.slipping)).toBe(true);
    const movedOn = won(afterPilot, second.id, second.par);
    expect(pins(movedOn).every((p) => p.slipping)).toBe(true);
    expect(pins(won(movedOn, pilotSighting.id, 50)).find((p) => p.def.id === pilotSighting.id)!.slipping).toBe(false);
  });
});
