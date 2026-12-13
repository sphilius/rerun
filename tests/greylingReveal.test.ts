import { describe, expect, it } from 'vitest';
import { PILOT } from '../src/story/pilot';
import { spokenLines } from '../src/story';

/** R50 (owner, 8 Dec): the Pilot shows who the Greylings are, and what down versus finish means, in its first fight. */
describe('R50 Greyling reveal in the Pilot', () => {
  const wave = PILOT.order.find((s) => 'phase' in s && s.phase === 0);

  it('the first Greyling down is Sal, and Marco says the rule aloud', () => {
    expect(wave && 'firstDown' in wave ? wave.firstDown : undefined).toBeTruthy();
    const said = (wave && "firstDown" in wave ? wave.firstDown ?? [] : []).map((l) => l.text).join(' ');
    expect(said).toMatch(/Sal/);
    expect(said).toMatch(/already down/);
    expect(said).toMatch(/ash/);
  });

  it('a bystander is hurt before any hero can fight, and the masks turn to the camera', () => {
    const threat = PILOT.scenes.find((s) => s.id === 'threat')!;
    const text = threat.lines.map((l) => l.text).join(' ');
    expect(text).toMatch(/Walt/);
    expect(text).toMatch(/tally light/);
  });

  it('the crew argues what they are and splits up after the fight', () => {
    const tag = PILOT.scenes.find((s) => s.id === 'tag')!;
    const who = new Set(tag.lines.map((l) => l.who));
    for (const w of ['dex', 'priya', 'sunny', 'theo', 'bea'] as const) expect(who.has(w)).toBe(true);
    expect(tag.lines.some((l) => /Treat all monsters the same/.test(l.text))).toBe(true);
  });

  it('the first-down lines are voiced like any other line', () => {
    const uses = new Set(spokenLines(PILOT).map((l) => l.line.text));
    expect(uses.has('Sal? Sal did the warm-up. Sal died in the fire.')).toBe(true);
  });
});
