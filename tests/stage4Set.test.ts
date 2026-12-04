import { describe, expect, it } from 'vitest';
import { STAGE4_FOG } from '../src/app/stage/dressing';

describe('Stage 4 (R23)', () => {
  it('sinks the set in dark plum haze that starts past the board and ends before the far wall', () => {
    const c = STAGE4_FOG.colour;
    const [r, g, b] = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    expect(r).toBeGreaterThan(g);
    expect(b).toBeGreaterThan(g);
    expect(Math.max(r, g, b)).toBeLessThan(64);
    expect(STAGE4_FOG.near).toBeGreaterThan(9);
    expect(STAGE4_FOG.far).toBeLessThan(40);
    expect(STAGE4_FOG.near).toBeLessThan(STAGE4_FOG.far);
  });
});
