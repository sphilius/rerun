import { describe, expect, it } from 'vitest';
import { boil, heldFrame, STOP_MOTION_FPS } from '../src/app/stage/stopMotion';

describe('stop-motion look', () => {
  it('holds each picture for a twelfth of a second', () => {
    expect(STOP_MOTION_FPS).toBe(12);
    expect(heldFrame(0)).toBe(0);
    expect(heldFrame(83)).toBe(0);
    expect(heldFrame(84)).toBe(1);
    expect(heldFrame(1000)).toBe(12);
    expect(heldFrame(-50)).toBe(0);
  });

  it('nudges a puppet the same way for the same frame, and differently on the next', () => {
    expect(boil(40, 2)).toEqual(boil(40, 2));
    expect(boil(41, 2)).not.toEqual(boil(40, 2));
    expect(boil(40, 3)).not.toEqual(boil(40, 2));
  });

  it('keeps every nudge tiny: under a centimetre and half a degree', () => {
    for (let f = 0; f < 500; f++) {
      for (let p = 0; p < 6; p++) {
        const b = boil(f, p);
        expect(Math.abs(b.x)).toBeLessThanOrEqual(0.006);
        expect(Math.abs(b.z)).toBeLessThanOrEqual(0.006);
        expect(Math.abs(b.ry)).toBeLessThanOrEqual(0.007);
      }
    }
  });

  it('moves over a range of frames rather than sitting still', () => {
    const xs = new Set(Array.from({ length: 24 }, (_, f) => boil(f, 0).x.toFixed(5)));
    expect(xs.size).toBeGreaterThan(20);
  });
});
