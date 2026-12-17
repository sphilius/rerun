import * as THREE from 'three';
import { lightWithStudio } from './environment';
import { COLOURS } from '../../sim/battle';
import { HERO_HEX } from '../battleText';
import { hasAsset } from '../assets/assets';
import type { Scene, SpeakerId } from '../../story/types';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { act, modelCopy, stepWalks } from './models';
import { backdrop, floorOf, halo, lightCone, platePaint, setPiece, skyline, streetlamp, tower, type Surface } from './dressing';
import { PROPS, SET_PROPS } from './propModels';
import { EPISODE_MONSTER, HERO_SPEAKERS, between, castOf, drifted, marksOf, setLook, shotsOf, type Camera, type Mark, type Shot } from '../view/shots';

/**
 * R17.1: the stage a story scene plays on. A small three.js scene of its own
 * (the fight's Stage is not alive between phases): a set built from the
 * scene's art key, the speakers standing on their marks, and a camera that
 * cuts or eases to each line's shot (src/app/view/shots.ts) and drifts while
 * the line is read. Models come from the same files as the fights, with
 * code-drawn puppets while they load or where there is none. One instance is
 * kept for the page and moved into each scene's card.
 */
export class CutsceneStage {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
  private readonly world = new THREE.Group();
  private readonly hemi = new THREE.HemisphereLight(0xcfd6ff, 0x20202a, 0.9);
  private readonly key = new THREE.SpotLight(0xffffff, 60, 30, 0.6, 0.5, 1.4);
  private figures = new Map<SpeakerId, THREE.Group>();
  private marks: Mark[] = [];
  private shots: Shot[] = [];
  private from: Camera | null = null;
  private to: Camera | null = null;
  private shot: Shot | null = null;
  private moveStart = 0;
  private landed = 0;
  private frame = 0;
  private last = 0;
  private speaking: SpeakerId | null = null;
  /** Bumped by every new scene, so a model that loads late for the last scene is dropped. */
  private generation = 0;

