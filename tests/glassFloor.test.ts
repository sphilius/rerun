import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SETS, TILES, panelOf } from '../src/sim/battle';
import { BoardView, LAMP_FOCUS, LAMP_OPACITY, SEAM_DIM, SEAM_LIT, SEAM_TINT, heroGlow, seamGeometry, seamLight, softMask } from '../src/app/stage/board';
import { HERO_HEX } from '../src/app/battleText';

const set = SETS.stage4!;

describe('the glass floor (R23)', () => {
  it('fades a soft mask from full in the middle to nothing at the edge, in every channel', () => {
    const m = softMask(8, true);
    const at = (x: number, y: number) => m[(y * 8 + x) * 4 + 1]!;
    expect(at(3, 3)).toBeGreaterThan(150);
    expect(at(3, 3)).toBeGreaterThan(at(1, 3));
    expect(at(0, 0)).toBe(0);
    const sq = softMask(8, false);
    expect(sq[(3 * 8 + 3) * 4 + 3]).toBe(255);
    expect(sq[1]).toBe(sq[3]);
  });

  it('runs a seam round every tile, mostly white with a hint of its panel colour, bright at the edge and dark inward', () => {
    const g = seamGeometry(set);
    expect(g.getAttribute('position').count).toBe(TILES * 20);
    const col = g.getAttribute('color');
    const c = new THREE.Color(0xe8e4ee).lerp(new THREE.Color(HERO_HEX[panelOf(0)]!), SEAM_TINT);
    expect(col.getX(0)).toBeCloseTo(c.r);
    expect(col.getX(2)).toBe(0);
  });

  it('dims the seams of grey tiles and keeps the lit ones bright', () => {
    const g = seamGeometry(set);
    const lit = Array.from({ length: TILES }, (_, t) => t !== 0);
    seamLight(g, lit);
    const col = g.getAttribute('color');
    const base = g.getAttribute('base');
    expect(col.getX(0)).toBeCloseTo(base.getX(0) * SEAM_DIM);
    expect(col.getX(20)).toBeCloseTo(base.getX(20) * SEAM_LIT);
  });

  it("lights the picked hero's own panels and leaves the rest faint", () => {
    const view = new BoardView(set);
    view.light(Array.from({ length: TILES }, () => true));
    view.focusPanels(2);
    view.lamps.forEach((l, t) => expect(l.material.opacity).toBe(panelOf(t) === 2 ? LAMP_FOCUS : LAMP_OPACITY));
    view.focusPanels(-1);
    view.lamps.forEach((l) => expect(l.material.opacity).toBe(LAMP_OPACITY));
  });

  it('puts a soft glow in the hero colour flat under their feet', () => {
    const g = heroGlow(0xff0000);
    expect((g.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0xff0000);
    expect(g.rotation.x).toBeCloseTo(-Math.PI / 2);
  });

  it('flattens a set piece for a film shot: the block hides and its seams and panel drop to the floor', () => {
    const view = new BoardView(set);
    const raised = set.heights.findIndex((h) => h > 0);
    const before = view.seams.geometry.getAttribute('position').getY(raised * 20);
    expect(before).toBeGreaterThan(0.1);
    view.flatten([raised, 7]);
    expect(view.tops[raised]!.visible).toBe(false);
    expect(view.tops[7]!.visible).toBe(true);
    expect(view.seams.geometry.getAttribute('position').getY(raised * 20)).toBeLessThan(0.05);
    expect(view.seams.geometry.getAttribute('position').count).toBe(TILES * 20);
  });
});
