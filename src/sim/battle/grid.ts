/**
 * The grid battle (R8): a 6 by 6 board of studio-lot tiles with set pieces of
 * height 0 to 2. A tile is a number, y * 6 + x, with y = 0 the far row (the
 * monster's side) and y = 5 the near row (the heroes'). Distance is counted in
 * steps along rows and columns. Integer-only, like the rest of the sim.
 */
export const GRID_W = 6;
export const GRID_H = 6;
export const TILES = GRID_W * GRID_H;

/** Facing: 0 north (toward the far row), 1 east, 2 south (toward the heroes), 3 west. */
export type Facing = 0 | 1 | 2 | 3;
const STEP: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export const tileX = (t: number): number => t % GRID_W;
export const tileY = (t: number): number => (t / GRID_W) | 0;
export const tileAt = (x: number, y: number): number => y * GRID_W + x;
export const onBoard = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const isTile = (t: unknown): t is number => Number.isInteger(t) && (t as number) >= 0 && (t as number) < TILES;

/** Steps between two tiles along rows and columns. */
export const distance = (a: number, b: number): number => Math.abs(tileX(a) - tileX(b)) + Math.abs(tileY(a) - tileY(b));

/** The tiles one step away, in facing order (north, east, south, west), on the board. */
export function neighbours(t: number): number[] {
  const x = tileX(t);
  const y = tileY(t);
  const out: number[] = [];
  for (const [dx, dy] of STEP) if (onBoard(x + dx, y + dy)) out.push(tileAt(x + dx, y + dy));
  return out;
}

/** The tile one step from `t` in direction `f`, or -1 off the board. */
export function stepFrom(t: number, f: Facing): number {
  const [dx, dy] = STEP[f]!;
  const x = tileX(t) + dx;
  const y = tileY(t) + dy;
  return onBoard(x, y) ? tileAt(x, y) : -1;
}

/** The facing that looks most directly from `from` toward `to` (rows win ties, so a unit straight ahead stays ahead). */
export function facingToward(from: number, to: number): Facing {
  const dx = tileX(to) - tileX(from);
  const dy = tileY(to) - tileY(from);
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 0 : 2;
  return dx > 0 ? 1 : 3;
}

/**
 * Where an attacker at `from` stands relative to a unit at `at` that faces `f`:
 * in front, at the side, or behind. Straight lines and the diagonals that lean
 * toward the facing count as in front; those that lean away count as behind.
 */
export function angleOf(at: number, f: Facing, from: number): 'front' | 'side' | 'back' {
  const [fx, fy] = STEP[f]!;
  const dx = tileX(from) - tileX(at);
  const dy = tileY(from) - tileY(at);
  const along = dx * fx + dy * fy;
  const across = Math.abs(dx * fy - dy * fx);
  if (along > 0 && along >= across) return 'front';
  if (along < 0 && -along >= across) return 'back';
  return 'side';
}

/**
 * R9.1, Spectrum Panels: the studio floor is lit in the five colours in
 * diagonal stripes, the same on every set. The colour index (0 red to 4 pink)
 * of a tile's panel.
 */
export const panelOf = (t: number): number => (tileX(t) + 2 * tileY(t)) % 5;

/**
 * A stage set: the heights of the 36 tiles (crates 1, scaffolds and catwalks 2),
 * where each hero starts (by colour, red to pink), where the monster starts and
 * where the Greyling squads start.
 */
export interface StageSet {
  id: string;
  name: string;
  heights: readonly number[];
  heroStart: readonly number[];
  monsterStart: number;
  squadStart: readonly number[];
  /**
   * R40.2: the studio cameras filming the fight live for Evermore. They stand
   * on these tiles and block them; a shown aim can be on them. R46.2: a fight
   * sets up the first `FightDef.cameras` of these (1 to 4).
   */
  cameras: readonly number[];
}

/** R40.2: where the camera crews set up on every set: halfway down each side, then (R46.2) a row nearer the heroes on each side. */
const CAMERAS = [tileAt(0, 3), tileAt(5, 3), tileAt(5, 4), tileAt(0, 4)] as const;

/** Heights from six strings of six digits, far row first. */
const rows = (...r: string[]): number[] => r.join('').split('').map(Number);

/** The sets, one per location in the season. Placeholders until the set pieces get models. */
export const SETS: Record<string, StageSet> = {
  /** Stage 4 at Evermore: open floor, a crate stack on each flank and the old catwalk at the back. */
  stage4: {
    id: 'stage4',
    name: 'Stage 4',
    heights: rows('220022', '000000', '100001', '000000', '010010', '000000'),
    heroStart: [tileAt(2, 5), tileAt(1, 5), tileAt(3, 5), tileAt(0, 5), tileAt(4, 5)],
    monsterStart: tileAt(2, 1),
    squadStart: [tileAt(0, 1), tileAt(5, 1)],
    cameras: CAMERAS,
  },
  /** A street on the backlot: parked crates down the middle, a fire-escape scaffold on the east side. */
  backlot: {
    id: 'backlot',
    name: 'The backlot',
    heights: rows('000022', '000002', '001000', '001000', '000000', '000000'),
    heroStart: [tileAt(2, 5), tileAt(1, 5), tileAt(3, 5), tileAt(0, 5), tileAt(4, 5)],
    monsterStart: tileAt(2, 0),
    squadStart: [tileAt(0, 1), tileAt(4, 1)],
    cameras: CAMERAS,
  },
  /** Evermore's lobby: a reception desk in the middle and a mezzanine along the far wall. */
  lobby: {
    id: 'lobby',
    name: "Evermore's lobby",
    heights: rows('222222', '000000', '001100', '000000', '000000', '000000'),
    heroStart: [tileAt(2, 5), tileAt(1, 5), tileAt(3, 5), tileAt(0, 5), tileAt(4, 5)],
    monsterStart: tileAt(3, 1),
    squadStart: [tileAt(0, 2), tileAt(5, 2)],
    cameras: CAMERAS,
  },
  /** A child's birthday party in a back garden: a bouncy castle (height 1) and a garden wall. */
  garden: {
    id: 'garden',
    name: 'The birthday party',
    heights: rows('000000', '011000', '011000', '000000', '000001', '000001'),
    heroStart: [tileAt(2, 5), tileAt(1, 5), tileAt(3, 5), tileAt(0, 5), tileAt(4, 5)],
    monsterStart: tileAt(3, 1),
    squadStart: [tileAt(4, 2), tileAt(1, 3)],
    cameras: CAMERAS,
  },
};

