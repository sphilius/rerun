import * as THREE from 'three';
import { ASH, COLOURS, SETS, THROW, WEAPON_OF, drainedColours, panelOf, type BattleState, type FightDef, type StageSet } from '../../sim/battle';
import { BoardView, LAMP_CHAIN, LAMP_OPACITY, TILE, approach, heroGlow, facingAngle, lookAngle, litPanels, tileMarks, tileWorld } from './board';
import type { GiantDef, GiantState } from '../../sim/giant';
import { HERO_HEX } from '../battleText';
import { GRID_H, GRID_W, TILES } from '../../sim/battle/grid';
import type { Cue } from '../view/model';
import { holdWeapon, loadWeaponModels } from './weaponProps';
import { partsOf } from '../../sim/garage';
import { BrickBuilding } from './bricks';
import { act, actTimed, firstMesh, modelCopy, modelReady, setDowned, stepWalks } from './models';
import { CURTAIN_MAX_MS, FALL_MS, MS_PER_METRE, ensureStandbyStyles, reachOf, runInEase, runInMs, strikeGap } from './standby';
import { boil, heldFrame } from './stopMotion';
import { FrameScale } from './resolution';
import { dropStudioEnvironment, lightWithStudio } from './environment';
import { wear, type Wardrobe } from './wardrobe';
import { cueSound } from '../view/sounds';
import { hasAsset } from '../assets/assets';
import { DEV_TOOLS } from '../devtools';
import { maskModel, maskOf } from '../view/masks';
import { crewName } from '../view/crew';
import { buildCrewBar, buildOperator, operatorDown, setCrewBar, waxLegs, waxPuddle } from './crewProps';
import { FLIES, dockingMechs, formFor, propFor } from '../view/mechs';
import { audio } from '../audio';
import { Sparks, finisherPace, sparkCount } from './juice';
import { cutAway, dressBattle, dressCity, halo, hazeBeam, STAGE4_LAMPS, surface } from './dressing';
import { buildPiece } from './pieces';
import { PROPS } from './propModels';
import { blocksBoard, boardDir, gridView, nearestYaw, wrapTurn, yawOf } from './orbit';

/**
 * The 3D stage for both fights, in a placeholder look until the art direction
 * line arrives: capsules in the hero colours on a studio floor, a monster
 * shape, a box city for the giant fight. It only draws what the model says,
 * and animates cues; it never decides anything about the game.
 */

/** R19: the trailer's film build takes the camera every frame and draws without the stop-motion look or the dynamic resolution. */
export interface FilmHook {
  frame(camera: THREE.PerspectiveCamera, scene: THREE.Scene, t: number): void;
  /** R61: draws the frame itself (a drawn look); without it the stage renders plainly. */
  draw?(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
  /** R53: draws the frame itself (the toy look's depth of field); the stage's plain render otherwise. */
  render?(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
}
let film: FilmHook | null = null;
export function setFilmHook(hook: FilmHook | null): void {
  film = hook;
}
/** R32: the film build says so before its stage is made, so the stage is in its film mode (`soft`) from its first frame. */
let filmFromStart = false;
export function setFilmBuild(): void {
  filmFromStart = true;
}
/** R19: the stage last made, for the film build to play cues on directly. */
export let filmStage: Stage | null = null;

const STREET = 0x5d6270;
const FOAM = [0xf3b3b3, 0xb3cdf3, 0xf3e2a6, 0xb3e3bf, 0xf3c3dc];

type Tween = { t0: number; dur: number; step: (k: number) => void; done: () => void };

interface HeroRig {
  group: THREE.Group;
  body: THREE.Mesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial>;
  head: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  visor: THREE.Mesh;
  sash: THREE.Mesh;
  home: THREE.Vector3;
  /** R7.16: the suit colour the hero last wore, and the suit models loaded for it (null while loading or missing). */
  colour: number;
  morphed: boolean;
  wardrobe: Wardrobe;
}


/** Each monster's placeholder colour (R4): Solvent purple, Gargolem grey-blue, Inklash white noise. */
const MONSTER_HEX: Record<string, number> = { 'laugh-track': 0x7d3c98, recap: 0x7a8aa0, static: 0xc8ccd4, rerun: 0xd8c8a0, achrom: 0x4b2a6e, rustquill: 0x8a3b1e, spoolwick: 0x3a3a44 };
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 200);
  private readonly world = new THREE.Group();
  private tweens: Tween[] = [];
  private frame = 0;
  private heroes: (HeroRig | null)[] = [];
  private monster: THREE.Group | null = null;
  private monsterBody: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  private extras: THREE.Mesh[] = [];
  private titan: THREE.Group | null = null;
  private titanParts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private sword: THREE.Object3D | null = null;
  private building: THREE.Group | null = null;
  private buildingBody: THREE.Mesh | null = null;
  /** R48: the giant monster's aim, plain to see: a reticle on the ground, a beam, an arrow over the target and an arc from the monster; and its tag. */
  private aimMarker: THREE.Group | null = null;
  private aimTag: HTMLElement | null = null;
  private aimNames = { titan: 'the Colossus', building: 'the building' };
  /** R5.6: the building in the way, in bricks; the condemned block behind the monster; scaffolding when braced. */
  private bricks: BrickBuilding | null = null;
  private buildingSign: THREE.Mesh | null = null;
  private intact = 1;
  private buildingMax = 1;
  private block: BrickBuilding | null = null;
  private scaffold: THREE.LineSegments | null = null;
  private lamp: THREE.Mesh | null = null;
  private blockSign: THREE.Mesh | null = null;
  private lastT = 0;
  /** R18: draws fewer pixels while the machine cannot keep up (`FrameScale`). */
  private readonly pixels = new FrameScale();
  private lastDraw = -1;
  /** R14: until when the stage holds still for a blow's hit-stop. */
  private freezeUntil = 0;
  /** R35: the model loads a fight's opening needs, gathered while it is set up; null outside the setup. */
  private gather: Promise<unknown>[] | null = null;
  /** R35: the "Stand by" card over the canvas while a fight's cast loads, and which setup it belongs to. */
  private curtain: HTMLDivElement | null = null;
  private castGen = 0;
  /** R35: how far the monster's posed body reaches from its middle, so a blow stops at its skin instead of inside it. */
  private monsterReach = 0;
  private mode: 'battle' | 'giant' | 'none' = 'none';
  /** Animation speed: 1 normal, higher while the player holds the fast-forward key. */
  speed = 1;
  /** R7.13: show held frames with a hand-set wobble (the Stop-motion look setting). */
  stopMotion = true;
  /** R21: less motion (the setting or the system's): no camera kicks, flashes, punch-ins or slow finisher, and fewer sparks. */
  reduced = false;
  /** R21: sparks where blows land, one pooled cloud in the scene (not the world, which is cleared per phase). */
  private readonly sparks = new Sparks();
  private sparkSeed = 0;
  private shownFrame = -1;
  private readonly onResize = () => this.resize();
  /** R8.8: the board of a grid fight, its squads, and what the tiles show. */
  private board: BoardView | null = null;
  private squads: { group: THREE.Group; bodies: Map<number, THREE.Mesh> }[] = [];
  private aims: number[][] = [];
  private grey: number[] = [];
  private wax: number[] = [];
  /** R9.2: the colours the standing violet shards drain, and the shards' crystals. */
  private drained: number[] = [];
  private shards: THREE.Mesh[] = [];
  /** R40.2: the two studio cameras on the board that the monster aims at. */
  private boardCams: THREE.Group[] = [];
  /** R49.1: each camera operator's health as last shown, and the most they can have. */
  private crewHp: number[] = [];
  private crewMax = 1;
  /** R49.4: Solvent's wax puddles by tile. */
  private waxPuddles = new Map<number, THREE.Group>();
  /** R18.3: the trapped people of a rescue, each a small figure with a ring on its tile. */
  private trapped: THREE.Group[] = [];
  private reach = new Set<number>();
  /** R48: the tiles only a dash reaches (yellow). */
  private dashReach = new Set<number>();
  private cursor = -1;
  private readonly ray = new THREE.Raycaster();
  /** R25: the grid camera's turn round the board (eighths), the yaw it shows now, and the kicks and leans that hold it still meanwhile. */
  private viewTurn = 0;
  private viewYaw = 0;
  private camBusy = 0;
  /** R25: the set's dressing with its bounds, so whatever stands between the turned camera and the board can step aside. */
  private occluders: { obj: THREE.Object3D; box: THREE.Box3 }[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly overlay: HTMLElement,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'rr-canvas';
    root.prepend(this.renderer.domElement);
    filmStage = this;
    this.scene.background = new THREE.Color(0x0b0b12);
    this.scene.fog = new THREE.Fog(0x0b0b12, 18, 60);
    this.scene.add(this.world);
    this.scene.add(this.sparks.points);
    this.scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x20202a, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 8, 6);
    this.scene.add(key);
    lightWithStudio(this.renderer, this.scene);
    if (DEV_TOOLS) {
      // R63 stress run (dev tools only): ?rez=1 holds full resolution, ?sm=0 draws every frame instead of the stop-motion 12.
      const q = new URLSearchParams(location.search);
      if (q.get('rez') === '1') this.pixels.tick = () => null;
      if (q.get('sm') === '0') queueMicrotask(() => (this.stopMotion = false));
    }
    window.addEventListener('resize', this.onResize);
    this.resize();
    const tick = (t: number) => {
      this.update(t);
      this.draw(t);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    void loadWeaponModels();
  }

