import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without type declarations
import { assetIndex, indexSource, sizeProblems, validate, ASSETS_BUDGET } from '../scripts/manifest-lib.mjs';
import { assetUrl } from '../src/app/assets/assets';
import { SCRIPTS, spokenLines, voiceOf, voiceUse } from '../src/story';

const entry = { file: 'voice/dex-1.mp3', provider: 'elevenlabs', model: 'eleven_v4', prompt: 'x', date: '2026-11-30', ownAccount: true };

describe('asset index (R7.1)', () => {
  it('maps uses to files, and the game finds them under ./assets', () => {
    const idx = assetIndex([{ ...entry, use: 'voice:dex-1' }, { ...entry, file: 'a.png' }]);
    expect(idx).toEqual({ 'voice:dex-1': 'voice/dex-1.mp3' });
    expect(assetUrl('voice:dex-1', idx)).toBe('./assets/voice/dex-1.mp3');
    expect(assetUrl('voice:nobody', idx)).toBeUndefined();
    expect(indexSource([])).toContain('ASSET_INDEX');
  });

  it('refuses a malformed or repeated use', () => {
    const files = ['voice/dex-1.mp3', 'b.mp3'];
    expect(validate([{ ...entry, use: 'sound' }], files).some((p: string) => p.includes('"use"'))).toBe(true);
    expect(validate([{ ...entry, use: 'music:theme' }, { ...entry, file: 'b.mp3', use: 'music:theme' }], files).some((p: string) => p.includes('twice'))).toBe(true);
  });
});

describe('asset sizes (R7.3)', () => {
  it('a file over its kind cap fails, and so does the whole set over budget', () => {
    const a = [{ ...entry, use: 'model:laugh-track', file: 'm.glb' }];
    expect(sizeProblems(a, { 'm.glb': 400_000 })).toEqual([]);
    expect(sizeProblems(a, { 'm.glb': 3_200_000 })).toEqual([expect.stringMatching(/over the model cap/)]);
    expect(sizeProblems([], { 'x.bin': ASSETS_BUDGET + 1 })).toEqual([expect.stringMatching(/budget/)]);
    expect(sizeProblems([{ ...entry, use: 'clips:hero', file: 'c.glb' }], { 'c.glb': 400_000 })).toEqual([expect.stringMatching(/over the clips cap/)]);
  });
});

describe('voice keys (R7.1)', () => {
  it('a caption has no voice; the cast keep theirs; the monster changes with the episode', () => {
    expect(voiceOf('pilot', 'caption')).toBeNull();
    expect(voiceOf('cliffhanger', 'dex')).toBe('dex');
    expect(voiceOf('pilot', 'monster')).toBe('laugh-track');
    expect(voiceOf('series-finale', 'monster')).toBe('rerun');
  });

  it('a rewritten line gets a new key, so an old take never speaks new words', () => {
    const a = voiceUse('pilot', { who: 'dex', text: 'I always mean it.' });
    expect(a).toMatch(/^voice:dex-[0-9a-f]{8}$/);
    expect(voiceUse('pilot', { who: 'dex', text: 'I always mean it!' })).not.toBe(a);
    expect(voiceUse('pilot', { who: 'dex', text: ' I always mean it. ' })).toBe(a);
  });

  it('every episode has spoken lines, each listed once, none a caption', () => {
    for (const s of Object.values(SCRIPTS)) {
      const lines = spokenLines(s);
      expect(lines.length).toBeGreaterThan(5);
      expect(new Set(lines.map((l) => l.use)).size).toBe(lines.length);
      expect(lines.every((l) => l.line.who !== 'caption')).toBe(true);
    }
  });
});
