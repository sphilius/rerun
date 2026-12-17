import type { GiantDef, TitanBuild } from '../giant/types';
import { FORMS } from './forms';
import { COLOSSUS } from '../names';

/**
 * The Garage (R5): the Colossus rebuilt for real one part at a time, from
 * what each cast member brings. Three slots, three parts each; the first of
 * each slot is the 2006 foam prop and costs nothing. A loadout is one part per
 * slot, written as one number from 0 to 26 (arms * 9 + body * 3 + rig), which
 * is what a share code carries. Costs are paid in ratings outside the sim.
 * Every name and number is a placeholder for the owner to change.
 */
export type SlotId = 'arms' | 'body' | 'rig';
export const SLOTS: readonly SlotId[] = ['arms', 'body', 'rig'];
export const SLOT_NAMES: Record<SlotId, string> = { arms: 'Arms', body: 'Body', rig: 'Rig' };

export interface PartDef {
  id: string;
  slot: SlotId;
  name: string;
  /** How the Colossus's name says it: "Full Spectrum (steel fist, foam body, foam sword)". */
  short: string;
  /** Who brings it, for the Garage screen. */
  from: string;
  /** In ratings. 0 for the foam prop's parts. */
  cost: number;
  /** One line on what it changes. */
  does: string;
  /** What it sets on the Colossus. */
  build: Partial<TitanBuild> & { finisherBelowPct?: number; finisherDmg?: number; flairBonus?: number };
}

export const PARTS: Record<SlotId, readonly PartDef[]> = {
  arms: [
    { id: 'foam-arms', slot: 'arms', name: 'Foam arms', short: 'foam arms', from: 'The 2006 prop', cost: 0, does: 'Punch 8 to 11.', build: { punch: [8, 11] } },
    { id: 'steel-fist', slot: 'arms', name: 'Steel fist', short: 'steel fist', from: 'Ingrid, with last week\'s ratings', cost: 90, does: 'Punch 11 to 14.', build: { punch: [11, 14] } },
    {
      id: 'wrecking-arm',
      slot: 'arms',
      name: 'Wrecking arm',
      short: 'wrecking arm',
      from: 'Marco, from a stunt yard',
      cost: 160,
      does: 'Punch 7 to 10, but the first charged punch throws the monster through the condemned block: extra damage and ratings, and the block comes down.',
      build: { punch: [7, 10], knockThrough: true },
    },
  ],
  body: [
    { id: 'foam-body', slot: 'body', name: 'Foam body', short: 'foam body', from: 'The 2006 prop', cost: 0, does: '36 HP. A guard takes half the blow.', build: { hp: 36 } },
    {
      id: 'steel-frame',
      slot: 'body',
      name: 'Steel frame',
      short: 'steel frame',
      from: 'The Evermore catalogue',
      cost: 140,
      does: '54 HP. A guard shoves back a full punch.',
      build: { hp: 54, fullShove: true },
    },
    {
      id: 'bounce-core',
      slot: 'body',
      name: 'Bounce core',
      short: 'bounce core',
      from: 'Dolly, a bouncy-castle blower',
      cost: 130,
      does: '40 HP. A guard or a cover bounces the blow back into the Colossus: the next heavy is charged, and pays 4 more.',
      build: { hp: 40, guardCharges: true },
    },
  ],
  rig: [
    { id: 'foam-sword', slot: 'rig', name: 'Foam sword', short: 'foam sword', from: 'The 2006 prop', cost: 0, does: 'Full Spectrum opens at a full meter.', build: { finisherBelowPct: 40 } },
    {
      id: 'spotlight',
      slot: 'rig',
      name: 'Studio spotlight',
      short: 'spotlight',
      from: 'Evermore\'s lighting truss',
      cost: 150,
      does: 'Full Spectrum opens at 85 on the meter and hits for 60, a finishing blow pays 15 more, and every perfect press pays 2 more.',
      build: { finisherBelowPct: 55, finisherDmg: 30, flairBonus: 15 },
    },
    {
      id: 'scaffold-brace',
      slot: 'rig',
      name: 'Scaffold brace',
      short: 'scaffold brace',
      from: 'Leon, from the building he sued',
      cost: 120,
      does: 'The building takes half of any blow the Colossus does not cover, so the Colossus can keep swinging. Full Spectrum opens at a full meter.',
      build: { finisherBelowPct: 40, brace: true },
    },
  ],
};

