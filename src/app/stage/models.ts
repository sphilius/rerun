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
        return { scene: gltf.scene, clips: gltf.animations };
      } catch {
        return null;
      }
    });
    cache.set(use, p);
  }
  return p;
}

/** A copy of the model for `use`, standing on y = 0, centred, `height` tall; null when there is none. */
export async function modelCopy(use: string, height: number): Promise<THREE.Group | null> {
  if (!hasAsset(use)) return null;
  const src = await load(use);
  if (!src) return null;
  const clips = src.clips;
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
  last: THREE.Vector3 | null;
}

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
  const p: Puppet = { mixer, actions, current: null, once: null, last: null };
  show(p, actions.idle ? 'idle' : 'walk');
  mixer.update(0);
  return p;
}

function show(p: Puppet, m: Move, rate = 1): void {
  const next = p.actions[m];
  if (!next) return;
  if (p.current && p.current !== m) p.actions[p.current]?.stop();
  next.reset();
  next.timeScale = rate;
  next.play();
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
  let any = false;
  puppets(root).forEach((p) => {
    const a = p.actions[move];
    if (!a) return;
    show(p, move, a.getClip().duration / Math.max(0.05, seconds));
    p.once = move;
    any = true;
  });
  return any;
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
      if (a.time < a.getClip().duration - 1e-3) return;
      p.once = null;
    }
    if (moved > 0.001) {
      if (p.current !== 'walk') show(p, 'walk');
      p.mixer.update(dt * WALK_RATE);
    } else if (p.actions.idle) {
      if (p.current !== 'idle') show(p, 'idle');
      p.mixer.update(dt);
    } else if (p.mixer.time !== 0 || p.current !== 'walk') {
      show(p, 'walk');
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
