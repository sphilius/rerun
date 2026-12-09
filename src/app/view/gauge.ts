import { sightingById } from '../../sim/episode';
import { SEASON } from '../../story';

/**
 * R47: the ratings gauge. The battle no longer shows a ratings number: a
 * needle reads how tonight is going against the episode's par, so far, in four
 * bands that match the audience levels next week (under 60 % of par, under
 * 90 %, under 120 %, above). The number itself waits for the end card. "So far"
 * is the share of the episode played: phases won, plus the part of the current
 * monster's health gone. A small prior holds the needle in "Steady" at the
 * start, so the first quiet turn does not read as a disaster. Pure, so it is
 * tested without a browser.
 */
export const GAUGE_BANDS = ['Losing viewers', 'Steady', 'Trending', 'Must-see TV'] as const;
/** Pace (ratings over expected) at the top of each band but the last. */
export const GAUGE_EDGES = [0.6, 0.9, 1.2] as const;
/** The pace at the right end of the dial. */
export const GAUGE_MAX = 1.6;
/** The prior: weight, as a share of the episode, and the pace it holds. */
const PRIOR_SHARE = 0.12;
const PRIOR_PACE = 0.8;

export interface GaugeReading {
  /** Ratings over expected so far, with the prior. */
  pace: number;
  /** 0 to 1 along the dial. */
  at: number;
  /** 0 to 3: the band the needle is in. */
  band: number;
  name: (typeof GAUGE_BANDS)[number];
}

/** The par of an episode or a sighting; a fallback for a fight played on its own. */
export function parFor(id: string): number {
  return SEASON.find((e) => e.id === id)?.par ?? sightingById(id)?.par ?? 200;
}

/**
 * @param earned the ratings so far (banked plus the current fight's)
 * @param par the episode's par
 * @param progress 0 to 1, the share of the episode played
 */
export function gaugeReading(earned: number, par: number, progress: number): GaugeReading {
  const p = Math.max(0, Math.min(1, progress));
  const pace = (Math.max(0, earned) + par * PRIOR_SHARE * PRIOR_PACE) / (par * (p + PRIOR_SHARE));
  const band = pace < GAUGE_EDGES[0] ? 0 : pace < GAUGE_EDGES[1] ? 1 : pace < GAUGE_EDGES[2] ? 2 : 3;
  return { pace, at: Math.max(0, Math.min(1, pace / GAUGE_MAX)), band, name: GAUGE_BANDS[band] };
}

/** The share of an episode played: phases won, plus the part of the current fight's monster gone. */
export function episodeProgress(phase: number, phases: number, monsterHp: number, monsterMaxHp: number): number {
  const inFight = monsterMaxHp > 0 ? 1 - Math.max(0, Math.min(1, monsterHp / monsterMaxHp)) : 0;
  return Math.max(0, Math.min(1, (phase + inFight) / Math.max(1, phases)));
}
