import { describe, expect, it } from 'vitest';
import { COLOURS, FIGHTS, SETS, battleRules, distance, legalInputs, neighbours, pathTo, reachable, tileAt, walkPath, walksFor } from '../src/sim/battle';
import { pathPoints, tileMarks } from '../src/app/stage/board';
import { heroMoves, heroPath, heroReach } from '../src/app/view/model';
import { logHeading } from '../src/app/phaseScreen';
import { defaultSettings, parseSave } from '../src/save/save';

/** R48: the battle HUD fixes (owner, 9 Dec): XCOM move colours and the path preview, the log's views. */
const flat = Array.from({ length: 36 }, () => 0);

describe('the move path preview (R48)', () => {
  it('walks the shortest way, step by step, ending on the tile', () => {
    const from = tileAt(0, 5);
    const to = tileAt(3, 3);
    const way = pathTo(flat, from, to, 6, new Set());
    expect(way).toHaveLength(distance(from, to));
    expect(way[way.length - 1]).toBe(to);
    [from, ...way].slice(1).forEach((t, i) => expect(neighbours([from, ...way][i]!)).toContain(t));
  });

  it('goes round what blocks it, passes through allies, and finds nothing out of range', () => {
    const from = tileAt(0, 0);
    const wall = new Set([tileAt(1, 0), tileAt(1, 1)]);
    const round = pathTo(flat, from, tileAt(2, 0), 8, wall);
    expect(round.some((t) => wall.has(t))).toBe(false);
    expect(round.length).toBeGreaterThan(2);
    expect(pathTo(flat, from, tileAt(2, 0), 8, wall, wall)).toEqual([tileAt(1, 0), tileAt(2, 0)]);
    expect(pathTo(flat, from, tileAt(5, 5), 3, new Set())).toEqual([]);
  });

  it('reaches exactly the tiles reachable() lists, in no more steps', () => {
    const set = SETS.stage4!;
    const from = tileAt(2, 5);
    for (const t of reachable(set.heights, from, 4, new Set())) {
      const way = pathTo(set.heights, from, t, 4, new Set());
      expect(way.length).toBeGreaterThan(0);
      expect(way.length).toBeLessThanOrEqual(4);
      [from, ...way].slice(1).forEach((s, i) => expect(Math.abs(set.heights[s]! - set.heights[[from, ...way][i]!]!)).toBeLessThanOrEqual(1));
    }
  });

  it('splits a hero\'s moves into blue walks and yellow dashes, and every move has a path of the right kind', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(3);
    const h = s.heroes.find((x) => x.tile !== undefined)!;
    const c = COLOURS.indexOf(h.colour);
    const { walk, dash } = heroReach(fight, s, c);
    expect([...walk, ...dash].sort((a, b) => a - b)).toEqual(heroMoves(fight, s, c));
    expect(walk.some((t) => dash.includes(t))).toBe(false);
    expect(dash.length).toBeGreaterThan(0);
    for (const t of walk) expect(heroPath(fight, s, c, t)?.dash).toBe(false);
    for (const t of dash) {
      const way = heroPath(fight, s, c, t)!;
      expect(way.dash).toBe(true);
      expect(way.tiles[way.tiles.length - 1]).toBe(t);
    }
    expect(heroPath(fight, s, c, h.tile!)).toBeNull();
    expect(walkPath(fight, s, h, walksFor(fight, s, h).walk[0]!)?.dash).toBe(false);
  });

  it('agrees with the rules on what a dash is', () => {
    const fight = FIGHTS.recap!;
    const rules = battleRules(fight);
    const s = rules.init(5);
    const h = s.heroes.find((x) => x.tile !== undefined)!;
    const c = COLOURS.indexOf(h.colour);
    for (const i of legalInputs(s).filter((x) => x.act === 'move' && x.hero === c)) {
      const to = (i as { to: number }).to;
      const moved = rules.step(s, i).events.find((e) => e.e === 'move') as { dash?: boolean };
      expect(!!moved.dash).toBe(heroPath(fight, s, c, to)!.dash);
    }
  });

  it('paints walks blue and dashes yellow, the cursor brighter, and the monster\'s aim over both', () => {
    const marks = tileMarks([[3]], [], new Set([1, 3]), 2, [], new Set([2, 4]));
    expect(marks[1]).toBe('reach');
    expect(marks[4]).toBe('dash');
    expect(marks[2]).toBe('cursor-dash');
    expect(marks[3]).toBe('reach-aim');
    expect(tileMarks([], [], new Set([1]), 1)[1]).toBe('cursor-reach');
  });

  it('steps the line up at the edge of a climb', () => {
    const set = { ...SETS.stage4!, heights: flat.map((_, t) => (t === tileAt(1, 0) ? 1 : 0)) };
    const pts = pathPoints(set, [tileAt(0, 0), tileAt(1, 0)]);
    expect(pts).toHaveLength(3);
    expect(pts[1]!.y).toBeCloseTo(pts[2]!.y);
  });
});

describe('the battle log (R48)', () => {
  it('opens on the last five lines and keeps the view picked', () => {
    expect(defaultSettings().logView).toBe('compact');
    expect(parseSave(JSON.stringify({ v: 2, settings: { logView: 'full' } })).settings.logView).toBe('full');
    expect(parseSave(JSON.stringify({ v: 2, settings: { logView: 'huge' } })).settings.logView).toBe('compact');
  });

  it('heads each phase with what is being fought, and a retry with its take', () => {
    expect(logHeading('battle', 'Solvent', 0)).toBe('vs Solvent');
    expect(logHeading('giant', 'Solvent', 1)).toBe('Giant fight: Solvent (take 2)');
  });
});
