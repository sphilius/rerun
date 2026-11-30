import type { GiantDef, TitanBuild } from './types';

/** The Colossus before the Garage fits anything: the 2006 prop. */
const FOAM_TITAN: TitanBuild = { name: 'Chroma Colossus (foam)', hp: 40, punch: [8, 11] };

/**
 * The Pilot's giant fight: the foam Chroma Colossus, as real as the day it was
 * built and built badly, against Laugh Track grown through the studio roof,
 * with the hospital two blocks east. Every number is a placeholder.
 */
export const GIANTS: Record<string, GiantDef> = {
  pilot: {
    id: 'pilot',
    monster: { id: 'laugh-track', name: 'Laugh Track', hp: 40, hit: [7, 11] },
    titan: FOAM_TITAN,
    building: { name: "St. Lumen's Hospital", hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
  /** Episode 2: last week's ratings pay for the Colossus's first real parts, fitted in the Garage (R5). Funland, the party hall, is in the way. */
  'previously-on': {
    id: 'previously-on',
    monster: { id: 'recap', name: 'The Recap', hp: 52, hit: [7, 11] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the shut-down car wash',
    building: { name: 'Funland party hall', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
  /** Episode 3: Static, grown on the audience, against the Colossus as fitted in the Garage, with Evermore Tower in the way. */
  cliffhanger: {
    id: 'cliffhanger',
    monster: { id: 'static', name: 'Static', hp: 52, hit: [7, 11] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the condemned studio annex',
    building: { name: 'Evermore Tower', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
  /** Episode 4 (R6): The Rerun, grown on the biggest audience yet, against the Colossus as fitted, with Evermore's broadcast mast in the way. */
  'series-finale': {
    id: 'series-finale',
    monster: { id: 'rerun', name: 'The Rerun', hp: 56, hit: [7, 11] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the old Chroma Crew! backlot',
    building: { name: 'the Evermore broadcast mast', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 6,
  },
};
