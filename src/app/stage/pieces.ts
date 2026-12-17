import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRID_H, GRID_W, tileAt, tileX, tileY, type StageSet } from '../../sim/battle';
import { hasAsset } from '../assets/assets';
import { halo, surface, type Surface } from './dressing';
import { modelCopy } from './models';
import { LEVEL, TILE } from './board';

/**
 * R25: what a raised tile is on each set, instead of a crate or a scaffold
 * box. The heights are the sim's and stay as they are; each set gives them a
 * reason that fits the place: the backlot's fire escape and an equipment
 * flatbed, the lobby's mezzanine and reception desk, the party's bouncy castle
 * and garden wall, Stage 4's truss towers and stage risers. A piece is built
 * per tile and knows its neighbours, so pieces that span tiles join up (rails
 * and walls only on open sides, a turret only on an outer corner). Its top is
 * the tile's height, so the floor's seams and panels lie on it. Drawn in code,
 * Lambert or unlit, merged per material: a handful of draw calls a tile.
 */
export type PieceKind = 'fire-escape' | 'flatbed' | 'mezzanine' | 'desk' | 'castle' | 'garden-wall' | 'truss' | 'riser';

/** Which piece each set raises at each height. */
export const PIECES: Record<string, Record<number, PieceKind>> = {
  backlot: { 1: 'flatbed', 2: 'fire-escape' },
  lobby: { 1: 'desk', 2: 'mezzanine' },
  garden: { 1: 'castle' },
  stage4: { 1: 'riser', 2: 'truss' },
};

/** The garden's lone strip along the east edge is its wall, not more castle. */
export function pieceOf(set: StageSet, t: number): PieceKind | null {
  const h = set.heights[t]!;
  if (h <= 0) return null;
  if (set.id === 'garden' && tileX(t) === GRID_W - 1) return 'garden-wall';
  return PIECES[set.id]?.[h] ?? null;
}

export type Side = 'n' | 'e' | 's' | 'w';
const STEP: Record<Side, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };

/** For each side of tile `t`: 'same' (the same piece goes on), 'edge' (off the board) or 'open' (a lower or different tile). */
export function sidesOf(set: StageSet, t: number): Record<Side, 'same' | 'edge' | 'open'> {
  const me = pieceOf(set, t);
  const out = {} as Record<Side, 'same' | 'edge' | 'open'>;
  for (const side of Object.keys(STEP) as Side[]) {
    const [dx, dy] = STEP[side];
    const x = tileX(t) + dx;
    const y = tileY(t) + dy;
    if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) out[side] = 'edge';
    else {
      const n = tileAt(x, y);
      out[side] = pieceOf(set, n) === me && set.heights[n] === set.heights[t] ? 'same' : 'open';
    }
  }
  return out;
}

const HW = (TILE * 0.98) / 2;

type Mat = { kind: 'lambert' | 'basic'; color: number; map?: Surface; mapBase?: number; opacity?: number };

/** Gathers boxes and other shapes per material, then merges each material's into one mesh. */
class Kit {
  private readonly parts = new Map<string, { mat: Mat; geos: THREE.BufferGeometry[] }>();
  readonly extra: THREE.Object3D[] = [];

  add(mat: Mat, geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const key = JSON.stringify(mat);
    const p = this.parts.get(key) ?? { mat, geos: [] };
    p.geos.push(geo.index ? geo.toNonIndexed() : geo);
    this.parts.set(key, p);
  }

  /** A box from its size and centre. */
  box(mat: Mat, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
    this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry);
  }

  /** A box running from point a to point b, `t` thick. */
  bar(mat: Mat, a: THREE.Vector3, b: THREE.Vector3, t: number): void {
    const len = a.distanceTo(b);
    const geo = new THREE.BoxGeometry(t, len, t);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    geo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
    this.add(mat, geo, 0, 0, 0);
  }

  build(name: string): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    for (const { mat, geos } of this.parts.values()) {
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const map = mat.map ? surface(mat.map, mat.mapBase ?? mat.color) : undefined;
      const params = { color: map ? 0xffffff : mat.color, ...(map ? { map } : {}), ...(mat.opacity !== undefined ? { transparent: true, opacity: mat.opacity, depthWrite: false } : {}) };
      const m = new THREE.Mesh(merged, mat.kind === 'basic' ? new THREE.MeshBasicMaterial(params) : new THREE.MeshLambertMaterial(params));
      g.add(m);
    }
    if (this.extra.length) g.add(...this.extra);
    return g;
  }
}