  private constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'rr-cut-canvas';
    this.scene.add(this.world, this.hemi, this.key, this.key.target);
    this.key.position.set(2.5, 7, 5);
    lightWithStudio(this.renderer, this.scene);
  }

  /** The stage, or null where WebGL is not available (the card is drawn instead). */
  static create(): CutsceneStage | null {
    try {
      return new CutsceneStage();
    } catch {
      return null;
    }
  }

  /** Builds the set and the cast of `scene`, in `episode`, inside `host`, and starts drawing. */
  open(host: HTMLElement, scene: Pick<Scene, 'art' | 'lines'>, episode: string, suited: boolean): void {
    this.generation += 1;
    this.clear();
    host.prepend(this.canvas);
    const look = setLook(scene.art);
    buildSet(this.world, look);
    this.scene.background = new THREE.Color(look.wall).multiplyScalar(0.55);
    this.scene.fog = new THREE.Fog(this.scene.background, 9, 26);
    this.key.color.setHex(look.light);
    this.hemi.color.setHex(look.light).lerp(new THREE.Color(0xffffff), 0.6);
    this.marks = marksOf(castOf(scene));
    this.shots = shotsOf(scene);
    this.marks.forEach((m) => this.place(m, suited, episode));
    void this.seatAudience();
    this.from = null;
    this.to = null;
    this.shot = null;
    this.resize();
    cancelAnimationFrame(this.frame);
    this.last = performance.now();
    const tick = (t: number) => {
      if (!this.canvas.isConnected) return;
      this.update(t);
      this.renderer.render(this.scene, this.camera);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  /** Moves to line `i`'s shot: a cut, or an ease from where the camera is; the speaker gestures and the others turn to them. */
  line(i: number): void {
    const shot = this.shots[i];
    if (!shot) return;
    const now = performance.now();
    const here = this.current(now);
    this.shot = shot;
    this.from = shot.cut || !here ? shot.camera : here;
    this.to = shot.camera;
    this.moveStart = now;
    this.landed = now + (shot.cut ? 0 : 700);
    this.speaking = shot.on;
    if (shot.on) {
      const fig = this.figures.get(shot.on);
      if (fig && !(shot.kind === 'push' && act(fig, 'cheer', 1.4))) this.nod(fig);
    }
  }

  /** Stops drawing and takes the canvas out of its card. */
  close(): void {
    cancelAnimationFrame(this.frame);
    this.canvas.remove();
  }

  private current(now: number): Camera | null {
    if (!this.from || !this.to || !this.shot) return null;
    const k = this.landed <= this.moveStart ? 1 : (now - this.moveStart) / (this.landed - this.moveStart);
    const c = between(this.from, this.to, k);
    return drifted(c, this.shot.drift, Math.max(0, (now - this.landed) / 1000));
  }

  private update(t: number): void {
    const dt = Math.min(0.05, Math.max(0, (t - this.last) / 1000));
    this.last = t;
    if (this.canvas.clientWidth !== this.renderer.domElement.width / this.renderer.getPixelRatio()) this.resize();
    const c = this.current(t) ?? this.shots[0]?.camera;
    if (c) {
      this.camera.position.set(...c.pos);
      this.camera.lookAt(...c.look);
      if (this.camera.fov !== c.fov) {
        this.camera.fov = c.fov;
        this.camera.updateProjectionMatrix();
      }
      this.key.target.position.set(c.look[0], 0, c.look[2]);
    }
    // Everyone breathes; listeners ease round toward whoever is speaking.
    const speaker = this.speaking ? this.marks.find((m) => m.who === this.speaking) : undefined;
    this.marks.forEach((m, i) => {
      const fig = this.figures.get(m.who);
      if (!fig) return;
      const body = fig.userData.body as THREE.Object3D | undefined;
      if (body) body.scale.y = 1 + Math.sin(t / 700 + i * 1.7) * 0.012;
      const want = speaker && speaker !== m ? Math.atan2(speaker.x - m.x, speaker.z - m.z) * 0.6 + m.face * 0.4 : m.face;
      fig.rotation.y += (want - fig.rotation.y) * Math.min(1, dt * 4);
    });
    stepWalks(this.world, dt);
  }

  /** A small bob for a puppet with no clips, so the speaker reads. */
  private nod(fig: THREE.Group): void {
    const y0 = fig.position.y;
    const t0 = performance.now();
    const step = () => {
      const k = (performance.now() - t0) / 420;
      if (k >= 1 || !fig.parent) {
        fig.position.y = y0;
        return;
      }
      fig.position.y = y0 + Math.sin(k * Math.PI) * 0.06;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /**
   * R35 (jam feedback: the bleachers read as placeholder capsules): the grey audience is the Greylings' own model,
   * one copy posed once and shared seat to seat, every one of them perfectly still. The simple shapes stay only
   * when there is no model or it fails to load.
   */
  private async seatAudience(): Promise<void> {
    const seats = this.world.children.filter((o) => o.userData.seat);
    if (!seats.length || !hasAsset(AUDIENCE_MODEL)) return;
    const gen = this.generation;
    const shapes = this.world.children.filter((o) => o.userData.audience);
    shapes.forEach((o) => (o.visible = false));
    const first = await modelCopy(AUDIENCE_MODEL, AUDIENCE_HEIGHT);
    if (gen !== this.generation) return;
    if (!first) {
      shapes.forEach((o) => (o.visible = true));
      return;
    }
    delete first.userData.rig;
    seats.forEach((seat, i) => {
      const [x, y, z] = seat.userData.seat as [number, number, number];
      const body = i === 0 ? first : (cloneSkinned(first) as THREE.Group);
      body.position.set(x, y, z);
      body.rotation.y = ((i * 7) % 5 - 2) * 0.04;
      this.world.add(body);
    });
  }

  private place(m: Mark, suited: boolean, episode: string): void {
    const fig = new THREE.Group();
    fig.position.set(m.x, 0, m.z);
    fig.rotation.y = m.face;
    this.world.add(fig);
    this.figures.set(m.who, fig);
    const use = modelFor(m.who, suited, episode);
    // R35 (jam feedback): a speaker with a model waits for it, unseen, instead of standing in as a capsule; the
    // code-drawn stand-in shows only when there is no model, the model fails, or it is still loading after STAND_IN_MS.
    let stand: THREE.Group | null = null;
    const standIn = () => {
      if (stand || !fig.parent) return;
      stand = puppetFor(m.who);
      fig.add(stand);
      fig.userData.body = stand;
    };
    if (!use) return standIn();
    const gen = this.generation;
    const late = setTimeout(() => gen === this.generation && standIn(), STAND_IN_MS);
    void modelCopy(use.id, use.height, undefined, true).then((model) => {
      clearTimeout(late);
      if (gen !== this.generation || !fig.parent) return;
      if (!model) return standIn();
      if (stand) {
        fig.remove(stand);
        dispose(stand);
      }
      fig.add(model);
      fig.userData.body = model;
    });
  }

  private resize(): void {
    const host = this.canvas.parentElement;
    const w = host?.clientWidth || window.innerWidth;
    const h = host?.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  private clear(): void {
    this.figures.clear();
    this.world.children.slice().forEach((o) => {
      this.world.remove(o);
      dispose(o);
    });
  }
}

/** R35: the bleachers' audience model and how tall each figure stands on its row. */
export const AUDIENCE_MODEL = 'model:extra';
export const AUDIENCE_HEIGHT = 1.25;

/** R35: how long a speaker's model may take before the code-drawn stand-in shows in its place. */
export const STAND_IN_MS = 4000;

let shared: CutsceneStage | null | undefined;

/** The page's cutscene stage, made on first use; null when WebGL is missing. */
export function cutsceneStage(): CutsceneStage | null {
  if (shared === undefined) shared = CutsceneStage.create();
  return shared;
}

/** Which model file a speaker is, on this set, or null for a code-drawn puppet only. */
export function modelFor(who: SpeakerId, suited: boolean, episode: string): { id: string; height: number } | null {
  const hero = HERO_SPEAKERS.indexOf(who);
  if (hero >= 0) {
    const colour = COLOURS[hero]!;
    const civ = `model:civ-${colour}`;
    if (!suited && hasAsset(civ)) return { id: civ, height: 1.78 };
    return suited ? { id: `model:hero-${colour}`, height: 1.85 } : null;
  }
  if (who === 'vance') return hasAsset('model:royce') ? { id: 'model:royce', height: 1.8 } : null;
  if (who === 'achrom') return hasAsset('model:achrom') ? { id: 'model:achrom', height: 3.1 } : null;
  if (who === 'monster') {
    const id = `model:${EPISODE_MONSTER[episode] ?? 'laugh-track'}`;
    return hasAsset(id) ? { id, height: 3.0 } : null;
  }
  return null;
}

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

/** A code-drawn figure: a capsule in the speaker's look (a hero in a jacket of their colour, Royce in a dark suit, a monster as a big lump). */
export function puppetFor(who: SpeakerId): THREE.Group {
  const g = new THREE.Group();
  const hero = HERO_SPEAKERS.indexOf(who);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  if (who === 'monster' || who === 'achrom') {
    const robe = who === 'achrom' ? 0x4b2a6e : 0x7d3c98;
    add(new THREE.ConeGeometry(0.9, 2.6, 10), mat(robe), 0, 1.3);
    add(new THREE.SphereGeometry(0.42, 14, 12), mat(who === 'achrom' ? 0xe8e2d6 : 0xb07ad0, { roughness: 0.3 }), 0, 2.75);
    add(new THREE.SphereGeometry(0.07, 8, 6), mat(0xb45be0, { emissive: 0xb45be0, emissiveIntensity: 2 }), -0.14, 2.8, 0.36);
    add(new THREE.SphereGeometry(0.07, 8, 6), mat(0xb45be0, { emissive: 0xb45be0, emissiveIntensity: 2 }), 0.14, 2.8, 0.36);
    return g;
  }
  const coat = hero >= 0 ? parseInt(HERO_HEX[hero]!.slice(1), 16) : who === 'vance' ? 0x1e2633 : 0x8a8270;
  const skin = [0xc68a5e, 0xf0d2b8, 0xb5794f, 0x7a4e32, 0x6e4630][hero] ?? 0xe3c4a8;
  add(new THREE.CapsuleGeometry(0.26, 0.7, 4, 12), mat(coat), 0, 0.82);
  add(new THREE.CylinderGeometry(0.2, 0.22, 0.5, 10), mat(who === 'vance' ? 0x141820 : 0x2b2d38), 0, 0.28);
  add(new THREE.SphereGeometry(0.2, 16, 12), mat(skin, { roughness: 0.55 }), 0, 1.5);
  const hair = add(new THREE.SphereGeometry(0.21, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(who === 'vance' ? 0xb8b8b8 : 0x1c1612, { roughness: 0.9 }), 0, 1.53, -0.02);
  hair.rotation.x = -0.35;
  for (const x of [-0.07, 0.07]) add(new THREE.SphereGeometry(0.025, 8, 6), mat(0x111111), x, 1.53, 0.18);
  for (const x of [-0.33, 0.33]) {
    const arm = add(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8), mat(coat), x, 0.86);
    arm.rotation.z = x > 0 ? 0.12 : -0.12;
    add(new THREE.SphereGeometry(0.07, 8, 6), mat(skin), x * 1.1, 0.52);
  }
  if (who === 'vance') add(new THREE.BoxGeometry(0.06, 0.34, 0.02), mat(0xd4a017, { roughness: 0.4 }), 0, 1.05, 0.25);
  return g;
}

/** The set for a look: a floor, a back wall and the props of its kind. Simple shapes, with the shipped toy models (trees, street lamps, desk, castle, studio camera) swapped in where they exist. */
export function buildSet(world: THREE.Group, look: import('../view/shots').SetLook): void {
  const ground = FLOORS[look.kind];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), ground ? mat(0xffffff, { map: floorOf(ground, look.floor, 10), roughness: ground === 'marble' ? 0.35 : 0.85 }) : mat(look.floor));
  floor.rotation.x = -Math.PI / 2;
  world.add(floor);
  if (OUTDOORS.has(look.kind)) {
    backdrop(world, look.light, 22, 18, -1, look.kind.length);
    for (let i = 0; i < 7; i++) tower(world, -12 + i * 4, -11 - (i % 2) * 2, 2.6, 5 + ((i * 5) % 6), 2.2, i + look.kind.length, look.wall);
  }
  const painted = !OUTDOORS.has(look.kind) && !!CUT_PLATES[look.kind] && hasAsset(CUT_PLATES[look.kind]!);
  if (!OUTDOORS.has(look.kind)) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), mat(0xffffff, { map: floorOf(WALLS[look.kind] ?? 'studio', look.wall, 6) }));
    wall.position.set(0, 7, -6);
    world.add(wall);
    if (painted) {
      const paint = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(PLATE_W, PLATE_W / 2.36), paint);
      back.position.set(0, PLATE_W / 2.36 / 2 - 0.4, -5.97);
      world.add(back);
      platePaint(paint, CUT_PLATES[look.kind]!);
    }
    if (!painted && WINDOWED.has(look.kind)) {
      const view = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshBasicMaterial({ map: skyline(look.light, 7), fog: false }));
      view.position.set(-1.5, 3.4, -5.95);
      world.add(view);
    }
  }
  const box = (w: number, h: number, d: number, color: number, x: number, z: number, y = h / 2, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra));
    m.position.set(x, y, z);
    world.add(m);
    return m;
  };
  const glow = (w: number, h: number, color: number, x: number, y: number, z: number) => box(w, h, 0.05, color, x, z, y, { emissive: color, emissiveIntensity: 1.4 });
  const cyl = (r: number, h: number, color: number, x: number, z: number, y = h / 2) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat(color));
    m.position.set(x, y, z);
    world.add(m);
    return m;
  };
  const ball = (r: number, color: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat(color, { roughness: 0.4 }));
    m.position.set(x, y, z);
    world.add(m);
    return m;
  };
  switch (look.kind) {
    case 'studio':
      for (const x of [-5, -1.7, 1.7, 5])
        setPiece(world, SET_PROPS.light.use, x, -4.5, SET_PROPS.light.height, Math.atan2(-x, 4.5) * 0.6, () => {
          cyl(0.05, 5, 0x333333, x, -4.5, 2.5);
          const lamp = cyl(0.3, 0.45, 0x222222, x, -4.3, 5.1);
          lamp.rotation.x = 0.8;
        });
      box(6, 3, 0.2, 0x1d2a4a, -2.5, -5.4, 2.2);
      glow(5.4, 0.08, look.light, -2.5, 0.75, -5.25);
      setPiece(world, SET_PROPS.crates.use, 4.2, -2.6, 1.3, -0.5, () => box(1.2, 0.9, 0.8, 0x3a3326, 4.2, -2.6));
      studioCamera(world, -3.9, -2.3);
      lightCone(world, new THREE.Vector3(-5, 5.1, -4.3), new THREE.Vector3(-4, 0, -3.6), look.light, 1);
      lightCone(world, new THREE.Vector3(5, 5.1, -4.3), new THREE.Vector3(4, 0, -3.6), look.light, 1);
      break;
    case 'bleachers':
      for (let r = 0; r < 5; r++) box(14, 0.4, 0.9, 0x3a3d46, 0, -3 - r * 0.9, 0.2 + r * 0.45);
      // The grey audience, sitting perfectly still.
      for (let i = 0; i < 14; i++) {
        const r = i % 4;
        const x = -6 + ((i * 37) % 120) / 10;
        const y = 0.4 + r * 0.45;
        const z = -3 - r * 0.9;
        const g = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.35, 4, 8), mat(0x8a8e96));
        g.position.set(x, y + 0.38, z);
        g.userData.seat = [x, y, z];
        g.userData.audience = true;
        world.add(g);
        ball(0.17, 0xe8e2d6, x, y + 0.86, z).userData.audience = true;
      }
      break;
    case 'park':
      ([[-4.5, -3], [-2.6, -4.6], [3.4, -3.6], [5.2, -2]] as const).forEach(([x, z], i) =>
        greyPiece(world, 'model:set-tree', x, z, 3.4 + (i % 2) * 0.5, i * 1.3, () => {
          cyl(0.18, 1.6, 0x4a4038, x, z);
          ball(1.05, 0x6b6e72, x, 2.2, z);
        }),
      );
      box(2.2, 0.12, 0.5, 0x5a4a3a, 2.6, 1.2, 0.5);
      setPiece(world, 'model:set-street-lamp', -6, -1.5, 3.2, 0, () => streetlamp(world, -6, -1.5));
      setPiece(world, 'model:set-street-lamp', 6.5, -2.5, 3.2, 0, () => streetlamp(world, 6.5, -2.5));
      break;
    case 'flat':
      setPiece(world, SET_PROPS.sofa.use, -3.6, -2.6, SET_PROPS.sofa.height, 0.25, () => box(2.6, 0.7, 0.9, 0x5a4a3a, -3.6, -2.6));
      box(7.5, 0.02, 3.6, 0x6b3b2e, 0.4, -1.6, 0.01, { roughness: 1 });
      box(7.1, 0.022, 3.2, 0x8a5a3c, 0.4, -1.6, 0.012, { roughness: 1 });
      box(1.3, 0.08, 0.7, 0x3a2a1e, -3.4, -1.5, 0.42);
      for (const [dx, dz] of [[-0.55, -0.28], [0.55, -0.28], [-0.55, 0.28], [0.55, 0.28]] as const) box(0.06, 0.4, 0.06, 0x3a2a1e, -3.4 + dx, -1.5 + dz, 0.2);
      box(0.32, 0.12, 0.24, 0xc9b28a, -3.6, -1.45, 0.52);
      cyl(0.03, 1.5, 0x2a2a2a, 5.6, -3.6);
      cyl(0.22, 0.32, 0xf2d9a6, 5.6, -3.6, 1.62);
      world.add(halo(5.6, 1.62, -3.6, 0xffc27a, 2.2));
      if (!painted) {
        box(1.4, 1.4, 0.06, 0x2a2a22, 1.5, -5.9, 2.6);
        glow(1.2, 1.2, 0x8fa8d8, 1.5, 2.6, -5.85);
      }
      for (let i = 0; i < 14; i++) {
        const paper = box(0.42, 0.01, 0.3, 0xf3efe2, -2 + ((i * 37) % 50) / 10, 0.6 - ((i * 53) % 30) / 10, 0.03);
        paper.rotation.y = (i * 0.7) % 3;
      }
      break;
    case 'office':
      for (let i = -5; i <= 5 && !painted; i++) {
        box(0.08, 8, 0.08, 0x0e1420, i * 1.3, -5.8, 4);
        for (let j = 0; j < 6; j++) if ((i * 7 + j * 3) % 4 === 0) glow(0.12, 0.08, 0xffd27a, i * 1.3 + 0.5, 1 + j * 1.1, -5.9);
      }
      setPiece(world, SET_PROPS.desk.use, 2.6, -1.8, SET_PROPS.desk.height, Math.PI - 0.2, () => {
        box(3.4, 0.12, 1.2, 0x2a2020, 2.6, -1.8, 0.95);
        box(0.12, 0.9, 1, 0x2a2020, 1.1, -1.8, 0.45);
        box(0.12, 0.9, 1, 0x2a2020, 4.1, -1.8, 0.45);
      });
      break;
    case 'party':
      [0xe63946, 0x2f6fde, 0xf4c430, 0x2fa84f, 0xee6fb0].forEach((c, i) => {
        ball(0.28, c, -4 + i * 2, 3 + (i % 2) * 0.6, -3.5);
        cyl(0.005, 1.8, 0xdddddd, -4 + i * 2, -3.5, 2.1 + (i % 2) * 0.6);
      });
      box(3, 0.1, 1, 0xf3efe2, 3.6, -2.2, 0.9);
      setPiece(world, 'model:set-bouncy-castle', -4.6, -4.2, 2.2, 0.35, () => {});
      break;
    case 'lobby':
      for (const x of [-5, -2.5, 2.5, 5]) cyl(0.35, 7, 0x3a3e48, x, -4);
      glow(3, 0.5, 0xdfe2ea, 0, 4.6, -5.9);
      world.add(halo(0, 4.6, -5.7, 0x9cc4ff, 5));
      setPiece(world, 'model:set-reception-desk', 0, -4.2, 1.1, 0, () => {});
      break;
    case 'carpark':
      for (const x of [-4, 0, 4]) box(0.5, 4, 0.5, 0x4a4a50, x, -4.5);
      for (let i = -3; i <= 3; i++) box(0.12, 0.01, 2.2, 0xf4f1ea, i * 1.6, -1.5, 0.01);
      [-6, 6].forEach((x) => setPiece(world, 'model:set-street-lamp', x, -3.6, 3.2, 0, () => streetlamp(world, x, -3.6)));
      break;
    case 'storage':
      for (const [x, z, s] of [[-4, -3, 1.2], [-2.6, -4.2, 0.9], [3.8, -3.4, 1.4], [4.6, -1.6, 0.8]] as const)
        setPiece(world, SET_PROPS.crates.use, x, z, SET_PROPS.crates.height * s, x * 0.4, () => box(s, s, s, 0x5a4a32, x, z));
      fadedPiece(world, 'model:combo-a-colossus', -0.1, -5, 3.8, 0, 0xf0d2cc, () => box(1.6, 2.6, 1, 0xf3b3b3, 2.2, -4.6));
      break;
    case 'garage':
      [0xe63946, 0x2f6fde, 0xf4c430, 0x2fa84f, 0xee6fb0].forEach((c, i) => box(1.4, 2.4, 1.2, c, -5.6 + i * 2.8, -4.4, 1.2, { roughness: 0.5, metalness: 0.4 }));
      break;
    case 'arcade':
      for (let i = 0; i < 6; i++)
        setPiece(world, SET_PROPS.arcade.use, -5 + i * 2, -4, SET_PROPS.arcade.height, 0, () => {
          box(0.9, 1.9, 0.8, 0x1a1424, -5 + i * 2, -4);
          glow(0.62, 0.5, i % 2 ? 0x2f6fde : 0xb45be0, -5 + i * 2, 1.45, -3.58);
        });
      break;
    case 'tram':
      box(9, 2.6, 2.4, 0x6b7280, -1, -4.4, 1.6);
      for (let i = 0; i < 6; i++) glow(0.9, 0.8, 0xc8d4e8, -4.6 + i * 1.45, 2.1, -3.18);
      box(14, 0.12, 0.2, 0x3a3a40, 0, -2.9, 0.06);
      setPiece(world, 'model:set-street-lamp', 6, -2.2, 3.2, 0, () => streetlamp(world, 6, -2.2));
      break;
    case 'mast': {
      for (let y = 0; y < 12; y += 1.2) {
        box(0.08, 1.2, 0.08, 0x8a8a9a, -0.7, -5, y + 0.6);
        box(0.08, 1.2, 0.08, 0x8a8a9a, 0.7, -5, y + 0.6);
        const brace = box(1.6, 0.06, 0.06, 0x8a8a9a, 0, -5, y);
        brace.rotation.z = 0.6;
      }
      glow(0.3, 0.3, 0xff4d4d, 0, 12.2, -5);
      break;
    }
    case 'city':
      for (let i = 0; i < 12; i++) {
        const h = 3 + ((i * 53) % 7);
        const x = -11 + i * 2;
        box(1.7, h, 1.7, 0x1c1f2a, x, -6 - (i % 3));
        for (let j = 1; j < h; j += 1.2) if ((i + j) % 3 < 2) glow(0.3, 0.3, look.light, x + 0.3, j, -5.1 - (i % 3));
      }
      break;
    case 'monster':
      for (let i = 0; i < 8; i++) {
        const s = box(0.2, 0.2, 0.2, look.light, -5 + i * 1.4, -3 + (i % 3), 0.1);
        s.rotation.y = i;
      }
      break;
    case 'lineup':
      [0xe63946, 0x2f6fde, 0xf4c430, 0x2fa84f, 0xee6fb0].forEach((c, i) => glow(1.2, 6, c, -4.8 + i * 2.4, 3, -5.8));
      break;
    case 'void':
      break;
  }
}

