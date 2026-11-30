import { describe, expect, it } from 'vitest';
import { BrickBuilding, hash01 } from '../src/app/stage/bricks';

const spec = { width: 3, height: 6, depth: 2, cols: 4, rows: 10, layers: 2, colour: 0xcccccc };
const settle = (b: BrickBuilding, from: number) => {
  for (let t = from; t < from + 20_000; t += 16) if (!b.update(t, 0.016) && t > from + 2000) break;
};

describe('the brick collapse (stage, visual only)', () => {
  it('scatters by a hash of the index, the same every time', () => {
    expect(hash01(7)).toBe(hash01(7));
    expect(hash01(7)).not.toBe(hash01(8));
    for (let i = 0; i < 100; i++) expect(hash01(i)).toBeGreaterThanOrEqual(0), expect(hash01(i)).toBeLessThan(1);
  });

  it('loses bricks from the top as it takes damage, and they land as rubble', () => {
    const b = new BrickBuilding(spec);
    expect(b.top()).toBeCloseTo(6);
    b.crumbleTo(0.5, 0);
    expect(b.top()).toBeLessThan(6);
    settle(b, 0);
    expect(b.update(30_000, 0.016)).toBe(false);
  });

  it('comes all the way down when it falls, and when something goes through it', () => {
    const a = new BrickBuilding(spec);
    a.collapse(0);
    expect(a.top()).toBe(0);
    const c = new BrickBuilding(spec);
    c.blast(0, 1);
    expect(c.top()).toBe(0);
    settle(c, 0);
    expect(c.update(40_000, 0.016)).toBe(false);
  });
});
