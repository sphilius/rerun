import { describe, expect, it } from 'vitest';
import { keptLines, LOG_LINES } from '../src/app/logLines';

const line = (text: string, pin = false) => ({ text, pin });

describe('R55.1 battle log keeps the player move', () => {
  it('drops the oldest lines past the cap', () => {
    const lines = ['a', 'b', 'c', 'd', 'e'].map((t) => line(t));
    expect(keptLines(lines).map((l) => l.text)).toEqual(['b', 'c', 'd', 'e']);
  });

  it('keeps a pinned mix line while the round end fills the log', () => {
    const lines = [
      line('Marco strikes for 7.'),
      line('Marco and Ingrid: Violet Lance! 19 damage', true),
      line('Solvent smashes into Bea on Camera 1.'),
      line('The Greylings pile onto Gus on Camera 2.'),
      line('A Greyling shuffles closer.'),
      line('Solvent hits Ingrid for 2.'),
      line('Solvent takes aim.'),
    ];
    const kept = keptLines(lines);
    expect(kept).toHaveLength(LOG_LINES);
    expect(kept[0]!.text).toMatch(/Violet Lance/);
    expect(kept.at(-1)!.text).toBe('Solvent takes aim.');
  });
});
