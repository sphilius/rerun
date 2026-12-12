import { describe, expect, it } from 'vitest';
import { FIGHTS, TILES, battleRules, occupied, panelOf, throwsFor, tileAt } from '../src/sim/battle';
import { battleCues, heroActions, heroThrows } from '../src/app/view/model';
import { litPanels } from '../src/app/stage/board';

/** R9.6: what the battle screen shows of panels, shards and throws. */
describe('panels, shards and throws on the screen (R9.6)', () => {
  it('lights every panel but grey tiles and the colours a shard drains', () => {
    const lit = litPanels([0, 7], [panelOf(20)]);
    expect(lit).toHaveLength(TILES);
    expect(lit[0]).toBe(false);
    expect(lit[7]).toBe(false);
    for (let t = 0; t < TILES; t++) if (panelOf(t) === panelOf(20)) expect(lit[t]).toBe(false);
    expect(lit.filter(Boolean).length).toBeGreaterThan(20);
  });

  it('names a violet shard as a strike target and says what breaking it does', () => {
    const fight = FIGHTS.static!;
    let s = battleRules(fight).init(1);
    s = { ...s, heroes: s.heroes.map((h) => ({ ...h, morphed: true })) };
    const shard = s.shards![0]!.tile;
    const cal = s.heroes[0]!;
    cal.tile = [shard + 6, shard - 6, shard + 1, shard - 1].find((t) => t >= 0 && t < TILES && !occupied(s).has(t))!;
    const menu = heroActions(s, 0, fight);
    const strike = menu.find((o) => o.label.startsWith('Strike'))!;
    const entries = strike.targets ?? [{ label: strike.label, detail: strike.detail }];
    const named = entries.find((t) => /violet shard 1/.test(t.label))!;
    expect(named).toBeDefined();
    expect(named.detail).toMatch(/Always lands/);
    expect(named.detail).toMatch(/chain/);
  });

  it('offers every legal throw on T, grouped by who, with its landing tiles', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(1);
    const q = s.squads![0]!;
    const cal = s.heroes[0]!;
    cal.tile = [q.tile - 6, q.tile + 6, q.tile - 1, q.tile + 1].find((t) => t >= 0 && t < TILES && !occupied(s).has(t))!;
    const ingrid = s.heroes[1]!;
    ingrid.tile = [cal.tile - 6, cal.tile + 6, cal.tile - 1, cal.tile + 1].find((t) => t >= 0 && t < TILES && !occupied(s).has(t))!;
    const picks = heroThrows(fight, s, 0);
    const legal = throwsFor(fight, s, cal).map((i) => (i.act === 'throw' ? `${i.who}:${i.to}` : ''));
    expect(picks.flatMap((p) => p.tiles.map((t) => `${p.who}:${t}`)).sort()).toEqual(legal.sort());
    expect(picks.find((p) => p.who === 4)).toMatchObject({ colour: 4, label: 'Throw Keisha' }); // R50: episode 2 is Marco and Keisha
    expect(picks.find((p) => p.who === 5)).toMatchObject({ colour: -1, key: '1' });
    expect(picks.find((p) => p.who === 5)!.label).toMatch(/^Throw Greyling 1, \w+ mask$/); // R49: one Greyling a unit, named by its mask
    expect(heroActions(s, 0, fight).length).toBeLessThanOrEqual(6);
  });

  it('turns shard hits, the chain and throws into stage cues', () => {
    expect(
      battleCues([
        { e: 'shard-hit', hero: 0, shard: 0, dmg: 4, left: 4 },
        { e: 'shatter', shard: 0, colour: 2, tiles: [tileAt(0, 1)], bodies: [], monster: 6 },
        { e: 'throw', hero: 0, who: 1, from: 3, to: 9, dmg: 0 },
      ]),
    ).toEqual([
      { kind: 'shard-hit', hero: 0, shard: 0, left: 4 },
      { kind: 'shatter', shard: 0, colour: 2, tiles: [tileAt(0, 1)], monster: 6 },
      { kind: 'throw', hero: 0, who: 1, from: 3, to: 9 },
    ]);
  });
});
