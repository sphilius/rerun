import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { fetchAsset, hasAsset } from '../assets/assets';

/**
 * R7.6: Meshy models on the stage. A model is loaded once and handed out as
 * a fresh copy (its own geometry and materials, so the stage can flash and
 * dispose it freely), stood on the floor and scaled to a height. A missing or
 * broken file gives null and the stage keeps its code-drawn shape.
 */
interface Loaded {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const cache = new Map<string, Promise<Loaded | null>>();

function load(use: string): Promise<Loaded | null> {
  let p = cache.get(use);
  if (!p) {
    p = fetchAsset(use).then(async (bytes) => {
      if (!bytes) return null;
      try {
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.parseAsync(bytes, './');
        sharpen(gltf.scene);
        return { scene: gltf.scene, clips: gltf.animations };
      } catch {
        return null;
      }
    });
    cache.set(use, p);
  }
  return p;
}

/** R18: textures seen at a slant stay sharp (anisotropic filtering; three.js clamps it to what the GPU allows). */
export const ANISOTROPY = 8;

export function sharpen(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const t of Object.values(m as unknown as Record<string, unknown>)) {
        if (t instanceof THREE.Texture) t.anisotropy = ANISOTROPY;
      }
    }
  });
}

/**
 * R18: where a model without moves of its own borrows them. The sharper rebuilt models come from Meshy
 * rigged but without moves; the moves the old ones had are kept as two small skeleton-and-clips files,
 * one for the suits (which the street clothes and the mech forms share) and one for the monsters
 * (which Lord Achrom and the Greylings share).
 */
export function clipsFor(use: string): string | null {
  const id = use.replace(/^model:/, '');
  if (/^(hero|civ|combo)-/.test(id) || id === 'royce') return 'clips:hero';
  if (/^(laugh-track|recap|static|rerun|extra|achrom)$/.test(id)) return 'clips:monster';
  return null;
}

/**
 * A copy of the model for `use`, standing on y = 0, centred, `height` tall; null when there is none.
 * R16: `clipsFrom` lends a model its moves from another on the same Meshy skeleton (every Meshy rig
 * names its 24 bones alike): the street clothes move like the suits, Lord Achrom like the monsters.
 */
export async function modelCopy(use: string, height: number, clipsFrom?: string): Promise<THREE.Group | null> {
  if (!hasAsset(use)) return null;
  const src = await load(use);
  if (!src) return null;
  const lendUse = clipsFrom ?? (Object.keys(movesOf(src.clips)).length ? null : clipsFor(use));
  const lender = lendUse && hasAsset(lendUse) ? await load(lendUse) : null;
  const clips = lender && lender.clips.length ? lender.clips.map((c) => borrowed(c, hipsHeight(src.scene) / (hipsHeight(lender.scene) || 1))) : src.clips;
  const copy = cloneSkinned(src.scene);
  copy.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry = o.geometry.clone();
      o.material = Array.isArray(o.material) ? o.material.map((m: THREE.Material) => m.clone()) : (o.material as THREE.Material).clone();
    }
  });
  const rig = clips.length ? puppetOf(copy, clips) : null;
  copy.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(copy, true);
  const size = box.getSize(new THREE.Vector3());
  const k = size.y > 0 ? height / size.y : 1;
  const centre = box.getCenter(new THREE.Vector3());
  copy.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
  copy.scale.setScalar(k);
  const g = new THREE.Group();
  g.add(copy);
  if (rig) g.userData.rig = rig;
  return g;
}

/**
 * R16: a clip made for another body of the same skeleton keeps its turns but
 * not its bone lengths: only the hips may move, so a taller or shorter body is
 * never stretched.
 */
