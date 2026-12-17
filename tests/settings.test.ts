import { describe, expect, it } from 'vitest';
import { defaultSettings, emptySave, parseSave, recordRun, resetProgress, setInProgress, setSetting } from '../src/save/save';

describe('settings', () => {
  it('default to autoplay on, intro shown, normal speed and text, timings on, sound on (R7), stop-motion off (R14), rehearsal tips on with none seen (R20.6), motion not reduced (R21)', () => {
    expect(defaultSettings()).toEqual({ volume: 0.8, music: 0.5, voice: 1, sfx: 0.8, muted: false, musicMuted: false, voiceMuted: false, sfxMuted: false, skipIntro: false, autoplay: true, speed: 1, textSize: 'normal', timings: true, stopMotion: false, tips: true, tipsSeen: [], reducedMotion: false, logView: 'compact', friendlyFire: true });
  });

  it('each setting survives a save, and bad values fall back to the default', () => {
    let s = emptySave();
    s = setSetting(s, 'speed', 2);
    s = setSetting(s, 'textSize', 'large');
    s = setSetting(s, 'timings', false);
    expect(parseSave(JSON.stringify(s)).settings).toMatchObject({ speed: 2, textSize: 'large', timings: false });
    const bad = JSON.stringify({ v: 2, settings: { speed: 5, textSize: 'huge', timings: 'no' }, episodes: {} });
    expect(parseSave(bad).settings).toEqual(defaultSettings());
  });

  it('R7: the sound levels and mute survive a save; a save from before R7 gets the defaults', () => {
    let s = setSetting(setSetting(emptySave(), 'music', 0.2), 'muted', true);
    expect(parseSave(JSON.stringify(s)).settings).toMatchObject({ music: 0.2, muted: true, voice: 1 });
    const old = JSON.stringify({ v: 2, settings: { volume: 0.5 }, episodes: {} });
    expect(parseSave(old).settings).toMatchObject({ volume: 0.5, music: 0.5, voice: 1, sfx: 0.8, muted: false });
    s = setSetting(emptySave(), 'sfx', 3 as number);
    expect(parseSave(JSON.stringify(s)).settings.sfx).toBe(0.8);
  });

  it('R34: each bus mute survives a save on its own', () => {
    const s = setSetting(setSetting(emptySave(), 'musicMuted', true), 'sfxMuted', true);
    expect(parseSave(JSON.stringify(s)).settings).toMatchObject({ muted: false, musicMuted: true, voiceMuted: false, sfxMuted: true });
    expect(parseSave(JSON.stringify({ v: 2, settings: { musicMuted: 'yes' }, episodes: {} })).settings.musicMuted).toBe(false);
  });

  it('erasing progress keeps the settings', () => {
    let s = setSetting(recordRun(emptySave(), 'pilot', 100, 'C'), 'autoplay', false);
    s = setInProgress(s, { episode: 'pilot', code: 'X', step: 1 });
    const r = resetProgress(s);
    expect(r.episodes).toEqual({});
    expect(r.inProgress).toBeNull();
    expect(r.settings.autoplay).toBe(false);
  });
});
