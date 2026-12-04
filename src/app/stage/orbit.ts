import * as THREE from 'three';

/**
 * R25: the grid fight's camera, turned round the board in eighths of a turn
 * (Q and E, the left and right arrows, or a drag). The board stays centred at
 * every turn; R25.2 brings it lower than R8.8's, so the set pieces read as pieces.
 * Pure: where the camera sits for a turn, and which way on the board a screen
 * arrow points, so the cursor still goes where the arrow says.
 */
export const VIEW_STEPS = 8;
/** Where the camera looks at turn 0, and where it sits from there. */
export const GRID_LOOK = new THREE.Vector3(0.6, 0.2, 1.1);
export const GRID_OFFSET = new THREE.Vector3(0, 8.2, 11.2);

const UP = new THREE.Vector3(0, 1, 0);

/** The yaw of a turn, in radians: one step is 45 degrees, counter-clockwise seen from above. */
export const yawOf = (turn: number): number => (turn * Math.PI * 2) / VIEW_STEPS;

/** The camera's place and aim for a yaw. */
export function gridView(yaw: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const look = GRID_LOOK.clone().applyAxisAngle(UP, yaw);
  const pos = GRID_LOOK.clone().add(GRID_OFFSET).applyAxisAngle(UP, yaw);
  return { pos, look };
}

/** A turn kept in 0..7. */
export const wrapTurn = (turn: number): number => ((turn % VIEW_STEPS) + VIEW_STEPS) % VIEW_STEPS;

/** The nearest way round from yaw `from` to turn `to`'s yaw, as a yaw near `from`. */
export function nearestYaw(from: number, to: number): number {
  const target = yawOf(to);
  const full = Math.PI * 2;
  return target + Math.round((from - target) / full) * full;
}

/**
 * Which board direction (0 north, 1 east, 2 south, 3 west, as `nextCursor` takes it) a screen arrow
 * (0 up, 1 right, 2 down, 3 left) points at the camera's yaw. At a diagonal the arrow takes the board
 * direction a little clockwise of it, so every arrow still lands on a different direction.
 */
export function boardDir(screen: 0 | 1 | 2 | 3, yaw: number): 0 | 1 | 2 | 3 {
  const a = yaw - (screen * Math.PI) / 2 - 1e-3;
  const v = new THREE.Vector3(0, 0, -1).applyAxisAngle(UP, a);
  const dirs: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let best = 0;
  let score = -Infinity;
  dirs.forEach(([x, z], k) => {
    const d = x * v.x + z * v.z;
    if (d > score) {
      score = d;
      best = k;
    }
  });
  return best as 0 | 1 | 2 | 3;
}

/** Points on the board the camera must see: its corners and edges (a little in), its middle, and the same at a hero's chest. */
const SIGHTS: THREE.Vector3[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((z) => [0, 1.4].map((y) => new THREE.Vector3(x * 4, y, z * 4))));
const ray = new THREE.Ray();
const hit = new THREE.Vector3();

/**
 * R25: whether a piece of set dressing (its bounds) stands between the camera at `eye` and the board, so the
 * turned view would look through it: the line to any sight point enters the box more than a step short of the point.
 * Anything within a few steps of the lens blocks too. A box the camera stands inside (a wall round the whole set) is
 * entered behind the board, so it never blocks.
 */
export function blocksBoard(box: THREE.Box3, eye: THREE.Vector3): boolean {
  if (box.containsPoint(eye)) return false;
  if (box.distanceToPoint(eye) < 3) return true;
  return SIGHTS.some((p) => {
    const far = eye.distanceTo(p);
    ray.set(eye, p.clone().sub(eye).normalize());
    return ray.intersectBox(box, hit) !== null && eye.distanceTo(hit) < far - 1.2;
  });
}
