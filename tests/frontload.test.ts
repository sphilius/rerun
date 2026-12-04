import { describe, expect, it } from 'vitest';
import { PILOT } from '../src/story/pilot';

/** R15: OpenGame's automated playtest stopped at its 15th action, before the Pilot's first fight had started. */
describe('R15 front-load', () => {
  it('reads at most 8 story lines before the first fight of the Pilot', () => {
    let lines = 0;
    for (const step of PILOT.order) {
      if ('scene' in step) lines += PILOT.scenes.find((s) => s.id === step.scene)!.lines.length;
      else if ('phase' in step) {
        lines += step.intro?.length ?? 0;
        break;
      }
    }
    expect(lines).toBeLessThanOrEqual(8);
  });
});
