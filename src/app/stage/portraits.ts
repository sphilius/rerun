import * as THREE from 'three';
import { lightWithStudio } from './environment';
import { modelCopy } from './models';

/**
 * R26: head-and-shoulders portraits of the cast for the HUD's hero badges,
 * rendered once from the same Meshy models the board shows (so the badges are
 * our own suits and faces, never a stock helmet). Drawn through the stage's
 * renderer into a small target, so no second WebGL context is opened. A model
 * that is missing or fails gives null and the badge keeps its letter.
 */
const SIZE = 256;
const cache = new Map<string, Promise<string | null>>();

export function portrait(renderer: THREE.WebGLRenderer, use: string): Promise<string | null> {
  let p = cache.get(use);
  if (!p) {
    p = draw(renderer, use).catch(() => null);
    cache.set(use, p);
  }
  return p;
}

async function draw(renderer: THREE.WebGLRenderer, use: string): Promise<string | null> {
  const height = 1.85;
  const model = await modelCopy(use, height);
  if (!model) return null;
  model.updateMatrixWorld(true);
  const head = headBox(model, height);
  const scene = new THREE.Scene();
  scene.add(model);
  scene.add(new THREE.HemisphereLight(0xfff4ee, 0x3a2550, 1.6));
  lightWithStudio(renderer, scene);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-1.2, 2.6, 2.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc9a6ff, 2.2);
  rim.position.set(1.6, 2.2, -2);
  scene.add(rim);
  const centre = head.getCenter(new THREE.Vector3());
  const span = (head.max.y - head.min.y) * 0.5;
  const cam = new THREE.OrthographicCamera(-span, span, span, -span, 0.01, 20);
  cam.position.set(centre.x + 0.35, centre.y + 0.12, centre.z + 3);
  cam.lookAt(centre.x, centre.y, centre.z);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const before = renderer.getRenderTarget();
  const clear = renderer.getClearAlpha();
  const clearColour = renderer.getClearColor(new THREE.Color());
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
  renderer.setRenderTarget(before);
  renderer.setClearColor(clearColour, clear);
  target.dispose();
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) (m as THREE.Material).dispose();
    }
  });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) img.data.set(pixels.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * The head and shoulders: framed on the head bone when the rig has one (a
 * raised arm or a stance never pulls the frame off the face), else on the top
 * of the mesh.
 */
function headBox(model: THREE.Object3D, height: number): THREE.Box3 {
  let bone: THREE.Object3D | null = null;
  model.traverse((o) => {
    if (!bone && (o as THREE.Bone).isBone && /^head$/i.test(o.name.replace(/^.*[:_]/, ''))) bone = o;
  });
  if (!bone) model.traverse((o) => {
    if (!bone && (o as THREE.Bone).isBone && /head/i.test(o.name) && !/top|end|nub/i.test(o.name)) bone = o;
  });
  const half = height * 0.115;
  if (bone) {
    const at = (bone as THREE.Object3D).getWorldPosition(new THREE.Vector3());
    const c = new THREE.Vector3(at.x, at.y + height * 0.035, at.z);
    return new THREE.Box3(c.clone().subScalar(half), c.clone().addScalar(half));
  }
  return new THREE.Box3(new THREE.Vector3(-half, height - half * 2.2, -half), new THREE.Vector3(half, height - half * 0.2, half));
}
