import { describe, expect, it } from 'vitest';
import { HUD_CSS } from '../src/app/hud';
import { shortForm } from '../src/app/phaseScreen';
import { COLOSSUS } from '../src/sim/names';

describe('the move tray title (R30)', () => {
  it('stays on one line inside the tray, so a long title never runs under the buttons', () => {
    const rule = HUD_CSS.split('\n').find((l) => l.startsWith('.rr-menu-title {'));
    expect(rule).toBeDefined();
    expect(rule).toContain('white-space: nowrap');
    expect(rule).toContain('text-overflow: ellipsis');
    expect(rule).toContain('right: 12px');
  });

  it("names the Colossus's form without its parts", () => {
    expect(shortForm('Guardian (wrecking arm, steel frame, spotlight)')).toBe('Guardian');
    expect(shortForm(COLOSSUS)).toBe(COLOSSUS);
  });
});
