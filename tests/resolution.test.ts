import { describe, expect, it } from 'vitest';
import { BACKOFF_MS, FrameScale, SCALE_STEPS } from '../src/app/stage/resolution';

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

describe('FrameScale (R18 dynamic resolution, R63 climb rule)', () => {
  it('stays at full size on a machine that keeps up', () => {
    const fs = new FrameScale();
    expect(run(fs, 0, 16.7, 10).seen).toEqual([]);
    expect(fs.scale).toBe(1);
  });

  it('steps down while slow, to half size and no lower', () => {
    const fs = new FrameScale();
    const { seen } = run(fs, 0, 250, 10);
    expect(seen).toEqual([...SCALE_STEPS.slice(1)]);
    expect(fs.scale).toBe(0.5);
  });

  it('does not drop for one slow second (a load)', () => {
    const fs = new FrameScale();
    let { t } = run(fs, 0, 16.7, 3);
    ({ t } = run(fs, t, 60, 1.05));
    expect(run(fs, t, 16.7, 5).seen).toEqual([]);
    expect(fs.scale).toBe(1);
  });

  it('climbs back to full size on a 60 Hz screen once the slow part is over (the R18 rule never could)', () => {
    const fs = new FrameScale();
    let { t } = run(fs, 0, 60, 2.1);
    expect(fs.scale).toBe(0.75);
    // 16.7 ms is all a 60 Hz screen ever reports: it keeps the 50 fps floor, so the stage tries full size again.
    ({ t } = run(fs, t, 16.7, BACKOFF_MS / 1000 + 3));
    expect(fs.scale).toBe(1);
  });

  it('stays down while the smaller picture is only just keeping up', () => {
    const fs = new FrameScale();
    let { t } = run(fs, 0, 60, 2.1);
    expect(fs.scale).toBe(0.75);
    // 30 ms a frame (33 fps): not slow enough to drop again, not quick enough to climb.
    run(fs, t, 30, 30);
    expect(fs.scale).toBe(0.75);
  });

  it('waits twice as long after each bounce, so it cannot flicker between sizes', () => {
    const fs = new FrameScale();
    // A machine where full size draws in 60 ms and 0.75 in 16.7 ms.
    let t = 0;
    const climbs: number[] = [];
    while (t < 120_000) {
      const ms = fs.scale === 1 ? 60 : 16.7;
      const s = fs.tick(t, ms);
      if (s === 1) climbs.push(t);
      t += ms;
    }
    expect(climbs.length).toBeGreaterThanOrEqual(2);
    expect(climbs.length).toBeLessThanOrEqual(4);
    const gaps = climbs.slice(1).map((c, i) => c - climbs[i]!);
    gaps.slice(1).forEach((g, i) => expect(g).toBeGreaterThan(gaps[i]!));
  });

  it('does not count a long stall (a load or a hidden tab)', () => {
    const fs = new FrameScale();
    let t = 0;
    for (let i = 0; i < 30; i++, t += 16.7) fs.tick(t, 16.7);
    expect(fs.tick(t + 2000, 2000)).toBeNull();
    expect(fs.scale).toBe(1);
  });
});
