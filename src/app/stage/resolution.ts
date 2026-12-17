/**
 * R18: dynamic resolution. The sharper models cost more to draw, and a slow machine (or the software renderer
 * the checks run in) could fall far below 20 frames a second, where the stage's clock slows down with it. Each
 * second the stage looks at its average frame: when slow it draws fewer pixels, a step at a time down to half
 * size each way. A machine that keeps up never leaves full size.
 *
 * R63: the old climb rule ("the next step up would still draw in under 25 ms") could never pass on a 60 Hz
 * screen, where every frame reads about 16.7 ms whatever the GPU spends, so one slow second during a load
 * left the battle at 0.75 or 0.6 for the rest of the session (measured on the Intel laptop, 16 Dec). Now a
 * drop needs two slow seconds in a row (a load is one), and the stage tries the next step up after two
 * seconds that keep the owner's 50 fps floor. If that step turns out too slow it drops again and waits
 * twice as long before the next try, so it cannot bounce.
 */
export const SCALE_STEPS = [1, 0.75, 0.6, 0.5] as const;

/** A second averaging over this (ms, 25 fps) is slow; two in a row drop a step. */
export const DOWN_MS = 40;
/** A second averaging under this (ms, the owner's 50 fps median floor, 17 Dec 11:11 UTC) keeps up; two in a row climb a step. */
export const UP_MS = 1000 / 50;
/** After a drop, the first try back up waits this long (ms); each later drop doubles it, up to BACKOFF_MAX_MS. */
export const BACKOFF_MS = 8000;
export const BACKOFF_MAX_MS = 64000;
/** A frame this long is a load or a hidden tab, not drawing, and does not count. */
const IGNORE_MS = 500;
const WINDOW_MS = 1000;

export class FrameScale {
  private step = 0;
  private sum = 0;
  private n = 0;
  private start = -1;
  private slow = 0;
  private quick = 0;
  private backoff = BACKOFF_MS / 2;
  private climbAt = 0;

  get scale(): number {
    return SCALE_STEPS[this.step]!;
  }

  /** Feeds one frame at time t (ms) that took ms; returns the new scale when it changes, else null. */
  tick(t: number, ms: number): number | null {
    if (this.start < 0) this.start = t;
    if (ms > 0 && ms < IGNORE_MS) {
      this.sum += ms;
      this.n += 1;
    }
    if (t - this.start < WINDOW_MS) return null;
    const avg = this.n ? this.sum / this.n : 0;
    this.start = t;
    this.sum = 0;
    this.n = 0;
    if (!avg) return null;
    this.slow = avg > DOWN_MS ? this.slow + 1 : 0;
    this.quick = avg < UP_MS ? this.quick + 1 : 0;
    if (this.slow >= 2 && this.step < SCALE_STEPS.length - 1) {
      this.step += 1;
      this.slow = 0;
      this.quick = 0;
      this.backoff = Math.min(BACKOFF_MAX_MS, this.backoff * 2);
      this.climbAt = t + this.backoff;
      return this.scale;
    }
    if (this.quick >= 2 && this.step > 0 && t >= this.climbAt) {
      this.step -= 1;
      this.quick = 0;
      return this.scale;
    }
    return null;
  }
}
