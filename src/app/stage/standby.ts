import * as THREE from 'three';

/**
 * R35: the longest a fight waits behind its "Stand by" card for its cast to load. A slow line still gets a fight:
 * after this the card lifts and anything not yet in stays as its code-drawn stand-in until it arrives.
 */
export const CURTAIN_MAX_MS = 9000;

/** R35: how far past the monster's skin a hero stops to land a blow from guard: the fist's reach from the hips. */
export const STRIKE_REACH = 0.5;

/**
 * R35: where a hero stops to strike, from the monster's middle: the old fixed gap, or the monster's posed reach
 * plus `extra`, whichever is farther, so a hero never stands inside a broad monster while hitting it.
 */
export function strikeGap(base: number, reach: number, extra = STRIKE_REACH): number {
  return reach > 0 ? Math.max(base, reach + extra) : base;
}

/**
 * How far a posed model's body reaches from its middle, in metres. R35 took half the mean floor span of the whole
 * bounds, so a monster's outstretched arms, curled tail and puddle counted as body and heroes jabbed at the air
 * from two metres out (R37). Now only the trunk counts: the model's points between `SLICE` of its height (hips to
 * belly, below the arms), measured from their own middle, and the reach is the `REACH_RANK` share of them; a model
 * with no points there falls back to the bounds.
 */
export function reachOf(model: THREE.Object3D): number {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  if (box.isEmpty()) return 0;
  const size = box.getSize(new THREE.Vector3());
  const lo = box.min.y + size.y * SLICE[0];
  const hi = box.min.y + size.y * SLICE[1];
  const pts: THREE.Vector3[] = [];
  const p = new THREE.Vector3();
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    const pos = o.geometry.getAttribute('position');
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      if (o instanceof THREE.SkinnedMesh) o.getVertexPosition(i, p);
      else p.fromBufferAttribute(pos, i);
      o.localToWorld(p);
      if (p.y >= lo && p.y <= hi) pts.push(p.clone());
    }
  });
  if (pts.length < 8) return (size.x + size.z) / 4;
  const mid = (k: 'x' | 'z') => {
    const v = pts.map((q) => q[k]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)]!;
  };
  const cx = mid('x');
  const cz = mid('z');
  const r = pts.map((q) => Math.hypot(q.x - cx, q.z - cz)).sort((a, b) => a - b);
  return r[Math.min(r.length - 1, Math.floor(r.length * REACH_RANK))]!;
}

/** R37: the height band, as shares of a model's height, that counts as its trunk for `reachOf`. */
export const SLICE: readonly [number, number] = [0.3, 0.55];
/** R37: the share of the trunk's points inside the reach: most of the body, not the odd spike. */
export const REACH_RANK = 0.85;

let styled = false;

/** R35: the "Stand by" card's look: the show's bars over a dark slate, one word, a fade as it lifts. */
export function ensureStandbyStyles(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const style = document.createElement('style');
  style.textContent = `
.rr-standby { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: radial-gradient(ellipse at center, #1d1830 0%, #0b0b12 70%); color: #f4f1ea; font-family: 'Fredoka Variable', system-ui, sans-serif; pointer-events: none; opacity: 1; transition: opacity 0.35s ease-out; }
.rr-standby.rr-standby-off { opacity: 0; }
.rr-standby-bars { width: min(320px, 50vw); height: 10px; border-radius: 5px; background: linear-gradient(90deg, #e63946 0 20%, #2f6fde 20% 40%, #f4c430 40% 60%, #2fa84f 60% 80%, #ee6fb0 80% 100%); animation: rr-standby-pulse 1.2s ease-in-out infinite alternate; }
.rr-standby-word { font-size: clamp(28px, 5vw, 56px); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.rr-standby-sub { font-size: clamp(13px, 1.4vw, 17px); opacity: 0.7; }
@keyframes rr-standby-pulse { from { opacity: 0.55; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .rr-standby-bars { animation: none; } .rr-standby { transition: none; } }
`;
  document.head.appendChild(style);
}

/** R35: how long a fall takes before the play goes on: the body is on the floor by then. */
export const FALL_MS = 1100;

/** R35: a tile-to-tile walk's time per metre: about 2.1 m/s, a pace the walk clip keeps without skating (was 380). */
export const MS_PER_METRE = 480;

/** R35: a hero running in from off the board, metres a second. */
export const RUN_IN_SPEED = 3.4;

/** R35: how long a run-in of `metres` takes (it was 700 ms whatever the distance: 8.6 m/s, a slide). */
export function runInMs(metres: number): number {
  return Math.round(Math.max(600, (metres / RUN_IN_SPEED) * 1000));
}

/** R35: a run-in's progress: an even run that slows only over its last fifth, so the feet keep pace until the stop. */
export function runInEase(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  if (c <= 0.8) return c * (0.9 / 0.8);
  const t = (c - 0.8) / 0.2;
  return 0.9 + 0.1 * (1 - (1 - t) * (1 - t));
}
