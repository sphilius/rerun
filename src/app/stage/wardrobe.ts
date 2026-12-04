import type * as THREE from 'three';

/**
 * R7.16: what a hero can be seen in. The capsule (body and head, with the
 * visor or sash on it) is the street-clothes puppet and the stand-in; a suit
 * model, once loaded, replaces all of it while the hero is suited up.
 */
export interface Wardrobe {
  capsule: THREE.Object3D[];
  trim: THREE.Object3D[];
  /** Suit models by colour; null while one loads or when there is none. */
  suits: Map<number, THREE.Object3D | null>;
  suit: THREE.Object3D | null;
  /** R16: the Meshy street-clothes model, once loaded; worn out of the suit in place of the capsule. */
  street?: THREE.Object3D | null;
}

/**
 * Dresses the hero in the suit of `colour` (null: street clothes), showing
 * exactly one of the suit models or the capsule. Returns true when that suit
 * has not been asked for yet, so the caller starts loading it; it is marked
 * as loading here.
 */
export function wear(w: Wardrobe, colour: number | null): boolean {
  const model = colour === null ? null : w.suits.get(colour);
  const fetch = colour !== null && model === undefined;
  if (fetch) w.suits.set(colour, null);
  w.suits.forEach((m) => m && (m.visible = m === model));
  w.suit = model ?? null;
  const street = !w.suit && w.street ? w.street : null;
  if (w.street) w.street.visible = !!street;
  w.capsule.forEach((o) => (o.visible = !w.suit && !street));
  if (w.suit || street) w.trim.forEach((o) => (o.visible = false));
  return fetch;
}