/**
 * R49.3: where `n` single Greylings start on a set: the set's squad marks
 * first, then the rest of the far three rows, nearest the middle columns first
 * (rows nearer the heroes last), never on the monster's or a blocked tile,
 * nor next to a camera spot (the crews get a round's warning), nor a tile too high to walk on (height 2).
 */
export function greylingStarts(set: StageSet, n: number, taken: ReadonlySet<number>): number[] {
  const out: number[] = [];
  const ok = (t: number) => !taken.has(t) && !out.includes(t) && set.heights[t]! < 2 && set.cameras.every((c) => distance(c, t) >= 2) && t !== set.monsterStart;
  for (const t of set.squadStart) if (out.length < n && ok(t)) out.push(t);
  const rest: number[] = [];
  for (const y of [1, 2, 0, 3]) {
    const row = [2, 3, 1, 4, 0, 5].map((x) => tileAt(x, y));
    rest.push(...row);
  }
  for (const t of rest) if (out.length < n && ok(t)) out.push(t);
  return out;
}

/** The tiles a unit at `from` can reach in up to `steps` steps, climbing or dropping at most one level a step, never through `blocked`, and stopping on any `sticky` tile (R8.12: wax). Excludes `from`. */
export function reachable(heights: readonly number[], from: number, steps: number, blocked: ReadonlySet<number>, passable: ReadonlySet<number> = new Set(), sticky: ReadonlySet<number> = new Set()): number[] {
  const seen = new Map<number, number>([[from, 0]]);
  const queue = [from];
  while (queue.length > 0) {
    const t = queue.shift()!;
    const d = seen.get(t)!;
    if (d === steps) continue;
    if (t !== from && sticky.has(t)) continue;
    for (const n of neighbours(t)) {
      if (seen.has(n)) continue;
      if (blocked.has(n) && !passable.has(n)) continue;
      if (Math.abs(heights[n]! - heights[t]!) > 1) continue;
      seen.set(n, d + 1);
      queue.push(n);
    }
  }
  return [...seen.keys()].filter((t) => t !== from && !blocked.has(t)).sort((a, b) => a - b);
}

/** R48: a shortest walk from `from` to `to` under the same rules as `reachable` (tiles after `from`, ending on `to`), or [] when `to` is out of `steps`. For the move preview only. */
export function pathTo(heights: readonly number[], from: number, to: number, steps: number, blocked: ReadonlySet<number>, passable: ReadonlySet<number> = new Set(), sticky: ReadonlySet<number> = new Set()): number[] {
  const prev = new Map<number, number>([[from, -1]]);
  const dist = new Map<number, number>([[from, 0]]);
  const queue = [from];
  while (queue.length > 0) {
    const t = queue.shift()!;
    if (t === to) break;
    const d = dist.get(t)!;
    if (d === steps) continue;
    if (t !== from && sticky.has(t)) continue;
    for (const n of neighbours(t)) {
      if (prev.has(n)) continue;
      if (blocked.has(n) && !passable.has(n)) continue;
      if (Math.abs(heights[n]! - heights[t]!) > 1) continue;
      prev.set(n, t);
      dist.set(n, d + 1);
      queue.push(n);
    }
  }
  if (to === from || !prev.has(to) || (blocked.has(to))) return [];
  const out: number[] = [];
  for (let s = to; s !== from; s = prev.get(s)!) out.unshift(s);
  return out;
}

/** The first step on a shortest path from `from` toward any tile next to `goal`, or -1 when there is none or it is already next to it. */
export function stepToward(heights: readonly number[], from: number, goal: number, blocked: ReadonlySet<number>): number {
  if (distance(from, goal) <= 1) return -1;
  const prev = new Map<number, number>([[from, -1]]);
  const queue = [from];
  while (queue.length > 0) {
    const t = queue.shift()!;
    if (distance(t, goal) === 1 && t !== from) {
      let s = t;
      while (prev.get(s) !== from) s = prev.get(s)!;
      return s;
    }
    for (const n of neighbours(t)) {
      if (prev.has(n) || blocked.has(n)) continue;
      if (Math.abs(heights[n]! - heights[t]!) > 1) continue;
      prev.set(n, t);
      queue.push(n);
    }
  }
  return -1;
}
