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

/** R48: the points a path preview runs through: each tile's centre, plus a point at the edge between tiles of different heights so a climb reads as a step. */
export function pathPoints(set: StageSet, tiles: readonly number[]): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  tiles.forEach((t, i) => {
    const here = tileWorld(set, t);
    const prev = i > 0 ? tileWorld(set, tiles[i - 1]!) : null;
    if (prev && Math.abs(prev.y - here.y) > 1e-6) {
      const mid = prev.clone().lerp(here, 0.5);
      out.push(new THREE.Vector3(mid.x, Math.max(prev.y, here.y), mid.z));
    }
    out.push(here);
  });
  return out;
}

/** What a tile shows over its set piece, strongest first. */
export type TileMark = 'none' | 'grey' | 'wax' | 'aim' | 'reach' | 'dash' | 'reach-aim' | 'cursor' | 'cursor-reach' | 'cursor-dash';

/** R48: XCOM's move colours: blue for a walk (one action), yellow for a dash (both). */
export const MOVE_HEX = { walk: 0x2f86ff, dash: 0xffc21a };

const MARK_LOOK: Record<TileMark, [number, number]> = {
  none: [0x000000, 0],
  grey: [0x9a9aa6, 0.45],
  wax: [0xe9d8a6, 0.55],
  aim: [0xff2a2a, 0.42],
  reach: [MOVE_HEX.walk, 0.4],
  dash: [MOVE_HEX.dash, 0.4],
  'reach-aim': [0xe8365a, 0.55],
  cursor: [0xffffff, 0.35],
  'cursor-reach': [0x8fc0ff, 0.72],
  'cursor-dash': [0xffe37a, 0.72],
};

/** The marks of every tile: the cursor, the reach (blue walks, R48 yellow dashes; red-pink where the monster aims), the monster's aim, Solvent's wax, grey drained tiles. */
export function tileMarks(aims: readonly (readonly number[])[], grey: readonly number[], reach: ReadonlySet<number>, cursor: number, wax: readonly number[] = [], dash: ReadonlySet<number> = new Set()): TileMark[] {
  const aimed = new Set(aims.flat());
  const greyed = new Set(grey);
  const waxed = new Set(wax);
  return Array.from({ length: TILES }, (_, t): TileMark => {
    if (t === cursor) return reach.has(t) ? 'cursor-reach' : dash.has(t) ? 'cursor-dash' : 'cursor';
    if (reach.has(t) || dash.has(t)) return aimed.has(t) ? 'reach-aim' : reach.has(t) ? 'reach' : 'dash';
    if (aimed.has(t)) return 'aim';
    if (waxed.has(t)) return 'wax';
    if (greyed.has(t)) return 'grey';
    return 'none';
  });
}

const FLOOR = [0x262633, 0x1f1f2a];

/**
 * R9.1: how strongly a lit Spectrum Panel glows, and how much brighter while its colour comes back in a chain.
 * R23: the owner's glass floor (concept r23-concepts/layer-C2): a see-through glass layer over the set's own floor,
 * the colour carried by edge-lit seams along every tile line that mix where two colours meet, a faint tint inside
 * each panel, the picked hero's own panels lit up (LAMP_FOCUS), and a glow under every hero.
 */
export const LAMP_OPACITY = 0.035;
export const LAMP_FOCUS = 0.22;
export const LAMP_CHAIN = 0.85;
/** R23: how wide a seam's glow runs in from the tile's edge, how bright it is lit, and how bright when its panel is grey. R24: thinner and dimmer, mostly white with a hint of the panel colour (SEAM_TINT), as the owner's target has it. */
export const SEAM_WIDTH = 0.028;
export const SEAM_LIT = 0.85;
export const SEAM_TINT = 0.35;
export const SEAM_DIM = 0.12;
/** R23: the glass layer over the board. */
export const GLASS = { color: 0xa8b0c4, opacity: 0.16 };