  /** Draws the scene: every frame, or with the stop-motion look only on a new held frame, each puppet nudged for that picture alone. */
  private draw(t: number): void {
    if (film) {
      if (this.occluders.length) this.standBack();
      film.frame(this.camera, this.scene, t);
      if (film.draw) film.draw(this.renderer, this.scene, this.camera);
      else if (film.render) film.render(this.renderer, this.scene, this.camera);
      else this.renderer.render(this.scene, this.camera);
      return;
    }
    const scale = this.lastDraw < 0 ? null : this.pixels.tick(t, t - this.lastDraw);
    this.lastDraw = t;
    if (scale !== null) this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * scale);
    if (!this.stopMotion) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const f = heldFrame(t);
    if (f === this.shownFrame) return;
    this.shownFrame = f;
    const puppets = this.world.children.filter((o) => o.userData.puppet === true);
    const kept = puppets.map((o) => ({ x: o.position.x, z: o.position.z, ry: o.rotation.y }));
    puppets.forEach((o, i) => {
      const b = boil(f, i);
      o.position.x += b.x;
      o.position.z += b.z;
      o.rotation.y += b.ry;
    });
    this.renderer.render(this.scene, this.camera);
    puppets.forEach((o, i) => {
      const k = kept[i]!;
      o.position.x = k.x;
      o.position.z = k.z;
      o.rotation.y = k.ry;
    });
  }

  /** R32: the film build's effects stay in the scene: no screen flash (a beam's own lamp lights the set), a hero's glow leaves the suit readable instead of filling it with one flat colour, the finale is the five colours with no white crown, and the giant fight opens with the robot already standing (the film stages the mechs' arrival and the combine as shots of their own). */
  private soft = filmFromStart;
  filmSoft(): void {
    this.soft = true;
    this.renderer.localClippingEnabled = true;
  }

  /** R23: the film build turns a hero (by colour index) to face a set way while a shot holds them. */
  filmFace(colour: number, yaw: number): void {
    const rig = this.heroes[colour];
    if (rig) rig.group.rotation.y = yaw;
  }

  /** R23: the film build clears set pieces off chosen tiles for a held shot, so nothing stands between the lens and the cast. */
  filmClearTiles(tiles: readonly number[]): void {
    this.board?.flatten(tiles);
  }

  /** R24: the film build sizes the heroes and the monster for a held shot (the cover's painted plate draws them a touch larger than the board does). */
  filmScale(heroes: number, monster = 1): void {
    const size = (o: THREE.Object3D, k: number) => {
      o.userData.filmBase ??= o.scale.x;
      o.scale.setScalar((o.userData.filmBase as number) * k);
    };
    this.heroes.forEach((r) => r && size(r.group, heroes));
    if (this.monster) size(this.monster, monster);
  }

  /** R24: the film build holds the monster in its modelled pose (Solvent's sculpt stands hunched with its tail curled round in front), over whatever clip it plays. */
  filmRestMonster(pose: Record<string, readonly [number, number, number]> = {}): void {
    this.monster?.updateMatrixWorld(true);
    this.monster?.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!sm.isSkinnedMesh) return;
      const arm = sm.skeleton.bones[0]?.parent;
      const toBind = arm?.parent ? arm.parent.matrixWorld.clone() : new THREE.Matrix4();
      const world = new Map<THREE.Object3D, THREE.Matrix4>();
      sm.skeleton.bones.forEach((b, i) => world.set(b, toBind.clone().multiply(sm.skeleton.boneInverses[i]!.clone().invert())));
      sm.skeleton.bones.forEach((b) => {
        const parent = b.parent ? (world.get(b.parent) ?? b.parent.matrixWorld) : new THREE.Matrix4();
        parent.clone().invert().multiply(world.get(b)!).decompose(b.position, b.quaternion, b.scale);
        const turn = pose[b.name];
        if (turn) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn.map((d) => (d * Math.PI) / 180) as [number, number, number])));
      });
      sm.skeleton.bones[0]?.parent?.updateMatrixWorld(true);
    });
  }

  /** R28: the film build moves the monster off its tile for a held shot. */
  filmShiftMonster(dx: number, dz: number): void {
    const m = this.monster;
    if (!m) return;
    const at = (m.userData.filmAt as THREE.Vector3 | undefined) ?? m.position.clone().add(new THREE.Vector3(dx, 0, dz));
    m.userData.filmAt = at;
    m.position.copy(at);
  }

  /** R28: the film build steps a hero (by colour index) off their tile's centre for a held shot, to stand exactly where the target has them. */
  filmNudge(colour: number, dx: number, dz: number, dy = 0): void {
    const g = this.heroes[colour]?.group;
    if (!g) return;
    const at = (g.userData.filmAt as THREE.Vector3 | undefined) ?? g.position.clone().add(new THREE.Vector3(dx, dy, dz));
    g.userData.filmAt = at;
    g.position.copy(at);
  }

  /** R28: the film build colours every tile's seams by the nearest hero, brightest under them, as the cover target draws the floor. */
  filmSeamsByHero(): void {
    const seams = this.board?.seams;
    if (!seams || seams.geometry.userData.byHero) return;
    const g = seams.geometry;
    g.userData.byHero = true;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const col = g.getAttribute('base') as THREE.BufferAttribute;
    const heroes = this.heroes.flatMap((r) => (r ? [{ at: r.group.position, c: new THREE.Color(HERO_HEX[r.colour]!) }] : []));
    const white = new THREE.Color(0xe8dcee);
    const per = pos.count / TILES;
    for (let t = 0; t < TILES; t++) {
      let cx = 0, cz = 0;
      for (let v = 0; v < per; v++) (cx += pos.getX(t * per + v)), (cz += pos.getZ(t * per + v));
      cx /= per;
      cz /= per;
      const mix = new THREE.Color(0, 0, 0);
      let w = 0;
      for (const h of heroes) {
        const k = Math.exp(-((h.at.x - cx) ** 2) / 1.4 - ((h.at.z - cz) ** 2) / 40);
        mix.add(h.c.clone().multiplyScalar(k));
        w += k;
      }
      const c = w > 0 ? white.clone().lerp(mix.multiplyScalar(1 / w), Math.min(0.9, w * 1.2)).multiplyScalar(0.7 + Math.min(0.5, w)) : white;
      for (let v = 0; v < per; v++) {
        const i = t * per + v;
        const bright = Math.max(col.getX(i), col.getY(i), col.getZ(i)) > 0.05 ? 1 : 0;
        col.setXYZ(i, c.r * bright, c.g * bright, c.b * bright);
      }
    }
    (g.getAttribute('color') as THREE.BufferAttribute).copyArray(col.array);
    (g.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  /**
   * R28: the film build hangs Stage 4's haze as the cover target has it: the studio's walls and roof fall to black,
   * a low grey-mauve bank lies behind the stage and over the audience, each bank of lamps glows into it, and the
   * floor reads as pale worn concrete with wide bright seams.
   */
  filmHaze(over: Record<string, unknown> = {}): void {
    const H = { ...FILM_HAZE, ...over } as { -readonly [K in keyof typeof FILM_HAZE]: (typeof FILM_HAZE)[K] };
    if (!this.board || this.world.getObjectByName('film-haze')) return;
    this.scene.fog = new THREE.Fog(H.fog, H.near, H.far);
    this.scene.background = new THREE.Color(H.fog);
    this.world.traverse((o) => {
      if (o.name === 'stage4-mist') o.visible = false;
    });
    const tex = hazeTexture();
    H.banks.forEach(([x, y, z, w, h, o]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: H.mist, transparent: true, opacity: o, depthWrite: false, fog: false }));
      m.position.set(x, y, z);
      m.rotation.y = Math.PI;
      m.renderOrder = 2;
      m.name = 'film-haze';
      this.world.add(m);
    });
    H.glows.forEach(([x, y, z, size, c]) => {
      const g = halo(x, y, z, c, size);
      g.name = 'film-haze';
      this.world.add(g);
    });
    const pool = halo(0, 0, 0, 0xffffff, 1).material.map;
    this.heroes.forEach((r) => {
      if (!r) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(H.pool[0], H.pool[0] * 0.8), new THREE.MeshBasicMaterial({ map: pool, color: HERO_HEX[r.colour]!, transparent: true, opacity: H.pool[1], depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(r.group.position.x, 0.012, r.group.position.z - 0.15);
      m.renderOrder = 3;
      m.name = 'film-haze';
      this.world.add(m);
    });
    const core = new THREE.MeshBasicMaterial({ color: H.core[1], transparent: true, opacity: H.core[2], depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    for (let i = 0; i <= GRID_W; i++) {
      [0, 1].forEach((along) => {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(along ? TILE * GRID_W : H.core[0], along ? H.core[0] : TILE * GRID_H), core);
        line.rotation.x = -Math.PI / 2;
        line.position.set(along ? 0 : (i - GRID_W / 2) * TILE, 0.013, along ? (i - GRID_H / 2) * TILE : 0);
        line.renderOrder = 3;
        line.name = 'film-haze';
        this.world.add(line);
      });
    }
    const beams = new THREE.Group();
    beams.name = 'film-haze';
    STAGE4_LAMPS.forEach(([x, y, c]) => hazeBeam(beams, new THREE.Vector3(x, y, 6.9), new THREE.Vector3(x * H.beam[0], 0, H.beam[1]), c, H.beam[2], H.beam[3]));
    this.world.add(beams);
    this.world.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (o.name === 'audience') m?.color.set(H.crowd[0]);
      if (o.name === 'audience-eyes') m?.color.set(H.crowd[1]);
    });
    const tile = this.board.tops.find((b, t) => this.board!.set.heights[t] === 0);
    const map = ((tile as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined)?.map?.clone();
    if (map) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2.6, 2.6);
      map.offset.set(0.37, 0.21);
      map.needsUpdate = true;
    }
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(TILE * GRID_W, TILE * GRID_H), new THREE.MeshStandardMaterial({ map: map ?? null, color: new THREE.Color(...H.floor), roughness: 0.9 }));
    slab.rotation.x = -Math.PI / 2;
    slab.position.y = 0.004;
    slab.name = 'film-haze';
    this.world.add(slab);
    this.board.seams.material.color.setScalar(H.seams);
    this.monster?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.color && m.name !== 'slime-puddle') m.color.multiplyScalar(H.monster);
    });
  }

  /** R24: the film build stands the cast alone in front of a painted plate: everything else in the world (set, board) hides. */
  filmPlate(): void {
    const keep = new Set<THREE.Object3D>(this.heroes.flatMap((r) => (r ? [r.group] : [])));
    if (this.monster) keep.add(this.monster);
    this.world.children.forEach((c) => {
      c.visible = keep.has(c);
    });
  }

  /** R32: the film build shows the giant fight before the robot is built (the monster alone over the city). */
  filmHideTitan(): void {
    if (this.titan) this.titan.visible = false;
  }

  /** R23: the film build turns the monster for a held shot (the cover has Solvent glaring at Marco). */
  filmFaceMonster(yaw: number): void {
    if (this.monster) this.monster.rotation.y = yaw;
  }

  /** R19: where the film build's camera can aim: each hero by colour index (`hero:0`), the monster, the titan and the building, now. */
  filmMarks(): Record<string, THREE.Vector3> {
    const out: Record<string, THREE.Vector3> = {};
    this.heroes.forEach((r) => {
      if (r) out[`hero:${r.colour}`] = r.group.position.clone();
    });
    if (this.monster) out.monster = this.monster.position.clone();
    if (this.titan) out.titan = this.titan.position.clone();
    if (this.building) out.building = this.building.position.clone();
    return out;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.onResize);
    this.clear();
    dropStudioEnvironment(this.renderer);
    this.renderer.dispose();
    // R63: give the GPU memory back now. dispose() frees geometry and materials but not the models' textures, so each
    // finished fight's context kept a full copy of every texture it had drawn (1.46 GB over the season run).
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.curtain?.remove();
  }

  private resize(): void {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
  }

  private clear(): void {
    this.castGen += 1;
    this.gather = null;
    this.liftCurtain();
    this.tweens = [];
    this.occluders = [];
    this.camBusy = 0;
    this.sparks.reset();
    this.backdrop(0x0b0b12, 18, 60);
    this.world.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
        o.geometry.dispose();
        const m = o.material as THREE.Material | THREE.Material[];
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      }
    });
    this.world.clear();
    this.heroes = [];
    this.monster = null;
    this.monsterBody = null;
    this.extras = [];
    this.titan = null;
    this.titanParts = [];
    this.sword = null;
    this.building = null;
    this.buildingBody = null;
    this.aimMarker = null;
    this.aimTag?.remove();
    this.aimTag = null;
    this.bricks?.dispose();
    this.block?.dispose();
    this.bricks = null;
    this.block = null;
    this.buildingSign = null;
    this.scaffold = null;
    this.lamp = null;
    this.blockSign = null;
    this.intact = 1;
    this.board = null;
    this.squads = [];
    this.aims = [];
    this.grey = [];
    this.wax = [];
    this.drained = [];
    this.shards = [];
    this.boardCams = [];
    this.crewHp = [];
    this.waxPuddles.clear();
    this.trapped = [];
    this.reach = new Set();
    this.dashReach = new Set();
    this.cursor = -1;
  }

  // ---------- the battle ----------

  setBattle(fight: FightDef, state: BattleState): void {
    const set = fight.set ? SETS[fight.set] : undefined;
    if (set && state.monster.tile !== undefined) return this.setBoard(fight, set, state);
    this.clear();
    this.beginCast();
    this.mode = 'battle';
    this.camera.position.set(0, 2.8, 9.5);
    this.camera.lookAt(0, 1.1, 0);
    this.buildStudio();
    const n = fight.heroes.length;
    this.heroes = COLOURS.map(() => null);
    fight.heroes.forEach((colour, i) => {
      const c = COLOURS.indexOf(colour);
      const x = -1.4 - (n - 1 - i) * 1.05;
      const z = (i % 2) * 0.7 - 0.2;
      this.heroes[c] = this.buildHero(c, new THREE.Vector3(x, 0, z));
    });
    if (state.monster.id === 'extras') this.buildExtras();
    else this.buildMonster(1.15, state.monster.id);
    this.syncBattle(state);
    this.endCast();
  }

  /** R8.8: a grid fight: the set's board from above and behind the heroes, everyone on their tile. */
  private setBoard(fight: FightDef, set: StageSet, state: BattleState): void {
    this.clear();
    this.beginCast();
    this.mode = 'battle';
    const dressed = dressBattle(this.world, set.id);
    this.occluders = this.world.children.map((obj) => ({ obj, box: new THREE.Box3().setFromObject(obj) })).filter((o) => !o.box.isEmpty());
    this.backdrop(dressed.fog, dressed.near ?? 20, dressed.far ?? 48);
    this.board = new BoardView(set, { floor: dressed.floor, crate: surface('wood', 0x8a6a40), scaffold: surface('metal', 0x5a6474), piece: (t) => buildPiece(set, t) });
    this.world.add(this.board.group);
    this.viewYaw = yawOf(this.viewTurn);
    this.placeGridCamera();
    this.heroes = COLOURS.map(() => null);
    fight.heroes.forEach((colour) => {
      const c = COLOURS.indexOf(colour);
      const h = state.heroes.find((x) => x.colour === colour);
      const at = h?.tile !== undefined ? tileWorld(set, h.tile) : tileWorld(set, set.heroStart[c]!);
      this.heroes[c] = this.buildHero(c, at);
      const glow = heroGlow(new THREE.Color(HERO_HEX[c] ?? '#ffffff').getHex());
      glow.scale.divideScalar(this.heroes[c]!.group.scale.x || 1);
      this.heroes[c]!.group.add(glow);
    });
    if (state.monster.id === 'extras') {
      this.buildExtras();
      this.monster!.scale.setScalar(0.62);
    } else this.buildMonster(1.0, state.monster.id);
    this.squads = (state.squads ?? []).map((q) => this.buildSquad(q.bodies.map((b) => b.id)));
    this.shards = (state.shards ?? []).map((sh) => this.buildShard(sh.tile));
    this.boardCams = (state.cameras ?? []).map((t, k) => this.buildBoardCam(t, k));
    this.trapped = (state.trapped ?? []).map((t, k) => this.buildTrapped(t.tile, k));
    if (DEV_TOOLS) this.stress(set, state);
    this.syncBattle(state);
    this.endCast();
  }

  /**
   * R63 stress run (dev tools only): ?stress=K shows every enemy model and set piece K times over;
   * ?extra=N adds N more Greylings and N more set pieces. Copies stand on the board's tiles, in view, idling.
   */
  private stress(set: StageSet, state: BattleState): void {
    const q = new URLSearchParams(location.search);
    const k = Math.max(1, Math.floor(Number(q.get('stress') ?? 1)) || 1);
    const extra = Math.max(0, Math.floor(Number(q.get('extra') ?? 0)) || 0);
    if (k === 1 && extra === 0) return;
    const tiles = set.heights.length;
    let n = 0;
    const spot = (): THREE.Vector3 => {
      const j = n++;
      const at = tileWorld(set, (j * 37 + 11) % tiles);
      at.x += (((j * 0.37) % 1) - 0.5) * TILE * 0.6;
      at.z += (((j * 0.61) % 1) - 0.5) * TILE * 0.6;
      return at;
    };
    const body = (use: string, height: number): void => {
      const g = new THREE.Group();
      g.position.copy(spot());
      g.rotation.y = n * 0.9;
      this.world.add(g);
      void this.track(use, modelCopy(use, height)).then((m) => m && g.add(m));
    };
    const pieces = this.board ? this.board.tops.flatMap((b) => b.children.filter((c) => !(c instanceof THREE.LineSegments))) : [];
    const prop = (src: THREE.Object3D): void => {
      const c = src.clone();
      c.position.copy(spot());
      this.world.add(c);
    };
    const greylings = (state.squads ?? []).reduce((a, sq) => a + sq.bodies.length, 0);
    for (let r = 1; r < k; r++) {
      for (let i = 0; i < greylings; i++) body('model:extra', 1.15);
      if (state.monster.id !== 'extras' && hasAsset(`model:${state.monster.id}`)) body(`model:${state.monster.id}`, 2.8);
      pieces.forEach(prop);
    }
    for (let i = 0; i < extra; i++) {
      body('model:extra', 1.15);
      if (pieces.length) prop(pieces[i % pieces.length]!);
    }
  }

  /** R18.3: a trapped bystander, crouched on their tile inside a pulsing gold ring, so it reads as someone to reach. */
  private buildTrapped(t: number, k: number): THREE.Group {
    const g = new THREE.Group();
    const coat = [0x7a6a58, 0x5a6a7a, 0x8a5a5a, 0x6a7a5a][k % 4]!;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 4, 8), new THREE.MeshStandardMaterial({ color: coat, roughness: 0.8 }));
    body.position.y = 0.36;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd8b494, roughness: 0.6 }));
    head.position.y = 0.72;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.85 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;
    ring.userData.pulse = true;
    g.add(body, head, ring);
    g.position.copy(this.at(t));
    g.rotation.y = 0.3 + k;
    this.world.add(g);
    return g;
  }

  /** R9.2: a violet shard of Achrom's mask, standing on its tile and draining the stripe it stands in. */
  private buildShard(t: number): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0x8a3cff, emissive: 0x5a1aa8, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.92 }),
    );
    m.scale.set(0.8, 1.7, 0.8);
    m.position.copy(this.at(t)).add(new THREE.Vector3(0, 0.78, 0));
    m.rotation.y = 0.4 + t * 0.37;
    m.userData.puppet = true;
    this.world.add(m);
    return m;
  }

  /** R40.2: a studio camera the crew must keep rolling: a squat tripod rig on its tile, lens to the board's middle, red tally lit. R49.1: its operator stands behind it, health bar overhead. */
  private buildBoardCam(t: number, k: number): THREE.Group {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x4a4e5a, roughness: 0.5, metalness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), metal);
      leg.position.set(Math.cos(a) * 0.22, 0.42, Math.sin(a) * 0.22);
      leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
      g.add(leg);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.72), new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.45 }));
    body.position.y = 1.02;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.74), new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 }));
    stripe.position.y = 1.02;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.34, 14), new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.2, metalness: 0.6 }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 1.02, 0.5);
    const tally = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
    tally.position.set(0, 1.3, 0.22);
    g.add(body, stripe, lens, tally);
    // Props swap: the Meshy studio camera and operator stand in for the code-built ones once they load.
    this.swapIn(g, g, [...g.children], PROPS.camera.use, PROPS.camera.height);
    const op = buildOperator(k);
    this.swapIn(g, op, [...op.children], PROPS.operator.use, PROPS.operator.height);
    op.position.z = -0.62;
    const bar = buildCrewBar();
    bar.position.set(0, 1.5, -0.62);
    g.add(op, bar);
    g.userData.op = op;
    g.userData.bar = bar;
    g.position.copy(this.at(t));
    // Yaw only (not lookAt): lookAt can give an Euler with x and z at pi, which camDark's tilt would flip upside down.
    g.rotation.set(0, Math.atan2(-g.position.x, -g.position.z), 0);
    g.userData.puppet = true;
    this.world.add(g);
    return g;
  }

  /** R49.3: one Greyling on its tile, in its mask's model when the rebuild has made it (the plain Greyling until then). */
  private buildSquad(ids: readonly number[]): { group: THREE.Group; bodies: Map<number, THREE.Mesh> } {
    const group = new THREE.Group();
    const bodies = new Map<number, THREE.Mesh>();
    ids.forEach((id) => {
      // R50: Achrom's ash soldiers (ids past the 213) are charcoal, not grey.
      const ash = id >= ASH.firstId;
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 4, 8), new THREE.MeshStandardMaterial({ color: ash ? 0x2e2a28 : 0x8b8b93, roughness: 0.9 }));
      m.position.set(0, 0.45, 0);
      group.add(m);
      bodies.set(id, m);
      const mask = maskOf(id);
      group.userData.mask = mask;
      const use = hasAsset(maskModel(mask)) ? maskModel(mask) : 'model:extra';
      // R53.4: each mask moves as its own audience member (the owner's picks): its own idle, walk, attack and hit.
      const moves = `clips:greyling-${mask}`;
      void this.track(use, modelCopy(use, 1.15, hasAsset(moves) ? moves : undefined)).then((model) => {
        if (!model || !this.squads.some((q) => q.group === group)) return;
        model.position.set(0, -0.45, 0);
        if (ash)
          model.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            mesh.material = new THREE.MeshStandardMaterial({ color: 0x2e2a28, roughness: 1 });
          });
        (m.material as THREE.Material).visible = false;
        m.add(model);
      });
    });
    group.userData.puppet = true;
    this.world.add(group);
    return { group, bodies };
  }

  /** R8.9: the tiles the picked hero can move to (empty clears them), and the tile under the pointer or the keyboard cursor. */
  showReach(tiles: readonly number[], cursor = -1, dash: readonly number[] = []): void {
    this.reach = new Set(tiles);
    this.dashReach = new Set(dash);
    this.cursor = cursor;
    this.paintBoard();
  }

  /** R48: the path preview from the picked hero's tile to where they would go (blue a walk, yellow a dash); no tiles hides it. */
  showPath(from: number | undefined, tiles: readonly number[], dash = false): void {
    this.board?.showPath(from ?? null, tiles, dash);
  }

  /** R25: turns the grid camera an eighth of a turn round the board (+1 one way, -1 the other); false off a grid fight. */
  turnView(step: number): boolean {
    if (!this.board || this.mode !== 'battle' || film) return false;
    this.viewTurn = wrapTurn(this.viewTurn + Math.sign(step));
    return true;
  }

  /** R25: the board direction a screen arrow (0 up, 1 right, 2 down, 3 left) points at the camera's turn now. */
  boardDirOf(screen: 0 | 1 | 2 | 3): 0 | 1 | 2 | 3 {
    return boardDir(screen, yawOf(this.viewTurn));
  }

  /** R25: the grid camera's turn now, 0 to 7. */
  get turn(): number {
    return this.viewTurn;
  }

  /** R25: the film build shoots from its own angles, so everything the game view moved aside comes back. */
  private standBack(): void {
    for (const o of this.occluders) o.obj.visible = true;
    this.occluders = [];
    this.world.traverse((o) => {
      if (o.userData.cutaway) o.visible = true;
    });
  }

  private placeGridCamera(): void {
    const v = gridView(this.viewYaw);
    this.camera.position.copy(v.pos);
    this.camera.lookAt(v.look);
    // The film build shoots the set from its own angles, so nothing steps aside for it.
    if (film) return;
    cutAway(this.world, v.pos);
    for (const o of this.occluders) {
      const walled = o.obj.userData.cutaway ? o.obj.visible : true;
      o.obj.visible = walled && !blocksBoard(o.box, v.pos);
    }
  }

  /** A ring under the hero choosing now; -1 for none. */
  markHero(hero: number, tile: number | undefined): void {
    if (!this.board) return;
    this.board.ringAt(hero >= 0 && tile !== undefined ? tile : null, new THREE.Color(HERO_HEX[hero] ?? '#ffffff').getHex());
    this.board.focusPanels(hero >= 0 && tile !== undefined ? hero : -1);
  }

  /** The tile under a point on the canvas, or -1. */
  pickTile(clientX: number, clientY: number): number {
    if (!this.board) return -1;
    const r = this.renderer.domElement.getBoundingClientRect();
    const p = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(p, this.camera);
    const hit = this.ray.intersectObjects(this.board.tops, false)[0];
    return hit ? (hit.object.userData.tile as number) : -1;
  }

  /** Where a tile is on screen, as fractions of the canvas (for a label over it). */
  tileOnScreen(t: number): { x: number; y: number } | null {
    if (!this.board) return null;
    const p = tileWorld(this.board.set, t).project(this.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  /** R49.1: a camera and its operator at `hp`: the bar, and at 0 the camera dark and the operator down. */
  private showCrew(g: THREE.Group, hp: number): void {
    g.userData.dark = hp <= 0;
    camDark(g, hp <= 0);
    setCrewBar(g.userData.bar as THREE.Group, hp, this.crewMax);
    operatorDown(g.userData.op as THREE.Object3D, hp <= 0);
  }

  /** R49.4: a translucent puddle on every wax tile, and wax round the legs of anyone standing in one. */
  private syncWax(): void {
    const wax = new Set(this.wax);
    for (const [t, g] of this.waxPuddles) {
      if (wax.has(t)) continue;
      this.world.remove(g);
      this.waxPuddles.delete(t);
    }
    for (const t of wax) {
      if (this.waxPuddles.has(t)) continue;
      const g = waxPuddle(t);
      g.position.copy(this.at(t));
      this.world.add(g);
      this.waxPuddles.set(t, g);
    }
    const stuck = (o: THREE.Object3D): boolean => [...wax].some((t) => {
      const p = this.at(t);
      return Math.hypot(o.position.x - p.x, o.position.z - p.z) < 0.35;
    });
    const groups = [...this.heroes.flatMap((h) => (h ? [h.group] : [])), ...this.squads.map((q) => q.group)];
    for (const g of groups) {
      let legs = g.children.find((c) => c.userData.waxLegs);
      const on = g.visible && stuck(g);
      if (on && !legs) {
        legs = waxLegs();
        legs.scale.divideScalar(g.scale.x || 1);
        g.add(legs);
      }
      if (legs) legs.visible = on;
    }
  }

  private paintBoard(): void {
    if (!this.board) return;
    this.syncWax();
    const lit = litPanels(this.grey, this.drained);
    const grey = lit.flatMap((on, t) => (on ? [] : [t]));
    this.board.light(lit);
    this.board.paint(tileMarks(this.aims, grey, this.reach, this.cursor, this.wax, this.dashReach));
  }

  private at(t: number): THREE.Vector3 {
    return tileWorld(this.board!.set, t);
  }

  syncBattle(state: BattleState): void {
    if (this.board) this.syncBoard(state);
    this.heroes.forEach((rig, c) => {
      if (!rig) return;
      const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === c);
      rig.group.visible = !!h;
      if (!h) return;
      const hex = new THREE.Color(HERO_HEX[h.suit ?? c]!);
      rig.body.material.color.set(h.morphed ? hex : new THREE.Color(STREET));
      rig.body.material.emissive.set(h.morphed ? hex.clone().multiplyScalar(0.18) : new THREE.Color(0));
      rig.head.material.color.set(h.morphed ? hex : new THREE.Color(0xe0b8a0));
      rig.visor.visible = h.morphed;
      rig.sash.visible = !h.morphed;
      // R35: a body with a fall lies on the floor in it; only a stand-in without one is tipped over.
      // R42 Revive: a hero lifted back up stands again, so the fall is undone too.
      const fell = setDowned(rig.group, h.down);
      const tipped = h.down && !fell;
      rig.group.rotation.z = tipped ? Math.PI / 2 : 0;
      rig.group.position.y = rig.home.y + (tipped ? 0.35 : 0);
      rig.group.scale.setScalar(h.acted && !h.down ? 0.94 : 1);
      rig.colour = h.suit ?? c;
      rig.morphed = h.morphed;
      this.dressSuit(rig, h.morphed ? rig.colour : null);
    });
    if (state.monster.id === 'extras') {
      const left = Math.ceil((state.monster.hp / state.monster.maxHp) * this.extras.length);
      this.extras.forEach((m, i) => (m.visible = i < left));
    } else if (this.monster) {
      this.monster.visible = state.monster.hp > 0 || state.outcome !== 'won';
    }
  }

  /** R8.8: puts everyone on their tile, facing as the state says, and paints the aim and the grey tiles. */
  private syncBoard(state: BattleState): void {
    const monsterAt = state.monster.tile !== undefined ? this.at(state.monster.tile) : new THREE.Vector3();
    this.heroes.forEach((rig, c) => {
      const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === c);
      if (!rig || !h || h.tile === undefined) return;
      const at = this.at(h.tile);
      rig.home.copy(at);
      rig.group.position.copy(at);
      rig.group.rotation.y = lookAngle(at, monsterAt) - 0.62;
    });
    if (this.monster && state.monster.tile !== undefined) {
      this.monster.position.copy(monsterAt);
      this.monster.rotation.y = facingAngle(state.monster.facing ?? 2);
    }
    (state.squads ?? []).forEach((q, k) => {
      const rig = this.squads[k];
      if (!rig) return;
      rig.group.position.copy(this.at(q.tile));
      rig.group.rotation.y = facingAngle(q.facing);
      for (const b of q.bodies) {
        const m = rig.bodies.get(b.id);
        if (!m) continue;
        m.visible = b.fate !== 'destroyed';
        m.rotation.z = b.fate === 'downed' && !setDowned(m, true) ? Math.PI / 2 : 0;
        m.position.y = b.fate === 'downed' ? 0.2 : 0.45;
        if (b.fate === 'destroyed') ashFor(rig.group, m).scale.setScalar(1);
      }
    });
    this.aims = (state.monster.aims ?? []).map((a) => [...a]);
    this.grey = [...(state.grey ?? [])];
    this.wax = [...(state.wax ?? [])];
    this.drained = drainedColours(state);
    (state.shards ?? []).forEach((sh, k) => {
      const m = this.shards[k];
      if (m) m.visible = sh.hp > 0;
    });
    this.crewMax = state.cameraMax ?? 1;
    this.crewHp = [...(state.cameraHp ?? [])];
    this.boardCams.forEach((g, k) => this.showCrew(g, this.crewHp[k] ?? 0));
    (state.trapped ?? []).forEach((t, k) => {
      const g = this.trapped[k];
      if (!g) return;
      g.visible = t.fate === 'waiting' || t.fate === 'lost';
      if (t.fate === 'lost') greyOut(g);
    });
    this.paintBoard();
  }

  /** R20.5: the scene's fog and clear colour for a dressed set; clear() puts the default back. */
  private backdrop(colour: number, near: number, far: number): void {
    (this.scene.background as THREE.Color).setHex(colour);
    this.scene.fog = new THREE.Fog(colour, near, far);
  }

  private buildStudio(back = 0): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x17171f, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    this.world.add(floor);
    const grid = new THREE.GridHelper(40, 40, 0x2a2a3a, 0x1f1f2a);
    grid.position.y = 0.01;
    this.world.add(grid);
    [-6, -3, 0, 3, 6].forEach((x, i) => {
      const flat = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3 + (i % 2), 0.2),
        new THREE.MeshStandardMaterial({ color: [0x2b2440, 0x23304a, 0x3a2a2a, 0x24382c, 0x3a2638][i] }),
      );
      flat.position.set(x * (back ? 1.5 : 1), 1.6, -4.2 + back - (i % 2) * 0.6);
      flat.rotation.y = (i - 2) * 0.06;
      this.world.add(flat);
    });
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x3344aa, emissiveIntensity: 0.6 }));
    monitor.position.set(3.8, 2.4, -3.6 + back);
    this.world.add(monitor);
  }

  /** R35: notes a load the opening of the fight being set up waits for. */
  private track<T>(use: string, p: Promise<T>): Promise<T> {
    if (!modelReady(use)) this.gather?.push(p);
    return p;
  }

  /** R35: starts gathering the loads of a fight's opening cast. */
  private beginCast(): void {
    this.gather = [];
    this.monsterReach = 0;
  }

  /**
   * R35 (jam feedback: capsule heroes and a purple blob for the first seconds of a fight): the board stays behind a
   * "Stand by" card until every model the opening shows has loaded, or CURTAIN_MAX_MS has passed, so a player never
   * sees the code-drawn stand-ins; a missing or broken file still leaves its stand-in in place once the card lifts.
   */
  private endCast(): void {
    const loads = this.gather ?? [];
    this.gather = null;
    const gen = ++this.castGen;
    if (!loads.length) return this.liftCurtain();
    this.dropCurtain();
    const timeout = new Promise<void>((r) => setTimeout(r, CURTAIN_MAX_MS));
    void Promise.race([Promise.allSettled(loads), timeout]).then(() => {
      if (gen === this.castGen) this.liftCurtain();
    });
  }

  /** R35: whether the "Stand by" card is up (for tests and the capture tools). */
  get standingBy(): boolean {
    return !!this.curtain && !this.curtain.classList.contains('rr-standby-off');
  }

  private dropCurtain(): void {
    if (typeof document === 'undefined') return;
    if (!this.curtain) {
      ensureStandbyStyles();
      const el = document.createElement('div');
      el.className = 'rr-standby';
      el.setAttribute('role', 'status');
      el.innerHTML = '<div class="rr-standby-bars"></div><div class="rr-standby-word">Stand by</div><div class="rr-standby-sub">Places, everyone</div>';
      this.renderer.domElement.after(el);
      this.curtain = el;
    }
    this.curtain.classList.remove('rr-standby-off');
  }

  private liftCurtain(): void {
    this.curtain?.classList.add('rr-standby-off');
  }

  private buildHero(c: number, home: THREE.Vector3): HeroRig {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.8, 6, 12), new THREE.MeshStandardMaterial({ color: STREET, roughness: 0.6 }));
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe0b8a0, roughness: 0.5 }));
    head.position.y = 1.55;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.14), new THREE.MeshStandardMaterial({ color: 0x111118, metalness: 0.6, roughness: 0.2 }));
    visor.position.set(0.12, 1.57, 0.12);
    visor.rotation.y = 0.6;
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 16), new THREE.MeshStandardMaterial({ color: HERO_HEX[c]! }));
    sash.position.y = 0.95;
    sash.rotation.x = Math.PI / 2;
    group.add(body, head, visor, sash);
    group.userData.puppet = true;
    group.position.copy(home);
    group.rotation.y = 0.35;
    this.world.add(group);
    const rig: HeroRig = { group, body, head, visor, sash, home: home.clone(), colour: c, morphed: false, wardrobe: { capsule: [body, head], trim: [visor, sash], suits: new Map(), suit: null } };
    this.dressStreet(rig);
    return rig;
  }

  /** R16: the hero's own street clothes (a Meshy model moving with their suit's clips), in place of the capsule out of the suit. */
  private dressStreet(rig: HeroRig): void {
    const colour = COLOURS[rig.colour];
    void this.track(`model:civ-${colour}`, modelCopy(`model:civ-${colour}`, 1.8)).then((m) => {
      if (!m || !this.heroes.includes(rig)) return;
      m.rotation.y = 0.65;
      m.visible = false;
      rig.group.add(m);
      rig.wardrobe.street = m;
      wear(rig.wardrobe, rig.wardrobe.suit ? [...rig.wardrobe.suits].find(([, v]) => v === rig.wardrobe.suit)![0] : null);
    });
  }

  /** R7.16: puts the hero in the Meshy suit of `colour` (null: street clothes), loading it the first time. */
  private dressSuit(rig: HeroRig, colour: number | null): void {
    if (!wear(rig.wardrobe, colour) || colour === null) return;
    void this.track(`model:hero-${COLOURS[colour]}`, modelCopy(`model:hero-${COLOURS[colour]}`, 1.85)).then((m) => {
      if (!m || !this.heroes.includes(rig)) return;
      m.rotation.y = 0.65;
      m.visible = false;
      rig.group.add(m);
      rig.wardrobe.suits.set(colour, m);
      if (rig.morphed && rig.colour === colour) this.dressSuit(rig, colour);
    });
  }

  /** The mesh a flash on this hero lights: the suit when worn, else the capsule. */
  private skin(rig: HeroRig): THREE.Mesh {
    return (rig.wardrobe.suit && firstMesh(rig.wardrobe.suit)) ?? (rig.wardrobe.street?.visible ? firstMesh(rig.wardrobe.street) : null) ?? rig.body;
  }

  private buildMonster(size: number, id: string): void {
    if (id === 'achrom') return this.buildAchrom(size);
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshStandardMaterial({ color: MONSTER_HEX[id] ?? 0x7d3c98, flatShading: true, roughness: 0.4 }));
    body.position.y = size * 1.1;
    group.add(body);
    for (const dx of [-0.35, 0.35]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(size * 0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff6c8, emissive: 0x665a20 }));
      eye.position.set(dx * size - 0.2 * size, size * 1.45, size * 0.82);
      group.add(eye);
    }
    for (let i = 0; i < 5; i++) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(size * 0.24, size * 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0x661111 }));
      const a = (i - 2) * 0.24;
      sign.position.set(Math.sin(a) * size * 0.9 - 0.2 * size, size * 0.78 + Math.abs(i - 2) * 0.06 * size, Math.cos(a) * size * 0.88);
      sign.rotation.y = a;
      group.add(sign);
    }
    group.position.set(2.6, 0, 0);
    group.rotation.y = -0.4;
    group.userData.puppet = true;
    this.world.add(group);
    this.monster = group;
    this.monsterBody = body;
    void this.track(`model:${id}`, this.dressMonster(group, id, size * 2.4));
  }

  /**
   * R8.11: Lord Achrom, code-drawn until his model loads (R16): a regal purple
   * sorcerer, broad in the chest, the cracked porcelain mask, a low horned
   * crest and a soldier's staff.
   */
  private buildAchrom(size: number): void {
    const group = new THREE.Group();
    const robe = new THREE.Mesh(new THREE.ConeGeometry(size * 0.75, size * 1.9, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a1f5c, roughness: 0.7, side: THREE.DoubleSide }));
    robe.position.y = size * 0.95;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(size * 1.1, size * 0.7, size * 0.55), new THREE.MeshStandardMaterial({ color: 0x5a2f8a, metalness: 0.3, roughness: 0.5 }));
    chest.position.y = size * 1.75;
    const mask = new THREE.Mesh(new THREE.SphereGeometry(size * 0.32, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.25 }));
    mask.position.y = size * 2.35;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(size * 0.03, size * 0.4, size * 0.02), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    crack.position.set(size * 0.05, size * 2.38, size * 0.31);
    crack.rotation.z = 0.35;
    const eyes = [-1, 1].map((sx) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(size * 0.12, size * 0.04, size * 0.02), new THREE.MeshBasicMaterial({ color: 0x1a0a2a }));
      eye.position.set(sx * size * 0.12, size * 2.4, size * 0.3);
      return eye;
    });
    const horns = [-1, 1].map((sx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(size * 0.06, size * 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x2a1640 }));
      horn.position.set(sx * size * 0.2, size * 2.7, -size * 0.05);
      horn.rotation.z = -sx * 0.45;
      return horn;
    });
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.04, size * 0.04, size * 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x2b2b30, metalness: 0.6 }));
    staff.position.set(size * 0.7, size * 1.3, size * 0.1);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(size * 0.14), new THREE.MeshStandardMaterial({ color: 0xbfa8ff, emissive: 0x4b2a9a }));
    orb.position.set(size * 0.7, size * 2.65, size * 0.1);
    group.add(robe, chest, mask, crack, ...eyes, ...horns, staff, orb);
    group.userData.puppet = true;
    this.world.add(group);
    this.monster = group;
    this.monsterBody = chest;
    // R16: his Meshy model, moving with the monsters' clips; the primitives stay as the stand-in.
    void this.track('model:achrom', this.dressMonster(group, 'achrom', size * 2.8));
  }

  /** R7.6: swaps the code-drawn monster for its Meshy model once it loads, if the fight is still on. */
  private async dressMonster(group: THREE.Group, id: string, height: number, clipsFrom?: string): Promise<void> {
    const model = await modelCopy(`model:${id}`, height, clipsFrom);
    if (!model || this.monster !== group) return;
    group.children.forEach((c) => (c.visible = false));
    group.add(model);
    const body = firstMesh(model);
    if (body) this.monsterBody = body;
    this.monsterReach = reachOf(model);
  }

  private buildExtras(): void {
    const group = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.7, 4, 8), new THREE.MeshStandardMaterial({ color: 0x8b8b93, roughness: 0.9 }));
      m.position.set((i % 3) * 0.75, 0.62, Math.floor(i / 3) * 0.8 - 0.4);
      group.add(m);
      this.extras.push(m);
    }
    group.position.set(1.8, 0, 0);
    group.userData.puppet = true;
    this.world.add(group);
    this.monster = group;
    this.monsterBody = this.extras[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    void this.track('model:extra', this.dressExtras(group));
  }

  /** R7.6: each Greyling becomes the Meshy foot soldier, keeping the capsule as the thing the HP bar hides. */
  private async dressExtras(group: THREE.Group): Promise<void> {
    const extras = [...this.extras];
    const models = await Promise.all(extras.map(() => modelCopy('model:extra', 1.5)));
    if (this.monster !== group || models.some((m) => !m)) return;
    extras.forEach((capsule, i) => {
      const m = models[i]!;
      m.position.set(0, -0.62, 0);
      m.rotation.y = -Math.PI / 2 + (i % 3) * 0.15;
      (capsule.material as THREE.Material).visible = false;
      capsule.add(m);
    });
  }

  // ---------- the giant fight ----------

  setGiant(def: GiantDef, state: GiantState): void {
    this.clear();
    this.mode = 'giant';
    this.camera.position.set(0, 7, 21);
    this.camera.lookAt(0, 3.4, 0);
    dressCity(this.world);
    this.backdrop(0x140f18, 40, 110);
    this.buildTitan(def, new THREE.Vector3(-4.5, 0, 0));
    void this.mechsArrive(def, this.titan!);
    this.buildMonster(2.6, def.monster.id);
    this.monster!.position.set(5, 0, 0);
    this.buildBuilding(def, new THREE.Vector3(0.6, 0, -3.5));
    if (def.block) this.buildBlock(new THREE.Vector3(10.5, 0, -1.5));
    this.buildingMax = Math.max(1, state.building.maxHp);
    this.intact = state.building.hp / this.buildingMax;
    this.aimMarker = aimMarker();
    this.world.add(this.aimMarker);
    this.aimNames = { titan: def.titan.name.replace(/\s*\(.*$/, ''), building: def.building.name };
    this.aimTag = document.createElement('div');
    this.aimTag.className = 'rr-aimtag';
    this.overlay.appendChild(this.aimTag);
    this.syncGiant(state);
  }

  syncGiant(state: GiantState): void {
    const k = state.building.hp / Math.max(1, state.building.maxHp);
    if (this.bricks && k < this.intact) this.crumble(k);
    this.intact = Math.min(this.intact, k);
    if (this.aimMarker) {
      const onBuilding = state.aim === 'building' && state.building.hp > 0;
      const target = onBuilding ? this.building! : this.titan!;
      const on = state.outcome === 'ongoing' && !film;
      this.aimMarker.visible = on;
      const top = onBuilding ? (this.bricks?.top() ?? 8.6) : topOf(target, 7.5);
      placeAim(this.aimMarker, target.position, top, this.monster ? this.monster.position : null, this.monster ? topOf(this.monster, 6) : 6);
      if (this.aimTag) {
        this.aimTag.textContent = onBuilding ? `Next hit: ${this.aimNames.building}` : `Next hit: ${state.lane === 'low' ? 'low' : 'high'} blow`;
        this.aimTag.classList.toggle('on', on);
        this.aimTag.classList.toggle('building', onBuilding);
      }
    }
    // R59: the sword comes out as the Spectrum meter nears the super.
    if (this.sword) this.sword.visible = !state.finisherUsed && state.meter >= 85;
    if (this.monster) this.monster.visible = state.monster.hp > 0;
    if (this.titan) this.titan.rotation.z = state.titan.hp <= 0 ? -1.2 : 0;
  }

  /**
   * The Colossus, drawn from what the Garage fitted (R5.6): foam parts in
   * the prop's pastels with seams, steel in grey metal, the wrecking arm in
   * crane yellow with a hook, the bounce core as an inflatable, the studio
   * spotlight on a shoulder. A Colossus with nothing fitted is the foam prop.
   */
  private buildTitan(def: GiantDef, at: THREE.Vector3): void {
    const group = new THREE.Group();
    const [arms, body, rig] = def.fitted !== undefined ? partsOf(def.fitted).map((p) => p.id) : ['foam-arms', 'foam-body', 'foam-sword'];
    const look = (id: string, foam: number): { colour: number; metal: number; seam: number } =>
      id.startsWith('steel') ? { colour: 0x9aa0aa, metal: 0.75, seam: 0x30343a } : id === 'wrecking-arm' ? { colour: 0xf2b705, metal: 0.4, seam: 0x3a2c00 } : id === 'bounce-core' ? { colour: 0xff5a5f, metal: 0, seam: 0xfff3a0 } : { colour: foam, metal: 0, seam: 0x5a4a44 };
    const part = (geo: THREE.BufferGeometry, l: { colour: number; metal: number; seam: number }, x: number, y: number, z = 0) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: l.colour, roughness: l.metal ? 0.35 : 0.95, metalness: l.metal }));
      m.position.set(x, y, z);
      const seams = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: l.seam }));
      m.add(seams);
      group.add(m);
      this.titanParts.push(m);
      return m;
    };
    const legs = look(body!, FOAM[3]!);
    part(new THREE.BoxGeometry(1, 3, 1.1), legs, -0.7, 1.5);
    part(new THREE.BoxGeometry(1, 3, 1.1), legs, 0.7, 1.5);
    if (body === 'bounce-core') {
      const torso = part(new THREE.SphereGeometry(1.7, 16, 12), look(body, FOAM[0]!), 0, 4.7);
      torso.scale.set(1, 1.05, 0.62);
    } else {
      part(new THREE.BoxGeometry(2.8, 3.2, 1.6), look(body!, FOAM[0]!), 0, 4.6);
    }
    part(new THREE.BoxGeometry(1.3, 1.2, 1.2), look('foam', FOAM[2]!), 0, 6.85);
    const armLook = look(arms!, FOAM[1]!);
    part(new THREE.BoxGeometry(0.9, 2.6, 0.9), arms === 'wrecking-arm' ? look('foam', FOAM[1]!) : armLook, -1.9, 4.5);
    const arm = part(new THREE.BoxGeometry(0.9, 2.6, 0.9), armLook, 1.9, 4.5);
    if (arms === 'steel-fist') part(new THREE.BoxGeometry(1.2, 1, 1.2), armLook, 1.9, 2.9);
    if (arms === 'wrecking-arm') {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 8, 16, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0x5a5e66, metalness: 0.8, roughness: 0.4 }));
      hook.position.set(0, -1.9, 0);
      arm.add(hook);
    }
    if (rig === 'spotlight') {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0x222226, emissive: 0xfff2c0, emissiveIntensity: 0.6 }));
      lamp.rotation.z = Math.PI / 2.4;
      lamp.position.set(-1.6, 6.5, 0.2);
      group.add(lamp);
      this.lamp = lamp;
    }
    part(new THREE.BoxGeometry(1.0, 0.3, 0.2), { colour: 0x222233, metal: 0, seam: 0x222233 }, 0, 6.95, 0.62);
    const sword = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.12), new THREE.MeshStandardMaterial({ color: 0xf1f1f1, emissive: 0x333333 }));
    sword.add(slab);
    sword.position.set(0, -2.2, 0.3);
    arm.add(sword);
    this.sword = sword;
    // Props swap: the Meshy foam sword (pommel up), its middle where the slab's was.
    this.swapIn(group, sword, [slab], PROPS.sword.use, PROPS.sword.height, (m) => (m.position.y = -PROPS.sword.height / 2));
    group.position.copy(at);
    group.rotation.y = 0.45;
    group.userData.puppet = true;
    this.world.add(group);
    this.titan = group;
    if (rig === 'scaffold-brace') this.braceNextBuilding = true;
  }

  /**
   * R7.19: the crew's mechs (Meshy models) come in from the left, flyers from
   * above, and lock together where the Colossus stands; the combined form's
   * model then replaces the code-drawn prop, keeping the Garage's sword and
   * lamp. R36: before there is a form, the prop is a model too (propFor): the
   * Colossus in its own colours, a little shorter. Whatever has not loaded is skipped: no mechs,
   * no arrival; no model, the code-drawn prop. View only.
   */
  private async mechsArrive(def: GiantDef, titan: THREE.Group): Promise<void> {
    const mechs = dockingMechs(def);
    const form = formFor(def);
    const prop = propFor(def);
    const [models, combo] = await Promise.all([
      Promise.all(mechs.map((m) => modelCopy(`model:mech-${m}`, FLIES.has(m) ? 2.2 : 2.6))),
      // R16: the forms are rigged on the same skeleton as the suits, and fight with the suits' moves (clipsFor).
      // R36: with no form yet, the 2006 prop is the Colossus model, a little shorter.
      form ? modelCopy(form, 8.4) : prop ? modelCopy(prop.model, prop.height) : Promise.resolve(null),
    ]);
    if (this.titan !== titan) return;
    const home = titan.position.clone();
    const ready = models.flatMap((m, i) => (m ? [{ m, fly: FLIES.has(mechs[i]!) }] : []));
    if (ready.length && !this.soft) {
      titan.visible = false;
      const starts = ready.map(({ fly }, i) => new THREE.Vector3(-20 - i * 2.4, fly ? 9 : 0, 3 - i * 2));
      const ends = ready.map(({ fly }, i) => {
        const a = (i / ready.length) * Math.PI * 2;
        return home.clone().add(new THREE.Vector3(Math.cos(a) * 3, fly ? 3 : 0, Math.sin(a) * 2));
      });
      const core = home.clone().add(new THREE.Vector3(0, 4, 0));
      ready.forEach(({ m }, i) => {
        m.position.copy(starts[i]!);
        m.rotation.y = Math.PI / 2;
        m.userData.puppet = true;
        this.world.add(m);
      });
      await this.tween(1500, (k) => ready.forEach(({ m }, i) => m.position.lerpVectors(starts[i]!, ends[i]!, 1 - (1 - k) ** 3)));
      await this.tween(450, (k) =>
        ready.forEach(({ m }, i) => {
          m.position.lerpVectors(ends[i]!, core, k);
          m.scale.setScalar(1 - k * 0.9);
        }),
      );
      ready.forEach(({ m }) => {
        this.world.remove(m);
        disposeTree(m);
      });
      if (this.titan !== titan) return;
      titan.visible = true;
    }
    if (combo) {
      this.titanParts.forEach((p) => {
        p.material.visible = false;
        p.children.forEach((c) => c instanceof THREE.LineSegments && (c.visible = false));
      });
      titan.add(combo);
      combo.traverse((o) => o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && this.titanParts.push(o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>));
    }
    if ((ready.length || combo) && !this.soft) await Promise.all(this.titanParts.map((p) => this.pulse(p, 0xffffff, 520)));
  }

  private braceNextBuilding = false;

  /**
   * Props swap: `parts` of the code-built prop `g` give way to the Meshy model `use`, fitted to `height` (base on
   * g's floor), once it loads; a missing model keeps the code-built parts. A camera that went dark while its model
   * loaded is darkened again (`root.userData.dark`).
   */
  private swapIn(root: THREE.Object3D, g: THREE.Object3D, parts: readonly THREE.Object3D[], use: string, height: number, place?: (m: THREE.Group) => void): void {
    if (!hasAsset(use)) return;
    void this.track(use, modelCopy(use, height)).then((m) => {
      if (!m || !root.parent) return;
      for (const p of parts) {
        g.remove(p);
        disposeTree(p);
      }
      place?.(m);
      g.add(m);
      if (root.userData.dark) camDark(root as THREE.Group, true);
    });
  }

  /** The building in the way, in bricks (R5.6), with its sign; scaffolding round it when the Colossus has the scaffold brace. */
  private buildBuilding(def: GiantDef, at: THREE.Vector3): void {
    const group = new THREE.Group();
    const bricks = new BrickBuilding({ width: 3, height: 8.6, depth: 2.6, cols: 6, rows: 22, layers: 5, colour: 0xd9d6cf, accent: 0xb9b3a8 });
    group.add(bricks.group);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshBasicMaterial({ map: textTexture(signFor(def.building.name), '#ffffff', '#2463c9') }));
    sign.position.set(0, 7.6, 1.36);
    group.add(sign);
    if (this.braceNextBuilding) {
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.6, 9, 3.2, 3, 6, 3)), new THREE.LineBasicMaterial({ color: 0xc8a050 }));
      frame.position.y = 4.5;
      group.add(frame);
      this.scaffold = frame;
      this.braceNextBuilding = false;
    }
    group.position.copy(at);
    this.world.add(group);
    this.building = group;
    this.bricks = bricks;
    this.buildingSign = sign;
  }

  /** The condemned block behind the monster (R5.6): empty, boarded up, and in the way of a wrecking arm. */
  private buildBlock(at: THREE.Vector3): void {
    const block = new BrickBuilding({ width: 4, height: 6, depth: 3, cols: 8, rows: 15, layers: 5, colour: 0x6b4a3a, accent: 0x4a4038 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), new THREE.MeshBasicMaterial({ map: textTexture('CONDEMNED', '#111111', '#f2b705') }));
    sign.position.set(0, 4.6, 1.56);
    block.group.add(sign);
    this.blockSign = sign;
    block.group.position.copy(at);
    this.world.add(block.group);
    this.block = block;
  }

  /** Bricks come off the building down to a fraction of its HP; the last of them only when it falls. */
  private crumble(k: number): void {
    if (!this.bricks) return;
    const now = performance.now();
    if (k <= 0) {
      this.bricks.collapse(now);
      if (this.buildingSign) this.buildingSign.visible = false;
      if (this.scaffold) this.scaffold.visible = false;
    } else this.bricks.crumbleTo(0.45 + 0.55 * k, now, 1);
    this.intact = k;
  }

  // ---------- animation ----------

  private update(t: number): void {
    const now = t;
    if (t < this.freezeUntil) {
      const held = t - this.lastT;
      this.lastT = t;
      this.tweens.forEach((tw) => (tw.t0 += held));
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (t - this.lastT) / 1000)) * this.speed;
    this.lastT = t;
    this.sparks.update(dt);
    this.bricks?.update(performance.now(), dt);
    this.block?.update(performance.now(), dt);
    stepWalks(this.world, dt);
    this.tweens = this.tweens.filter((tw) => {
      const k = Math.min(1, (now - tw.t0) / tw.dur);
      tw.step(k);
      if (k >= 1) tw.done();
      return k < 1;
    });
    // A film take hides the HUD, and the aim marker is part of it.
    if (film && this.aimMarker) this.aimMarker.visible = false;
    if (this.aimMarker?.visible) {
      spinAim(this.aimMarker, t, this.reduced);
      if (this.aimTag) {
        // The tag stands on the street in front of the reticle, clear of the HUD at the top.
        const p = this.aimMarker.position.clone().add(new THREE.Vector3(0, 0, 3.4)).project(this.camera);
        this.aimTag.style.left = `${((p.x + 1) / 2) * 100}%`;
        this.aimTag.style.top = `${((1 - p.y) / 2) * 100}%`;
      }
    } else this.aimTag?.classList.remove('on');
    for (const g of this.boardCams) {
      const bar = g.userData.bar as THREE.Group | undefined;
      if (!bar) continue;
      if (film) bar.visible = false;
      g.getWorldQuaternion(bar.quaternion).invert().multiply(this.camera.quaternion);
    }
    for (const g of this.trapped) {
      const ring = g.children.find((c) => c.userData.pulse) as THREE.Mesh | undefined;
      if (ring) ring.scale.setScalar(1 + Math.sin(t / 260) * 0.12);
    }
    if (this.monsterBody && this.mode !== 'none') this.monsterBody.rotation.y = Math.sin(t / 900) * 0.15;
    if (this.board && this.mode === 'battle' && !film && !this.camBusy) {
      const goal = nearestYaw(this.viewYaw, this.viewTurn);
      const gap = goal - this.viewYaw;
      if (Math.abs(gap) > 1e-4) {
        this.viewYaw = this.reduced || Math.abs(gap) < 0.002 ? goal : this.viewYaw + gap * Math.min(1, (dt / Math.max(this.speed, 1e-3)) * 9);
        this.placeGridCamera();
      }
    }
  }

  private tween(dur: number, step: (k: number) => void): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({ t0: performance.now(), dur: dur / this.speed, step, done: resolve });
    });
  }

  private wait(ms: number): Promise<void> {
    return this.tween(ms, () => undefined);
  }

  /** A number that floats up from a point in the scene. */
  private float(at: THREE.Vector3, text: string, colour: string): void {
    const p = at.clone().project(this.camera);
    const el = document.createElement('div');
    el.className = 'rr-float';
    el.textContent = text;
    el.style.color = colour;
    el.style.left = `${((p.x + 1) / 2) * 100}%`;
    el.style.top = `${((1 - p.y) / 2) * 100}%`;
    el.style.animationDuration = `${900 / this.speed}ms`;
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 1000 / this.speed);
    this.sparkFor(at, text, colour);
  }

  /** R21: a number that floats up is a blow landing (or a rescue, a chain): sparks fly from just under it, more for a bigger hit. */
  private sparkFor(at: THREE.Vector3, text: string, colour: string): void {
    const dmg = /-(\d+)/.exec(text);
    const cheer = text.endsWith('!');
    if (!dmg && !cheer) return;
    const giant = this.mode === 'giant';
    const from = at.clone().add(new THREE.Vector3(0, giant ? -2.4 : -0.9, 0));
    const n = sparkCount(dmg ? Number(dmg[1]) : 14, this.reduced);
    this.sparks.sizeFor(giant);
    this.sparks.burst(from, colour, n, giant ? 2.6 : 1, (this.sparkSeed += 17));
  }

  private flashScreen(colour: string): void {
    if (this.reduced || this.soft) return;
    const el = document.createElement('div');
    el.className = 'rr-flash';
    el.style.background = colour;
    el.style.animationDuration = `${500 / this.speed}ms`;
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 600 / this.speed);
  }

  private monsterTop(): THREE.Vector3 {
    const p = this.monster?.position.clone() ?? new THREE.Vector3();
    p.y += this.mode === 'giant' ? 6.4 : 2.6;
    return p;
  }

  /** R32, film: where a beam lands on the monster: its own body at 62 % of its height, not a fixed point over its head. */
  private beamTarget(): THREE.Vector3 {
    if (!this.monster) return new THREE.Vector3();
    const box = new THREE.Box3().setFromObject(this.monster);
    const p = box.getCenter(new THREE.Vector3());
    p.y = box.min.y + (box.max.y - box.min.y) * 0.62;
    return p;
  }

  /** R8.8: walks `obj` to a tile with a small hop, turning toward where it goes. */
  private walk(obj: THREE.Object3D, to: THREE.Vector3, ms: number): Promise<void> {
    const from = obj.position.clone();
    const r0 = obj.rotation.y;
    const r1 = from.distanceToSquared(to) > 1e-4 ? lookAngle(from, to) - (this.heroes.some((r) => r?.group === obj) ? 0.62 : 0) : r0;
    const turn = shortestTurn(r0, r1);
    const len = Math.max(ms, Math.min(1100, Math.hypot(to.x - from.x, to.z - from.z) * MS_PER_METRE));
    return this.tween(len, (k) => {
      obj.rotation.y = r0 + turn * ease(Math.min(1, k * 4));
      const e = ease(k);
      obj.position.lerpVectors(from, to, e);
      obj.position.y = from.y + (to.y - from.y) * e + Math.sin(k * Math.PI) * 0.06;
    });
  }

  /**
   * R14: a blow. A short pull back, then in to `to` so it arrives as the
   * clip's blow lands (`contactMs`), `onHit` there, a beat held, then an
   * eased step back to the mark.
   */
  private strike(obj: THREE.Object3D, to: THREE.Vector3, contactMs: number, onHit: () => void, backMs = 280): Promise<void> {
    const from = obj.position.clone();
    const back = from.clone().sub(to).setY(0).normalize().multiplyScalar(0.18).add(from);
    const wind = Math.max(60, contactMs * 0.35);
    const hold = 90;
    let landed = false;
    return this.tween(contactMs + hold + backMs, (k) => {
      const at = k * (contactMs + hold + backMs);
      if (at < wind) obj.position.lerpVectors(from, back, ease(at / wind));
      else if (at < contactMs) obj.position.lerpVectors(back, to, easeIn((at - wind) / Math.max(1, contactMs - wind)));
      else if (at < contactMs + hold) obj.position.copy(to);
      else obj.position.lerpVectors(to, from, ease((at - contactMs - hold) / backMs));
      if (!landed && at >= contactMs) {
        landed = true;
        onHit();
      }
      if (k >= 1) obj.position.copy(from);
    });
  }

  /** R14: the stage holds still for a moment as a blow lands, and the camera kicks. */
  private hitStop(ms = 70): void {
    if (film) return;
    this.freezeUntil = performance.now() + ms / this.speed;
    if (this.reduced) return;
    const cam = this.camera.position.clone();
    const dx = 0.06;
    this.camBusy += 1;
    void this.tween(200, (k) => {
      this.camera.position.set(cam.x + Math.sin(k * Math.PI * 3) * dx * (1 - k), cam.y + Math.sin(k * Math.PI * 2) * dx * 0.6 * (1 - k), cam.z);
      if (k >= 1) this.camera.position.copy(cam);
    }).then(() => (this.camBusy = Math.max(0, this.camBusy - 1)));
  }

  /** Knocks `obj` back off its mark, away from `from` (or from the camera), and eases it home; a rigged model in it also flinches. */
  private shake(obj: THREE.Object3D, ms = 300, from?: THREE.Vector3): Promise<void> {
    act(obj, 'hit', Math.max(0.6, ms / 1000));
    const home = obj.position.clone();
    const away = home.clone().sub(from ?? this.camera.position).setY(0);
    if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
    away.normalize().multiplyScalar(this.mode === 'giant' ? 0.5 : 0.3);
    return this.tween(ms, (k) => {
      const push = k < 0.25 ? easeOut(k / 0.25) : 1 - ease((k - 0.25) / 0.75);
      obj.position.set(home.x + away.x * push, home.y, home.z + away.z * push);
      if (k >= 1) obj.position.copy(home);
    });
  }

  private pulse(mesh: THREE.Mesh, colour: number, ms = 400): Promise<void> {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const base = mat.emissive.clone();
    const flash = new THREE.Color(colour);
    return this.tween(ms, (k) => {
      mat.emissive.copy(base).lerp(flash, Math.sin(k * Math.PI) * (this.soft ? 0.35 : 1));
      if (k >= 1) mat.emissive.copy(base);
    });
  }

  /** R31: a beam is a thin white core in a sheath of its colour, shot from `from` to `to`, with a flare and a light where it lands (`tip` sizes them). */
  private beam(from: THREE.Vector3, to: THREE.Vector3, colour: number, ms = 500, tip = 1, width = 1): Promise<void> {
    const len = from.distanceTo(to);
    const g = new THREE.Group();
    g.position.copy(from);
    g.lookAt(to);
    const glow = (c: number, opacity: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    const tube = (r: number, mat: THREE.MeshBasicMaterial) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10, 1, true), mat);
      m.rotation.x = Math.PI / 2;
      m.position.z = len / 2;
      g.add(m);
      return m;
    };
    const core = tube(0.035 * width, glow(0xffffff, 1));
    const sheath = tube(0.1 * width, glow(colour, 0.6));
    const halo = tube(0.24 * width, glow(colour, this.soft ? 0.07 : 0.16));
    const flare = new THREE.Mesh(new THREE.SphereGeometry((this.soft ? 0.13 : 0.24) * tip, 14, 10), glow(colour, this.soft ? 0.45 : 0.7));
    flare.position.z = len;
    const lamp = new THREE.PointLight(colour, 0, 7, 1.6);
    lamp.position.z = len;
    g.add(flare, lamp);
    this.world.add(g);
    const parts = [core, sheath, halo, flare];
    const full = parts.map((m) => m.material.opacity);
    return this.tween(ms, (k) => {
      const shot = Math.min(1, k / 0.16);
      const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      const flicker = 0.85 + 0.15 * Math.sin(k * 55);
      g.scale.z = Math.max(0.001, shot);
      parts.forEach((m, i) => (m.material.opacity = full[i]! * fade * (i ? flicker : 1)));
      sheath.scale.x = sheath.scale.z = 1 + k * 0.7;
      halo.scale.x = halo.scale.z = 1 + k * 1.2;
      flare.scale.setScalar((0.5 + shot * 0.7) * (0.4 + fade * 0.6) * flicker);
      lamp.intensity = 9 * tip * shot * fade;
      if (k >= 1) {
        this.world.remove(g);
        parts.forEach((m) => {
          m.geometry.dispose();
          m.material.dispose();
        });
      }
    });
  }

  /** Plays cues one after another. Resolves when the last one ends. */
  async play(cues: readonly Cue[]): Promise<void> {
    for (const group of playGroups(cues)) {
      if (group.length === 1 && (group[0]!.kind === 'finale' || group[0]!.kind === 'titan-finisher')) await this.finisher(group[0]!);
      else if (group.length === 1) await this.playOne(group[0]!);
      else await this.aimLands(group);
      // R32, film: no confetti over the giant fight, where the title stands in the sky above the fallen monster.
      if (group[0]!.kind === 'won' && !(this.soft && this.mode === 'giant')) this.confetti();
    }
  }

  /** R21: the finisher plays slow, with the camera leaning in on the monster, then both come back. */
  private async finisher(cue: Cue): Promise<void> {
    const pace = finisherPace(this.reduced);
    const speed = this.speed;
    this.camBusy += 1;
    try {
      await this.lean(cue, pace, speed);
    } finally {
      this.camBusy = Math.max(0, this.camBusy - 1);
    }
  }

  private async lean(cue: Cue, pace: number, speed: number): Promise<void> {
    const home = this.camera.position.clone();
    const facing = this.camera.quaternion.clone();
    const look = this.monsterTop().add(new THREE.Vector3(0, this.mode === 'giant' ? -2 : -0.8, 0));
    const close = home.clone().lerp(look, this.reduced ? 0 : 0.28);
    if (!this.reduced) {
      void this.tween(420, (k) => {
        this.camera.position.lerpVectors(home, close, ease(k));
        this.camera.lookAt(look.x, look.y, look.z);
      });
    }
    this.speed = speed * pace;
    try {
      await this.playOne(cue);
    } finally {
      this.speed = speed;
    }
    if (!this.reduced) {
      const now = this.camera.position.clone();
      const turned = this.camera.quaternion.clone();
      await this.tween(500, (k) => {
        this.camera.position.lerpVectors(now, home, ease(k));
        this.camera.quaternion.slerpQuaternions(turned, facing, ease(k));
      });
    }
    this.camera.position.copy(home);
    this.camera.quaternion.copy(facing);
  }

  /** R21: a win throws the crew's colours up from the monster's mark. */
  private confetti(): void {
    const at = this.monster?.position.clone() ?? new THREE.Vector3();
    at.y += this.mode === 'giant' ? 4 : 1.4;
    this.sparks.sizeFor(this.mode === 'giant');
    [0xe63946, 0x2f6fde, 0xf4c430, 0x2fa84f, 0xee6fb0].forEach((c, i) => this.sparks.burst(at, c, this.reduced ? 6 : 18, this.mode === 'giant' ? 3 : 1.4, (this.sparkSeed += 31) + i));
  }

  /** R8.10: the hits of one shown aim land together: the monster slams down on its tiles and every hero in them flinches at once. */
  private async aimLands(hits: readonly Cue[]): Promise<void> {
    if (!this.monster) return;
    const sound = cueSound(hits[0]!);
    if (sound) void this.wait(sound.delayMs).then(() => audio.sfx(sound.use));
    const contact = (actTimed(this.monster, 'attack', 0.9) ?? 0.23) * 1000;
    const y = this.monster.position.y;
    const from = this.monster.position.clone();
    await Promise.all([
      this.tween(contact + 240, (k) => {
        const at = (k * (contact + 240)) / contact;
        this.monster!.position.y = y + (at < 1 ? Math.sin(at * Math.PI * 0.5) * 0.7 * (1 - at * at) : 0);
      }),
      this.wait(contact).then(() => {
        this.hitStop(90);
        return Promise.all(
          hits.map((c) => {
            const rig = c.kind === 'monster-hit' ? this.heroes[c.target] : null;
            if (!rig) return undefined;
            void this.shake(rig.group, 320, from);
            return this.pulse(this.skin(rig), 0xff2222, 300);
          }),
        );
      }),
    ]);
    this.monster.position.y = y;
    for (const c of hits) {
      const rig = c.kind === 'monster-hit' ? this.heroes[c.target] : null;
      if (rig && c.kind === 'monster-hit') this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `-${c.dmg}`, '#ff6b6b');
    }
    for (const c of hits) if (c.kind !== 'monster-hit') await this.playOne(c);
  }

  private async playOne(cue: Cue): Promise<void> {
    const hero = (c: number) => this.heroes[c] ?? null;
    const sound = cueSound(cue);
    if (sound) {
      if (sound.delayMs) void this.wait(sound.delayMs).then(() => audio.sfx(sound.use));
      else audio.sfx(sound.use);
    }
    switch (cue.kind) {
      case 'hero-strike': {
        const rig = hero(cue.hero);
        if (!rig || !this.monster) return;
        const to = this.board ? approach(rig.group.position, this.monster.position, strikeGap(0.95, this.monsterReach)) : this.monster.position.clone().add(new THREE.Vector3(-1.3, 0, 0.3));
        const contact = (actTimed(rig.group, 'attack', 0.75) ?? 0.22) * 1000;
        await this.strike(rig.group, to, contact, () => {
          this.hitStop();
          void this.shake(this.monster!, 320, rig.group.position);
          this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        });
        return;
      }
      case 'hero-morph': {
        const rig = hero(cue.hero);
        if (!rig) return;
        this.flashScreen(HERO_HEX[cue.hero]! + '55');
        await this.tween(450, (k) => rig.group.scale.set(1, 1 + Math.sin(k * Math.PI) * 0.25, 1));
        rig.body.material.color.set(HERO_HEX[rig.colour]!);
        rig.visor.visible = true;
        rig.sash.visible = false;
        rig.morphed = true;
        this.dressSuit(rig, rig.colour);
        return;
      }
      case 'hero-pose': {
        const rig = hero(cue.hero);
        if (!rig) return;
        const y = rig.group.position.y;
        const r = rig.group.rotation.y;
        act(rig.group, 'cheer', 1.1);
        await Promise.all([
          this.tween(900, (k) => {
            rig.group.position.y = y + Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.22;
            rig.group.rotation.y = r + Math.sin(k * Math.PI) * 0.35;
          }),
          this.pulse(this.skin(rig), new THREE.Color(HERO_HEX[rig.colour]!).getHex(), 900),
        ]);
        rig.group.position.y = y;
        rig.group.rotation.y = r;
        return;
      }
      case 'hero-heal': {
        const rig = hero(cue.target);
        if (!rig) return;
        await this.pulse(this.skin(rig), 0x33ff88, 450);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), '+HP', '#7dff9e');
        return;
      }
      case 'hero-distract': {
        const rig = hero(cue.hero);
        if (!rig) return;
        await this.tween(420, (k) => (rig.group.position.y = rig.home.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.3));
        return;
      }
      case 'mix': {
        const a = hero(cue.hero);
        const b = hero(cue.partner);
        if (!a || !b || !this.monster) return;
        const colour = new THREE.Color(cue.hex).getHex();
        // R32, film: the two throw a blow as they leap, and the charge is a light between them, not a tint on their suits.
        const charge = this.soft ? new THREE.PointLight(colour, 0, 7, 1.5) : null;
        if (charge) {
          const mid = a.group.position.clone().lerp(b.group.position, 0.5);
          charge.position.copy(mid.clone().lerp(this.monster.position, 0.2)).setY(1.7);
          this.world.add(charge);
          act(a.group, 'attack', 0.7);
          act(b.group, 'attack', 0.7);
        }
        await Promise.all([
          this.tween(350, (k) => {
            a.group.position.y = a.home.y + Math.sin(k * Math.PI) * (this.soft ? 0.45 : 0.8);
            b.group.position.y = b.home.y + Math.sin(k * Math.PI) * (this.soft ? 0.45 : 0.8);
            if (charge) charge.intensity = 26 * k * k;
          }),
          ...(this.soft ? [] : [this.pulse(this.skin(a), colour, 350), this.pulse(this.skin(b), colour, 350)]),
        ]);
        const from = a.group.position.clone().lerp(b.group.position, 0.5).add(new THREE.Vector3(0, 1.2, 0));
        this.flashScreen(cue.hex + '44');
        await Promise.all([
          this.beam(from, this.soft ? this.beamTarget() : this.monsterTop().add(new THREE.Vector3(0, -1.2, 0)), colour),
          this.shake(this.monster),
          ...(charge ? [this.tween(300, (k) => { charge.intensity = 26 * (1 - k); if (k >= 1) this.world.remove(charge); })] : []),
        ]);
        if (cue.dmg) this.float(this.monsterTop(), `-${cue.dmg}`, cue.hex);
        return;
      }
      case 'finale': {
        if (!this.monster) return;
        this.flashScreen('#ffffffcc');
        const standing = this.heroes.filter((r): r is HeroRig => !!r && r.group.visible);
        const from = this.board && standing.length
          ? standing.reduce((p, r) => p.add(r.group.position), new THREE.Vector3()).divideScalar(standing.length).add(new THREE.Vector3(0, 1.4, 0))
          : new THREE.Vector3(-2.5, 1.4, 0);
        const top = this.soft ? this.beamTarget() : this.monsterTop();
        const chest = new THREE.Vector3(0, 1.4, 0);
        if (this.soft) for (const r of standing) act(r.group, 'attack', 0.8);
        // R31: each hero's own colour converges on the monster, and the white beam from their middle crowns it.
        const own = this.board ? standing.map((r) => this.beam(r.group.position.clone().add(chest), top, new THREE.Color(HERO_HEX[r.colour]!).getHex(), 800, 0.4, this.soft ? 0.5 : 1)) : [];
        // R32, film: the five colours land alone; the white crown is the game's.
        await Promise.all([...own, ...(this.soft && own.length ? [] : [this.beam(from, top, 0xffffff, 800)]), this.shake(this.monster, 700)]);
        this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        return;
      }
      case 'monster-hit': {
        const rig = hero(cue.target);
        if (!rig || !this.monster) return;
        const to = this.board ? approach(this.monster.position, rig.group.position, strikeGap(1.1, this.monsterReach)) : rig.group.position.clone().add(new THREE.Vector3(1.4, 0, 0));
        const contact = (actTimed(this.monster, 'attack', 0.9) ?? 0.23) * 1000;
        await this.strike(this.monster, to, contact, () => {
          this.hitStop();
          void this.shake(rig.group, 320, this.monster!.position);
          void this.pulse(this.skin(rig), 0xff2222, 300);
          this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `-${cue.dmg}`, '#ff6b6b');
        });
        return;
      }
      case 'suit-break': {
        const rig = hero(cue.hero);
        if (!rig) return;
        this.flashScreen('#ffffff33');
        rig.body.material.color.set(STREET);
        rig.visor.visible = false;
        rig.sash.visible = true;
        rig.morphed = false;
        this.dressSuit(rig, null);
        await this.shake(rig.group, 300);
        return;
      }
      case 'hero-down': {
        const rig = hero(cue.hero);
        if (!rig) return;
        if (setDowned(rig.group, true)) await this.wait(FALL_MS);
        else await this.tween(400, (k) => (rig.group.rotation.z = (k * Math.PI) / 2));
        return;
      }
      case 'arrive': {
        const rig = hero(cue.hero);
        if (!rig) return;
        rig.group.visible = true;
        const home = rig.home.clone();
        const start = home.clone().add(this.board ? new THREE.Vector3(0, 0, 6) : new THREE.Vector3(-8, 0, 0));
        // R35 (jam feedback: Ingrid slid onto the board): she runs in facing where she goes, at a pace her feet keep, and turns to the fight as she arrives.
        const face = rig.group.rotation.y;
        const run = lookAngle(start, home) - 0.62;
        const turn = shortestTurn(run, face);
        const ms = runInMs(start.distanceTo(home));
        await this.tween(ms, (k) => {
          rig.group.position.lerpVectors(start, home, runInEase(k));
          rig.group.rotation.y = run + turn * Math.max(0, (k - 0.75) / 0.25);
        });
        return;
      }
      case 'monster-heal': {
        if (!this.monster || !this.monsterBody) return;
        const s = this.monster.scale.x;
        act(this.monster, 'cheer', 1.2);
        await Promise.all([this.tween(450, (k) => this.monster!.scale.setScalar(s * (1 + Math.sin(k * Math.PI) * 0.12))), this.pulse(this.monsterBody, 0x33ff66)]);
        this.float(this.monsterTop(), `+${cue.amount}`, '#7dff9e');
        return;
      }
      case 'wax':
        this.wax = [...new Set([...this.wax, ...cue.tiles])];
        this.paintBoard();
        await this.wait(350);
        return;
      case 'melt':
        this.flashScreen('#ffb34755');
        this.wax = [];
        this.paintBoard();
        await this.wait(300);
        return;
      case 'drain': {
        const rig = hero(cue.hero);
        this.flashScreen('#6a6a7488');
        if (!rig) return;
        if (this.monster) await this.beam(this.monsterTop(), rig.group.position.clone().add(new THREE.Vector3(0, 1, 0)), 0x9a9aa6, 450);
        rig.body.material.color.set(STREET);
        rig.visor.visible = false;
        rig.sash.visible = true;
        rig.morphed = false;
        this.dressSuit(rig, null);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), 'DRAINED', '#c8c8d0');
        return;
      }
      case 'retune':
        this.flashScreen('#9aa0b0');
        await this.wait(450);
        return;
      case 'recap':
        this.flashScreen('#f4f1ea');
        await this.wait(450);
        return;
      case 'clip':
        // R6: Loopwyrm airs your own mix back at you, in its colour; booed off, it flashes white and fizzles.
        this.flashScreen(cue.booed ? '#ffffffaa' : cue.hex + '88');
        if (cue.booed) this.float(this.monsterTop(), 'JAMMED', '#ffffff');
        else if (this.monster) await this.shake(this.monster, 250);
        await this.wait(450);
        return;
      case 'monster-burn':
        if (this.monster) {
          await this.shake(this.monster, 250);
          this.float(this.monsterTop(), `-${cue.dmg}`, '#ff9a3c');
        }
        return;
      case 'won':
        if (this.titan) act(this.titan, 'cheer', 1.4);
        if (this.soft) for (const r of this.heroes) if (r?.group.visible) act(r.group, 'cheer', 1.2);
        if (this.monster) {
          const m = this.monster;
          await this.tween(700, (k) => {
            m.scale.setScalar(1 - k * 0.95);
            m.position.y = -k * 0.5;
          });
          m.visible = false;
        }
        return;
      case 'lost':
        await this.wait(500);
        return;
      case 'move': {
        const rig = hero(cue.hero);
        if (!rig || !this.board) return;
        if (cue.dash) this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), 'DASH', HERO_HEX[cue.hero]!);
        await this.walk(rig.group, this.at(cue.to), cue.dash ? 640 : 520);
        rig.home.copy(this.at(cue.to));
        return;
      }
      case 'camera-hit': {
        // R40.2: the studio camera takes the blow: it rocks, sparks, and goes dark on its last life. R49.1: the operator takes it.
        const g = this.boardCams[cue.camera];
        if (!g) return;
        void this.shake(g, 360);
        this.flashScreen(cue.left <= 0 ? '#ff2a2a55' : '#ff2a2a22');
        const top = g.position.clone().add(new THREE.Vector3(0, 2.1, 0));
        this.float(top, `${crewName(cue.camera).toUpperCase()} -${cue.dmg}`, '#ff6b6b');
        if (cue.ratings) this.float(top.clone().add(new THREE.Vector3(0, 0.45, 0)), `-${cue.ratings} ratings`, '#ffb3b3');
        this.crewHp[cue.camera] = cue.left;
        this.showCrew(g, cue.left);
        await this.wait(380);
        return;
      }
      case 'camera-lost': {
        const g = this.boardCams[cue.camera];
        if (!g) return;
        this.flashScreen(cue.last ? '#ff000088' : '#ff2a2a55');
        this.float(g.position.clone().add(new THREE.Vector3(0, 2.6, 0)), cue.last ? 'DEAD AIR' : `${crewName(cue.camera).toUpperCase()} IS DOWN: CAMERA DARK`, '#ff4d4d');
        this.crewHp[cue.camera] = 0;
        this.showCrew(g, 0);
        await this.wait(cue.last ? 700 : 450);
        return;
      }
      case 'crew-heal': {
        const g = this.boardCams[cue.camera];
        if (!g) return;
        this.crewHp[cue.camera] = Math.min(this.crewMax, (this.crewHp[cue.camera] ?? 0) + cue.amount);
        this.showCrew(g, this.crewHp[cue.camera]!);
        this.float(g.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `${crewName(cue.camera).toUpperCase()} +${cue.amount}`, '#7dff9e');
        await this.wait(300);
        return;
      }
      case 'cover-camera': {
        const rig = hero(cue.hero);
        if (!rig) return;
        await this.pulse(this.skin(rig), 0x3a8aff, 380);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `COVERS THE CAMERA -${cue.dmg}`, '#8fc0ff');
        return;
      }
      case 'caught': {
        const q = this.squads[cue.squad];
        if (!q) return;
        void this.shake(q.group, 300);
        for (const id of cue.destroyed) {
          const body = q.bodies.get(id);
          if (!body) continue;
          body.visible = false;
          void this.tween(500, (k) => ashFor(q.group, body).scale.setScalar(Math.max(0.05, k)));
        }
        this.float(q.group.position.clone().add(new THREE.Vector3(0, 1.4, 0)), cue.destroyed.length ? `CAUGHT: ${cue.destroyed.length} GONE` : 'CAUGHT', '#ff9a9a');
        await this.wait(300);
        return;
      }
      case 'push': {
        // R40.3: the shove: the monster slides a tile (its aims slide too), or slams into the scenery.
        if (!this.monster || !this.board) return;
        if (cue.to !== cue.from) {
          await this.walk(this.monster, this.at(cue.to), 260);
          this.aims = this.aims.map((a) => a.map((t) => t + (cue.to - cue.from)));
          this.paintBoard();
          this.float(this.monsterTop(), cue.pulled ? 'REELED IN!' : 'SHOVED!', cue.pulled ? '#7fe8ff' : '#ffd23a');
        } else {
          this.hitStop(80);
          await this.shake(this.monster, 300);
          this.float(this.monsterTop(), `SLAM -${cue.slam}`, '#ffd23a');
        }
        return;
      }
      case 'shoot':
      case 'overwatch': {
        // R40.3 / R40.4: a blaster bolt in the hero's colour from the chest to what it hit.
        const rig = hero(cue.hero);
        if (!rig || !this.board) return;
        act(rig.group, 'attack', 0.5);
        // R62: the ranger's own toy weapon appears in the hand for the shot.
        const drop = holdWeapon(rig.group, WEAPON_OF[cue.hero] ?? 'torch');
        window.setTimeout(drop, 900);
        const from = rig.group.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        const what = cue.kind === 'shoot' ? cue.what : 'monster';
        const to = what === 'monster' && this.monster ? this.monsterTop().add(new THREE.Vector3(0, -1, 0)) : this.at(cue.at).add(new THREE.Vector3(0, 0.9, 0));
        if (cue.kind === 'overwatch') this.float(from.clone().add(new THREE.Vector3(0, 1, 0)), 'OVERWATCH!', '#ffd23a');
        // R62: each ranger's weapon draws its own shot.
        const colour = new THREE.Color(HERO_HEX[cue.hero]!).getHex();
        const weapon = WEAPON_OF[cue.hero];
        if (weapon === 'mortar') {
          const top = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 2.6, 0));
          await this.beam(from, top, colour, 260, 0.9, 1.3);
          await this.beam(top, to, colour, 260, 1.2, 1.3);
        } else if (weapon === 'torch') {
          await this.beam(from, to, 0xff7a1a, 380, 1.1, 1.6);
        } else if (weapon === 'reel') {
          await this.beam(from, to, 0x7fe8ff, 420, 0.4, 0.35);
        } else if (weapon === 'sparkler') {
          await this.beam(from, to, 0xfff27a, 300, 1.2, 0.5);
        } else if (weapon === 'lens') {
          await this.beam(from, to, colour, 520, 0.5, 2.2);
        } else {
          await this.beam(from, to, colour, 420, 0.6, 0.7);
        }
        if (cue.dmg === 0) this.float(to.clone().add(new THREE.Vector3(0, 0.6, 0)), 'MISS', '#c8c8d0');
        else {
          if (what === 'monster' && this.monster) void this.shake(this.monster, 260, rig.group.position);
          this.float(to.clone().add(new THREE.Vector3(0, 0.6, 0)), `-${cue.dmg}`, '#ffffff');
        }
        return;
      }
      case 'splash': {
        // R62: the torch's burn-through and the sparkler's arc land on a tile.
        const at = cue.what === 'monster' && this.monster ? this.monsterTop().add(new THREE.Vector3(0, -1, 0)) : this.at(cue.at).add(new THREE.Vector3(0, 0.9, 0));
        const torch = WEAPON_OF[cue.hero] === 'torch';
        this.float(at.clone().add(new THREE.Vector3(0, 0.6, 0)), `${torch ? 'BURN' : 'ARC'} -${cue.dmg}`, torch ? '#ff9a3a' : '#fff27a');
        if (cue.what === 'monster' && this.monster) await this.shake(this.monster, 180);
        return;
      }
      case 'watch': {
        const rig = hero(cue.hero);
        if (!rig) return;
        await this.pulse(this.skin(rig), 0xffb020, 400);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), 'OVERWATCH', '#ffd27a');
        return;
      }
      case 'in-cover': {
        const rig = hero(cue.hero);
        if (rig) this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.5, 0)), 'IN COVER: HALF', '#9fd8ff');
        return;
      }
      case 'bolt': {
        // R40.5: the monster's shot flies down its line and stops at the first thing in the way.
        if (!this.monster || !this.board || cue.at < 0) return;
        await this.beam(this.monsterTop().add(new THREE.Vector3(0, -0.8, 0)), this.at(cue.at).add(new THREE.Vector3(0, 0.9, 0)), 0xb04cff, 420, 0.8, 1);
        return;
      }
      case 'squad-throw': {
        const rig = hero(cue.target);
        const q = this.squads[cue.squad];
        if (!rig || !q) return;
        const junk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: 0x8b8b93, roughness: 0.9 }));
        const from = q.group.position.clone().add(new THREE.Vector3(0, 1, 0));
        const to = rig.group.position.clone().add(new THREE.Vector3(0, 1, 0));
        this.world.add(junk);
        await this.tween(480, (k) => {
          junk.position.lerpVectors(from, to, k);
          junk.position.y += Math.sin(k * Math.PI) * 1.4;
          junk.rotation.x = k * 6;
        });
        this.world.remove(junk);
        junk.geometry.dispose();
        void this.shake(rig.group, 240, q.group.position);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `-${cue.dmg}`, '#ff6b6b');
        return;
      }
      case 'stalk': {
        if (!this.monster || !this.board) return;
        if (!this.monster.position.equals(this.at(cue.to))) await this.walk(this.monster, this.at(cue.to), 600);
        this.aims = cue.aims.map((a) => [...a]);
        this.paintBoard();
        return;
      }
      case 'miss':
        if (this.monster) {
          const rig = hero(cue.hero);
          if (rig) {
            const contact = (actTimed(rig.group, 'attack', 0.7) ?? 0.2) * 1000;
            await this.strike(rig.group, approach(rig.group.position, this.monster.position, strikeGap(1.6, this.monsterReach + 0.5)), contact, () => undefined);
          }
          this.float(this.monsterTop(), 'MISS', '#c8c8d0');
        }
        return;
      case 'flank':
        this.float(this.monsterTop().add(new THREE.Vector3(0, 0.5, 0)), cue.angle === 'back' ? 'FROM BEHIND!' : 'FROM THE SIDE', cue.angle === 'back' ? '#ffd23a' : '#e8e8f0');
        return;
      case 'team': {
        const rig = hero(cue.hero);
        if (!rig || !this.monster) return;
        const contact = (actTimed(rig.group, 'attack', 0.6) ?? 0.18) * 1000;
        await this.strike(rig.group, approach(rig.group.position, this.monster.position, strikeGap(1.0, this.monsterReach)), contact, () => {
          this.hitStop(50);
          void this.shake(this.monster!, 240, rig.group.position);
          this.float(this.monsterTop(), `TEAM -${cue.dmg}`, HERO_HEX[cue.hero]!);
        });
        return;
      }
      case 'guard': {
        const rig = hero(cue.hero);
        if (!rig) return;
        await this.pulse(this.skin(rig), 0x3a8aff, 400);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), 'GUARD', '#8fc0ff');
        return;
      }
      case 'squad-hit': {
        const rig = hero(cue.hero);
        const q = this.squads[cue.squad];
        if (!rig || !q) return;
        const contact = (actTimed(rig.group, 'attack', 0.7) ?? 0.2) * 1000;
        await this.strike(rig.group, approach(rig.group.position, q.group.position, 0.8), contact, () => {
          this.hitStop(50);
          void this.shake(q.group, 260, rig.group.position);
        });
        const body = q.bodies.get(cue.body);
        if (body) {
          body.visible = cue.fate !== 'destroyed';
          const tipped = cue.fate === 'downed' && !setDowned(body, true);
          body.rotation.z = tipped ? Math.PI / 2 : 0;
          body.position.y = tipped ? 0.2 : 0.42;
          // R8.16: a Greyling finished for the cameras crumbles to ash and a 2006 ticket stub.
          if (cue.fate === 'destroyed') void this.tween(500, (k) => ashFor(q.group, body).scale.setScalar(Math.max(0.05, k)));
        }
        const top = q.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        this.float(top, cue.fate === 'standing' ? `-${cue.dmg}` : cue.fate === 'downed' ? 'DOWN' : 'GONE', '#ffffff');
        return;
      }
      case 'squad-attack': {
        const rig = hero(cue.target);
        const q = this.squads[cue.squad];
        if (!rig || !q) return;
        const contact = (actTimed(q.group, 'attack', 0.7) ?? 0.21) * 1000;
        await this.strike(q.group, approach(q.group.position, rig.group.position, 0.8), contact, () => {
          void this.shake(rig.group, 280, q.group.position);
          void this.pulse(this.skin(rig), 0xff2222, 280);
        });
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `-${cue.dmg}`, '#ff6b6b');
        if (cue.boo) this.float(q.group.position.clone().add(new THREE.Vector3(0, 1.6, 0)), `BOO -${cue.boo}`, '#c7e36b');
        return;
      }
      case 'squad-grab': {
        // R64: the crying Greyling clings on; the hero is held next round.
        const rig = hero(cue.target);
        if (!rig) return;
        void this.shake(rig.group, 220);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.4, 0)), 'HELD!', '#9fb8ff');
        return;
      }
      case 'squad-shove': {
        // R64: the disgusted Greyling's backhand pushes the hero a tile.
        const rig = hero(cue.target);
        if (!rig || !this.board) return;
        await this.walk(rig.group, this.at(cue.to), 260);
        this.float(rig.group.position.clone().add(new THREE.Vector3(0, 2.4, 0)), 'SHOVED!', '#c7e36b');
        return;
      }
      case 'squad-move': {
        const q = this.squads[cue.squad];
        if (!q || !this.board) return;
        await this.walk(q.group, this.at(cue.to), 480);
        if (!this.grey.includes(cue.from)) this.grey.push(cue.from);
        this.paintBoard();
        return;
      }
      case 'rescue': {
        // R18.3: the bystander stands, a burst of the hero's colour, and they run for the wings.
        const g = this.trapped[cue.k];
        const rig = hero(cue.hero);
        if (!g) return;
        const hex = HERO_HEX[cue.hero]!;
        this.float(g.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 'SAVED!', hex);
        if (rig) act(rig.group, 'cheer', 0.9);
        const from = g.position.clone();
        const out = from.clone().add(new THREE.Vector3(from.x < 0 ? -4 : 4, 0, 1.5));
        await this.tween(700, (k) => {
          g.position.lerpVectors(from, out, ease(k));
          g.position.y = Math.sin(k * Math.PI * 4) * 0.05;
          g.rotation.y = Math.atan2(out.x - from.x, out.z - from.z);
          if (k >= 1) g.visible = false;
        });
        return;
      }
      case 'greyed': {
        const g = this.trapped[cue.k];
        if (!g) return;
        this.float(g.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 'GREYED', '#9aa0b0');
        greyOut(g);
        await this.wait(300);
        return;
      }
      case 'shard-hit': {
        const rig = hero(cue.hero);
        const sh = this.shards[cue.shard];
        if (!rig || !sh) return;
        const contact = (actTimed(rig.group, 'attack', 0.7) ?? 0.2) * 1000;
        await this.strike(rig.group, approach(rig.group.position, sh.position, 0.8), contact, () => {
          this.hitStop(60);
          void this.shake(sh, 260, rig.group.position);
        });
        void this.pulse(sh, 0xffffff, 300);
        this.float(sh.position.clone().add(new THREE.Vector3(0, 1.1, 0)), cue.left > 0 ? `CRACK (${cue.left})` : 'SHATTER!', '#d7b8ff');
        return;
      }
      case 'shatter': {
        // R9.2: the shard bursts, and its colour runs back over the floor from it, nearest tiles first.
        const sh = this.shards[cue.shard];
        if (!this.board) return;
        const hex = HERO_HEX[cue.colour]!;
        this.flashScreen(`${hex}55`);
        if (sh) {
          const base = sh.scale.clone();
          const mat = sh.material as THREE.MeshStandardMaterial;
          void this.tween(380, (k) => {
            sh.scale.copy(base).multiplyScalar(1 + k * 1.6);
            mat.opacity = 0.92 * (1 - k);
            if (k >= 1) sh.visible = false;
          });
        }
        this.drained = this.drained.filter((c) => c !== cue.colour);
        this.grey = this.grey.filter((t) => panelOf(t) !== cue.colour);
        this.paintBoard();
        const from = sh ? sh.position.clone().setY(0) : new THREE.Vector3();
        const lamps = cue.tiles.map((t) => ({ lamp: this.board!.lamps[t]!, d: this.at(t).setY(0).distanceTo(from) }));
        const far = Math.max(1, ...lamps.map((l) => l.d));
        await this.tween(900, (k) => {
          for (const { lamp, d } of lamps) {
            const local = Math.min(1, Math.max(0, (k * 1.4 - (d / far) * 0.8) / 0.6));
            lamp.material.opacity = LAMP_OPACITY + (LAMP_CHAIN - LAMP_OPACITY) * Math.sin(local * Math.PI);
          }
        });
        this.board.light();
        if (sh) this.float(sh.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 'CHAIN!', hex);
        if (cue.monster && this.monster) {
          void this.shake(this.monster, 260);
          this.float(this.monsterTop(), `-${cue.monster}`, hex);
        }
        return;
      }
      case 'throw': {
        // R9.3: the thrower heaves, and the ally or the squad sails over the set in a high arc.
        const rig = hero(cue.hero);
        const thrown = cue.who < 5 ? hero(cue.who)?.group : this.squads[cue.who - 5]?.group;
        if (!rig || !thrown || !this.board) return;
        act(rig.group, 'attack', 0.5);
        const from = thrown.position.clone();
        const to = this.at(cue.to);
        await this.tween(680, (k) => {
          thrown.position.lerpVectors(from, to, k);
          thrown.position.y = from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 2.4;
          thrown.rotation.x = cue.who >= 5 ? Math.sin(k * Math.PI) * 0.6 : 0;
        });
        thrown.rotation.x = 0;
        if (cue.who < 5) hero(cue.who)!.home.copy(to);
        else {
          void this.shake(thrown, 260);
          this.float(to.clone().add(new THREE.Vector3(0, 1.4, 0)), `-${THROW.squadDmg} each`, '#ffffff');
        }
        return;
      }
      case 'titan-punch': {
        if (!this.titan || !this.monster) return;
        const to = this.monster.position.clone().add(new THREE.Vector3(-3.4, 0, 0));
        if (cue.charged) this.flashScreen('#ffb34766');
        const titan = this.titan;
        const contact = (actTimed(titan, 'attack', 0.75) ?? 0.3) * 1000;
        await this.strike(titan, to, contact, () => {
          this.hitStop(cue.charged ? 120 : 80);
          void this.shake(this.monster!, 360, titan.position);
          this.float(this.monsterTop(), `-${cue.dmg}`, cue.charged ? '#ffb347' : '#ffffff');
        }, 380);
        return;
      }
      case 'titan-guard': {
        if (!this.titan || !this.building) return;
        const home = this.titan.position.clone();
        const front = this.building.position.clone().add(new THREE.Vector3(0, 0, 3));
        await this.tween(420, (k) => this.titan!.position.lerpVectors(home, front, k));
        this.titanParts.forEach((p) => void this.pulse(p, 0x88ccff, 400));
        if (cue.dmg && this.monster) this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        await this.wait(300);
        await this.tween(420, (k) => this.titan!.position.lerpVectors(front, home, k));
        return;
      }
      case 'titan-charge':
        await Promise.all(this.titanParts.map((p) => this.pulse(p, 0xffb347, 600)));
        return;
      case 'titan-finisher': {
        if (!this.titan || !this.monster || !this.sword) return;
        this.sword.visible = true;
        if (this.lamp) void this.beam(this.titan.position.clone().add(new THREE.Vector3(-1, 7, 0)), this.monsterTop(), 0xfff2c0, 900);
        this.flashScreen('#ffffffaa');
        const t = this.titan;
        act(t, 'attack', 0.7);
        await Promise.all([this.tween(700, (k) => (t.rotation.z = -Math.sin(k * Math.PI) * 0.5)), this.wait(350).then(() => this.shake(this.monster!, 500))]);
        this.float(this.monsterTop(), `-${cue.dmg}`, '#ffffff');
        this.sword.visible = false;
        return;
      }
      case 'giant-hit': {
        if (!this.monster) return;
        const target = cue.target === 'building' ? this.building : this.titan;
        if (!target) return;
        const to = target.position.clone().add(new THREE.Vector3(3, 0, cue.target === 'building' ? 2 : 0));
        const contact = (actTimed(this.monster, 'attack', 0.9) ?? 0.26) * 1000;
        await this.strike(this.monster, to, contact, () => {
          this.hitStop(80);
          void this.shake(target, 300, this.monster!.position);
        }, 380);
        const top = target.position.clone().add(new THREE.Vector3(0, cue.target === 'building' ? 7 : 8, 0));
        this.float(top, `-${cue.dmg}`, '#ff6b6b');
        if (cue.target === 'building' && cue.dmg > 0) this.crumble(Math.max(0.001, this.intact - cue.dmg / this.buildingMax));
        return;
      }
      case 'building-falls': {
        this.crumble(0);
        this.flashScreen('#d9d6cf55');
        await this.wait(1100);
        return;
      }
      case 'knock-through': {
        // Trailer shot 3: the wrecking arm throws the monster through the condemned block.
        if (!this.monster || !this.block) return;
        const m = this.monster;
        const home = m.position.clone();
        const far = this.block.group.position.clone().add(new THREE.Vector3(3.5, 0, 0));
        this.flashScreen('#f2b70566');
        await this.tween(380, (k) => {
          m.position.lerpVectors(home, far, k);
          m.rotation.z = -k * 0.9;
        });
        this.block.blast(performance.now(), 1);
        if (this.blockSign) this.blockSign.visible = false;
        this.float(far.clone().add(new THREE.Vector3(0, 6, 0)), `-${cue.dmg}`, '#f2b705');
        await this.wait(700);
        await this.tween(500, (k) => {
          m.position.lerpVectors(far, home, k);
          m.rotation.z = -(1 - k) * 0.9;
        });
        return;
      }
      case 'domes': {
        // R10: the Guardian's shoulder domes throw a shield over the building.
        if (!this.building) return;
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(3.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
        );
        dome.position.copy(this.building.position);
        dome.scale.set(1, 2.8, 1);
        this.world.add(dome);
        this.flashScreen('#9fd4ff33');
        await this.tween(700, (k) => (dome.material.opacity = Math.sin(k * Math.PI) * 0.45));
        this.world.remove(dome);
        dome.geometry.dispose();
        dome.material.dispose();
        return;
      }
      case 'brace':
        if (this.scaffold) {
          const mat = this.scaffold.material as THREE.LineBasicMaterial;
          await this.tween(400, (k) => mat.color.setHex(k < 1 ? 0xffe08a : 0xc8a050));
        }
        return;
      case 'aim':
        return;
    }
  }
}

