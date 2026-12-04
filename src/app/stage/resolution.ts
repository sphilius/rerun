/**
 * R18: dynamic resolution. The sharper models cost more to draw, and a slow machine (or the software renderer
 * the checks run in) could fall far below 20 frames a second, where the stage's clock slows down with it. Each
 * second the stage looks at its average frame: when slow it draws fewer pixels, a step at a time down to half
 * size each way, and it goes back up a step when the bigger picture would still draw in time. A machine that
 * keeps up never leaves full size.
 */
export const SCALE_STEPS = [1, 0.75, 0.6, 0.5] as const;

/** Above this average frame (ms) the stage drops a step; it climbs back only while the next step up would stay under UP_MS. */
export const DOWN_MS = 40;
export const UP_MS = 25;
/** A frame this long is a load or a hidden tab, not drawing, and does not count. */
const IGNORE_MS = 500;
const WINDOW_MS = 1000;

export class FrameScale {
  private step = 0;
  private sum = 0;
  private n = 0;
  private start = -1;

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
    if (avg > DOWN_MS && this.step < SCALE_STEPS.length - 1) {
      this.step += 1;
      return this.scale;
    }
    if (this.step > 0) {
      const up = SCALE_STEPS[this.step - 1]!;
      if (avg * (up / this.scale) ** 2 < UP_MS) {
        this.step -= 1;
        return this.scale;
      }
    }
    return null;
  }
}