export type Loadout = readonly [arms: number, body: number, rig: number];

/** How many loadouts there are: 3 parts in each of 3 slots. */
export const LOADOUTS = 27;
/** The foam prop, as it came out of Storage C. */
export const FOAM_LOADOUT = 0;

export const loadoutCode = (l: Loadout): number => l[0] * 9 + l[1] * 3 + l[2];

export function loadoutOf(code: number): Loadout {
  if (!Number.isInteger(code) || code < 0 || code >= LOADOUTS) throw new RangeError(`no loadout ${code}`);
  return [Math.floor(code / 9), Math.floor(code / 3) % 3, code % 3];
}

export const isLoadout = (code: unknown): code is number => Number.isInteger(code) && (code as number) >= 0 && (code as number) < LOADOUTS;

/** The parts of a loadout, arms first. */
export const partsOf = (code: number): [PartDef, PartDef, PartDef] => {
  const l = loadoutOf(code);
  return [PARTS.arms[l[0]]!, PARTS.body[l[1]]!, PARTS.rig[l[2]]!];
};

export const partById = (id: string): PartDef | undefined => SLOTS.flatMap((s) => PARTS[s]).find((p) => p.id === id);

/** The loadout code for one part per slot, by id. */
export function loadoutFromIds(ids: Record<SlotId, string>): number {
  const at = (slot: SlotId) => {
    const k = PARTS[slot].findIndex((p) => p.id === ids[slot]);
    if (k < 0) throw new RangeError(`no ${slot} part ${ids[slot]}`);
    return k;
  };
  return loadoutCode([at('arms'), at('body'), at('rig')]);
}

/**
 * The giant fight with the Colossus built from a loadout. Pure: the same def and
 * code always give the same Colossus. A def that was already fitted is returned
 * as it is, so calling it twice is safe.
 */
export function titanFor(def: GiantDef, code: number, formAt?: number): GiantDef {
  if (def.fitted !== undefined) return def;
  const parts = partsOf(code);
  const form = def.forms?.length ? (formAt ?? def.forms[0]!) : undefined;
  const formName = form === undefined ? COLOSSUS : FORMS[form]!.name;
  const titan: TitanBuild = { name: `${formName} (${parts.map((p) => p.short).join(', ')})`, hp: def.titan.hp, punch: def.titan.punch };
  let finisherBelowPct = def.finisherBelowPct;
  let finisherDmg = def.finisherDmg;
  let flairBonus = def.flairBonus;
  for (const { build } of parts) {
    const { finisherBelowPct: f, finisherDmg: fd, flairBonus: b, ...rest } = build;
    Object.assign(titan, rest);
    if (f !== undefined) finisherBelowPct = f;
    if (fd !== undefined) finisherDmg = fd;
    if (b !== undefined) flairBonus = b;
  }
  let buildingAimQuarters = def.buildingAimQuarters;
  if (form !== undefined) {
    const { hp, punchLess, aloft, ...rest } = FORMS[form]!.build;
    if (hp) titan.hp += hp;
    if (punchLess) titan.punch = [Math.max(1, titan.punch[0] - punchLess), Math.max(1, titan.punch[1] - punchLess)];
    if (aloft) buildingAimQuarters = Math.max(0, buildingAimQuarters - aloft);
    Object.assign(titan, rest);
  }
  const out: GiantDef = { ...def, fitted: code, titan, finisherBelowPct, finisherDmg, buildingAimQuarters };
  if (form !== undefined) out.form = form;
  if (flairBonus !== undefined) out.flairBonus = flairBonus;
  return out;
}

/** Ratings to buy every part of a loadout that is not owned yet. */
export const priceOf = (code: number, owned: readonly string[]): number =>
  partsOf(code).reduce((sum, p) => sum + (owned.includes(p.id) || p.cost === 0 ? 0 : p.cost), 0);
