import { describe, expect, it } from 'vitest';
import { audio, busGains, DUCK } from '../src/app/audio';
import { defaultSettings } from '../src/save/save';

describe('sound (R7.2)', () => {
  it('each bus is the master times its own level, and mute silences all three', () => {
    const s = { ...defaultSettings(), volume: 0.5, music: 0.6, voice: 1, sfx: 0.8 };
    expect(busGains(s)).toEqual({ music: 0.3, voice: 0.5, sfx: 0.4 });
    expect(busGains({ ...s, muted: true })).toEqual({ music: 0, voice: 0, sfx: 0 });
    expect(busGains({ ...s, volume: 7, music: Number.NaN })).toEqual({ music: 0, voice: 1, sfx: 0.8 });
  });

  it('music ducks to about a third under a voice', () => {
    expect(DUCK).toBeGreaterThan(0.2);
    expect(DUCK).toBeLessThan(0.5);
  });

  it('with no sound device every call is silent and returns at once', async () => {
    await expect(audio.say('voice:dex-00000000')).resolves.toBeUndefined();
    await expect(audio.playMusic('music:theme')).resolves.toBeUndefined();
    expect(() => audio.sfx('sfx:strike')).not.toThrow();
    expect(() => audio.hush()).not.toThrow();
  });
});