/** R23: a square that fades out toward its edges (or a disc when `round`), in every channel (an alpha map reads green), for soft panels and glows. */
export function softMask(size: number, round: boolean): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1;
      const v = ((y + 0.5) / size) * 2 - 1;
      const d = round ? Math.hypot(u, v) : Math.max(Math.abs(u), Math.abs(v));
      const a = round ? Math.max(0, 1 - d) ** 2 : Math.min(1, Math.max(0, (1 - d) / 0.35));
      const v8 = Math.round(a * 255);
      out.set([v8, v8, v8, v8], (y * size + x) * 4);
    }
  }
  return out;
}

function maskTexture(round: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(softMask(64, round), 64, 64, THREE.RGBAFormat);
  t.needsUpdate = true;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  return t;
}
let panelMask: THREE.DataTexture | null = null;
let glowMask: THREE.DataTexture | null = null;

/** R23: the soft glow that stands under a hero on the glass floor, in their colour; added to the hero's own group. */
export function heroGlow(hex: number): THREE.Mesh {
  glowMask ??= maskTexture(true);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(TILE * 1.1, TILE * 1.1),
    new THREE.MeshBasicMaterial({ color: hex, alphaMap: glowMask, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  m.renderOrder = 2;
  m.userData.glow = true;
  return m;
}

/**
 * R23: the seams of every tile as one mesh: four strips inside each tile's edge, bright at the edge and fading
 * inward, in the tile's panel colour. Two neighbouring tiles put their strips side by side, so a seam between two
 * colours shows both, added together where they meet. Twenty vertices a tile, so `seamLight` can dim one tile.
 */
export function seamGeometry(set: StageSet): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const half = (TILE * 0.98) / 2;
  const w = SEAM_WIDTH;
  for (let t = 0; t < TILES; t++) {
    const at = tileWorld(set, t);
    const y = at.y + 0.016;
    const c = new THREE.Color(0xe8e4ee).lerp(new THREE.Color(HERO_HEX[panelOf(t)]!), SEAM_TINT);
    const ring = (r: number) => [[-r, -r], [r, -r], [r, r], [-r, r]] as const;
    const outer = ring(half);
    const inner = ring(half - w);
    const base = pos.length / 3;
    for (let k = 0; k < 4; k++) {
      const a = outer[k]!, b = outer[(k + 1) % 4]!, bi = inner[(k + 1) % 4]!, ai = inner[k]!;
      for (const [x, z, bright] of [[a[0], a[1], 1], [b[0], b[1], 1], [bi[0], bi[1], 0], [ai[0], ai[1], 0]] as const) {
        pos.push(at.x + x, y, at.z + z);
        col.push(c.r * bright, c.g * bright, c.b * bright);
      }
      const q = base + k * 4;
      idx.push(q, q + 2, q + 1, q, q + 3, q + 2);
    }
    for (let k = 0; k < 4; k++) pos.push(at.x, y, at.z), col.push(0, 0, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('base', new THREE.Float32BufferAttribute(col.slice(), 3));
  g.setIndex(idx);
  return g;
}

/** R23: dims the seams of grey tiles and keeps the rest lit, scaling each tile's colours from its own. */
export function seamLight(g: THREE.BufferGeometry, lit: readonly boolean[]): void {
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  const base = g.getAttribute('base') as THREE.BufferAttribute;
  const per = 20;
  lit.forEach((on, t) => {
    const k = on ? SEAM_LIT : SEAM_DIM;
    for (let i = t * per; i < (t + 1) * per; i++) col.setXYZ(i, base.getX(i) * k, base.getY(i) * k, base.getZ(i) * k);
  });
  col.needsUpdate = true;
}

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
  /** R25: the set's own piece for a raised tile (a fire escape, a desk, a bouncy castle...), built on the floor round the tile's centre; the plain block stays as the tile's invisible pick target. */
  piece?: (t: number) => THREE.Object3D | null;
}

/** The board's meshes: a block per tile (floor, crate or scaffold) and a mark plate over each. */
export class BoardView {
  readonly group = new THREE.Group();
  readonly tops: THREE.Mesh[] = [];
  private readonly plates: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  /** R9.1: the Spectrum Panel under each tile's mark, in the colour of its stripe. */
  readonly lamps: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  /** R23: the edge-lit seams of every tile, one mesh. */
  readonly seams: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private lit: readonly boolean[] = Array.from({ length: TILES }, () => true);
  private focus = -1;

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
      const piece = h > 0 ? skin?.piece?.(t) : null;
      if (piece) {
        (block.material as THREE.Material).visible = false;
        piece.position.y = -block.position.y;
        block.add(piece);
      } else if (h > 0) block.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: h === 1 ? 0x3a2a12 : 0x2a3038 })));
      this.group.add(block);
      this.tops.push(block);
      panelMask ??= maskTexture(false);
      const lamp = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE * 0.96, TILE * 0.96),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(HERO_HEX[panelOf(t)]!), alphaMap: panelMask, transparent: true, opacity: LAMP_OPACITY, depthWrite: false }),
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
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE * GRID_W, TILE * GRID_H),
      new THREE.MeshStandardMaterial({ color: GLASS.color, transparent: true, opacity: GLASS.opacity, roughness: 0.08, metalness: 0.2, depthWrite: false }),
    );
    glass.rotation.x = -Math.PI / 2;
    glass.position.y = 0.008;
    this.group.add(glass);
    this.seams = new THREE.Mesh(
      seamGeometry(set),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    this.seams.renderOrder = 1;
    this.group.add(this.seams);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  private path: THREE.Group | null = null;

  paint(marks: readonly TileMark[]): void {
    marks.forEach((m, t) => {
      const [colour, opacity] = MARK_LOOK[m];
      const mat = this.plates[t]!.material;
      mat.color.setHex(colour);
      mat.opacity = opacity;
    });
  }

  /** R9.1: lights the panels that are lit and dims the grey ones. R23: the picked hero's own panels light up, and grey seams dim. */
  light(lit: readonly boolean[] = this.lit): void {
    this.lit = lit;
    lit.forEach((on, t) => {
      this.lamps[t]!.material.opacity = !on ? 0 : panelOf(t) === this.focus ? LAMP_FOCUS : LAMP_OPACITY;
    });
    seamLight(this.seams.geometry, lit);
  }

  /** R23 (film build): takes the set pieces off these tiles, seams and panels dropped to the floor, for a shot that needs a clear line. */
  flatten(tiles: readonly number[]): void {
    const todo = tiles.filter((t) => this.tops[t]?.visible && this.set.heights[t]! > 0);
    if (!todo.length) return;
    const heights = this.set.heights.map((h, t) => (todo.includes(t) ? 0 : h));
    todo.forEach((t) => {
      this.tops[t]!.visible = false;
      this.lamps[t]!.position.y = 0.012;
      this.plates[t]!.position.y = 0.02;
    });
    this.seams.geometry.dispose();
    this.seams.geometry = seamGeometry({ ...this.set, heights });
    this.light();
  }

  /** R23: whose panels stand out (a hero's colour index), or -1 for none. */
  focusPanels(colour: number): void {
    if (colour === this.focus) return;
    this.focus = colour;
    this.light();
  }

  /** R48: the way the picked hero would walk, from `from` through `tiles`, as a raised line in the move's colour with a dot where it ends; null hides it. */
  showPath(from: number | null, tiles: readonly number[], dash = false): void {
    if (this.path) {
      this.group.remove(this.path);
      this.path.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      this.path = null;
    }
    if (from === null || !tiles.length) return;
    const lift = new THREE.Vector3(0, 0.16, 0);
    const pts = pathPoints(this.set, [from, ...tiles]).map((p) => p.add(lift));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    const mat = () => new THREE.MeshBasicMaterial({ color: dash ? MOVE_HEX.dash : MOVE_HEX.walk, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
    const group = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, pts.length * 10), 0.055, 6, false), mat());
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), mat());
    end.position.copy(pts[pts.length - 1]!);
    group.add(tube, end);
    group.renderOrder = 3;
    group.traverse((o) => (o.renderOrder = 3));
    this.path = group;
    this.group.add(group);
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