/** Cues in playing order, with the hits of one shown aim gathered to play at once (other cues one by one). */
/** R18.3: a bystander the grey reached: drained of colour, their ring gone. */
function greyOut(g: THREE.Group): void {
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.userData.pulse) o.visible = false;
    else (o.material as THREE.MeshStandardMaterial).color.setHex(0x8a8e96);
  });
}

/** R40.2: a board camera that has lost its last life: tipped on its tripod, lens dull, tally light off. */
function camDark(g: THREE.Group, dark: boolean): void {
  g.rotation.z = dark ? 0.35 : 0;
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (!m || !('color' in m)) return;
    if (o.userData.lit === undefined) o.userData.lit = m.color.getHex();
    m.color.setHex(dark ? 0x3a3a40 : (o.userData.lit as number));
  });
}

export function playGroups(cues: readonly Cue[]): Cue[][] {
  const out: Cue[][] = [];
  for (const c of cues) {
    const last = out[out.length - 1];
    const head = last?.[0];
    const inAim = head?.kind === 'monster-hit' && head.aim !== undefined;
    if (inAim && ((c.kind === 'monster-hit' && c.aim === head.aim) || c.kind === 'suit-break' || c.kind === 'hero-down')) last!.push(c);
    else out.push([c]);
  }
  return out;
}

