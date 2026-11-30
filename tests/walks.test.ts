import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { stepWalks, WALK_RATE } from '../src/app/stage/models';

function puppet() {
  const calls: number[] = [];
  const mixer = { time: 0, update(d: number) { this.time += d; calls.push(d); }, setTime(t: number) { this.time = t; } };
  const g = new THREE.Group();
  g.userData.walk = { mixer, last: null };
  const root = new THREE.Group();
  root.add(g);
  return { root, g, mixer, calls };
}

describe('rigged models walk only while they move', () => {
  it('stays in its standing pose while still', () => {
    const p = puppet();
    stepWalks(p.root, 0.1);
    stepWalks(p.root, 0.1);
    expect(p.calls).toEqual([]);
    expect(p.mixer.time).toBe(0);
  });

  it('walks while it crosses the floor, at the walk rate', () => {
    const p = puppet();
    stepWalks(p.root, 0.1);
    p.g.position.x += 0.2;
    stepWalks(p.root, 0.1);
    expect(p.calls).toHaveLength(1);
    expect(p.calls[0]).toBeCloseTo(0.1 * WALK_RATE);
  });

  it('snaps back to standing when it stops', () => {
    const p = puppet();
    stepWalks(p.root, 0.1);
    p.g.position.z += 0.3;
    stepWalks(p.root, 0.1);
    expect(p.mixer.time).toBeGreaterThan(0);
    stepWalks(p.root, 0.1);
    expect(p.mixer.time).toBe(0);
  });
});