const lam = (color: number, map?: Surface, mapBase?: number): Mat => ({ kind: 'lambert', color, ...(map ? { map, mapBase: mapBase ?? color } : {}) });
const glow = (color: number, opacity?: number): Mat => ({ kind: 'basic', color, ...(opacity !== undefined ? { opacity } : {}) });

/** Local x and z of a point on a side's edge, `inset` in from it, `along` across it (-1 to 1). */
function onSide(side: Side, inset: number, along: number): [number, number] {
  const r = HW - inset;
  switch (side) {
    case 'n':
      return [along * HW, -r];
    case 's':
      return [along * HW, r];
    case 'e':
      return [r, along * HW];
    case 'w':
      return [-r, along * HW];
  }
}
const across = (side: Side): number => (side === 'n' || side === 's' ? 0 : Math.PI / 2);

/** A run of rail along a side: posts and two rails, `h` tall from `y`. */
function railing(k: Kit, mat: Mat, side: Side, y: number, h: number, inset = 0.04): void {
  const [ax, az] = onSide(side, inset, -1);
  const [bx, bz] = onSide(side, inset, 1);
  for (const f of [1, 0.5]) k.bar(mat, new THREE.Vector3(ax, y + h * f, az), new THREE.Vector3(bx, y + h * f, bz), 0.035);
  for (let i = 0; i <= 4; i++) {
    const [px, pz] = onSide(side, inset, -1 + i / 2);
    k.bar(mat, new THREE.Vector3(px, y, pz), new THREE.Vector3(px, y + h, pz), 0.03);
  }
}

/**
 * R60: pieces drawn as one toy-diorama model over all the tiles they span, when that model ships: the model is
 * fitted to the span's footprint, no taller than `tallest`, turned `yaw`. Without it the code-built piece stays.
 */
export const PIECE_MODELS: Partial<Record<PieceKind, { use: string; tallest: number; yaw: number; deck?: number }>> = {
  // Props swap (17 Dec): the Pilot's backlot flatbed, long side along the board's rows (z), deck at the tile's top.
  flatbed: { use: 'model:set-flatbed', tallest: LEVEL, yaw: 0, deck: 0.9 },
  castle: { use: 'model:set-bouncy-castle', tallest: 1.6, yaw: 0 },
  desk: { use: 'model:set-reception-desk', tallest: 0.7, yaw: 0 },
  'garden-wall': { use: 'model:set-garden-wall', tallest: 0.75, yaw: Math.PI / 2 },
};

/** R60: the tiles one piece spans: `t` and every tile joined to it by the same piece at the same height, in board order. */
export function spanOf(set: StageSet, t: number): number[] {
  const seen = new Set([t]);
  const todo = [t];
  while (todo.length) {
    const at = todo.pop()!;
    const sides = sidesOf(set, at);
    for (const side of Object.keys(STEP) as Side[]) {
      if (sides[side] !== 'same') continue;
      const n = tileAt(tileX(at) + STEP[side][0], tileY(at) + STEP[side][1]);
      if (!seen.has(n)) {
        seen.add(n);
        todo.push(n);
      }
    }
  }
  return [...seen].sort((a, b) => a - b);
}

/** R60: a span's model, on its first tile, fitted to the span; the span's other tiles get an empty group. */
function spanModel(set: StageSet, t: number, model: { use: string; tallest: number; yaw: number; deck?: number }): THREE.Group {
  const g = new THREE.Group();
  g.name = 'piece-model';
  const span = spanOf(set, t);
  if (span[0] !== t) return g;
  const xs = span.map(tileX);
  const ys = span.map(tileY);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = (x1 - x0 + 1) * TILE * 0.98;
  const d = (y1 - y0 + 1) * TILE * 0.98;
  void modelCopy(model.use, 1).then((m) => {
    if (!m) return;
    m.rotation.y = model.yaw;
    const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    const k = Math.min(w / size.x, d / size.z);
    m.scale.set(k, Math.min(k, model.tallest / ((model.deck ?? 1) * size.y)), k);
    m.position.set(((x0 + x1) / 2 - tileX(t)) * TILE, 0, ((y0 + y1) / 2 - tileY(t)) * TILE);
    m.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const mat = o.material as THREE.MeshStandardMaterial;
        o.material = new THREE.MeshLambertMaterial({ map: mat.map ?? null, color: mat.color });
      }
    });
    g.add(m);
  });
  return g;
}

