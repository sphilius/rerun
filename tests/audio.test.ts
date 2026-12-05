import { describe, expect, it } from 'vitest';
import { audio, busGains, DUCK, MUSIC_TRIM } from '../src/app/audio';
import { defaultSettings } from '../src/save/save';

describe('sound (R7.2)', () => {
  it('each bus is the master times its own level (music under its trim), and mute silences all three', () => {
    const s = { ...defaultSettings(), volume: 0.5, music: 0.6, voice: 1, sfx: 0.8 };
    expect(busGains(s)).toEqual({ music: 0.3 * MUSIC_TRIM, voice: 0.5, sfx: 0.4 });
    expect(busGains({ ...s, muted: true })).toEqual({ music: 0, voice: 0, sfx: 0 });
    expect(busGains({ ...s, volume: 7, music: Number.NaN })).toEqual({ music: 0, voice: 1, sfx: 0.8 });
  });

  it('R34: each bus mutes on its own and leaves the others', () => {
    const s = { ...defaultSettings(), volume: 1, music: 1, voice: 1, sfx: 1 };
    expect(busGains({ ...s, musicMuted: true })).toEqual({ music: 0, voice: 1, sfx: 1 });
    expect(busGains({ ...s, voiceMuted: true })).toEqual({ music: MUSIC_TRIM, voice: 0, sfx: 1 });
    expect(busGains({ ...s, sfxMuted: true })).toEqual({ music: MUSIC_TRIM, voice: 1, sfx: 0 });
  });

  it('R34: by default the music bus runs at least 6 dB under the voices and effects, offsetting its louder mastering', () => {
    const g = busGains(defaultSettings());
    const db = (x: number) => 20 * Math.log10(x);
    expect(db(g.sfx) - db(g.music)).toBeGreaterThanOrEqual(6);
    expect(db(g.voice) - db(g.music)).toBeGreaterThanOrEqual(6);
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
    await expect(audio.playPlace({ kind: 'fight', episode: 'pilot' })).resolves.toBeUndefined();
    expect(() => audio.stopMusic()).not.toThrow();
  });
});
