import { FORMS, partsOf, type FormId } from '../../sim/garage';
import type { GiantDef } from '../../sim/giant';

/**
 * R7.19: the crew's five insect mechs (Meshy models) and the forms they lock
 * into for each giant fight, as the scripts tell it. The Pilot wakes Kiln
 * Mantis and Tide Whirligig under the foam prop; Previously On adds Volt
 * Firefly; Cliffhanger adds Grove Weevil, four in a cockpit built for five;
 * the Series Finale adds Aurora Moth and the real Colossus. View only:
 * the fight is the same whichever form is drawn.
 */
export type Mech = 'kiln-mantis' | 'tide-whirligig' | 'volt-firefly' | 'grove-weevil' | 'aurora-moth';

export const MECHS: readonly Mech[] = ['kiln-mantis', 'tide-whirligig', 'volt-firefly', 'grove-weevil', 'aurora-moth'];

/** Flying mechs come in from above, the rest along the ground. */
export const FLIES: ReadonlySet<Mech> = new Set<Mech>(['volt-firefly', 'aurora-moth']);

/**
 * R50 (owner, 12 Dec): all five morphers flare in the Pilot, so all five mechs
 * come to every giant fight; a mech whose pilot has walked away flies itself,
 * its seat empty, until they come back.
 */
const CREW: Record<string, number> = { pilot: 5, 'previously-on': 5, cliffhanger: 5, 'terms-and-conditions': 5, 'finale-part-one': 5, 'master-tape': 5, 'series-finale': 5 };

/** R50: the giant fights where the mechs climb into the 2006 foam prop instead of locking together: only the Pilot's. */
const IN_THE_PROP: ReadonlySet<string> = new Set(['pilot']);

/** The mechs that arrive for a giant fight, in the order they came into the story. */
export function mechsFor(giantId: string): Mech[] {
  return MECHS.slice(0, CREW[giantId] ?? 0);
}

/** R10: each form's model. */
export const FORM_MODELS: Record<FormId, string> = {
  'colossus': 'model:combo-a-colossus',
  guardian: 'model:combo-b-guardian',
  'sky-form': 'model:combo-c-skyform',
  'broken-colossus': 'model:combo-no-pink',
  'siege-shell': 'model:combo-siege-shell',
  'ground-knight': 'model:combo-ground-knight',
  'sky-trio': 'model:combo-sky-trio',
};

/** R10: the form a giant shows: the one fitted, else the fight's default; undefined for a fight with no forms. */
const shownForm = (def: Pick<GiantDef, 'form' | 'forms'>): number | undefined => def.form ?? def.forms?.[0];

/**
 * The combined form's model use, or null when the Colossus is still the
 * foam prop with the mechs inside it (R50: the Pilot only). Since
 * R10 the form picked in the Garage's bays decides it. A giant without forms
 * keeps the R7.19 rule: four mechs make the form with no Pink, and in the
 * finale the fitted body picks one of the three five-mech forms.
 */
export function formFor(def: Pick<GiantDef, 'id' | 'fitted' | 'form' | 'forms'>): string | null {
  const k = shownForm(def);
  if (k !== undefined) return FORM_MODELS[FORMS[k]!.id];
  if (IN_THE_PROP.has(def.id)) return null;
  const n = CREW[def.id] ?? 0;
  if (n === 4) return 'model:combo-no-pink';
  if (n < 5) return null;
  const body = def.fitted === undefined ? 'foam-body' : partsOf(def.fitted)[1]!.id;
  return body === 'steel-frame' ? 'model:combo-b-guardian' : body === 'bounce-core' ? 'model:combo-c-skyform' : 'model:combo-a-colossus';
}

/** R36: the 2006 prop as a model: which one and how tall. */
export interface Prop {
  model: string;
  height: number;
}

/**
 * R36: while the Colossus is still the 2006 prop (formFor gives null: the
 * Pilot), it is drawn as the Colossus model in its own bold
 * colours, a head shorter than the real one (7.6 against 8.4), instead of
 * the code-drawn boxes. Owner, 6 Dec: no pastels, as bold and vibrant as the
 * rest of the game. Null when a real form stands there.
 */
export function propFor(def: Pick<GiantDef, 'id' | 'fitted' | 'form' | 'forms'>): Prop | null {
  return formFor(def) ? null : { model: FORM_MODELS.colossus, height: 7.6 };
}

/** R10: the mechs that fly in and lock together: the form's own (a mech's index is its pilot's colour), else the crew so far. */
export function dockingMechs(def: Pick<GiantDef, 'id' | 'form' | 'forms'>): Mech[] {
  const k = shownForm(def);
  return k === undefined ? mechsFor(def.id) : FORMS[k]!.mechs.map((c) => MECHS[c]!);
}
