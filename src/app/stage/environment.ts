import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * R63: the soft studio light model viewers (Meshy's among them) put around a model. Without it, three.js'
 * physically based materials only see the stage's few direct lights, so metal and white parts of the suits
 * render nearly black. RoomEnvironment is a small room made of boxes and light panels, turned into
 * a prefiltered environment map once per renderer: no file, no download, under 2 MB on the GPU. It lights
 * only the standard materials (models, board tiles); the set dressing is Lambert and keeps its look.
 * Measured on the Intel laptop at 1080p (16 Dec): it costs under 1 fps (60.2 to 59.5 drawing every frame).
 */
export const ENV_INTENSITY = 0.6;

const made = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();

/** The studio environment for this renderer, made on first use and kept until the renderer goes. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  let env = made.get(renderer);
  if (!env) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    env = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    made.set(renderer, env);
  }
  return env;
}

/** Lights `scene` with the studio environment at `intensity`. */
export function lightWithStudio(renderer: THREE.WebGLRenderer, scene: THREE.Scene, intensity = ENV_INTENSITY): void {
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = intensity;
}

/** Frees the environment made for `renderer` (call before the renderer is disposed). */
export function dropStudioEnvironment(renderer: THREE.WebGLRenderer): void {
  made.get(renderer)?.dispose();
  made.delete(renderer);
}
