import { describe, expect, it } from 'vitest';
import { finisherPace, sparkCount } from '../src/app/stage/juice';
import { DANGER_SHARE, dangerOf } from '../src/app/view/danger';
import { parseSave } from '../src/save/save';

describe('R21 fight juice', () => {
  it('throws more sparks for a bigger hit, capped, and a third of them with reduced motion', () => {
    expect(sparkCount(2, false)).toBeLessThan(sparkCount(12, false));
    expect(sparkCount(500, false)).toBe(48);
    expect(sparkCount(0, false)).toBeGreaterThan(0);
    expect(sparkCount(12, true)).toBe(Math.ceil(sparkCount(12, false) / 3));
  });

  it('slows the finisher, but not with reduced motion', () => {
    expect(finisherPace(false)).toBeLessThan(1);
    expect(finisherPace(false)).toBeGreaterThan(0.2);
    expect(finisherPace(true)).toBe(1);
  });

  it('puts the red vignette up only for a standing body at or under the threshold', () => {
    expect(dangerOf([{ hp: 30, maxHp: 30 }])).toBe(false);
    expect(dangerOf([{ hp: 30, maxHp: 30 }, { hp: 9, maxHp: 30 }])).toBe(true);
    expect(dangerOf([{ hp: 0, maxHp: 30 }])).toBe(false);
    expect(dangerOf([{ hp: Math.floor(40 * DANGER_SHARE) + 1, maxHp: 40 }])).toBe(false);
  });

  it('keeps the reduce-motion setting in the save', () => {
    expect(parseSave(JSON.stringify({ v: 2, settings: { reducedMotion: true } })).settings.reducedMotion).toBe(true);
    expect(parseSave(null).settings.reducedMotion).toBe(false);
  });
});
