import { describe, expect, it } from 'vitest';
import { BODY_SHARE, fitScale } from '../src/app/stage/models';
import { ASSET_INDEX } from '../src/app/assets/index.gen';

describe('fitting a model that holds something taller than itself (R50)', () => {
  it('fits a plain model by its whole box', () => {
    expect(fitScale('model:mech-volt-firefly', 2, 2.6)).toBeCloseTo(1.3);
    expect(fitScale('model:mech-volt-firefly', 0, 2.6)).toBe(1);
  });

  it("fits Grove Weevil by its body, so its lance does not shrink it", () => {
    const k = fitScale('model:mech-grove-weevil', 1.749, 2.6);
    expect(k * 1.3).toBeCloseTo(2.6);
    expect(k * 1.749).toBeGreaterThan(3.4);
  });

  it('only lists models the game ships, with a share between a half and one', () => {
    Object.entries(BODY_SHARE).forEach(([use, share]) => {
      expect(ASSET_INDEX[use], use).toBeDefined();
      expect(share).toBeGreaterThan(0.5);
      expect(share).toBeLessThan(1);
    });
  });
});
