/**
 * R10: the seven forms the crew's mechs lock into, picked in the Mecha Garage
 * on top of the parts. A form needs its mechs in the story, so each giant fight
 * lists the forms it offers (`GiantDef.forms`), its default first. The default
 * is free; any other form is unlocked once in a Garage bay with season ratings.
 * Every number is a starting value for the bots to settle.
 */
import { COLOSSUS } from '../names';

export type FormId = 'colossus' | 'guardian' | 'sky-form' | 'broken-colossus' | 'siege-shell' | 'ground-knight' | 'sky-trio';

/** What a form changes on the Colossus, applied after the parts. */
export interface FormBuild {
  /** Added to the Colossus's HP. */
  hp?: number;
  /** Taken off both ends of the punch (at least 1 is left). */
  punchLess?: number;
  /** A charged punch hits this many times as hard (2 without a form that says otherwise). */
  chargedTimes?: number;
  /** A guard takes the blow shifted right by this many bits (overrides the parts'). */
  guardShift?: number;
  /** A guard shoves back a full punch. */
  fullShove?: boolean;
  /** The first blow at the building that the Colossus does not guard is stopped (shoulder domes), this many times a fight. */
  domes?: number;
  /** Each punch hits twice, each at three fifths. */
  twin?: boolean;
  /** The monster's blows on the Colossus are a quarter harder. */
  frail?: boolean;
  /** The monster aims at the building this many quarters less often. */
  aloft?: number;
}

export interface FormDef {
  id: FormId;
  name: string;
  /** The mechs that lock into it, by hero colour (0 red to 4 pink). */
  mechs: readonly number[];
  /** In ratings, to unlock its bay. 0 for a giant's default. */
  cost: number;
  does: string;
  build: FormBuild;
}

/** Every form, in code order: the byte a share code carries is the index here. */
export const FORMS: readonly FormDef[] = [
  { id: 'colossus', name: COLOSSUS, mechs: [0, 1, 2, 3, 4], cost: 0, does: 'All five, as the parts say.', build: {} },
  { id: 'guardian', name: 'Guardian', mechs: [0, 1, 2, 3, 4], cost: 140, does: 'Shoulder domes stop the first blow at the building that you do not guard.', build: { domes: 1 } },
  { id: 'sky-form', name: 'Sky Form', mechs: [0, 1, 2, 3, 4], cost: 150, does: 'Every punch hits twice at three fifths, but its blows land a quarter harder on it.', build: { twin: true, frail: true } },
  { id: 'broken-colossus', name: 'Broken Colossus', mechs: [0, 1, 2, 3], cost: 0, does: 'Four mechs in a cockpit built for five, as the parts say.', build: {} },
  { id: 'siege-shell', name: 'Siege Shell', mechs: [1, 3], cost: 120, does: '8 more HP and a drill: a charged punch hits three times as hard, but every punch is 1 softer.', build: { hp: 8, punchLess: 1, chargedTimes: 3 } },
  { id: 'ground-knight', name: 'Ground Knight', mechs: [0, 1, 3], cost: 130, does: 'Guard and sword: a guard takes a quarter of the blow, not half, and shoves back a full punch.', build: { guardShift: 2, fullShove: true } },
  { id: 'sky-trio', name: 'Sky Trio', mechs: [1, 2, 4], cost: 110, does: 'Flies over the set: the monster aims at the building a quarter less often, but every punch is 1 softer.', build: { aloft: 1, punchLess: 1 } },
];

export const formIndex = (id: FormId): number => FORMS.findIndex((f) => f.id === id);
export const isForm = (k: unknown): k is number => Number.isInteger(k) && (k as number) >= 0 && (k as number) < FORMS.length;
