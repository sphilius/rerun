import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FIGHTS, SETS, battleRules, legalInputs, tileAt, walksFor } from '../src/sim/battle';
import { approach, facingAngle, lookAngle, tileMarks, tileWorld, TILE, LEVEL } from '../src/app/stage/board';
import { battleCues } from '../src/app/view/model';

/** R8.8: the board on the stage, worked out without WebGL. */
const set = SETS.stage4!;

describe('the board on the stage (R8.8)', () => {
  it('lays the far row away from the camera and stands units on the set pieces', () => {
    const far = tileWorld(set, tileAt(0, 0));
    const near = tileWorld(set, tileAt(5, 5));
    expect(far.z).toBeLessThan(near.z);
    expect(near.x - far.x).toBeCloseTo(5 * TILE);
    expect(tileWorld(set, tileAt(0, 0)).y).toBeCloseTo(2 * LEVEL);
    expect(tileWorld(set, tileAt(1, 4)).y).toBeCloseTo(LEVEL);
    expect(tileWorld(set, tileAt(2, 5)).y).toBe(0);
  });

  it('turns a model to its facing and toward a point', () => {
    const forward = (r: number) => new THREE.Vector3(Math.sin(r), 0, Math.cos(r));
    expect(forward(facingAngle(0)).z).toBeCloseTo(-1);
    expect(forward(facingAngle(1)).x).toBeCloseTo(1);
    expect(forward(facingAngle(2)).z).toBeCloseTo(1);
    expect(forward(facingAngle(3)).x).toBeCloseTo(-1);
    const a = tileWorld(set, tileAt(2, 5));
    const b = tileWorld(set, tileAt(2, 1));
    expect(forward(lookAngle(a, b)).z).toBeCloseTo(-1);
  });

  it('stops a lunge short of its target', () => {
    const from = new THREE.Vector3(0, 0, 4);
    const to = new THREE.Vector3(0, 0, 0);
    expect(approach(from, to, 1).z).toBeCloseTo(1);
    expect(approach(to, to, 1).equals(to)).toBe(true);
  });

  it('marks the cursor over the reach, the reach (orange in an aim) over the aim, the aim over grey', () => {
    const marks = tileMarks([[1, 2]], [2, 3], new Set([2, 4, 5]), 5);
    expect(marks.slice(0, 6)).toEqual(['none', 'aim', 'reach-aim', 'grey', 'reach', 'cursor-reach']);
    expect(tileMarks([], [], new Set(), 7)[7]).toBe('cursor');
  });

  it('cues a move, a stalk and the squads for the stage', () => {
    const rules = battleRules(FIGHTS.recap!);
    let s = rules.init(3);
    // R40.4: a plain walk (a dash cue carries dash: true).
    const move = legalInputs(s).find((i) => i.act === 'move' && walksFor(FIGHTS.recap!, s, s.heroes[i.hero]!).walk.includes((i as { to: number }).to))!;
    s = rules.step(s, move);
    expect(battleCues(s.events)).toEqual([{ kind: 'move', hero: move.hero, to: (move as { to: number }).to }]);
    for (let i = 0; i < 40 && !battleCues(s.events).some((c) => c.kind === 'stalk') && s.outcome === 'ongoing'; i++) {
      s = rules.step(s, legalInputs(s).find((x) => x.act === 'play')!);
    }
    expect(battleCues(s.events).some((c) => c.kind === 'stalk' && Array.isArray(c.aims))).toBe(true);
  });
});

describe('one aim, one playback (R8.10)', async () => {
  const { attacksIn } = await import('../src/bots/bots');
  const { playGroups } = await import('../src/app/stage/stage');

  it('counts an aim that hits three heroes as one monster attack, and every squad attack on its own', () => {
    expect(
      attacksIn([
        { e: 'monster-hit', target: 0, dmg: 3, aim: 0 },
        { e: 'monster-hit', target: 1, dmg: 3, aim: 0 },
        { e: 'monster-hit', target: 2, dmg: 3, aim: 1 },
        { e: 'squad-attack', squad: 0, target: 1, dmg: 2 },
        { e: 'monster-hit', target: 1, dmg: 3 },
      ]),
    ).toBe(4);
  });

  it("plays one aim's hits (and the suit breaks they cause) together", () => {
    const groups = playGroups([
      { kind: 'monster-hit', target: 0, dmg: 3, aim: 0 },
      { kind: 'suit-break', hero: 0 },
      { kind: 'monster-hit', target: 1, dmg: 3, aim: 0 },
      { kind: 'monster-hit', target: 2, dmg: 3, aim: 1 },
      { kind: 'won' },
    ]);
    expect(groups.map((g) => g.length)).toEqual([3, 1, 1]);
  });
});
