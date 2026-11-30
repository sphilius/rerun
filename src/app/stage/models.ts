import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { fetchAsset, hasAsset } from '../assets/assets';

/**
 * R7.6: Meshy models on the stage. A model is loaded once and handed out as
 * a fresh copy (its own geometry and materials, so the stage can flash and
 * dispose it freely), stood on the floor and scaled to a height. A missing or
 * broken file gives null and the stage keeps its code-drawn shape.
 */
const cache = new Map<string, Promise<THREE.Object3D | null>>();

function load(use: string): Promise<THREE.Object3D | null> {
  let p = cache.get(use);
  if (!p) {
    p = fetchAsset(use).then(async (bytes) => {
      if (!bytes) return null;
      try {
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.parseAsync(bytes, './');
        return gltf.scene;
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
  const copy = src.clone(true);
  copy.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry = o.geometry.clone();
      o.material = Array.isArray(o.material) ? o.material.map((m: THREE.Material) => m.clone()) : (o.material as THREE.Material).clone();
    }
  });
  const box = new THREE.Box3().setFromObject(copy);
  const size = box.getSize(new THREE.Vector3());
  const k = size.y > 0 ? height / size.y : 1;
  const centre = box.getCenter(new THREE.Vector3());
  copy.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
  copy.scale.setScalar(k);
  const g = new THREE.Group();
  g.add(copy);
  return g;
}

/** The first mesh with a standard material, for flashes and sway. */
export function firstMesh(o: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null {
  let found: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  o.traverse((x) => {
    if (!found && x instanceof THREE.Mesh && x.material instanceof THREE.MeshStandardMaterial) found = x as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  });
  return found;
}
