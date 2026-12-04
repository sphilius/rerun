import * as THREE from 'three';

/**
 * R21: fight juice the stage adds on top of a cue: sparks where a blow lands,
 * a slow, close finisher, and whether any of the moving extras are wanted at
 * all (reduced motion). Kept apart from the cue code so a cue only says where
 * and what colour; the sparks are one pooled point cloud, moved each frame.
 */
const MAX = 240;
const GRAVITY = -7;

/** Whether the player has asked for less motion: the setting, or the system's own preference. */
export function reducedMotion(setting: boolean): boolean {
  if (setting) return true;
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** How many sparks a hit of `dmg` throws: more for a bigger hit, a few for a scratch, capped; fewer with reduced motion. */
export function sparkCount(dmg: number, reduced: boolean): number {
  const n = Math.min(48, 8 + Math.round(Math.max(0, dmg) * 1.6));
  return reduced ? Math.ceil(n / 3) : n;
}

/** The finisher's pace: how much slower the stage runs while the finale cue plays (1 with reduced motion). */
export function finisherPace(reduced: boolean): number {
  return reduced ? 1 : 0.45;
}

export class Sparks {
  readonly points: THREE.Points;
  private readonly pos = new Float32Array(MAX * 3);
  private readonly col = new Float32Array(MAX * 3);
  private readonly vel = new Float32Array(MAX * 3);
  private readonly life = new Float32Array(MAX);
  private next = 0;
  private alive = 0;

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: dot() });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.life.fill(0);
    this.pos.fill(0);
  }

  /** Throws `n` sparks from `at` in `colour`, up and out; `seed` varies the spray without Math.random's say. */
  burst(at: THREE.Vector3, colour: string | number, n: number, scale = 1, seed = 0): void {
    const c = new THREE.Color(colour);
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < n; i++) {
      const k = this.next;
      this.next = (this.next + 1) % MAX;
      const h = (j: number) => fract(Math.sin((seed + i) * 12.9898 + j * 78.233) * 43758.5453);
      const a = h(1) * Math.PI * 2;
      const up = 0.6 + h(2) * 1.4;
      const out = (1.2 + h(3) * 2.4) * scale;
      this.pos.set([at.x, at.y, at.z], k * 3);
      this.vel.set([Math.cos(a) * out, up * 2.2 * scale, Math.sin(a) * out], k * 3);
      const mix = c.clone().lerp(white, h(4) * 0.5);
      this.col.set([mix.r, mix.g, mix.b], k * 3);
      this.life[k] = 0.45 + h(5) * 0.35;
    }
    this.alive = MAX;
  }

  update(dt: number): void {
    if (!this.alive || dt <= 0) return;
    let left = 0;
    for (let k = 0; k < MAX; k++) {
      if (this.life[k]! <= 0) continue;
      this.life[k] = this.life[k]! - dt;
      if (this.life[k]! <= 0) {
        this.pos[k * 3 + 1] = -100;
        continue;
      }
      left += 1;
      this.vel[k * 3 + 1] = this.vel[k * 3 + 1]! + GRAVITY * dt;
      for (let j = 0; j < 3; j++) this.pos[k * 3 + j] = this.pos[k * 3 + j]! + this.vel[k * 3 + j]! * dt;
      const fade = Math.min(1, this.life[k]! * 3);
      for (let j = 0; j < 3; j++) this.col[k * 3 + j] = this.col[k * 3 + j]! * (0.96 + 0.04 * fade);
    }
    this.alive = left;
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  /** Spark size for the scene's scale: the giant fight is seen from three times as far. */
  sizeFor(giant: boolean): void {
    (this.points.material as THREE.PointsMaterial).size = giant ? 0.75 : 0.22;
  }

  /** Puts every spark out, for a new scene. */
  reset(): void {
    this.life.fill(0);
    for (let k = 0; k < MAX; k++) this.pos[k * 3 + 1] = -100;
    this.alive = 0;
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

const fract = (x: number) => x - Math.floor(x);

let dotTex: THREE.Texture | null = null;
function dot(): THREE.Texture {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}
