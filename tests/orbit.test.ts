import { describe, expect, it } from 'vitest';
import { GRID_LOOK, VIEW_STEPS, boardDir, gridView, nearestYaw, wrapTurn, yawOf } from '../src/app/stage/orbit';

describe('R25 the turning grid camera', () => {
  it('keeps the board in front at every turn, the same height and distance', () => {
    const d0 = gridView(0).pos.distanceTo(gridView(0).look);
    for (let t = 0; t < VIEW_STEPS; t++) {
      const v = gridView(yawOf(t));
      expect(v.pos.distanceTo(v.look)).toBeCloseTo(d0, 6);
      expect(v.pos.y).toBeCloseTo(gridView(0).pos.y, 6);
      expect(Math.hypot(v.look.x, v.look.z)).toBeCloseTo(Math.hypot(GRID_LOOK.x, GRID_LOOK.z), 6);
    }
  });

  it('sits lower than the old camera (10.4 up over 9 back)', () => {
    const v = gridView(0);
    const pitch = Math.atan2(v.pos.y - v.look.y, Math.hypot(v.pos.x - v.look.x, v.pos.z - v.look.z));
    expect(pitch).toBeLessThan(Math.atan2(10.4, 9) - 0.1);
    expect(v.pos.z).toBeGreaterThan(0);
  });

  it('points the arrows the way the screen says at every turn', () => {
    expect([0, 1, 2, 3].map((s) => boardDir(s as 0, 0))).toEqual([0, 1, 2, 3]);
    // A quarter turn puts the camera on the east side, looking west.
    expect(boardDir(0, yawOf(2))).toBe(3);
    expect(boardDir(0, yawOf(4))).toBe(2);
    for (let t = 0; t < VIEW_STEPS; t++) {
      const dirs = [0, 1, 2, 3].map((s) => boardDir(s as 0, yawOf(t)));
      expect(new Set(dirs).size).toBe(4);
    }
  });

  it('wraps turns and eases the short way round', () => {
    expect(wrapTurn(-1)).toBe(7);
    expect(wrapTurn(8)).toBe(0);
    expect(nearestYaw(yawOf(7), 0)).toBeCloseTo(yawOf(8), 6);
    expect(nearestYaw(0, 7)).toBeCloseTo(-yawOf(1), 6);
  });
});

describe('R25 scenery that steps aside', () => {
  it('moves a flat standing between the camera and the board, and keeps one behind the board or round the set', async () => {
    const THREE = await import('three');
    const { blocksBoard } = await import('../src/app/stage/orbit');
    const eye = gridView(0).pos;
    const between = new THREE.Box3(new THREE.Vector3(-3, 0, 9.8), new THREE.Vector3(3, 7.5, 10.2));
    const behind = new THREE.Box3(new THREE.Vector3(-3, 0, -9), new THREE.Vector3(3, 6, -8));
    const round = new THREE.Box3(new THREE.Vector3(-20, -1, -20), new THREE.Vector3(20, 15, 20));
    const floor = new THREE.Box3(new THREE.Vector3(-30, -0.1, -30), new THREE.Vector3(30, 0, 30));
    expect(blocksBoard(between, eye)).toBe(true);
    expect(blocksBoard(behind, eye)).toBe(false);
    expect(blocksBoard(round, eye)).toBe(false);
    expect(blocksBoard(floor, eye)).toBe(false);
    // Turned half way round, the flat behind the board is now in front of it.
    expect(blocksBoard(behind, gridView(yawOf(4)).pos)).toBe(true);
  });
});
