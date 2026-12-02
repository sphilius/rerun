/**
 * The stop-motion look (R7.13): the stage keeps animating at the screen's
 * rate, but a new picture is shown only on each held frame, about 12 a
 * second, and every puppet sits a hair off where it was last frame, as if
 * set by hand. It changes what is drawn, never the fight.
 */

/** Held frames a second. */
export const STOP_MOTION_FPS = 12;

/** The held frame a moment falls in, counted from the page's start. */
export function heldFrame(ms: number, fps: number = STOP_MOTION_FPS): number {
  return Math.floor((Math.max(0, ms) * fps) / 1000);
}

/** How far a puppet sits off its place on a held frame: a few millimetres and a fraction of a degree, the same for the same frame and puppet. */
export function boil(frame: number, puppet: number): { x: number; z: number; ry: number } {
  const n = (k: number): number => {
    let h = (Math.imul(frame | 0, 0x9e3779b1) ^ Math.imul((puppet | 0) + 1, 0x85ebca6b) ^ Math.imul(k, 0xc2b2ae35)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    return ((h ^ (h >>> 15)) >>> 0) / 0xffffffff - 0.5;
  };
  return { x: n(1) * 0.012, z: n(2) * 0.012, ry: n(3) * 0.014 };
}
