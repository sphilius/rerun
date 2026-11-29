import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without type declarations
import { modelsUsed, validate } from '../scripts/manifest-lib.mjs';

const good = {
  file: 'monsters/laugh-track.glb',
  provider: 'meshy',
  model: 'meshy-5',
  prompt: 'a giant TV-studio monster',
  date: '2026-12-01',
  ownAccount: true,
};

describe('asset manifest', () => {
  it('accepts a complete entry whose file ships', () => {
    expect(validate([good], [good.file])).toEqual([]);
  });

  it('flags shipped files that are not logged, and logged files that do not ship', () => {
    expect(validate([], ['music/theme.mp3'])).toEqual([expect.stringMatching(/not in assets\/manifest/)]);
    expect(validate([good], [])).toEqual([expect.stringMatching(/no such file/)]);
  });

  it('flags missing fields, pre-kickoff dates and sponsor assets not made on the owner account', () => {
    const problems = validate(
      [{ ...good, prompt: '', date: '2026-11-01', ownAccount: undefined }],
      [good.file],
    ) as string[];
    expect(problems.some((p) => p.includes('"prompt"'))).toBe(true);
    expect(problems.some((p) => p.includes('kickoff'))).toBe(true);
    expect(problems.some((p) => p.includes('own account'))).toBe(true);
  });

  it('builds the models-used list, skipping hand-made and procedural assets', () => {
    const list = modelsUsed([
      good,
      { ...good, file: 'b.glb' },
      { ...good, file: 'c.mp3', provider: 'elevenlabs', model: 'eleven-music' },
      { ...good, file: 'd.png', provider: 'hand-made', model: 'none' },
    ]);
    expect(list).toEqual(['elevenlabs: eleven-music (1 asset)', 'meshy: meshy-5 (2 assets)']);
  });
});
