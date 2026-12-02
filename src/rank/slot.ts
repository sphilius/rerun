import type { ReportCard } from '../sim/episode';

/**
 * Evermore's time slot for a run: the seed of the owner's hero-ranking idea
 * (29 Nov). Popularity (ratings against the episode's par) and performance
 * (the mission numbers on the report card) are graded apart, then combined
 * into a slot, so a later rank system can reweigh them. Display only: it
 * changes no fight. Pure, so the same run always gets the same slot.
 */
export type Grade = 'A' | 'B' | 'C' | 'D';

export const SLOTS = ['Prime Time', 'Late Night', 'Daytime', 'Graveyard Slot'] as const;
export type Slot = (typeof SLOTS)[number] | 'Off the Air';

export interface SlotResult {
  popularity: Grade;
  performance: Grade;
  /** 0 to 100 after deductions, shown beside the grade. */
  performancePoints: number;
  slot: Slot;
  /** Evermore's note on the slot. */
  note: string;
}

/** Deductions from 100 for the performance grade. Placeholders until the rank system is designed. */
export const PERFORMANCE_COSTS = { retry: 25, heroDowned: 10, suitBreak: 5, buildingLost: 20 } as const;

export function performancePoints(r: ReportCard): number {
  const c = PERFORMANCE_COSTS;
  const lost = 100 - c.retry * r.retries - c.heroDowned * r.heroesDowned - c.suitBreak * r.suitBreaks - c.buildingLost * r.buildingsLost;
  return Math.max(0, lost);
}

export function popularityGrade(ratings: number, par: number): Grade {
  const x = ratings / Math.max(1, par);
  return x >= 0.9 ? 'A' : x >= 0.6 ? 'B' : x >= 0.35 ? 'C' : 'D';
}

export function performanceGrade(points: number): Grade {
  return points >= 85 ? 'A' : points >= 65 ? 'B' : points >= 40 ? 'C' : 'D';
}

const POINTS: Record<Grade, number> = { A: 3, B: 2, C: 1, D: 0 };

const NOTES: Record<Slot, string> = {
  'Prime Time': 'Myers wants you at eight tonight.',
  'Late Night': 'Good enough for after the news.',
  Daytime: 'Between the cooking shows.',
  'Graveyard Slot': 'Three in the morning, after the infomercials.',
  'Off the Air': 'The network cut the feed.',
};

export function halcyonSlot(report: ReportCard, par: number, won: boolean): SlotResult {
  const points = performancePoints(report);
  const popularity = popularityGrade(won ? report.ratings : 0, par);
  const performance = performanceGrade(points);
  const sum = POINTS[popularity] + POINTS[performance];
  const slot: Slot = !won ? 'Off the Air' : sum >= 6 ? 'Prime Time' : sum >= 4 ? 'Late Night' : sum >= 2 ? 'Daytime' : 'Graveyard Slot';
  return { popularity, performance, performancePoints: points, slot, note: NOTES[slot] };
}
