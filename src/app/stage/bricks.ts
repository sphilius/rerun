import * as THREE from 'three';

/**
 * A building made of bricks that come off as it takes damage and fall under
 * gravity into rubble (R5.6, the brick collapse of trailer shot 3). Drawn
 * with one instanced mesh. Purely visual: the sim only knows HP, and the
 * scatter comes from a hash of each brick's index, so it looks the same
 * every time.
 */
const GRAVITY = -26;

interface Brick {
  home: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  /** 0 standing, 1 waiting to fall (at `at`), 2 falling, 3 rubble. */
  phase: 0 | 1 | 2 | 3;
  at: number;
  /** The order it comes off in, top first with some jitter. */
  order: number;
}

/** A repeatable 0 to 1 from an integer. */
export function hash01(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

export interface BrickSpec {
  width: number;
  height: number;
  depth: number;
  cols: number;
  rows: number;
  layers: number;
  colour: number;
  /** A second colour mixed in, one brick in five. */
  accent?: number;
}

export class BrickBuilding {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly bricks: Brick[] = [];
  private readonly size: THREE.Vector3;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private loose = 0;

  constructor(spec: BrickSpec) {
    this.size = new THREE.Vector3(spec.width / spec.cols, spec.height / spec.rows, spec.depth / spec.layers);
    const geo = new THREE.BoxGeometry(this.size.x * 0.94, this.size.y * 0.9, this.size.z * 0.94);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const count = spec.cols * spec.rows * spec.layers;
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    const base = new THREE.Color(spec.colour);
    const accent = new THREE.Color(spec.accent ?? spec.colour);
    const c = new THREE.Color();
    let i = 0;
    for (let y = 0; y < spec.rows; y++) {
      for (let x = 0; x < spec.cols; x++) {
        for (let z = 0; z < spec.layers; z++) {
          // Every other row is offset by half a brick, like a wall.
          const shift = y % 2 ? this.size.x * 0.25 : -this.size.x * 0.25;
          const home = new THREE.Vector3(-spec.width / 2 + (x + 0.5) * this.size.x + shift, (y + 0.5) * this.size.y, -spec.depth / 2 + (z + 0.5) * this.size.z);
          const jitter = hash01(i * 7 + 1);
          this.bricks.push({ home, pos: home.clone(), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), phase: 0, at: 0, order: -y - jitter * 3 });
          c.copy(hash01(i * 3 + 2) < 0.2 ? accent : base).multiplyScalar(0.85 + hash01(i * 5 + 3) * 0.3);
          this.mesh.setColorAt(i, c);
          i++;
        }
      }
    }
    this.bricks.forEach((b, k) => this.place(k, b));
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.group.add(this.mesh);
  }

  /** The highest standing brick's top, for markers above the building. */
  top(): number {
    let y = 0;
    for (const b of this.bricks) if (b.phase === 0) y = Math.max(y, b.home.y + this.size.y / 2);
    return y;
  }

  /** Knocks bricks off until about `fraction` of them still stand (top first), falling away from `from` (a local x direction). */
  crumbleTo(fraction: number, now: number, from = 1): void {
    const standing = this.bricks.filter((b) => b.phase === 0).sort((a, b) => a.order - b.order);
    const target = Math.floor(this.bricks.length * Math.max(0, Math.min(1, fraction)));
    const drop = standing.length - target;
    for (let k = 0; k < drop; k++) this.loosen(standing[k]!, now + k * 6, from, 0.6);
  }

  /** The whole building comes down, bottom rows a beat later than the top. */
  collapse(now: number): void {
    for (const b of this.bricks) if (b.phase === 0) this.loosen(b, now + (b.home.y / Math.max(0.1, this.size.y)) * 18 * hash01(this.bricks.indexOf(b) + 11), 0, 0.25);
  }

  /** Something big goes straight through it along +x (local): bricks fly out of the far side. */
  blast(now: number, dir = 1): void {
    this.bricks.forEach((b, i) => {
      if (b.phase !== 0) return;
      this.loosen(b, now + Math.abs(b.home.x) * 40, 0, 0.3);
      b.vel.set(dir * (6 + hash01(i + 21) * 10), 2 + hash01(i + 22) * 6, (hash01(i + 23) - 0.5) * 6);
    });
  }

  /** Moves loose bricks on. Returns whether any are still moving. */
  update(now: number, dt: number): boolean {
    if (this.loose === 0) return false;
    let moving = 0;
    const floor = this.size.y * 0.45;
    this.bricks.forEach((b, i) => {
      if (b.phase === 1 && now >= b.at) b.phase = 2;
      if (b.phase !== 2) return;
      moving++;
      b.vel.y += GRAVITY * dt;
      b.pos.addScaledVector(b.vel, dt);
      b.rot.x += b.spin.x * dt;
      b.rot.y += b.spin.y * dt;
      b.rot.z += b.spin.z * dt;
      if (b.pos.y <= floor) {
        b.pos.y = floor;
        if (Math.abs(b.vel.y) < 2.5) {
          b.phase = 3;
          this.loose--;
        } else {
          b.vel.y *= -0.25;
          b.vel.x *= 0.5;
          b.vel.z *= 0.5;
          b.spin.multiplyScalar(0.5);
        }
      }
      this.place(i, b);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    return moving > 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }

  private loosen(b: Brick, at: number, from: number, push: number): void {
    const i = this.bricks.indexOf(b);
    b.phase = 1;
    b.at = at;
    const side = from !== 0 ? -from : b.home.x >= 0 ? 1 : -1;
    b.vel.set(side * (1 + hash01(i + 31) * 3) * (0.5 + push), hash01(i + 32) * 2, (hash01(i + 33) - 0.3) * 3 * push + 0.8);
    b.spin.set((hash01(i + 34) - 0.5) * 8, (hash01(i + 35) - 0.5) * 8, (hash01(i + 36) - 0.5) * 8);
    this.loose++;
  }

  private place(i: number, b: Brick): void {
    this.q.setFromEuler(b.rot);
    this.m.compose(b.pos, this.q, this.one);
    this.mesh.setMatrixAt(i, this.m);
  }
}