/** Props swap: a shipped model with its colour taken away, for the park Achrom has drained grey. The shapes stay, the paint goes. */
function greyPiece(world: THREE.Object3D, use: string, x: number, z: number, height: number, yaw: number, fallback: () => void): void {
  if (!hasAsset(use)) return fallback();
  void modelCopy(use, height).then((g) => {
    if (!g) return fallback();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const grey = new THREE.MeshLambertMaterial({ color: 0x7c8086 });
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.material = grey;
    });
    world.add(g);
  });
}

/** Props swap: a shipped model kept painted but washed out toward `tint`, for the old 2006 foam Colossus prop standing in Storage C before it wakes. */
export function fadedPiece(world: THREE.Object3D, use: string, x: number, z: number, height: number, yaw: number, tint: number, fallback: () => void): void {
  if (!hasAsset(use)) return fallback();
  void modelCopy(use, height).then((g) => {
    if (!g) return fallback();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshStandardMaterial;
        o.material = new THREE.MeshLambertMaterial({ map: m.map ?? null, color: new THREE.Color(tint) });
      }
    });
    world.add(g);
  });
}

/** CS.6 (owner, 17 Dec): the board's crew are sized to its little code figures; in a cutscene the operator stands as tall as the cast (1.75 m), and his camera grows with him. */
export const CUT_CREW_SCALE = 1.75 / PROPS.operator.height;

