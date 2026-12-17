import * as THREE from 'three';

/**
 * R61: the film build's drawn looks for the episode intro and outro films, behind `?look=`: the game's own models
 * and sets, drawn as a painted or cel-shaded toy. Film-only: the game itself never loads this.
 *
 * - `cel`: every lit material becomes a three-step toon material with its own colour and texture, and every mesh
 *   gets a dark ink line where the depth jumps (silhouettes and overlaps, not the noise inside a scanned mesh).
 * - `paint`: the game's lighting kept, the picture run through a Kuwahara filter (flat brush patches that keep
 *   edges) with a paper grain, like a painted model photo.
 * - `celpaint`: both: toon tones and ink lines, then a lighter brush pass and the paper, a hand-painted cel.
 */
export type FilmLook = 'cel' | 'paint' | 'celpaint';
export const FILM_LOOKS: readonly FilmLook[] = ['cel', 'paint', 'celpaint'];

/** A three-tone ramp for toon materials: shadow, mid, lit. Nearest filtering keeps the bands hard. */
function ramp(): THREE.DataTexture {
  const tones = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(tones, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** Swaps each lit material for a toon one once; the swap is cached, so a material shared by many meshes is made once. */
function toonify(scene: THREE.Scene, gradient: THREE.Texture, cache: Map<THREE.Material, THREE.Material>): void {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const swap = (m: THREE.Material): THREE.Material => {
      if (!(m instanceof THREE.MeshStandardMaterial) && !(m instanceof THREE.MeshPhongMaterial) && !(m instanceof THREE.MeshLambertMaterial)) return m;
      const hit = cache.get(m);
      if (hit) return hit;
      const t = new THREE.MeshToonMaterial({
        color: m.color,
        map: m.map,
        gradientMap: gradient,
        emissive: m.emissive,
        emissiveMap: m.emissiveMap,
        emissiveIntensity: m.emissiveIntensity,
        transparent: m.transparent,
        opacity: m.opacity,
        side: m.side,
        alphaTest: m.alphaTest,
        depthWrite: m.depthWrite,
        vertexColors: m.vertexColors,
      });
      t.clippingPlanes = m.clippingPlanes;
      cache.set(m, t);
      cache.set(t, t);
      return t;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Kuwahara (four quadrants, the flattest one's mean) on the linear picture, a paper grain and a soft vignette, then out to sRGB. */
const FRAG = `
precision highp float;
uniform sampler2D src;
uniform vec2 px;
uniform float radius;
uniform float grain;
uniform sampler2D depth;
uniform float near;
uniform float far;
uniform float ink;
varying vec2 vUv;
float lin(vec2 uv){ float z = texture2D(depth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float paper(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main(){
  vec3 m[4]; vec3 s[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); }
  int r = int(radius);
  float n = (radius + 1.0) * (radius + 1.0);
  for (int j = -6; j <= 6; j++) {
    if (j < -r || j > r) continue;
    for (int i = -6; i <= 6; i++) {
      if (i < -r || i > r) continue;
      vec3 c = texture2D(src, vUv + vec2(float(i), float(j)) * px).rgb;
      if (i <= 0 && j <= 0) { m[0] += c; s[0] += c * c; }
      if (i >= 0 && j <= 0) { m[1] += c; s[1] += c * c; }
      if (i <= 0 && j >= 0) { m[2] += c; s[2] += c * c; }
      if (i >= 0 && j >= 0) { m[3] += c; s[3] += c * c; }
    }
  }
  vec3 outc = texture2D(src, vUv).rgb;
  float best = 1e9;
  if (r > 0) {
    for (int k = 0; k < 4; k++) {
      vec3 mu = m[k] / n;
      vec3 v = abs(s[k] / n - mu * mu);
      float sv = v.r + v.g + v.b;
      if (sv < best) { best = sv; outc = mu; }
    }
  }
  if (ink > 0.0) {
    float d0 = lin(vUv);
    float e = 0.0;
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 0.7853982;
      float dk = lin(vUv + vec2(cos(a), sin(a)) * px * ink);
      e = max(e, abs(dk - d0) / min(d0, dk));
    }
    float line = smoothstep(0.05, 0.15, e);
    outc = mix(outc, vec3(0.025, 0.02, 0.035), line * 0.92);
  }
  vec2 fp = vUv / px;
  float g = paper(fp * 0.35) * 0.6 + paper(fp * 1.3) * 0.4;
  outc *= 1.0 - grain * (g - 0.5);
  vec2 d = vUv - 0.5;
  outc *= 1.0 - dot(d, d) * 0.55;
  outc = clamp(outc, 0.0, 1.0);
  outc = mix(outc * 12.92, 1.055 * pow(outc, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), outc));
  gl_FragColor = vec4(outc, 1.0);
}`;

/** A full-screen pass that reads a render target and draws the brush filter to the screen. */
class BrushPass {
  readonly target: THREE.WebGLRenderTarget;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mat: THREE.ShaderMaterial;
  constructor(radius: number, grain: number, ink: number) {
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.target.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { src: { value: this.target.texture }, px: { value: new THREE.Vector2() }, radius: { value: radius }, grain: { value: grain }, depth: { value: this.target.depthTexture }, near: { value: 0.1 }, far: { value: 100 }, ink: { value: ink } },
      depthTest: false,
      depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }
  begin(renderer: THREE.WebGLRenderer, cam: THREE.Camera): void {
    const pc = cam as THREE.PerspectiveCamera;
    if (pc.isPerspectiveCamera) {
      this.mat.uniforms.near!.value = pc.near;
      this.mat.uniforms.far!.value = pc.far;
    }
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (this.target.width !== size.x || this.target.height !== size.y) this.target.setSize(size.x, size.y);
    (this.mat.uniforms.px!.value as THREE.Vector2).set(1 / size.x, 1 / size.y);
    renderer.setRenderTarget(this.target);
    renderer.clear();
  }
  end(renderer: THREE.WebGLRenderer): void {
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
  }
}

/** Builds the drawer for a look: called each film frame in place of the stage's plain render. */
export function makeFilmLook(look: FilmLook, renderer: THREE.WebGLRenderer): (scene: THREE.Scene, cam: THREE.Camera) => void {
  const gradient = ramp();
  const cache = new Map<THREE.Material, THREE.Material>();
  const toon = look !== 'paint';
  const scale = renderer.getDrawingBufferSize(new THREE.Vector2()).y / 1080;
  const brush = new BrushPass(look === 'cel' ? 0 : Math.max(1, Math.round((look === 'paint' ? 4 : 2) * scale)), look === 'cel' ? 0.08 : 0.16, look === 'paint' ? 0 : Math.max(1.5, 3 * scale));
  return (scene, cam) => {
    if (toon) toonify(scene, gradient, cache);
    brush.begin(renderer, cam);
    renderer.render(scene, cam);
    brush.end(renderer);
  };
}
