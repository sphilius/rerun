import { describe, expect, it } from 'vitest';
import { defaultSettings, emptySave, parseSave, recordRun, resetProgress, setInProgress, setSetting } from '../src/save/save';

describe('settings', () => {
  it('default to autoplay on, intro shown, normal speed and text, timings on', () => {
    expect(defaultSettings()).toEqual({ volume: 0.8, skipIntro: false, autoplay: true, speed: 1, textSize: 'normal', timings: true });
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

  it('erasing progress keeps the settings', () => {
    let s = setSetting(recordRun(emptySave(), 'pilot', 100, 'C'), 'autoplay', false);
    s = setInProgress(s, { episode: 'pilot', code: 'X', step: 1 });
    const r = resetProgress(s);
    expect(r.episodes).toEqual({});
    expect(r.inProgress).toBeNull();
    expect(r.settings.autoplay).toBe(false);
  });
});
