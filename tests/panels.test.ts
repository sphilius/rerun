import { describe, expect, it } from 'vitest';
import { COLOURS, FIGHTS, battleRules, panelAt, panelFor, panelOf, suitOf, tileAt } from '../src/sim/battle';

/** R9.1: Spectrum Panels. */
describe('Spectrum Panels (R9.1)', () => {
  it('light the floor in diagonal stripes of all five colours, every colour on every row', () => {
    for (let y = 0; y < 6; y++) {
      const row = [0, 1, 2, 3, 4, 5].map((x) => panelOf(tileAt(x, y)));
      expect(new Set(row).size).toBe(5);
    }
    expect(panelOf(tileAt(0, 0))).toBe(0);
    expect(panelOf(tileAt(1, 0))).toBe(1);
    expect(panelOf(tileAt(0, 1))).toBe(2);
  });

  it("turn grey where a squad drained the tile, and follow the hero's suit", () => {
    const s = battleRules(FIGHTS.recap!).init(1);
    const cal = s.heroes[0]!;
    const own = [...Array(36).keys()].find((t) => panelOf(t) === suitOf(cal))!;
    cal.tile = own;
    expect(panelFor(s, cal)).toBe('own');
    cal.suit = (suitOf(cal) + 1) % COLOURS.length;
    expect(panelFor(s, cal)).toBe('plain');
    s.grey = [own];
    expect(panelAt(s, own)).toBe(-1);
    expect(panelFor(s, cal)).toBe('grey');
  });

  it('make a strike from your own colour hit a quarter harder and pay a point, and from grey a quarter softer', () => {
    const rules = battleRules(FIGHTS.duo!);
    for (let seed = 1; seed < 100; seed++) {
      const run = (how: 'own' | 'plain' | 'grey') => {
        const s = rules.init(seed);
        const red = s.heroes[0]!;
        red.tile = s.monster.tile! + 6;
        const lit = panelOf(red.tile);
        red.suit = how === 'own' ? lit : (lit + 1) % 5;
        if (how === 'grey') s.grey = [red.tile];
        const after = rules.step(s, { hero: 0, act: 'strike' });
        const ev = after.events.find((e) => e.e === 'strike') as { dmg: number } | undefined;
        return { dmg: ev?.dmg, panel: after.events.some((e) => e.e === 'ratings' && e.why === 'panel') };
      };
      const plain = run('plain');
      if (plain.dmg === undefined) continue;
      const own = run('own');
      const grey = run('grey');
      expect(own.dmg).toBe((plain.dmg * 5) >> 2);
      expect(own.panel).toBe(true);
      expect(plain.panel).toBe(false);
      expect(grey.dmg).toBe(Math.max(1, (plain.dmg * 3) >> 2));
      return;
    }
    throw new Error('no strike landed');
  });
});
