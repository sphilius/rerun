import { describe, expect, it } from 'vitest';
import { PILOT } from '../src/story/pilot';
import { muteKey, soundLabel } from '../src/app/audio';
import { episodeRules, type EpisodeState } from '../src/sim/episode';
import { heroActions } from '../src/app/view/model';
import { COLD_OPEN, COLD_OPEN_FIGHT, COLD_OPEN_PATH, coachFor, coldOpenOver, coldOpenStart } from '../src/app/view/coldOpen';

/** R15: OpenGame's automated playtest stopped at its 15th action, before the Pilot's first fight had started. */
describe('R15 front-load', () => {
  it('reads at most 8 story lines before the first fight of the Pilot', () => {
    let lines = 0;
    for (const step of PILOT.order) {
      if ('scene' in step) lines += PILOT.scenes.find((s) => s.id === step.scene)!.lines.length;
      else if ('phase' in step) {
        lines += step.intro?.length ?? 0;
        break;
      }
    }
    expect(lines).toBeLessThanOrEqual(8);
  });
});

describe('R15.2 cold open', () => {
  const rules = episodeRules(COLD_OPEN);
  const labels = (s: EpisodeState, hero: number) => heroActions(s.battle!, hero, COLD_OPEN_FIGHT);

  it('lands the guided strike, raises the ratings with the pose, and plays Violet Lance', () => {
    let s = coldOpenStart();
    const seen: string[][] = [];
    const ratings = [s.battle!.ratings];
    for (const input of COLD_OPEN_PATH) {
      s = rules.step(s, input);
      seen.push(s.battle!.events.map((e) => e.e));
      ratings.push(s.battle!.ratings);
    }
    // R40: two strikes, a pose, a cover of the camera crew (R49: its own action, not Guard), then the mix.
    expect(seen[0]).toContain('strike');
    expect(seen[0]).not.toContain('miss');
    expect(seen[1]).toContain('strike');
    expect(seen[1]).not.toContain('miss');
    expect(seen[2]).toContain('play');
    expect(seen[3]).toContain('cover');
    expect(seen[3]).not.toContain('camera-hit');
    expect(seen[4]).toContain('mix');
    expect(seen[4]).not.toContain('miss');
    expect(s.battle!.mixesUsed).toEqual(['violet']);
    expect(ratings[1]!).toBeGreaterThan(ratings[0]!);
    expect(ratings[3]!).toBeGreaterThan(ratings[2]!);
    expect(ratings[5]!).toBeGreaterThan(ratings[4]!);
    expect(coldOpenOver(s, 5)).toBe(true);
  });

  it('coaches a button that is on the menu at every guided step', () => {
    let s = coldOpenStart();
    const lit = (hero: number, picking: string | null) => {
      const c = coachFor(s.battle!, picking)!;
      expect(c).not.toBeNull();
      const opts = labels(s, hero);
      const pool = picking ? opts.find((o) => o.label === picking)!.targets!.map((t) => t.label) : opts.map((o) => o.label);
      expect(pool.some((l) => c.match.test(l))).toBe(true);
      return c.text;
    };
    expect(lit(0, null)).toMatch(/two actions/);
    s = rules.step(s, COLD_OPEN_PATH[0]!);
    expect(lit(0, null)).toMatch(/Strike again/);
    s = rules.step(s, COLD_OPEN_PATH[1]!);
    expect(lit(1, null)).toMatch(/Pose/);
    s = rules.step(s, COLD_OPEN_PATH[2]!);
    expect(lit(1, null)).toMatch(/Hold\.\.\., then Cover the crew/);
    expect(lit(1, 'Hold...')).toMatch(/Cover the crew/);
    s = rules.step(s, COLD_OPEN_PATH[3]!);
    expect(lit(0, null)).toMatch(/Mix/);
    expect(lit(0, 'Mix...')).toMatch(/Violet Lance/);
    s = rules.step(s, COLD_OPEN_PATH[4]!);
    expect(coachFor(s.battle!, null)).toBeNull();
  });

  it('ends after a few turns even off the guided path', () => {
    expect(coldOpenOver(coldOpenStart(), 6)).toBe(true);
    expect(coldOpenOver(coldOpenStart(), 0)).toBe(false);
  });
});

describe('R15.3 sound button and M', () => {
  it('M mutes outside a fight and a text box; in a fight M moves the hero', () => {
    expect(muteKey('m', 'BODY', false)).toBe(true);
    expect(muteKey('M', 'DIV', false)).toBe(true);
    expect(muteKey('m', 'BODY', true)).toBe(false);
    expect(muteKey('m', 'INPUT', false)).toBe(false);
    expect(muteKey('n', 'BODY', false)).toBe(false);
  });

  it('the sound button says whether sound is on', () => {
    expect(soundLabel(false)).toMatch(/Sound on/);
    expect(soundLabel(true)).toBe('Sound off');
  });
});
