import * as THREE from 'three';
import { GRID_H, GRID_W, TILES, panelOf, tileX, tileY, type StageSet } from '../../sim/battle';
import { HERO_HEX } from '../battleText';

/**
 * R8.8: the grid battle's board on the stage. Tiles 1.5 units wide, a level
 * of height 0.45 units, the far row (the monster's side) away from the
 * camera. The geometry helpers are pure, so they are tested without WebGL.
 */
export const TILE = 1.5;
export const LEVEL = 0.45;

/** Where a unit stands on tile `t`: its centre, on top of the set piece. */
export function tileWorld(set: StageSet, t: number): THREE.Vector3 {
  return new THREE.Vector3((tileX(t) - (GRID_W - 1) / 2) * TILE, set.heights[t]! * LEVEL, (tileY(t) - (GRID_H - 1) / 2) * TILE);
}

/** The y rotation that turns a model (which looks along +z) to the facing: 0 north (toward -z), 1 east, 2 south, 3 west. */
export const facingAngle = (f: number): number => [Math.PI, Math.PI / 2, 0, -Math.PI / 2][f & 3]!;

/** The y rotation that turns a model at `from` to look at `to`. */
export const lookAngle = (from: THREE.Vector3, to: THREE.Vector3): number => Math.atan2(to.x - from.x, to.z - from.z);

/** A point `gap` short of `to` on the way from `from`: where a lunge stops. */
export function approach(from: THREE.Vector3, to: THREE.Vector3, gap: number): THREE.Vector3 {
  const d = new THREE.Vector3(from.x - to.x, 0, from.z - to.z);
  if (d.lengthSq() < 1e-6) return to.clone();
  return to.clone().add(d.normalize().multiplyScalar(gap));
}

/** What a tile shows over its set piece, strongest first. */
export type TileMark = 'none' | 'grey' | 'wax' | 'aim' | 'reach' | 'reach-aim' | 'cursor' | 'cursor-reach';

const MARK_LOOK: Record<TileMark, [number, number]> = {
  none: [0x000000, 0],
  grey: [0x9a9aa6, 0.45],
  wax: [0xe9d8a6, 0.55],
  aim: [0xff2a2a, 0.42],
  reach: [0x3ad6ff, 0.32],
  'reach-aim': [0xff8c3a, 0.5],
  cursor: [0xffffff, 0.35],
  'cursor-reach': [0x9af0ff, 0.7],
};

/** The marks of every tile: the cursor, the reach (orange where the monster aims), the monster's aim, Solvent's wax, grey drained tiles. */
export function tileMarks(aims: readonly (readonly number[])[], grey: readonly number[], reach: ReadonlySet<number>, cursor: number, wax: readonly number[] = []): TileMark[] {
  const aimed = new Set(aims.flat());
  const greyed = new Set(grey);
  const waxed = new Set(wax);
  return Array.from({ length: TILES }, (_, t): TileMark => {
    if (t === cursor) return reach.has(t) ? 'cursor-reach' : 'cursor';
    if (reach.has(t)) return aimed.has(t) ? 'reach-aim' : 'reach';
    if (aimed.has(t)) return 'aim';
    if (waxed.has(t)) return 'wax';
    if (greyed.has(t)) return 'grey';
    return 'none';
  });
}

const FLOOR = [0x262633, 0x1f1f2a];

/** R9.1: how strongly a lit Chroma Panel glows, and how much brighter while its colour comes back in a chain. */
export const LAMP_OPACITY = 0.26;
export const LAMP_CHAIN = 0.85;

/** R9.1: whether each tile's panel is lit: not grey (drained by a squad) and its colour not drained by a standing shard. */
export function litPanels(grey: readonly number[], drained: readonly number[]): boolean[] {
  const g = new Set(grey);
  return Array.from({ length: TILES }, (_, t) => !g.has(t) && !drained.includes(panelOf(t)));
}
const PIECE = [0, 0x6b4f2a, 0x4a5568];

/** R20.5: the set's own textures for the board: its floor, and the crates and scaffold standing on it. */
export interface BoardSkin {
  floor: THREE.Texture;
  crate: THREE.Texture;
  scaffold: THREE.Texture;
}

/** The board's meshes: a block per tile (floor, crate or scaffold) and a mark plate over each. */
export class BoardView {
  readonly group = new THREE.Group();
  readonly tops: THREE.Mesh[] = [];
  private readonly plates: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  /** R9.1: the Chroma Panel under each tile's mark, in the colour of its stripe. */
  readonly lamps: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  constructor(
    readonly set: StageSet,
    skin?: BoardSkin,
  ) {
    for (let t = 0; t < TILES; t++) {
      const h = set.heights[t]!;
      const tall = Math.max(0.06, h * LEVEL);
      const odd = (tileX(t) + tileY(t)) % 2;
      const colour = h === 0 ? FLOOR[odd]! : PIECE[Math.min(2, h)]!;
      const geo = new THREE.BoxGeometry(TILE * 0.98, tall, TILE * 0.98);
      const map = skin ? (h === 0 ? skin.floor : h === 1 ? skin.crate : skin.scaffold) : undefined;
      const tint = h === 0 ? (odd ? 0xc8c8d0 : 0xffffff) : 0xffffff;
      const block = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(map ? { map, color: tint, roughness: h === 2 ? 0.45 : 0.85, metalness: h === 2 ? 0.5 : 0 } : { color: colour, roughness: 0.85 }));
      const at = tileWorld(set, t);
      block.position.set(at.x, h === 0 ? -0.03 : tall / 2, at.z);
      block.userData.tile = t;
      if (h > 0) block.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: h === 1 ? 0x3a2a12 : 0x2a3038 })));
      this.group.add(block);
      this.tops.push(block);
      const lamp = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE * 0.8, TILE * 0.8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(HERO_HEX[panelOf(t)]!), transparent: true, opacity: LAMP_OPACITY, depthWrite: false }),
      );
      lamp.rotation.x = -Math.PI / 2;
      lamp.position.set(at.x, at.y + 0.012, at.z);
      this.group.add(lamp);
      this.lamps.push(lamp);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(TILE * 0.9, TILE * 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      plate.rotation.x = -Math.PI / 2;
      plate.position.set(at.x, at.y + 0.02, at.z);
      plate.userData.tile = t;
      this.group.add(plate);
      this.plates.push(plate);
    }
    const grid = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE * GRID_W, 0.001, TILE * GRID_H)),
      new THREE.LineBasicMaterial({ color: 0x3a3a50 }),
    );
    grid.position.y = 0.005;
    this.group.add(grid);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  paint(marks: readonly TileMark[]): void {
    marks.forEach((m, t) => {
      const [colour, opacity] = MARK_LOOK[m];
      const mat = this.plates[t]!.material;
      mat.color.setHex(colour);
      mat.opacity = opacity;
    });
  }

  /** R9.1: lights the panels that are lit and dims the grey ones. */
  light(lit: readonly boolean[]): void {
    lit.forEach((on, t) => {
      this.lamps[t]!.material.opacity = on ? LAMP_OPACITY : 0;
    });
  }

  /** A ring under the hero who is picking a move, in their colour; null hides it. */
  ringAt(t: number | null, hex = 0xffffff): void {
    this.ring.visible = t !== null;
    if (t === null) return;
    const at = tileWorld(this.set, t);
    this.ring.position.set(at.x, at.y + 0.03, at.z);
    this.ring.material.color.setHex(hex);
  }
}
