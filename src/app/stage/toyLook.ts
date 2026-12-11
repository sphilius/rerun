import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * R53: the episode cards' collector-toy look on the game's own models, for the film build: every puppet's
 * material becomes glossy vinyl (a clear coat over its own colour and maps, reflecting a soft studio room),
 * and the frame is drawn through a shallow depth of field focused on the cast, as a tabletop photograph.
 */
export interface ToyLook {
  /** Turns any puppet materials not yet turned; cheap once all are done. */
  dress(scene: THREE.Scene): void;
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number): void;
}

const isPuppet = (o: THREE.Object3D): boolean => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.puppet === true || p.userData.model === true) return true;
  return o instanceof THREE.SkinnedMesh;
};

function vinyl(m: THREE.Material): THREE.Material {
  if (!(m instanceof THREE.MeshStandardMaterial) || m instanceof THREE.MeshPhysicalMaterial) return m;
  const v = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(v, m);
  v.roughness = Math.min(m.roughness, 0.42);
  v.roughnessMap = null;
  v.metalness = Math.min(m.metalness, 0.1);
  v.metalnessMap = null;
  v.clearcoat = 1;
  v.clearcoatRoughness = 0.08;
  v.envMapIntensity = 0.5;
  v.userData.toy = true;
  return v;
}

export function toyLook(renderer: THREE.WebGLRenderer, aperture = 0.0025): ToyLook {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  let composer: EffectComposer | null = null;
  let bokeh: BokehPass | null = null;
  const done = new WeakSet<THREE.Object3D>();
  return {
    dress(scene) {
      scene.traverse((o) => {
        if (done.has(o) || !(o instanceof THREE.Mesh) || !isPuppet(o)) return;
        done.add(o);
        o.material = Array.isArray(o.material) ? o.material.map(vinyl) : vinyl(o.material);
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) m.envMap = room;
        });
      });
    },
    render(r, scene, camera, focus) {
      if (!composer) {
        composer = new EffectComposer(r);
        composer.addPass(new RenderPass(scene, camera));
        bokeh = new BokehPass(scene, camera, { focus, aperture, maxblur: 0.008 });
        composer.addPass(bokeh);
        composer.addPass(new OutputPass());
      }
      const size = r.getSize(new THREE.Vector2());
      composer.setPixelRatio(r.getPixelRatio());
      composer.setSize(size.x, size.y);
      (bokeh!.uniforms as Record<string, { value: number }>).focus!.value = focus;
      composer.render();
    },
  };
}