export function borrowed(clip: THREE.AnimationClip, hipsScale = 1): THREE.AnimationClip {
  const tracks = clip.tracks
    .filter((t) => t.name.endsWith('.quaternion') || t.name === 'Hips.position')
    .map((t) => {
      if (t.name !== 'Hips.position' || hipsScale === 1) return t;
      const c = t.clone();
      c.values = c.values.map((v) => v * hipsScale);
      return c;
    });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/** R16: how high the hips sit in the model's rest pose, in its own units (0 without a Hips bone). */
function hipsHeight(scene: THREE.Object3D): number {
  const hips = scene.getObjectByName('Hips');
  return hips ? Math.abs(hips.position.y) : 0;
}

/** R7.15: the moves a rigged model can make, read from its clip names. */
export type Move = 'walk' | 'idle' | 'attack' | 'hit' | 'cheer';

const MOVE_NAMES: Record<Move, RegExp> = {
  walk: /walk|run/i,
  idle: /stance|idle/i,
  attack: /attack|punch|slash|swing/i,
  hit: /hit|react/i,
  cheer: /taunt|cheer|victory/i,
};

/** Which clip plays each move: by name, with a lone clip taken as the walk. */
export function movesOf(clips: readonly THREE.AnimationClip[]): Partial<Record<Move, THREE.AnimationClip>> {
  const out: Partial<Record<Move, THREE.AnimationClip>> = {};
  (Object.keys(MOVE_NAMES) as Move[]).forEach((m) => {
    const c = clips.find((x) => MOVE_NAMES[m].test(x.name));
    if (c) out[m] = c;
  });
  if (!out.walk && clips.length === 1) out.walk = clips[0];
  return out;
}

/**
 * Holds the hips over their first spot across a clip, so a move plays on the
 * spot and the stage alone decides where a puppet stands (a hit reaction
 * otherwise carries the model a metre out of its mark).
 */
export function pinRoot(clip: THREE.AnimationClip): THREE.AnimationClip {
  const c = clip.clone();
  c.tracks.forEach((t) => {
    if (!/hips\.position$/i.test(t.name)) return;
    const v = t.values;
    for (let i = 3; i < v.length; i += 3) {
      v[i] = v[0]!;
      v[i + 2] = v[2]!;
    }
  });
  return c;
}

/** R7.15: a rigged model's moves, kept on the model's group. */
export interface Puppet {
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<Move, THREE.AnimationAction>>;
  current: Move | null;
  /** A one-shot move playing, which the walk and the idle wait for. */
  once: Move | null;
  /** Where in its clip the one-shot ends: the end of its slice. */
  until: number;
  last: THREE.Vector3 | null;
  /** R14: one-shots played so far, to take turns between a clip's slices. */
  count: number;
}

/**
 * R14: the part of a long Meshy clip a move plays, and the moment in it that
 * lands (a fist at full reach, read from the hands' and feet's distance from
 * the hips). The hero punch clip is a 7-second routine; one slice of it at
 * near its own speed reads as a blow, where the whole clip squeezed into half
 * a second read as a twitch.
 */
export interface Slice {
  from: number;
  to: number;
  hit: number;
}

export const SLICES: Record<string, readonly Slice[]> = {
  Kung_Fu_Punch: [
    { from: 1.1, to: 2.0, hit: 1.6 },
    { from: 2.5, to: 3.35, hit: 2.93 },
    { from: 3.35, to: 4.2, hit: 3.8 },
  ],
  Attack: [{ from: 0.35, to: 1.75, hit: 1.05 }],
  Hit_Reaction: [{ from: 0, to: 1.1, hit: 0.43 }],
  Victory_Cheer: [{ from: 0, to: 1.5, hit: 0.4 }],
  Chest_Pound_Taunt: [{ from: 3.3, to: 4.6, hit: 3.93 }],
};

/** The slice a clip plays the `n`th time, or the whole clip with its middle as the blow. */
export function sliceOf(clip: THREE.AnimationClip, n: number): Slice {
  const list = SLICES[clip.name];
  return list?.length ? list[n % list.length]! : { from: 0, to: clip.duration, hit: clip.duration / 2 };
}

/** How far a one-shot may be sped up or slowed to fit the time the stage gives it. */
export const RATE_RANGE: readonly [number, number] = [0.8, 1.5];

/** Seconds two moves blend over, so a puppet never pops from one pose to the next. */
export const BLEND = 0.18;

/** Hands a model its moves and stands it in its stance (or its first walk pose). */
export function puppetOf(copy: THREE.Object3D, clips: readonly THREE.AnimationClip[]): Puppet {
  const mixer = new THREE.AnimationMixer(copy);
  const actions: Puppet['actions'] = {};
  Object.entries(movesOf(clips)).forEach(([m, clip]) => {
    const a = mixer.clipAction(pinRoot(clip));
    if (m !== 'walk' && m !== 'idle') {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    actions[m as Move] = a;
  });
  const p: Puppet = { mixer, actions, current: null, once: null, until: 0, last: null, count: 0 };
  show(p, actions.idle ? 'idle' : 'walk', 1, 0, 0);
  mixer.update(0);
  return p;
}

/** Starts a move from `from` seconds into its clip, blending out of the last one over `blend` seconds. */
function show(p: Puppet, m: Move, rate = 1, from = 0, blend = BLEND): void {
  const next = p.actions[m];
  if (!next) return;
  const prev = p.current ? p.actions[p.current] : undefined;
  next.reset();
  next.timeScale = rate;
  next.time = from;
  next.setEffectiveWeight(1);
  next.play();
  if (prev && prev !== next) {
    if (blend > 0) next.crossFadeFrom(prev, blend, false);
    else prev.stop();
  }
  p.current = m;
}

/** Every puppet under `root`. */
function puppets(root: THREE.Object3D): Puppet[] {
  const out: Puppet[] = [];
  root.traverse((o) => {
    const p = o.userData.rig as Puppet | undefined;
    if (p) out.push(p);
  });
  return out;
}

/**
 * Plays a one-shot move on every puppet under `root`, squeezed into
 * `seconds` of stage time. Puppets without that move stay as they are.
 * Returns whether any puppet made it.
 */
export function act(root: THREE.Object3D, move: Move, seconds: number): boolean {
  return actTimed(root, move, seconds) !== null;
}

/**
 * R14: plays one slice of a one-shot move on every puppet under `root`,
 * at near its own speed (sped up or slowed only within RATE_RANGE to come
 * near `seconds`). Returns the stage seconds until its blow lands, so the
 * stage can land the damage on it, or null when no puppet has the move.
 */
export function actTimed(root: THREE.Object3D, move: Move, seconds: number): number | null {
  let hit: number | null = null;
  puppets(root).forEach((p) => {
    const a = p.actions[move];
    if (!a) return;
    const s = sliceOf(a.getClip(), p.count);
    p.count += 1;
    const rate = Math.min(RATE_RANGE[1], Math.max(RATE_RANGE[0], (s.to - s.from) / Math.max(0.05, seconds)));
    show(p, move, rate, s.from);
    p.once = move;
    p.until = s.to;
    hit ??= (s.hit - s.from) / rate;
  });
  return hit;
}

/**
 * Steps every rigged model under `root` by `dt` seconds: a one-shot move
 * plays to its end, then the walk while it crosses the floor, else its
 * stance (or, with no stance, the walk snapped back to its first pose, the way
 * a puppet is reset between shots).
 */
export function stepWalks(root: THREE.Object3D, dt: number): void {
  const at = new THREE.Vector3();
  root.traverse((o) => {
    const p = o.userData.rig as Puppet | undefined;
    if (!p) return;
    o.getWorldPosition(at);
    const moved = p.last ? Math.hypot(at.x - p.last.x, at.z - p.last.z) : 0;
    p.last = (p.last ?? new THREE.Vector3()).copy(at);
    if (p.once) {
      const a = p.actions[p.once]!;
      p.mixer.update(dt);
      if (a.time < Math.min(p.until, a.getClip().duration) - 1e-3) return;
      p.once = null;
    }
    if (moved > 0.001) {
      if (p.current !== 'walk') show(p, 'walk', WALK_RATE);
      p.mixer.update(dt);
    } else if (p.actions.idle) {
      if (p.current !== 'idle') show(p, 'idle');
      p.mixer.update(dt);
    } else if (p.mixer.time !== 0 || p.current !== 'walk') {
      show(p, 'walk', 1, 0, 0);
      p.mixer.setTime(0);
    }
  });
}

/** Walk cycles a second of moving: brisk, so a lunge reads as steps. */
export const WALK_RATE = 1.6;

/** The first mesh with a standard material, for flashes and sway. */
export function firstMesh(o: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null {
  let found: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  o.traverse((x) => {
    if (!found && x instanceof THREE.Mesh && x.material instanceof THREE.MeshStandardMaterial) found = x as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  });
  return found;
}
