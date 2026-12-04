import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import font from 'three/examples/fonts/helvetiker_bold.typeface.json';
import { FIGHTS, type FightDef } from '../sim/battle';
import { GIANTS } from '../sim/giant';
import { episodeRules, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { PILOT } from '../story';
import { PhaseScreen } from './phaseScreen';
import { setFilmHook } from './stage/stage';
import { act, modelCopy, type Move } from './stage/models';

/**
 * R19: the trailer's film build, behind `?film=<shot>`. One shot of the real
 * game on the real stage: the HUD hidden, the stop-motion wobble off, a
 * scripted camera on every frame and a scripted list of inputs played at set
 * times. The capture script (scripts/film-capture.mjs) steps the page's clock
 * one frame at a time, so every shot comes out frame-exact at 60 fps.
 */

type V = [number, number, number];
interface Key {
  /** Milliseconds from the start of the shot. */
  t: number;
  pos: V;
  look: V;
  fov?: number;
}
interface Shot {
  ep: EpisodeDef;
  seed?: number;
  setup?: (s: EpisodeState) => void;
  /** Inputs and when they start, in ms from the start of the shot. */
  inputs?: { t: number; input: EpisodeInput }[];
  cam: Key[];
  /** Moves every puppet on stage plays at set times (ms), to show the moves side by side. */
  acts?: { t: number; move: Move; seconds: number }[];
  title?: { at: number; pos: V; rotY?: number };
}

const tile = (t: number): V => [((t % 6) - 2.5) * 1.5, 0, (Math.floor(t / 6) - 2.5) * 1.5];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const battleEp = (fight: FightDef): EpisodeDef => ({ id: `film-${fight.id}`, phases: [{ kind: 'battle', fight: { ...fight, arrivals: {} } }], retries: 0 });
const giantEp = (id: string): EpisodeDef => ({ id: `film-${id}`, phases: [{ kind: 'giant', giant: GIANTS[id]! }], retries: 0 });

/** Places heroes (by colour index) on tiles, suited or not, and the monster on a tile facing south. */
function place(heroes: Record<number, number>, morphed: boolean, monster = 14) {
  return (s: EpisodeState) => {
    const b = s.battle!;
    for (const h of b.heroes) {
      const c = ['red', 'blue', 'yellow', 'green', 'pink'].indexOf(h.colour);
      if (heroes[c] !== undefined) h.tile = heroes[c];
      h.morphed = morphed;
    }
    b.monster.tile = monster;
    b.monster.facing = 2;
    b.monster.aims = [];
    b.meter = 100;
  };
}

const SHOTS: Record<string, Shot> = {
  /** The itch cover and banner: all five suited, facing us over Solvent's shoulder. */
  cover: {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place({ 0: 27, 1: 26, 2: 28, 3: 25, 4: 29 }, true, 13),
    cam: [{ t: 0, pos: [1.2, 1.55, -4.9], look: [0.25, 1.15, 2.25], fov: 46 }],
  },
  /** The same at the itch cover's shape (630 by 500), pulled back so all five and Solvent fit. */
  'cover-small': {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place({ 0: 27, 1: 26, 2: 28, 3: 25, 4: 29 }, true, 13),
    cam: [{ t: 0, pos: [1.0, 2.0, -6.6], look: [0.1, 1.0, 2.25], fov: 46 }],
  },
  /** A look at the whole board, to set up the others. */
  overview: {
    ep: battleEp(FIGHTS.pilot!),
    seed: 2,
    setup: place({ 0: 20, 1: 19 }, true),
    cam: [{ t: 0, pos: [0.8, 10.4, 10.6], look: [0.8, 0, 1.6], fov: 42 }],
  },
  /** R22: all five side by side, each with their own idle, then two rounds of blows, a hit and a pose. */
  moves: {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place({ 0: 27, 1: 26, 2: 28, 3: 25, 4: 29 }, true, 13),
    acts: [
      { t: 2000, move: 'attack', seconds: 0.8 },
      { t: 4000, move: 'attack', seconds: 0.8 },
      { t: 6000, move: 'hit', seconds: 1.0 },
      { t: 8000, move: 'cheer', seconds: 1.4 },
      { t: 10500, move: 'attack', seconds: 0.8 },
    ],
    cam: [{ t: 0, pos: [1.2, 1.55, -4.9], look: [0.25, 1.15, 2.25], fov: 46 }],
  },
  /** Side on: Marco and Ingrid trade blows with Solvent, to judge the moves. */
  brawl: {
    ep: battleEp(FIGHTS.pilot!),
    seed: 2,
    setup: place({ 0: 20, 1: 19 }, true, 14),
    inputs: [
      { t: 300, input: { hero: 0, act: 'strike' } },
      { t: 1800, input: { hero: 1, act: 'strike' } },
      { t: 4200, input: { hero: 0, act: 'strike' } },
      { t: 5700, input: { hero: 1, act: 'strike' } },
    ],
    cam: [{ t: 0, pos: [3.6, 1.7, 0.6], look: [-1.0, 0.9, 0.2], fov: 40 }],
  },
  /** Marco's strike on Solvent, low and close, pushing in. */
  strike: {
    ep: battleEp(FIGHTS.pilot!),
    seed: 2,
    setup: place({ 0: 20, 1: 19 }, true),
    inputs: [{ t: 300, input: { hero: 0, act: 'strike' } }],
    cam: [
      { t: 0, pos: add(tile(20), [2.6, 1.2, 3.0]), look: add(tile(17), [-1.2, 1.3, 0]), fov: 38 },
      { t: 2400, pos: add(tile(20), [1.6, 1.0, 2.0]), look: add(tile(17), [-1.4, 1.5, 0]), fov: 34 },
    ],
  },
  /** Violet Lance: Marco and Ingrid mix their colours. */
  mix: {
    ep: battleEp(FIGHTS.pilot!),
    seed: 2,
    setup: place({ 0: 20, 1: 19 }, true),
    inputs: [{ t: 200, input: { hero: 0, act: 'mix', partner: 1 } }],
    cam: [
      { t: 0, pos: add(tile(19), [-3.4, 1.6, 2.6]), look: add(tile(14), [0, 1.2, 0]), fov: 40 },
      { t: 3200, pos: add(tile(19), [-1.6, 2.6, 3.6]), look: add(tile(14), [0, 1.6, 0]), fov: 36 },
    ],
  },
  /** The finisher in the giant fight, and the title rising behind. */
  finisher: {
    ep: giantEp('series-finale'),
    seed: 3,
    inputs: [
      { t: 0, input: { titan: 'fit', loadout: 0, form: 0 } },
      { t: 3500, input: { titan: 'finisher' } },
    ],
    cam: [
      { t: 0, pos: [0, 4, 24], look: [0, 4, 0], fov: 40 },
      { t: 8000, pos: [6, 3, 18], look: [0, 5, 0], fov: 38 },
    ],
    title: { at: 6000, pos: [0, 9, -6] },
  },
};

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

function camAt(keys: Key[], t: number, cam: THREE.PerspectiveCamera): void {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]!.t) i++;
  const a = keys[i]!;
  const b = keys[Math.min(i + 1, keys.length - 1)]!;
  const u = b.t > a.t ? ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))) : 0;
  const lerp = (x: V, y: V): THREE.Vector3 => new THREE.Vector3(x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] + (y[2] - x[2]) * u);
  cam.position.copy(lerp(a.pos, b.pos));
  const fov = (a.fov ?? 40) + ((b.fov ?? 40) - (a.fov ?? 40)) * u;
  if (cam.fov !== fov) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  cam.lookAt(lerp(a.look, b.look));
}

