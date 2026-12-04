import { describe, expect, it } from 'vitest';
import { FrameScale, SCALE_STEPS } from '../src/app/stage/resolution';

/** Feeds `seconds` of frames of `ms` each from time t, returning the scales seen. */
function run(fs: FrameScale, t: number, ms: number, seconds: number): { t: number; seen: number[] } {
  const seen: number[] = [];
  const end = t + seconds * 1000;
  for (; t < end; t += ms) {
    const s = fs.tick(t, ms);
    if (s !== null) seen.push(s);
  }
  return { t, seen };
}

describe('FrameScale (R18 dynamic resolution)', () => {
  it('stays at full size on a machine that keeps up', () => {
    const fs = new FrameScale();
    expect(run(fs, 0, 16.7, 10).seen).toEqual([]);
    expect(fs.scale).toBe(1);
  });

  it('steps down a step a second while slow, to half size and no lower', () => {
    const fs = new FrameScale();
    const { seen } = run(fs, 0, 250, 10);
    expect(seen).toEqual([...SCALE_STEPS.slice(1)]);
    expect(fs.scale).toBe(0.5);
  });

  it('climbs back once the bigger picture would draw in time, without bouncing', () => {
    const fs = new FrameScale();
    let { t } = run(fs, 0, 60, 1.1);
    expect(fs.scale).toBe(0.75);
    // 30 ms at 0.75 would be about 53 ms at full size: stay.
    ({ t } = run(fs, t, 30, 5));
    expect(fs.scale).toBe(0.75);
    // 12 ms at 0.75 is about 21 ms at full size: go back up.
    run(fs, t, 12, 2);
    expect(fs.scale).toBe(1);
  });

  it('does not count a long stall (a load or a hidden tab)', () => {
    const fs = new FrameScale();
    let t = 0;
    for (let i = 0; i < 30; i++, t += 16.7) fs.tick(t, 16.7);
    expect(fs.tick(t + 2000, 2000)).toBeNull();
    expect(fs.scale).toBe(1);
  });
});