/**
 * `deck` (PIECE_MODELS too) is how far up the model's height its walking surface lies, which goes at the tile's top.
 * Props swap (17 Dec): pieces drawn as one model per tile, because their span is not a rectangle (the backlot's fire
 * escape is an L). The model's rails are on its north and east sides and its ladder on its south (as the bake
 * script turns it); each tile turns it to put the rails on the board's edges and the ladder on an open side.
 */
export const TILE_MODELS: Partial<Record<PieceKind, { use: string; tallest: number; deck: number }>> = {
  'fire-escape': { use: 'model:set-fire-escape-landing', tallest: 2 * LEVEL, deck: 0.72 },
};

const ORDER: Side[] = ['n', 'e', 's', 'w'];

/** Quarter turns (counter-clockwise from above, three.js +y) that best fit a tile's rails and ladder to its sides. */
export function tileTurns(sides: Record<Side, 'same' | 'edge' | 'open'>): number {
  const score = (q: number): number => {
    const at = (i: number): 'same' | 'edge' | 'open' => sides[ORDER[(i - q + 4) % 4]!];
    const rail = (i: number): number => ({ edge: 2, open: 0, same: -3 })[at(i)];
    const ladder = { edge: -2, open: 1, same: -1 }[at(2)];
    return rail(0) + rail(1) + ladder;
  };
  return [0, 1, 2, 3].reduce((best, q) => (score(q) > score(best) ? q : best), 0);
}

/** A tile's model, fitted to the tile and `tallest`, turned by tileTurns; the brick wall the fire escape hangs on stays code-built. */
function tileModel(set: StageSet, t: number, kind: PieceKind, model: { use: string; tallest: number; deck: number }): THREE.Group {
  const sides = sidesOf(set, t);
  const k = new Kit();
  if (kind === 'fire-escape') for (const side of ORDER) if (sides[side] === 'edge') k.extra.push(fireEscapeWall(side, set.heights[t]! * LEVEL));
  const g = k.build('piece-model');
  const W = TILE * 0.98;
  void modelCopy(model.use, 1).then((m) => {
    if (!m) return;
    m.rotation.y = (tileTurns(sides) * Math.PI) / 2;
    const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    const s = Math.min(W / size.x, W / size.z);
    m.scale.set(s, model.tallest / (model.deck * size.y), s);
    g.add(m);
  });
  return g;
}

/** The brick building a fire escape hangs on, along the board's edge `side`, cut away while the camera looks from its far side. */
function fireEscapeWall(side: Side, top: number): THREE.Group {
  const W = HW * 2;
  const wall = new Kit();
  const [wx, wz] = onSide(side, -0.16, 0);
  wall.box(lam(0x8a4a3a, 'brick', 0x8a4a3a), W + 0.02, 2.6, 0.26, wx, 1.3, wz, across(side));
  const [lx, lz] = onSide(side, -0.02, 0);
  wall.box(glow(0xffcf7a), 0.42, 0.5, 0.02, lx, top + 0.9, lz, across(side));
  const g = wall.build('fire-escape-wall');
  const [dx, dy] = STEP[side];
  g.userData.cutaway = { nx: -dx, nz: -dy, d: -(GRID_W / 2) * TILE };
  return g;
}