/** Props swap: a studio camera on its tripod with its operator behind it, aimed at the middle of the set. Only the Meshy models: with no models it adds nothing. */
export function studioCamera(world: THREE.Object3D, x: number, z: number): void {
  const yaw = Math.atan2(-x, -z);
  const k = CUT_CREW_SCALE;
  setPiece(world, PROPS.camera.use, x, z, PROPS.camera.height * k, yaw, () => {});
  setPiece(world, PROPS.operator.use, x - Math.sin(yaw) * 0.95 * k, z - Math.cos(yaw) * 0.95 * k, PROPS.operator.height * k, yaw, () => {});
}

/** How wide a cutscene backdrop hangs on the back wall: about what the dialogue cameras see there, so the painting's upper two thirds stay in frame. */
const PLATE_W = 18;

/** Cutscene backdrops: a painted toy-diorama plate over a room's back wall, by set kind (the code wall shows until it loads, and when it is not shipped). */
export const CUT_PLATES: Partial<Record<import('../view/shots').SetKind, string>> = {
  lobby: 'art:set-lobby-plate',
  studio: 'art:cut-studio-plate',
  office: 'art:cut-office-plate',
  flat: 'art:cut-flat-plate',
  storage: 'art:cut-storage-plate',
  garage: 'art:cut-garage-plate',
  arcade: 'art:cut-arcade-plate',
  bleachers: 'art:cut-bleachers-plate',
  party: 'art:cut-party-plate',
};