/** The CHROMA CREW! / RERUN title as a lit, extruded object in the scene. */
function buildTitle(): THREE.Group {
  const f = new FontLoader().parse(font as unknown as Parameters<FontLoader['parse']>[0]);
  const g = new THREE.Group();
  const line = (text: string, size: number, y: number, colour: number, emissive: number) => {
    const geo = new TextGeometry(text, { font: f, size, depth: size * 0.35, curveSegments: 6, bevelEnabled: true, bevelThickness: size * 0.05, bevelSize: size * 0.035, bevelSegments: 3 });
    geo.computeBoundingBox();
    const w = geo.boundingBox!.max.x - geo.boundingBox!.min.x;
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colour, emissive, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.3 }));
    m.position.set(-w / 2, y, 0);
    g.add(m);
  };
  line('CHROMA CREW!', 1.6, 1.6, 0xffffff, 0x3a2a6a);
  line('RERUN', 2.4, -1.4, 0xffd23f, 0x6a3a00);
  return g;
}

export async function startFilm(root: HTMLElement, name: string): Promise<void> {
  const shot = SHOTS[name];
  if (!shot) throw new Error(`film: no shot ${name}`);
  const style = document.createElement('style');
  style.textContent = 'body.rr-film *{visibility:hidden!important;cursor:none!important}body.rr-film canvas.rr-canvas{visibility:visible!important}body.rr-film{background:#000}';
  document.head.appendChild(style);
  document.body.classList.add('rr-film');
  const rules = episodeRules(shot.ep);
  let state = rules.init(shot.seed ?? 1);
  shot.setup?.(state);
  const screen = new PhaseScreen(root, shot.ep, { ...PILOT, title: 'film' });
  await Promise.all(['model:hero-red', 'model:hero-blue', 'model:civ-red', 'model:laugh-track', 'clips:hero', 'clips:monster'].map((u) => modelCopy(u, 1)));
  screen.enter(state);
  const title = shot.title ? buildTitle() : null;
  let t0 = -1;
  const done = new Set<object>();
  setFilmHook({
    frame(cam, scene, t) {
      const ms = t0 < 0 ? 0 : t - t0;
      camAt(shot.cam, ms, cam);
      for (const a of shot.acts ?? []) {
        if (t0 >= 0 && ms >= a.t && !done.has(a)) {
          done.add(a);
          act(scene, a.move, a.seconds);
        }
      }
      if (title && shot.title) {
        if (!title.parent) scene.add(title);
        const u = Math.min(1, Math.max(0, (ms - shot.title.at) / 900));
        const k = 1 - (1 - u) ** 3;
        title.visible = u > 0;
        title.position.set(shot.title.pos[0], shot.title.pos[1] - 6 * (1 - k), shot.title.pos[2]);
        title.rotation.y = (shot.title.rotY ?? 0) + (1 - k) * 0.5;
      }
    },
  });
  const w = window as unknown as { __filmReady?: boolean; __filmGo?: () => void };
  await new Promise<void>((go) => {
    w.__filmGo = go;
    w.__filmReady = true;
  });
  const start = performance.now();
  t0 = start;
  for (const step of shot.inputs ?? []) {
    const wait = step.t - (performance.now() - start);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    state = rules.step(state, step.input);
    await screen.play(state);
  }
}
