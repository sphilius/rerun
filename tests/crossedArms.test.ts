import { describe, expect, it } from 'vitest';
import { CLIP_TWEAKS } from '../src/app/stage/models';

// R50: the rebuilt suits have thicker chest armour; Ingrid's and Leon's crossed arms must sit in front of it.
describe('R50 crossed arms clear the armour', () => {
  it("swings Ingrid's crossing arm forward and opens her forearm", () => {
    expect(CLIP_TWEAKS.Stance_Blue!.LeftArm![0]).toBeLessThanOrEqual(-15);
    expect(CLIP_TWEAKS.Stance_Blue!.LeftForeArm![2]).toBeGreaterThan(0);
  });
  it("swings both of Leon's arms forward and keeps his wide feet", () => {
    expect(CLIP_TWEAKS.Stance_Green!.LeftArm![0]).toBeLessThanOrEqual(-15);
    expect(CLIP_TWEAKS.Stance_Green!.RightArm![0]).toBeLessThanOrEqual(-15);
    expect(CLIP_TWEAKS.Stance_Green!.RightUpLeg![2]).toBeGreaterThan(0);
  });
});