/** The word on the building's sign: HOSPITAL for St. Lumen's, else the name's first word. */
function signFor(name: string): string {
  if (/hospital/i.test(name)) return 'HOSPITAL';
  if (/mast/i.test(name)) return 'ON AIR';
  return (name.split(/\s+/)[0] ?? name).replace(/[^A-Za-z]/g, '').toUpperCase();
}

function textTexture(text: string, fg: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = fg;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 100);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((x: THREE.Material) => x.dispose());
    }
  });
}

/**
 * R8.16: the ash a destroyed Greyling leaves where it fell, with a 2006 ticket
 * stub on top, made once per body and kept for the rest of the fight.
 */
function ashFor(squad: THREE.Group, body: THREE.Mesh): THREE.Group {
  const kept = body.userData.ash as THREE.Group | undefined;
  if (kept) return kept;
  const ash = new THREE.Group();
  const pile = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 9), new THREE.MeshStandardMaterial({ color: 0x55555c, roughness: 1 }));
  pile.position.y = 0.08;
  const stub = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.12), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.8 }));
  stub.position.set(0.06, 0.165, 0.02);
  stub.rotation.set(0.25, 0.6, 0);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.014, 0.122), new THREE.MeshStandardMaterial({ color: 0x9b2a2a, roughness: 0.8 }));
  band.position.x = -0.09;
  stub.add(band);
  ash.add(pile, stub);
  ash.position.set(body.position.x, 0, body.position.z);
  ash.scale.setScalar(0.05);
  squad.add(ash);
  body.userData.ash = ash;
  return ash;
}

