import { describe, expect, it } from 'vitest';
import { CLIP_TWEAKS } from '../src/app/stage/models';

// R50: the rebuilt suits have thicker chest armour; Ingrid's and Leon's crossed arms must stay outside it.
describe('R50 crossed arms clear the armour', () => {
  it("swings Ingrid's crossing arm out to her side and bows her head into her palm", () => {
    expect(CLIP_TWEAKS.Stance_Blue!.LeftArm![2]).toBeGreaterThanOrEqual(25);
    expect(CLIP_TWEAKS.Stance_Blue!.Head![0]).toBeGreaterThan(10);
    expect(CLIP_TWEAKS.Stance_Blue!.RightArm![0]).toBeLessThan(-20);
  });
  it("swings both of Leon's arms out to his sides and keeps his wide feet", () => {
    expect(CLIP_TWEAKS.Stance_Green!.LeftArm![2]).toBeGreaterThanOrEqual(25);
    expect(CLIP_TWEAKS.Stance_Green!.RightArm![2]).toBeLessThanOrEqual(-25);
    expect(CLIP_TWEAKS.Stance_Green!.LeftForeArm![2]).toBeGreaterThan(0);
    expect(CLIP_TWEAKS.Stance_Green!.RightForeArm![2]).toBeLessThan(0);
    expect(CLIP_TWEAKS.Stance_Green!.RightUpLeg![2]).toBeGreaterThan(0);
  });
});
