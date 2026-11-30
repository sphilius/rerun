import { describe, expect, it } from 'vitest';
import { openingTheme } from '../src/app/opening';

describe('the opening titles pick their music', () => {
  it('plays the sung theme when it ships', () => {
    expect(openingTheme((u) => u === 'music:theme-song' || u === 'music:theme')).toBe('music:theme-song');
  });
  it('falls back to the instrumental without it', () => {
    expect(openingTheme((u) => u === 'music:theme')).toBe('music:theme');
  });
});
