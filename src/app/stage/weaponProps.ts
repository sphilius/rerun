import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { WeaponId } from '../../sim/battle';
import { fetchAsset, hasAsset } from '../assets/assets';

/**
 * R62: each ranger's weapon as a 2006 tie-in toy (owner, 16 Dec): glossy vinyl
 * in the ranger's colour, silver trim and the orange safety tip of a toy gun.
 * Built from primitives so it costs nothing to ship; a Meshy model replaces it
 * where one is loaded (`setWeaponModel`). The prop points along +Z, grip down,
 * about `LENGTH` long, and appears in the hand only while the ranger fires.
 */
export const LENGTH = 0.42;

const vinyl = (hex: number) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
const SILVER = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.85, roughness: 0.28 });
const ORANGE = vinyl(0xff7a18);
const loaded: Partial<Record<WeaponId, THREE.Object3D>> = {};

/** Uses a loaded model (its longest side LENGTH, pointing along +Z, grip where `grip` puts it) for a weapon instead of its primitive build. */
export function setWeaponModel(id: WeaponId, model: THREE.Object3D): void {
  loaded[id] = model;
}

const IDS: readonly WeaponId[] = ['torch', 'reel', 'sparkler', 'mortar', 'lens'];
let loading: Promise<void> | null = null;

/**
 * R62.4: fetches the Meshy props (`model:weapon-<id>`, already turned, sized and gripped by
 * scripts/weapon-props.py) once and puts them in place of the code-built ones. A weapon whose file is
 * missing or fails keeps its primitive build. Safe to call often; the first call starts the fetch.
 */
export function loadWeaponModels(): Promise<void> {
  loading ??= Promise.all(
    IDS.filter((id) => hasAsset(`model:weapon-${id}`)).map(async (id) => {
      const bytes = await fetchAsset(`model:weapon-${id}`);
      if (!bytes) return;
      try {
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.parseAsync(bytes, './');
        setWeaponModel(id, gltf.scene);
      } catch {
        return;
      }
    }),
  ).then(() => undefined);
  return loading;
}

function part(geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0]): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  return m;
}

const tube = (r: number, len: number, r2 = r, seg = 20) => new THREE.CylinderGeometry(r2, r, len, seg).rotateX(Math.PI / 2);

/** A pistol grip and trigger guard under the body, shared by all five. */
function grip(body: THREE.Material): THREE.Mesh[] {
  return [part(new THREE.BoxGeometry(0.06, 0.16, 0.07), body, [0, -0.1, -0.08], [-0.25, 0, 0]), part(new THREE.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), SILVER, [0, -0.05, -0.02], [0, Math.PI / 2, Math.PI])];
}

/** A fresh prop for `id`, in its toy colours. */
export function weaponProp(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  g.name = `weapon-${id}`;
  const own = loaded[id];
  if (own) {
    g.add(own.clone(true));
    return g;
  }
  switch (id) {
    case 'torch': {
      const red = vinyl(0xd8262e);
      g.add(part(tube(0.075, 0.2), red, [0, 0, -0.04]), part(tube(0.04, 0.09, 0.065), SILVER, [0, 0, 0.1]), part(tube(0.03, 0.04), ORANGE, [0, 0, 0.165]), ...grip(red));
      g.add(part(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 16).rotateZ(Math.PI / 2), SILVER, [0.075, 0.02, -0.04]));
      break;
    }
    case 'reel': {
      const blue = vinyl(0x1f3f9a);
      g.add(part(tube(0.045, 0.24), blue, [0, 0, 0.02]), part(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 24).rotateZ(Math.PI / 2), vinyl(0x8fe3e8), [0.05, -0.02, -0.04]));
      g.add(part(new THREE.ConeGeometry(0.03, 0.08, 3).rotateX(Math.PI / 2), SILVER, [0, 0, 0.18]), part(tube(0.02, 0.04), ORANGE, [0, 0, -0.12]), ...grip(blue));
      break;
    }
    case 'sparkler': {
      const yellow = vinyl(0xf2c21b);
      g.add(part(tube(0.04, 0.16), yellow, [0, 0, -0.02]), part(tube(0.045, 0.03), SILVER, [0, 0, 0.07]));
      g.add(part(new THREE.IcosahedronGeometry(0.055, 0), new THREE.MeshPhysicalMaterial({ color: 0xfff6c2, transmission: 0.7, roughness: 0.05, thickness: 0.05 }), [0, 0, 0.13]));
      g.add(part(tube(0.02, 0.03), ORANGE, [0, 0, 0.19]), ...grip(yellow));
      break;
    }
    case 'mortar': {
      const green = vinyl(0x2f6b2f);
      g.add(part(tube(0.06, 0.3, 0.085), green, [0, 0.02, 0.02]), part(new THREE.TorusGeometry(0.075, 0.01, 8, 24), SILVER, [0, 0.02, 0.06]));
      g.add(part(new THREE.SphereGeometry(0.045, 16, 12), vinyl(0x6b4a2a), [0, 0.02, 0.15]), part(tube(0.03, 0.03), ORANGE, [0, 0.02, 0.185]), ...grip(green));
      g.add(part(new THREE.TorusGeometry(0.05, 0.01, 8, 16, Math.PI), green, [0, 0.09, 0], [0, Math.PI / 2, 0]));
      break;
    }
    case 'lens': {
      const pink = vinyl(0xee5fa8);
      g.add(part(tube(0.06, 0.16, 0.07), pink, [0, 0, 0]), part(tube(0.055, 0.01), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.8, roughness: 0.02, thickness: 0.02 }), [0, 0, 0.085]));
      g.add(part(new THREE.BoxGeometry(0.004, 0.06, 0.05), SILVER, [0.07, 0, 0.1], [0, -0.5, 0]), part(new THREE.BoxGeometry(0.004, 0.06, 0.05), SILVER, [-0.07, 0, 0.1], [0, 0.5, 0]));
      g.add(part(tube(0.025, 0.03), ORANGE, [0, 0, -0.095]), ...grip(pink));
      break;
    }
  }
  return g;
}

/**
 * Puts weapon `id` in the right hand of a rig, sized to LENGTH in world units
 * whatever the bone's own scale, and returns a function that takes it away.
 * A rig without a RightHand bone holds it in front of the chest.
 */
export function holdWeapon(rig: THREE.Object3D, id: WeaponId): () => void {
  void loadWeaponModels();
  const prop = weaponProp(id);
  const hand = rig.getObjectByName('RightHand') ?? rig;

  hand.add(prop);
  hand.updateWorldMatrix(true, false);
  const scale = new THREE.Vector3();
  hand.getWorldScale(scale);
  prop.scale.setScalar(1 / Math.max(1e-6, scale.x));
  if (hand === rig) prop.position.set(0.25, 1.15, 0.3).divideScalar(Math.max(1e-6, scale.x));
  else {
    prop.rotation.set(-Math.PI / 2, 0, 0);
    prop.position.set(0, 0.13 / Math.max(1e-6, scale.x), 0);
  }
  return () => {
    hand.remove(prop);
  };
}
