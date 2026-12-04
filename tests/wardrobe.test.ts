import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { wear, type Wardrobe } from '../src/app/stage/wardrobe';

function hero(): Wardrobe & { body: THREE.Object3D; visor: THREE.Object3D } {
  const body = new THREE.Object3D();
  const head = new THREE.Object3D();
  const visor = new THREE.Object3D();
  const sash = new THREE.Object3D();
  return { body, visor, capsule: [body, head], trim: [visor, sash], suits: new Map(), suit: null };
}

const shown = (w: Wardrobe) => [...w.suits.values()].filter((m) => m?.visible).length + (w.capsule[0]!.visible ? 1 : 0);

describe('a hero wears one thing at a time', () => {
  it('asks for a suit once, and keeps the capsule on while it loads', () => {
    const w = hero();
    expect(wear(w, 0)).toBe(true);
    expect(wear(w, 0)).toBe(false);
    expect(w.suit).toBeNull();
    expect(w.body.visible).toBe(true);
  });

  it('swaps the capsule and its visor for the suit once it has loaded', () => {
    const w = hero();
    wear(w, 0);
    const suit = new THREE.Group();
    w.suits.set(0, suit);
    wear(w, 0);
    expect(w.suit).toBe(suit);
    expect([suit.visible, w.body.visible, w.visor.visible]).toEqual([true, false, false]);
    expect(shown(w)).toBe(1);
  });

  it('goes back to street clothes when the suit breaks', () => {
    const w = hero();
    const suit = new THREE.Group();
    w.suits.set(0, suit);
    wear(w, 0);
    expect(wear(w, null)).toBe(false);
    expect([suit.visible, w.body.visible, w.suit]).toEqual([false, true, null]);
  });

  it('changes suits when the colours are retuned, showing only the new one', () => {
    const w = hero();
    const red = new THREE.Group();
    const blue = new THREE.Group();
    w.suits.set(0, red).set(1, blue);
    wear(w, 0);
    wear(w, 1);
    expect([red.visible, blue.visible]).toEqual([false, true]);
    expect(shown(w)).toBe(1);
  });

  it('stays in the capsule when a suit has no model', () => {
    const w = hero();
    w.suits.set(3, null);
    expect(wear(w, 3)).toBe(false);
    expect(w.body.visible).toBe(true);
  });

  it('R16: out of the suit, wears the street-clothes model in place of the capsule once it loads', () => {
    const w = hero();
    const street = new THREE.Group();
    w.street = street;
    wear(w, null);
    expect([street.visible, w.body.visible, w.visor.visible]).toEqual([true, false, false]);
    const suit = new THREE.Group();
    w.suits.set(0, suit);
    wear(w, 0);
    expect([suit.visible, street.visible, w.body.visible]).toEqual([true, false, false]);
    wear(w, null);
    expect([suit.visible, street.visible, w.body.visible]).toEqual([false, true, false]);
  });
});