/** R14: smooth in and out. */
function ease(k: number): number {
  const x = Math.min(1, Math.max(0, k));
  return x * x * (3 - 2 * x);
}

function easeIn(k: number): number {
  const x = Math.min(1, Math.max(0, k));
  return x * x;
}

function easeOut(k: number): number {
  const x = Math.min(1, Math.max(0, k));
  return 1 - (1 - x) * (1 - x);
}

/** The smallest turn from one heading to another, in radians. */
export function shortestTurn(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** R28: a soft cloud for the film haze, bright in the middle and gone at the edges, with a little drift in it. */
/**
 * R28: the cover's haze, matched to the approved target by sampling its colours: fog that takes the far walls to
 * black, the mist's colour, soft banks of it (x, y, z, width, height, opacity), the lamps' glow into it
 * (x, y, z, size, colour), the floor's tint, how bright the seams burn and how far the monster's own colours
 * are held down (the target's Solvent stands in shadow at the edge of the light).
 */
const FILM_HAZE = {
  fog: 0x0b0a0f,
  near: 7,
  far: 24,
  mist: 0x5a4c52,
  banks: [[0, 1.2, 12, 44, 3.6, 0.42], [7.5, 1.5, 9.2, 10, 3.8, 0.4], [-6.5, 1.5, 9.4, 11, 3.8, 0.4], [7, 0.7, 5.9, 7.5, 1.6, 0.14], [-6, 0.7, 5.9, 8.5, 1.6, 0.14], [1.4, 0.6, 7.3, 8.5, 1.8, 0.22], [0, 0.3, 5.0, 15, 1.0, 0.16]],
  glows: [[5.6, 3.8, 7.8, 7, 0x24182a], [3.6, 3.6, 7.8, 6, 0x1c1e12], [-3.0, 3.4, 7.8, 8, 0x3a2826], [-5.2, 3.2, 7.8, 10, 0x38301e], [-7.5, 2.6, 7.8, 9, 0x2a2420], [-9, 4.6, 7.8, 7, 0x161c26], [-0.34, 0.36, 1.75, 1.5, 0x8a5ad0]],
  floor: [2.1, 1.95, 1.45],
  seams: 1.25,
  monster: 0.6,
  beam: [0.6, 3.5, 1.9, 0.012],
  pool: [3.2, 0.9],
  core: [0.045, 0xc8b8d0, 0.28],
  crowd: [0x15121a, 0xa8a0b8],
} as const satisfies { fog: number; near: number; far: number; mist: number; banks: readonly (readonly number[])[]; glows: readonly (readonly number[])[]; floor: readonly [number, number, number]; seams: number; monster: number; beam: readonly [number, number, number, number]; pool: readonly [number, number]; core: readonly [number, number, number]; crowd: readonly [number, number] };

function hazeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 40; i++) {
    const x = 20 + ((i * 97) % 216), y = 30 + ((i * 53) % 70), r = 30 + ((i * 31) % 40);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
  }
  const edge = g.createLinearGradient(0, 0, 256, 0);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(0.15, 'rgba(0,0,0,0)');
  edge.addColorStop(0.85, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = edge;
  g.fillRect(0, 0, 256, 128);
  const top = g.createLinearGradient(0, 0, 0, 128);
  top.addColorStop(0, 'rgba(0,0,0,1)');
  top.addColorStop(0.25, 'rgba(0,0,0,0)');
  top.addColorStop(0.8, 'rgba(0,0,0,0)');
  top.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = top;
  g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** R48: how tall a piece stands (the top of its bounds), or `fallback` before its model is in. */
function topOf(o: THREE.Object3D, fallback: number): number {
  const box = new THREE.Box3().setFromObject(o);
  return box.isEmpty() || !Number.isFinite(box.max.y) ? fallback : Math.max(1, box.max.y);
}

const AIM_RED = 0xff2a3c;

/** R48: the giant monster's aim marker, built once: a turning reticle on the ground, a faint beam up the target, a big arrow over it and an arc from the monster. */
function aimMarker(): THREE.Group {
  const g = new THREE.Group();
  const glow = (opacity: number) => new THREE.MeshBasicMaterial({ color: AIM_RED, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const reticle = new THREE.Group();
  reticle.name = 'aim-reticle';
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.65, 48), glow(0.9));
  const inner = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.36, 40), glow(0.6));
  reticle.add(ring, inner);
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.1), glow(0.9));
    const a = (i * Math.PI) / 2;
    tick.position.set(Math.sin(a) * 3.1, Math.cos(a) * 3.1, 0);
    tick.rotation.z = -a;
    reticle.add(tick);
  }
  reticle.rotation.x = -Math.PI / 2;
  reticle.position.y = 0.06;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 1, 32, 1, true), glow(0.12));
  beam.name = 'aim-beam';
  beam.material.blending = THREE.AdditiveBlending;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.5, 4), new THREE.MeshStandardMaterial({ color: AIM_RED, emissive: 0xc0101e, emissiveIntensity: 0.9 }));
  arrow.name = 'aim-arrow';
  arrow.rotation.x = Math.PI;
  const arc = new THREE.Mesh(new THREE.BufferGeometry(), glow(0.75));
  arc.name = 'aim-arc';
  g.add(reticle, beam, arrow, arc);
  g.traverse((o) => (o.renderOrder = 4));
  return g;
}