/** R20.5: what each set's floor and back wall are made of, and which sets are out of doors or have a window on the city. */
const FLOORS: Partial<Record<import('../view/shots').SetKind, Surface>> = {
  studio: 'studio', bleachers: 'studio', lineup: 'studio', park: 'grass', flat: 'carpet', office: 'carpet', party: 'wood', lobby: 'marble',
  carpark: 'asphalt', storage: 'tile', garage: 'metal', arcade: 'carpet', tram: 'asphalt', monster: 'asphalt', city: 'asphalt', mast: 'asphalt',
};
const WALLS: Partial<Record<import('../view/shots').SetKind, Surface>> = { flat: 'tile', office: 'metal', party: 'wood', lobby: 'marble', storage: 'metal', garage: 'metal', arcade: 'carpet', carpark: 'asphalt' };
const OUTDOORS = new Set<import('../view/shots').SetKind>(['park', 'tram', 'monster', 'city', 'mast']);
const WINDOWED = new Set<import('../view/shots').SetKind>(['flat', 'party', 'office']);

function dispose(o: THREE.Object3D): void {
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) {
      x.geometry.dispose();
      const m = x.material as THREE.Material | THREE.Material[];
      (Array.isArray(m) ? m : [m]).forEach((y) => y.dispose());
    }
  });
}
