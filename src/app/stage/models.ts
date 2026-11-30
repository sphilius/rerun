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
  const copy = cloneSkinned(src.scene);
  copy.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry = o.geometry.clone();
      o.material = Array.isArray(o.material) ? o.material.map((m: THREE.Material) => m.clone()) : (o.material as THREE.Material).clone();
    }
  });
  const clip = src.clips[0];
  const mixer = clip ? new THREE.AnimationMixer(copy) : null;
  if (mixer && clip) {
    mixer.clipAction(clip).play();
    mixer.update(0);
  }
  copy.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(copy, true);
  const size = box.getSize(new THREE.Vector3());
  const k = size.y > 0 ? height / size.y : 1;
  const centre = box.getCenter(new THREE.Vector3());
  copy.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
  copy.scale.setScalar(k);
  const g = new THREE.Group();
  g.add(copy);
  if (mixer) g.userData.walk = { mixer, last: null } satisfies Walk;
  return g;
}

/** R7.14: a rigged model's walk cycle, kept on the model's group. */
export interface Walk {
  mixer: THREE.AnimationMixer;
  last: THREE.Vector3 | null;
}

/**
 * Steps every rigged model under `root` by `dt` seconds of walk while it is
 * moving across the floor, and snaps it back to its standing pose when it
 * stops, the way a puppet is reset between shots.
 */
export function stepWalks(root: THREE.Object3D, dt: number): void {
  const at = new THREE.Vector3();
  root.traverse((o) => {
    const w = o.userData.walk as Walk | undefined;
    if (!w) return;
    o.getWorldPosition(at);
    const moved = w.last ? Math.hypot(at.x - w.last.x, at.z - w.last.z) : 0;
    w.last = (w.last ?? new THREE.Vector3()).copy(at);
    if (moved > 0.001) w.mixer.update(dt * WALK_RATE);
    else if (w.mixer.time !== 0) w.mixer.setTime(0);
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
