import type { GiantDef } from './types';

/**
 * The Pilot's giant fight: the foam Prism Titan, as real as the day it was
 * built and built badly, against Laugh Track grown through the studio roof,
 * with the hospital two blocks east. Every number is a placeholder.
 */
export const GIANTS: Record<string, GiantDef> = {
  pilot: {
    id: 'pilot',
    monster: { id: 'laugh-track', name: 'Laugh Track', hp: 40, hit: [7, 11] },
    titan: { name: 'Prism Titan (foam)', hp: 40, punch: [8, 11] },
    building: { name: "St. Lumen's Hospital", hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
  /** Episode 2: the ratings bought the Titan its first real part, a steel fist. Funland, the party hall, is in the way. */
  'previously-on': {
    id: 'previously-on',
    monster: { id: 'recap', name: 'The Recap', hp: 46, hit: [7, 11] },
    titan: { name: 'Prism Titan (steel fist)', hp: 40, punch: [10, 13] },
    building: { name: 'Funland party hall', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
  /** Episode 3: Static, grown on the audience, against the Titan's steel fist, with Halcyon Tower in the way. */
  cliffhanger: {
    id: 'cliffhanger',
    monster: { id: 'static', name: 'Static', hp: 46, hit: [7, 11] },
    titan: { name: 'Prism Titan (steel fist)', hp: 40, punch: [10, 13] },
    building: { name: 'Halcyon Tower', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
};
