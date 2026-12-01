import { partsOf } from '../../sim/garage';
import type { GiantDef } from '../../sim/giant';

/**
 * R7.19: the crew's five insect mechs (Meshy models) and the forms they lock
 * into for each giant fight, as the scripts tell it. The Pilot wakes Kiln
 * Mantis and Tide Whirligig under the foam prop; Previously On adds Volt
 * Firefly; Cliffhanger adds Grove Weevil, four in a cockpit built for five;
 * the Series Finale adds Aurora Moth and the real Chroma Colossus. View only:
 * the fight is the same whichever form is drawn.
 */
export type Mech = 'kiln-mantis' | 'tide-whirligig' | 'volt-firefly' | 'grove-weevil' | 'aurora-moth';

export const MECHS: readonly Mech[] = ['kiln-mantis', 'tide-whirligig', 'volt-firefly', 'grove-weevil', 'aurora-moth'];

/** Flying mechs come in from above, the rest along the ground. */
export const FLIES: ReadonlySet<Mech> = new Set<Mech>(['volt-firefly', 'aurora-moth']);

const CREW: Record<string, number> = { pilot: 2, 'previously-on': 3, cliffhanger: 4, 'series-finale': 5 };

/** The mechs that arrive for a giant fight, in the order they came into the story. */
export function mechsFor(giantId: string): Mech[] {
  return MECHS.slice(0, CREW[giantId] ?? 0);
}

/**
 * The combined form's model use, or null when the Colossus is still the
 * foam prop with the mechs inside it (the Pilot and Previously On). In the
 * finale the fitted body picks one of the three five-mech forms: the foam
 * body the classic Colossus, the steel frame the heavy Guardian, the bounce
 * core the light Skyform.
 */
export function formFor(def: Pick<GiantDef, 'id' | 'fitted'>): string | null {
  const n = CREW[def.id] ?? 0;
  if (n === 4) return 'model:combo-no-pink';
  if (n < 5) return null;
  const body = def.fitted === undefined ? 'foam-body' : partsOf(def.fitted)[1]!.id;
  return body === 'steel-frame' ? 'model:combo-b-guardian' : body === 'bounce-core' ? 'model:combo-c-skyform' : 'model:combo-a-colossus';
}
