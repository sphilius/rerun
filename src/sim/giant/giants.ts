import type { GiantDef, TitanBuild } from './types';
import { COLOSSUS } from '../names';

/** The Colossus before the Garage fits anything: the 2006 prop. */
const FOAM_TITAN: TitanBuild = { name: `${COLOSSUS} (foam)`, hp: 40, punch: [8, 11] };

/**
 * The Pilot's giant fight: the foam Colossus, as real as the day it was
 * built and built badly, against Solvent grown through the studio roof,
 * with the hospital two blocks east. Every number is a placeholder.
 */
export const GIANTS: Record<string, GiantDef> = {
  pilot: {
    id: 'pilot',
    monster: { id: 'laugh-track', name: 'Solvent', hp: 44, hit: [7, 11] },
    titan: FOAM_TITAN,
    building: { name: "St. Lumen's Hospital", hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 10,
    /** R59: the foam prop, the tutorial: Leon's heavy and Marco's block and cover. A good ground fight earns the Grove Driver. */
    limbs: ['rarm', 'torso'],
    groundPar: 65,
  },
  /** Episode 2: last week's ratings pay for the Colossus's first real parts, fitted in the Garage (R5). Funland, the party hall, is in the way. */
  'previously-on': {
    id: 'previously-on',
    monster: { id: 'recap', name: 'Gargolem', hp: 70, hit: [8, 13] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the shut-down car wash',
    building: { name: 'Funland party hall', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 12,
    groundPar: 70,
    /** R59: the parts on the foam prop, no Pink yet: no wings, no super. */
    limbs: ['larm', 'rarm', 'legs', 'torso'],
  },
  /** Episode 3: Inklash, grown on the audience, against the Colossus as fitted in the Garage, with Evermore Tower in the way. */
  cliffhanger: {
    id: 'cliffhanger',
    monster: { id: 'static', name: 'Inklash', hp: 70, hit: [8, 13] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the condemned studio annex',
    /** R10: Pink is gone. The Broken Colossus, the Siege Shell or the Ground Knight. */
    forms: [3, 4, 5],
    building: { name: 'Evermore Tower', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 12,
    groundPar: 85,
  },
  /** Episode 4 (R50): Rustquill, grown, against the Colossus as fitted, with the county courthouse in the way. */
  'terms-and-conditions': {
    id: 'terms-and-conditions',
    monster: { id: 'rustquill', name: 'Rustquill', hp: 98, hit: [9, 14] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the courthouse car park',
    forms: [0, 1, 2, 4, 5, 6],
    building: { name: 'the county courthouse', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 14,
    groundPar: 80,
  },
  /** Episode 7 (R50): Spoolwick, grown out of the vault, against the Colossus, with Evermore Tower in the way. */
  'master-tape': {
    id: 'master-tape',
    monster: { id: 'spoolwick', name: 'Spoolwick', hp: 98, hit: [9, 14] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the Evermore archive',
    forms: [0, 1, 2, 4, 5, 6],
    building: { name: 'Evermore Tower', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 14,
    groundPar: 80,
  },
  /** Episode 5 (R6): Loopwyrm, grown on the biggest audience yet, against the Colossus as fitted, with Evermore's broadcast mast in the way. */
  'series-finale': {
    id: 'series-finale',
    monster: { id: 'rerun', name: 'Loopwyrm', hp: 98, hit: [9, 14] },
    titan: FOAM_TITAN,
    garage: true,
    block: 'the old Spectrum Five! backlot',
    /** R10: all five mechs: the Colossus, the Guardian, the Sky Form, and the three smaller forms. */
    forms: [0, 1, 2, 4, 5, 6],
    building: { name: 'the Evermore broadcast mast', hp: 20 },
    buildingAimQuarters: 2,
    finisherBelowPct: 40,
    finisherDmg: 25,
    maxRounds: 14,
    groundPar: 80,
  },
};