/** The piece standing on tile `t` of `set`, built round the tile's centre on the floor (y 0), or null for none. */
export function buildPiece(set: StageSet, t: number): THREE.Group | null {
  const kind = pieceOf(set, t);
  if (!kind) return null;
  const model = PIECE_MODELS[kind];
  if (model && hasAsset(model.use)) return spanModel(set, t, model);
  const perTile = TILE_MODELS[kind];
  if (perTile && hasAsset(perTile.use)) return tileModel(set, t, kind, perTile);
  const top = set.heights[t]! * LEVEL;
  const sides = sidesOf(set, t);
  const k = new Kit();
  const open = (Object.keys(sides) as Side[]).filter((s) => sides[s] !== 'same');
  const W = HW * 2;
  switch (kind) {
    case 'fire-escape': {
      // A steel fire escape off the brick back of a sound stage: a grated landing on posts, rails on the outside, a ladder down to the street.
      const steel = lam(0x3c434e);
      k.box(lam(0x8a929e, 'grate', 0x6a727e), W, 0.07, W, 0, top - 0.035, 0);
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.box(steel, 0.07, top, 0.07, x * (HW - 0.05), top / 2, z * (HW - 0.05));
      for (const side of open) {
        const [ax, az] = onSide(side, 0.05, -1);
        const [bx, bz] = onSide(side, 0.05, 1);
        k.bar(steel, new THREE.Vector3(ax, 0.05, az), new THREE.Vector3(bx, top - 0.08, bz), 0.04);
        if (sides[side] === 'edge') {
          railing(k, steel, side, top, 0.5);
          k.extra.push(fireEscapeWall(side, top));
        }
      }
      const down = open.find((s) => sides[s] === 'open');
      if (down) {
        const l = onSide(down, -0.04, -0.22);
        const r = onSide(down, -0.04, 0.22);
        k.bar(steel, new THREE.Vector3(l[0], 0, l[1]), new THREE.Vector3(l[0], top + 0.3, l[1]), 0.035);
        k.bar(steel, new THREE.Vector3(r[0], 0, r[1]), new THREE.Vector3(r[0], top + 0.3, r[1]), 0.035);
        for (let y = 0.12; y < top + 0.2; y += 0.16) k.bar(steel, new THREE.Vector3(l[0], y, l[1]), new THREE.Vector3(r[0], y, r[1]), 0.025);
      }
      return k.build('fire-escape');
    }
    case 'flatbed': {
      // A grip department's equipment flatbed parked down the street: diamond-plate deck, hazard-striped skirts, fat tyres.
      k.box(lam(0xa8adb5, 'diamond', 0x7a808a), W, 0.08, W, 0, top - 0.04, 0);
      k.box(lam(0x23262c), W - 0.16, top - 0.22, W - 0.06, 0, 0.13 + (top - 0.22) / 2, 0);
      for (const side of open) {
        const [x, z] = onSide(side, 0.02, 0);
        k.box(lam(0xf4c430, 'hazard', 0xf4c430), W, 0.14, 0.04, x, top - 0.15, z, across(side));
      }
      for (const side of (['e', 'w'] as Side[]).filter((s) => sides[s] !== 'same')) {
        for (const a of [-0.5, 0.5]) {
          const [x, z] = onSide(side, 0.1, a);
          k.add(lam(0x121214), new THREE.CylinderGeometry(0.17, 0.17, 0.14, 16), x, 0.17, z, 0, 0, Math.PI / 2);
          k.add(lam(0x9aa0aa), new THREE.CylinderGeometry(0.08, 0.08, 0.15, 10), x, 0.17, z, 0, 0, Math.PI / 2);
        }
      }
      for (const side of (['n', 's'] as Side[]).filter((s) => sides[s] !== 'same')) {
        for (const a of [-0.7, 0.7]) {
          const [x, z] = onSide(side, 0.0, a);
          k.box(glow(side === 'n' ? 0xff3a2a : 0xffe2a8), 0.14, 0.06, 0.02, x, top - 0.13, z + (side === 'n' ? -0.025 : 0.025));
        }
      }
      return k.build('flatbed');
    }
    case 'mezzanine': {
      // Evermore's mezzanine: a marble-faced deck on columns along the far wall, a glass balustrade at its edge, office doors under it.
      const marble = lam(0xd8dae2, 'marble', 0x9a9caa);
      k.box(marble, TILE, 0.24, TILE, 0, top - 0.12, 0);
      k.box(lam(0x8a6040, 'wood', 0x6a4a32), TILE, 0.02, TILE, 0, top - 0.005, 0);
      if (sides.n === 'edge') {
        k.box(marble, TILE, 0.24, 2.6, 0, top - 0.12, -HW - 1.3);
        k.box(lam(0x8a6040, 'wood', 0x6a4a32), TILE, 0.02, 2.6, 0, top - 0.005, -HW - 1.3);
        k.box(lam(0x2a221c, 'wood', 0x2a221c), TILE, top - 0.24, 0.06, 0, (top - 0.24) / 2, -HW + 0.08);
        k.box(glow(0xffcf7a), 0.08, top - 0.4, 0.02, (tileX(t) % 2 ? 0.3 : -0.3), (top - 0.4) / 2 + 0.02, -HW + 0.12);
      }
      for (const side of open.filter((s) => s !== 'n')) {
        const [x, z] = onSide(side, 0.06, 0);
        k.box({ kind: 'basic', color: 0x9cc4ff, opacity: 0.22 }, W, 0.42, 0.03, x, top + 0.21, z, across(side));
        const [ax, az] = onSide(side, 0.06, -1);
        const [bx, bz] = onSide(side, 0.06, 1);
        k.bar(lam(0xcfd6e0), new THREE.Vector3(ax, top + 0.44, az), new THREE.Vector3(bx, top + 0.44, bz), 0.04);
      }
      if (sides.s === 'open') {
        for (const a of [-0.62, 0.62]) {
          const [x, z] = onSide('s', 0.16, a);
          k.add(marble, new THREE.CylinderGeometry(0.1, 0.12, top - 0.24, 16), x, (top - 0.24) / 2, z);
        }
      }
      return k.build('mezzanine');
    }
    case 'desk': {
      // The reception desk: a walnut body under a marble top, a blue light strip along its front, a monitor and a bell at the back.
      k.box(lam(0x5a3a26, 'wood', 0x4a2e1e), W - 0.06, top - 0.06, W - 0.1, 0, (top - 0.06) / 2, 0);
      k.box(lam(0xe8e9ee, 'marble', 0xb8bac4), W + 0.02, 0.06, W + 0.02, 0, top - 0.03, 0);
      for (const side of open) {
        const [x, z] = onSide(side, 0.045, 0);
        k.box(glow(0x7ab4ff), W - 0.12, 0.05, 0.02, x, top * 0.45, z, across(side));
      }
      if (sides.w === 'same') {
        k.box(lam(0x15171c), 0.4, 0.26, 0.03, 0.35, top + 0.2, -0.55);
        k.box(glow(0x3a6ab0), 0.36, 0.22, 0.01, 0.35, top + 0.2, -0.53);
        k.box(lam(0x15171c), 0.04, 0.08, 0.04, 0.35, top + 0.04, -0.56);
      } else {
        k.add(lam(0xd4b060), new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), -0.45, top, -0.5);
        k.add(lam(0x2a5a34), new THREE.IcosahedronGeometry(0.16, 0), 0.45, top + 0.2, -0.5);
        k.add(lam(0x1a1a1e), new THREE.CylinderGeometry(0.1, 0.08, 0.14, 10), 0.45, top + 0.07, -0.5);
      }
      return k.build('desk');
    }
    case 'castle': {
      // The birthday party's bouncy castle: striped inflated walls, a blue vinyl floor to bounce on, puffy rails and a turret on each outer corner.
      const red = lam(0xe63946, 'stripes', 0xe63946);
      const yellow = lam(0xf4c430);
      k.box(red, W, top - 0.12, W, 0, (top - 0.12) / 2, 0);
      k.box(lam(0x2f6fde), W, 0.12, W, 0, top - 0.06, 0);
      const outer = open.filter((s) => sides[s] !== 'same');
      for (const side of outer) {
        const [x, z] = onSide(side, 0.12, 0);
        const ry = across(side);
        k.add(yellow, new THREE.CylinderGeometry(0.13, 0.13, W, 14), x, top + 0.13, z, 0, ry, Math.PI / 2);
        k.add(lam(0xe63946), new THREE.CylinderGeometry(0.1, 0.1, W, 14), x, top + 0.34, z, 0, ry, Math.PI / 2);
      }
      const corners: [Side, Side][] = [['n', 'e'], ['e', 's'], ['s', 'w'], ['w', 'n']];
      for (const [a, b] of corners) {
        if (sides[a] === 'same' || sides[b] === 'same') continue;
        const x = (a === 'e' || b === 'e' ? 1 : -1) * (HW - 0.18);
        const z = (a === 's' || b === 's' ? 1 : -1) * (HW - 0.18);
        k.add(lam(0x2f6fde), new THREE.CylinderGeometry(0.22, 0.24, top + 0.75, 16), x, (top + 0.75) / 2, z);
        k.add(yellow, new THREE.ConeGeometry(0.27, 0.38, 16), x, top + 0.94, z);
        k.add(lam(0xe63946), new THREE.SphereGeometry(0.06, 8, 6), x, top + 1.15, z);
      }
      return k.build('castle');
    }
    case 'garden-wall': {
      // The old brick garden wall, wide enough to stand on: stone coping on top, ivy on its face.
      k.box(lam(0x9a5a44, 'brick', 0x9a5a44), W, top - 0.06, W - 0.1, 0, (top - 0.06) / 2, 0);
      k.box(lam(0xd8d2c4), W + 0.04, 0.06, W, 0, top - 0.03, 0);
      for (const side of open) {
        for (const a of [-0.55, 0.1, 0.6]) {
          const [x, z] = onSide(side, -0.02, a);
          const leaf = new THREE.IcosahedronGeometry(0.16, 0);
          leaf.scale(1, 0.8, 0.35);
          k.add(lam(0x2f6a34), leaf, x, top * (0.35 + ((a + 1) % 0.5)), z, 0, across(side));
        }
      }
      if (sides.n === 'open' || sides.n === 'edge') k.add(lam(0xb0603a), new THREE.CylinderGeometry(0.14, 0.1, 0.2, 10), 0.45, top + 0.1, -0.45);
      if (sides.n === 'open' || sides.n === 'edge') k.add(lam(0xe63946), new THREE.IcosahedronGeometry(0.12, 0), 0.45, top + 0.26, -0.45);
      return k.build('garden-wall');
    }
    case 'truss': {
      // Stage 4's truss towers at the back of the set: four box-truss legs braced in zigzags, a grated deck, a lamp on the outer corner.
      const silver = lam(0xb8bec8);
      k.box(lam(0x5a606a, 'grate', 0x3a3f48), W, 0.07, W, 0, top - 0.035, 0);
      for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const x = cx * (HW - 0.09);
        const z = cz * (HW - 0.09);
        for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.box(silver, 0.022, top, 0.022, x + ox * 0.06, top / 2, z + oz * 0.06);
        for (let y = 0; y < top - 0.1; y += 0.15) k.bar(silver, new THREE.Vector3(x - 0.06, y, z + cz * 0.06), new THREE.Vector3(x + 0.06, y + 0.15, z + cz * 0.06), 0.014);
      }
      for (const side of open) {
        const [ax, az] = onSide(side, 0.09, -0.88);
        const [bx, bz] = onSide(side, 0.09, 0.88);
        k.bar(silver, new THREE.Vector3(ax, top - 0.1, az), new THREE.Vector3(bx, top - 0.1, bz), 0.03);
        k.bar(silver, new THREE.Vector3(ax, top * 0.45, az), new THREE.Vector3(bx, top * 0.45, bz), 0.03);
        if (sides[side] === 'edge') railing(k, lam(0x1a1c22), side, top, 0.42, 0.06);
      }
      if (sides.n === 'edge') {
        const x = tileX(t) < GRID_W / 2 ? -0.5 : 0.5;
        k.add(lam(0x15161a), new THREE.CylinderGeometry(0.1, 0.13, 0.26, 12), x, top + 0.6, -HW + 0.06, Math.PI / 2.6);
        k.extra.push(halo(x, top + 0.57, -HW + 0.2, tileX(t) % 2 ? 0xb45be0 : 0x3ad6ff, 0.9));
      }
      return k.build('truss');
    }
    case 'riser': {
      // A stage riser: a black carpeted box with a skirt, glow tape on its front corners so the cast finds it in the dark.
      k.box(lam(0x3a3644, 'carpet', 0x3a3644), W, top, W, 0, top / 2, 0);
      for (const side of open) {
        const [x, z] = onSide(side, -0.005, 0);
        k.box(lam(0x24202c), W, top - 0.06, 0.02, x, (top - 0.06) / 2, z, across(side));
      }
      for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const x = cx * (HW - 0.12);
        const z = cz * (HW - 0.12);
        k.box(glow(0xd8ff7a), 0.2, 0.012, 0.04, x - cx * 0.08, top + 0.006, z);
        k.box(glow(0xd8ff7a), 0.04, 0.012, 0.2, x, top + 0.006, z - cz * 0.08);
      }
      return k.build('riser');
    }
  }
}
