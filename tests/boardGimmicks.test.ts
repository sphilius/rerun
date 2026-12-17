import { describe, expect, it } from 'vitest';
import { COLOURS, FIGHTS, SETS, battleRules, legalInputs, movesFor, neighbours, reachable, suitOf, tileAt, type BattleState } from '../src/sim/battle';
import { tileMarks } from '../src/app/stage/board';

/** R8.12: Solvent's wax traps and Inklash's touch swap on the board. */
describe("Solvent's wax on the board (R8.12)", () => {
  const pilot = FIGHTS.pilot!;
  const rules = battleRules(pilot);

  /** Plays slack rounds (everyone guards) until the wax heals Solvent. */
  function slack(): BattleState {
    let s = rules.init(2);
    s.monster.hp -= 20;
    for (let i = 0; i < 80 && !s.events.some((e) => e.e === 'wax'); i++) {
      const legal = legalInputs(s);
      s = rules.step(s, legal.find((x) => x.act === 'guard') ?? legal.find((x) => x.act === 'move') ?? legal[0]!);
    }
    return s;
  }

  it('pools where Solvent stands when its wax heals it, and stays when it walks on', () => {
    const s = slack();
    const ev = s.events.find((e) => e.e === 'wax') as { tiles: number[] };
    expect(ev.tiles).toHaveLength(1);
    expect(s.wax).toContain(ev.tiles[0]);
    expect(s.events.some((e) => e.e === 'laugh')).toBe(true);
  });

  it('stops a walk on wax, but lets a hero walk off it', () => {
    const h = SETS.backlot!.heights;
    const free = reachable(h, tileAt(2, 5), 3, new Set());
    const stuck = reachable(h, tileAt(2, 5), 3, new Set(), new Set(), new Set([tileAt(2, 4)]));
    expect(free).toContain(tileAt(2, 2));
    expect(stuck).toContain(tileAt(2, 4));
    expect(stuck).not.toContain(tileAt(2, 3));
    const s = rules.init(1);
    const cal = s.heroes[0]!;
    s.wax = [cal.tile!];
    expect(movesFor(pilot, s, cal).length).toBeGreaterThan(0);
  });

  it('melts under Sunburst, and shows on the board until then', () => {
    const trio = FIGHTS.trio!;
    const r = battleRules(trio);
    let melted = false;
    for (let seed = 1; seed < 20 && !melted; seed++) {
      const s = r.init(seed);
      const m = s.monster.tile!;
      const near = neighbours(m).filter((t) => SETS.stage4!.heights[t] === SETS.stage4!.heights[m]);
      s.heroes[0]!.tile = near[0]!;
      s.heroes[2]!.tile = near[1]!;
      s.heroes[0]!.morphed = s.heroes[2]!.morphed = true;
      s.wax = [tileAt(0, 5), tileAt(5, 5)];
      expect(tileMarks([], [], new Set(), -1, s.wax)[tileAt(0, 5)]).toBe('wax');
      const after = r.step(s, { hero: 0, act: 'mix', partner: 2 });
      if (!after.events.some((e) => e.e === 'mix')) continue;
      expect(after.events).toContainEqual({ e: 'melt', tiles: [tileAt(0, 5), tileAt(5, 5)] });
      expect(after.wax).toEqual([]);
      melted = true;
    }
    expect(melted).toBe(true);
  });

  it('stays off fights with no Solvent and off the old maths', () => {
    expect(battleRules(FIGHTS.recap!).init(1).wax).toBeUndefined();
  });
});

describe("Inklash's touch swap on the board (R8.12)", () => {
  const fight = FIGHTS.static!;
  const rules = battleRules(fight);

  it('swaps the suits of the hero nearest Inklash and the hero nearest them, and nobody else', () => {
    let s = rules.init(3);
    for (let i = 0; i < 40 && !s.events.some((e) => e.e === 'retune') && s.outcome === 'ongoing'; i++) {
      const legal = legalInputs(s);
      s = rules.step(s, legal.find((x) => x.act === 'guard') ?? legal.find((x) => x.act === 'move') ?? legal[0]!);
    }
    const ev = s.events.find((e) => e.e === 'retune') as { heroes: number[]; suits: number[] };
    expect(ev.heroes).toHaveLength(2);
    const [a, b] = ev.heroes.map((c) => s.heroes.find((h) => COLOURS.indexOf(h.colour) === c)!);
    expect(suitOf(a!)).toBe(COLOURS.indexOf(b!.colour));
    expect(suitOf(b!)).toBe(COLOURS.indexOf(a!.colour));
    for (const h of s.heroes) if (h !== a && h !== b) expect(suitOf(h)).toBe(COLOURS.indexOf(h.colour));
    expect(new Set(s.heroes.map(suitOf)).size).toBe(s.heroes.length);
  });
});