/** R48: puts the aim marker on its target (standing `top` tall) and runs the arc from the monster's head to it. */
function placeAim(g: THREE.Group, at: THREE.Vector3, top: number, from: THREE.Vector3 | null, fromTop: number): void {
  g.position.set(at.x, 0, at.z);
  const beam = g.getObjectByName('aim-beam')!;
  beam.scale.set(1, top, 1);
  beam.position.y = top / 2;
  const arrow = g.getObjectByName('aim-arrow')!;
  arrow.position.y = top + 1.4;
  arrow.userData.y = arrow.position.y;
  const arc = g.getObjectByName('aim-arc') as THREE.Mesh;
  arc.geometry.dispose();
  arc.visible = !!from;
  if (!from) {
    arc.geometry = new THREE.BufferGeometry();
    return;
  }
  const a = new THREE.Vector3(from.x - at.x, fromTop * 0.8, from.z - at.z);
  const b = new THREE.Vector3(0, top * 0.75, 0);
  const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 2.2, 0));
  arc.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 40, 0.09, 6, false);
}

/** R48: the reticle turns and breathes, the arrow bobs (held still with less motion). */
function spinAim(g: THREE.Group, t: number, still: boolean): void {
  if (still) return;
  const reticle = g.getObjectByName('aim-reticle')!;
  reticle.rotation.z = t / 1400;
  reticle.scale.setScalar(1 + Math.sin(t / 220) * 0.06);
  const arrow = g.getObjectByName('aim-arrow')!;
  arrow.position.y = (arrow.userData.y as number) + Math.sin(t / 180) * 0.25;
}
