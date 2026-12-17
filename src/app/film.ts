import { holdWeapon, loadWeaponModels } from './stage/weaponProps';
import type { WeaponId } from '../sim/battle';
import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import font from 'three/examples/fonts/helvetiker_bold.typeface.json';
import { FIGHTS, type FightDef } from '../sim/battle';
import { GIANTS } from '../sim/giant';
import { episodeRules, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { PILOT } from '../story';
import { PhaseScreen } from './phaseScreen';
import { filmStage, setFilmBuild, setFilmHook } from './stage/stage';
import { act, CLIP_HOLDS, CLIP_TWEAKS, FILM_MODELS, MODEL_TWEAKS, REST_MATCHED, modelCopy, stepWalks, type Move, type Puppet } from './stage/models';
import { buildSet } from './stage/cutscene';
import { toyLook } from './stage/toyLook';
import { dressCity, halo } from './stage/dressing';
import { assetUrl } from './assets/assets';
import { setLook } from './view/shots';
import { FILM_LOOKS, makeFilmLook, type FilmLook } from './view/filmLook';
import type { Cue } from './view/model';

/**
 * R19: the trailer's film build, behind `?film=<shot>`. One shot of the real
 * game on the real stage: the HUD hidden, the stop-motion wobble off, a
 * scripted camera on every frame and scripted inputs or stage cues played at
 * set times. A shot is either the game's own board or giant fight (`ep`), or
 * a set built from the game's cutscene sets and city with the cast walking
 * scripted paths (`set`). The capture script (scripts/film-capture.mjs) steps
 * the page's clock one frame at a time, so every shot comes out frame-exact
 * at 60 fps.
 */

type V = [number, number, number];
/** Where things stand on the stage, by name (`hero:0`, `monster`, `titan`, `crew` for the heroes' middle). */
type Marks = Record<string, THREE.Vector3>;
/** A point: fixed, or worked out from the marks as they stood when the shot began (`home`) and as they stand now (`live`). */
type P = V | ((home: Marks, live: Marks) => V);
interface Key {
  /** Milliseconds from the start of the shot. */
  t: number;
  pos: P;
  look: P;
  fov?: number;
}
interface Light {
  pos: V;
  colour: number;
  intensity: number;
}
/** Someone on a built set: a model, where it is at set times (it walks between them), and the moves it plays. */
interface Actor {
  use: string;
  height: number;
  /** R53.4: the clips file it borrows its moves from, as a Greyling takes its mask's (`modelCopy`'s `clipsFrom`). */
  moves?: string;
  path: { t: number; pos: V }[];
  /** Where it faces while it stands; walking, it faces the way it goes. */
  look?: V;
  /** R32: `clip` names the one clip of the move's pool to play (else the puppet takes its next). */
  acts?: { t: number; move: Move; seconds: number; clip?: string }[];
  /** Shown only from `from` ms to `to` ms. */
  from?: number;
  to?: number;
  /** Flies: no walk cycle, the path's height is kept. */
  fly?: boolean;
  /** Held in its bind pose, no moves at all: for checking a model's mesh. */
  bind?: boolean;
  /** R32: seconds its moves run ahead of the others', so walkers side by side are not in step like copies. */
  phase?: number;
  /** R32: its side of the shot's `forge`: 'in' is drawn only below the climbing ring, 'out' only above it. */
  forged?: 'in' | 'out';
  /** R62: a ranger's toy weapon held in the right hand for the whole shot. */
  weapon?: WeaponId;
}
/** R32: a combine played as action, not a swap behind a flash: a ring of light climbs from `y0` to `y1` over `ms`, and what stands above it gives way to what stands below it, as geometry, with no fade. */
interface Forge {
  t: number;
  ms: number;
  at: V;
  y0: number;
  y1: number;
  radius: number;
  colour: number;
  light: number;
}
interface Burst {
  t: number;
  at: V;
  colour: number;
  /** A screen flash with it, as a CSS colour. */
  flash?: string;
  size?: number;
  /** R32: the glow swells to its full size over this many ms before `t` and dies quickly after it, so the burst is led into, not popped on, and never washes the frame. */
  rise?: number;
  /** R32: a real light at the burst, this bright at `t`, rising and dying with the glow: it colours the set and the cast, where a screen flash only tints the picture. */
  light?: number;
}
interface Shot {
  /** The game's own fight to stage, or a built set: a cutscene set's art key, or 'city'. */
  ep?: EpisodeDef;
  set?: string;
  seed?: number;
  setup?: (s: EpisodeState) => void;
  /** Inputs and when they start, in ms from the start of the shot. */
  inputs?: { t: number; input: EpisodeInput }[];
  /** Stage cues played directly at set times, for a beat the rules would take rounds to reach. */
  cues?: { t: number; cue: Cue }[];
  cam: Key[];
  /** Moves every puppet on stage plays at set times (ms). */
  acts?: { t: number; move: Move; seconds: number; clip?: string }[];
  actors?: Actor[];
  bursts?: Burst[];
  forge?: Forge;
  /** Background and fog for a built set. */
  sky?: number;
  fog?: [number, number];
  title?: { at: number; pos: P; rotY?: number };
  /** Extra lights on a built set. */
  lights?: Light[];
  /** R23: how each hero (by colour index) faces while the shot holds them, in radians (Math.PI looks back at the camera behind the monster). */
  face?: Record<number, number>;
  /** R23: how the monster faces while the shot holds, in radians. */
  monsterFace?: number;
  /** R23: board tiles whose set pieces the shot hides. */
  clear?: readonly number[];
  /** R24: a painted background plate (an asset use) the cast stands in front of, set and board hidden; cropped to the frame's shape. */
  plate?: string;
  /** R24: how much larger the heroes and the monster stand than on the board, for a held shot. */
  scale?: readonly [number, number];
  /** R24: hold the monster in its modelled pose. */
  monsterRest?: boolean;
  /** R32: the giant fight without the robot, for the monster alone over the city. */
  noRobot?: boolean;
  /** R28: turns (degrees) laid over the rest pose of the monster, by bone. */
  monsterPose?: Record<string, readonly [number, number, number]>;
  /** R28: `face` turns are taken from each hero looking straight down the lens, not from facing the back wall. */
  faceLens?: boolean;
  /** R28: moves the monster off its tile by this much (x, z), for a held shot framed like the target. */
  monsterShift?: readonly [number, number];
  /** R28: colours each tile's seams by the nearest hero, as the cover target draws them. */
  seamsByHero?: boolean;
  /** R28: Stage 4's plum fog drawn thick between the cast and the audience, for a held shot. */
  haze?: boolean;
  /** R28: steps heroes (by colour index) off their tile's centre by (x, z), for a held shot framed like the target. */
  nudge?: Record<number, readonly [number, number, number?]>;
  /** R28: models the shot loads in place of the game's (by use), for a pose or a sculpt only a held shot can carry. */
  models?: Record<string, string>;
  /** R28: plain set boxes a held shot adds (centre, size, colour of the sides, colour of the top), such as the road case at the cover's near left. */
  props?: readonly { at: V; size: V; side: number; top: number }[];
  /** R61: the drawn look the shot is filmed in (`?look=` overrides it). */
  look?: FilmLook;
  /** R53: the episode cards' collector-toy look: glossy vinyl on the cast and a shallow depth of field. */
  toy?: boolean;
}

/** R23: the cover's facings: everyone toward the camera, Marco a touch to his right with his left arm out at Solvent, Dolly and Keisha turned toward the monster. */
/** R23: the cover keeps one crate at the front left, as the concept does, and clears the scaffolds that hid Solvent and the crates that sat behind Keisha and Dolly. */
const COVER_CLEAR = [0, 1, 4, 12, 25, 28] as const;
/** R24: the painted Stage 4 plate (the locked target with the cast and Solvent taken out) behind cover A. */
export const COVER_PLATE = 'art:stage4-plate';
/** R24: the plate's figures stand a touch taller than the board's, Solvent most of all. */
const COVER_SCALE = [1.1, 0.82] as const;
/** R23: Solvent turned on Marco, so the cover sees the back and side of its head. */
const COVER_MONSTER_FACE = -0.1;
/** R24: a soft key from the lens side, so the cast reads as bright as the painted target's toys. */
const COVER_KEY: Light[] = [{ pos: [-1.2, 3.4, -2.6], colour: 0xfff1e4, intensity: 34 }, { pos: [3.2, 2.6, -2.2], colour: 0xe8dcff, intensity: 10 }];
/** R28: the target's turns, from each hero looking down the lens (negative turns toward the frame's left): all five square to the lens or a touch left, as the owner asked, none turned toward Solvent. */
const COVER_LENS: Record<number, number> = { 0: -0.7, 1: -0.7, 2: -0.75, 3: -0.7, 4: -0.8 };
/**
 * R28: the target's lens, recovered from the approved image by fitting a camera to where its five heroes' feet and
 * heads, the stage's back corners and the floor seams' vanishing point fall (11 px rms): a wide 60 degree lens
 * 1.7 m up, inside the board, 5.5 m from the heroes, who stand on the back row with the stage edge just behind them.
 */
const COVER_EYE: V = [1.132, 1.714, -1.726];
const COVER_AIM: V = [0.265, 1.146, 3.75];
const COVER_FOV = 60;
/** R28: the target's heroes stand 2.2 m at that lens (the board's are 2 m); Solvent 2.6 m. */
const COVER_BIG = [1.13, 0.84] as const;
/** R28: the back row, left to right as the lens sees it: Green, Pink, Red, Blue, Yellow. */
const COVER_BACK: Record<number, number> = { 0: 33, 1: 32, 2: 31, 3: 35, 4: 34 };
/** R28: Solvent's feet in the target fall either side of (-2.0, 1.15): tile 19 and this step off it. */
const COVER_SOLVENT = 19;
const COVER_SHIFT = [1.1, 0.3] as const;
/** R28: Solvent in three-quarter back view, his face in profile toward the heroes at the frame's left. */
const COVER_TURN = -0.15;
/** R28: the cover's own Solvent: the game's model with his tail swept out along the floor to the frame's left and the crystal raised on its tip, as the target draws it (in a fight that tail would lie across the next tile). */
const COVER_MODELS = { 'model:laugh-track': 'model:laugh-track-cover' };
/** R28: steps off the tile centres (x, z) that put each hero's feet where the target has them. */
const COVER_NUDGE: Record<number, readonly [number, number, number?]> = { 0: [-0.36, 0], 3: [-0.1, 0], 4: [0.14, 0, -0.07] };
const COVER_POSE = { LeftArm: [-32, 0, 0], RightArm: [-35, 0, 0] } as const;
/** R28: the dark road case at the target's near left, its lid catching the plum light. */
const COVER_PROPS = [{ at: [2.75, 0.45, -0.85] as V, size: [2.5, 0.9, 1.6] as V, side: 0x1c1a20, top: 0x3c1c3a }];
/** R28: the key and fill for that lens. */
const COVER_KEY3: Light[] = [{ pos: [1.6, 3.8, 0.4], colour: 0xfff1e4, intensity: 24 }, { pos: [-1.7, 4.3, 1.8], colour: 0xffe9c8, intensity: 22 }];
const COVER_FACE: Record<number, number> = { 0: Math.PI - 0.25, 1: Math.PI, 2: Math.PI - 0.25, 3: Math.PI + 0.12, 4: Math.PI + 0.15 };

const tile = (t: number): V => [((t % 6) - 2.5) * 1.5, 0, (Math.floor(t / 6) - 2.5) * 1.5];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const up = (a: V, y: number): V => [a[0], a[1] + y, a[2]];
const mid = (a: V, b: V, k = 0.5): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** A point `d` to the side of the line from a to b, at its middle (k along it) and `h` high; s picks the side. */
function beside(a: V, b: V, d: number, h: number, s: 1 | -1 = 1, k = 0.5): V {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const n = Math.hypot(dx, dz) || 1;
  const m = mid(a, b, k);
  return [m[0] - (dz / n) * d * s, h, m[2] + (dx / n) * d * s];
}
/** A point `d` behind a (away from b) and `side` to its right, `h` high. */
function behind(a: V, b: V, d: number, h: number, side = 0): V {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const n = Math.hypot(dx, dz) || 1;
  return [a[0] - (dx / n) * d - (dz / n) * side, h, a[2] - (dz / n) * d + (dx / n) * side];
}

/** A mark's place; names joined by + give their middle. */
function v(m: Marks, name: string): V {
  const ps = name.split('+').map((n) => m[n]).filter((p): p is THREE.Vector3 => !!p);
  if (!ps.length) return [0, 0, 0];
  const c = ps.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(ps.length);
  return [c.x, c.y, c.z];
}
/** The camera beside the line from mark a to mark b (where they stood at the start). */
const side = (a: string, b: string, d: number, h: number, s: 1 | -1 = 1, k = 0.5): P => (m) => beside(v(m, a), v(m, b), d, h, s, k);
/** The camera behind mark a, looking toward mark b (where they stood at the start). */
const back = (a: string, b: string, d: number, h: number, off = 0): P => (m) => behind(v(m, a), v(m, b), d, h, off);
/** A point on the way from mark a to mark b, k along, h high, where they stand now: the camera follows. */
const aim = (a: string, h: number, b?: string, k = 0.5): P => (_m, l) => up(b ? mid(v(l, a), v(l, b), k) : v(l, a), h);
/** The same from where they stood at the start: a steady eyeline. */
const aimHome = (a: string, h: number, b?: string, k = 0.5): P => (m) => up(b ? mid(v(m, a), v(m, b), k) : v(m, a), h);
const resolve = (p: P, home: Marks, live: Marks): V => (typeof p === 'function' ? p(home, live) : p);
const CREW = 'hero:0+hero:1+hero:2+hero:3+hero:4';
/** R32: a roll call along a line of heroes facing the lens: on each in turn the camera settles for `settle` ms, still drifting the way it travels, then crosses to the next in `travel` ms. */
const rollStops = (order: number[], travel: number, settle: number): Key[] =>
  order.flatMap((c, i) => {
    const t = i * (travel + settle);
    const at = (dx: number, when: number): Key => ({
      t: when,
      pos: (m) => add(v(m, `hero:${c}`), [dx, 1.6, -2.3]),
      look: (m) => add(v(m, `hero:${c}`), [dx, 1.6, 0]),
      fov: 30,
    });
    return [at(0.03, t), at(-0.03, t + settle)];
  });

const battleEp = (fight: FightDef): EpisodeDef => ({ id: `film-${fight.id}`, phases: [{ kind: 'battle', fight: { ...fight, arrivals: {} } }], retries: 0 });
/** R32: the same fight with only some of its heroes on the board (by colour index), for a shot one hero carries: nobody waits idle behind the action. */
const castEp = (fight: FightDef, keep: readonly number[]): EpisodeDef => battleEp({ ...fight, heroes: fight.heroes.filter((c) => keep.includes((COLOUR as readonly string[]).indexOf(c))) });
const giantEp = (id: string): EpisodeDef => ({ id: `film-${id}`, phases: [{ kind: 'giant', giant: GIANTS[id]! }], retries: 0 });

const COLOUR = ['red', 'blue', 'yellow', 'green', 'pink'] as const;
/** The cast line-up every fight shot uses: Leon, Ingrid, Marco, Dolly, Keisha left to right, the monster facing them. */
/** R23: the owner's line-up as the camera sees it over Solvent's shoulder, left to right: Green, Pink, Red, Blue, Yellow. */
const LINE: Record<number, number> = { 0: 27, 1: 26, 2: 25, 3: 29, 4: 28 };
/** R23: the cover's line-up one row nearer, with Solvent a row back, so no crate stands in front of anyone. */
const COVER_LINE: Record<number, number> = { 0: 21, 1: 20, 2: 19, 3: 23, 4: 22 };
const COVER_MONSTER = 7;
const MONSTER = 13;
/** R32: every tile of the board, for a shot that wants its set pieces out of the lens's way. */
const ALL_TILES: readonly number[] = Array.from({ length: 36 }, (_, i) => i);
const hero = (c: number): V => tile(LINE[c]!);
const mon = tile(MONSTER);

/** Places heroes (by colour index) on tiles, suited or not, and the monster on a tile facing south. */
function place(heroes: Record<number, number>, morphed: boolean, monster = MONSTER) {
  return (s: EpisodeState) => {
    const b = s.battle!;
    for (const h of b.heroes) {
      const c = (COLOUR as readonly string[]).indexOf(h.colour);
      if (heroes[c] !== undefined) h.tile = heroes[c];
      h.morphed = morphed;
    }
    b.monster.tile = monster;
    b.monster.facing = 2;
    b.monster.aims = [];
    b.meter = 100;
  };
}
/** The same placing with the standing shards broken: in a film take they stand between the lens and the cast. */
const placeBare = (heroes: Record<number, number>, morphed: boolean, monster = MONSTER) => {
  const put = place(heroes, morphed, monster);
  return (s: EpisodeState) => {
    put(s);
    for (const sh of s.battle!.shards ?? []) sh.hp = 0;
  };
};
const fitted = (s: EpisodeState) => {
  const g = s.giant!;
  g.loadout = 0;
  g.form = 0;
  g.monster.hp = Math.round(g.monster.maxHp * 0.3);
};

/** A walk from a to b between t0 and t1 (ms), standing before and after. */
const walk = (a: V, b: V, t0: number, t1: number): Actor['path'] => [
  { t: t0, pos: a },
  { t: t1, pos: b },
];
const civ = (c: number, path: Actor['path'], extra: Partial<Actor> = {}): Actor => ({ use: `model:civ-${COLOUR[c]}`, height: 1.78, path, ...extra });
const suit = (c: number, path: Actor['path'], extra: Partial<Actor> = {}): Actor => ({ use: `model:hero-${COLOUR[c]}`, height: 1.85, path, ...extra });

/** One street-clothes walk toward the camera on a set, the camera backing away in front, for the roll call. R32: no two in a row share a frame: the camera stands to the walker's right or left (`flip`), and the shot is a medium, a close (head and shoulders, long lens) or a low wide (the whole figure against the set). */
function rollCall(c: number, set: string, sky: number, lights: Light[] = [], size: 'mid' | 'close' | 'low' = 'mid', flip = false): Shot {
  const f = flip ? -1 : 1;
  const x = (p: V): V => [p[0] * f, p[1], p[2]];
  const lens = { mid: { fov: 30, eye: [1.4, 1.5], look: 1.35 }, close: { fov: 21, eye: [1.55, 1.6], look: 1.52 }, low: { fov: 37, eye: [0.45, 0.6], look: 1.1 } }[size];
  return {
    set,
    sky,
    fog: [6, 26],
    lights: lights.map((l) => ({ ...l, pos: x(l.pos) })),
    actors: [civ(c, walk(x([0.3, 0, -3.2]), x([-0.2, 0, 0.4]), 0, 3000))],
    cam: [
      { t: 0, pos: x([1.3, lens.eye[0]!, 0.4]), look: x([0.25, lens.look, -3.0]), fov: lens.fov },
      { t: 3000, pos: x([0.9, lens.eye[1]!, 2.6]), look: x([-0.15, lens.look, 0.2]), fov: lens.fov },
    ],
  };
}

/** One hero's blow, side on, wide enough to hold the hero's start and the monster, so the lunge crosses the frame and the hit is never off screen. R32: the hero is alone on the board (nobody idles behind the blow) and starts three or so metres out, on one of two tiles turn about, so every one of the five is in frame from the first frame: heroes come from the left, the monster holds the right. */
const blow = (c: number): Shot => ({
  ep: castEp(FIGHTS.full!, [c]),
  seed: 2,
  setup: place({ [c]: c % 2 ? 25 : 26 }, true),
  cues: [{ t: 80, cue: { kind: 'hero-strike', hero: c, dmg: 10 } }],
  cam: [
    { t: 0, pos: side('monster', `hero:${c}`, 4.4, 1.2, -1, 0.5), look: aimHome('monster', 1.2, `hero:${c}`, 0.45), fov: 42 },
    { t: 1200, pos: side('monster', `hero:${c}`, 3.5, 1.05, -1, 0.35), look: aimHome('monster', 1.3, `hero:${c}`, 0.3), fov: 40 },
  ],
});

const MECHS = ['mech-volt-firefly', 'mech-tide-whirligig', 'mech-kiln-mantis', 'mech-grove-weevil', 'mech-aurora-moth'];
/** R32: where the robot is forged on the city road (between two lamp posts, so none crosses it), and where each mech of MECHS docks round that spot: the two arms, the two legs, the head. */
const DOCK: V = [4, 0, -6];
const DOCKS: V[] = [[-2.3, 3.4, 0], [2.3, 3.4, 0], [-1.0, 0.1, 0.2], [1.0, 0.1, 0.2], [0, 5.9, -0.3]];
/** R32: where the title stands over the giant fight: high over the skyline, on the monster's side of the pair so the robot's head is clear of it; and where the lens rests on it. */
const TITLE_AT: P = (m) => add(mid(v(m, 'titan'), v(m, 'monster'), 1.2), [0, 18.5, -12]);
const TITLE_LOOK: P = (m) => add(mid(v(m, 'titan'), v(m, 'monster'), 1.1), [0, 18.0, -12]);
const WARM: Light = { pos: [1.5, 3, 2.5], colour: 0xffd9a8, intensity: 30 };

/** R53: an episode card: some heroes (by colour index) suited, turned by `turns` from the lens and caught mid-blow, the monster at rest turned `mf`, the set's pieces cleared, seen side on with the heroes at the left and the monster at the right, the pair framed in the right 60 % (the home banner writes over the left) and lit plain and dark so any menu palette sits on it. */
const card = (fight: FightDef, keep: readonly number[], at: Record<number, number>, monster: number, turns: Record<number, number>, mf: number, o: { d?: number; k?: number; big?: number; fov?: number; h?: number } = {}): Shot => {
  const crew = keep.map((c) => `hero:${c}`).join('+');
  return {
    ep: castEp({ ...fight, squads: undefined }, keep),
    seed: 2,
    setup: placeBare(at, true, monster),
    face: turns,
    faceLens: true,
    monsterFace: mf,
    monsterRest: true,
    clear: ALL_TILES,
    scale: [1.15, o.big ?? 1.1],
    acts: [{ t: 0, move: 'attack', seconds: 1.6 }],
    lights: [
      { pos: [-2, 4, 4], colour: 0xf4f1ea, intensity: 30 },
      { pos: [3, 3, -4], colour: 0xb8c6d8, intensity: 22 },
    ],
    cam: [{ t: 0, pos: side(crew, 'monster', o.d ?? 5.2, 0.85, 1, 0.5), look: aimHome(crew, o.h ?? 1.6, 'monster', o.k ?? 0.05), fov: o.fov ?? 42 }],
  };
};

const SHOTS: Record<string, Shot> = {
  /** The itch cover and banner: all five suited, facing us over Solvent's shoulder. */
  cover: {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place(COVER_LINE, true, COVER_MONSTER),
    face: COVER_FACE,
    monsterFace: COVER_MONSTER_FACE,
    clear: COVER_CLEAR,
    plate: COVER_PLATE,
    scale: COVER_SCALE,
    monsterRest: true,
    lights: COVER_KEY,
    cam: [{ t: 0, pos: [1.2, 1.6, -6.4], look: [0.25, 1.15, 0.75], fov: 46 }],
  },
  /** R24: the cover on the modelled Stage 4 set instead of the painted plate (the owner compares the two). */
  'cover-3d': {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place(COVER_BACK, true, COVER_SOLVENT),
    face: COVER_LENS,
    faceLens: true,
    seamsByHero: true,
    haze: true,
    monsterShift: COVER_SHIFT,
    monsterFace: COVER_TURN,
    clear: COVER_CLEAR,
    scale: COVER_BIG,
    monsterRest: true,
    lights: COVER_KEY3,
    models: COVER_MODELS,
    nudge: COVER_NUDGE,
    monsterPose: COVER_POSE,
    props: COVER_PROPS,
    cam: [{ t: 0, pos: COVER_EYE, look: COVER_AIM, fov: COVER_FOV }],
  },
  /** The same at the itch cover's shape (630 by 500): the same lens opened taller, so all five and Solvent still fit across. R28: matched to the target like cover-3d. */
  'cover-small': {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place(COVER_BACK, true, COVER_SOLVENT),
    face: COVER_LENS,
    faceLens: true,
    seamsByHero: true,
    haze: true,
    monsterShift: COVER_SHIFT,
    monsterFace: COVER_TURN,
    clear: COVER_CLEAR,
    scale: COVER_BIG,
    monsterRest: true,
    lights: COVER_KEY3,
    models: COVER_MODELS,
    nudge: COVER_NUDGE,
    monsterPose: COVER_POSE,
    props: COVER_PROPS,
    cam: [{ t: 0, pos: COVER_EYE, look: [0.265, 1.3, 3.75], fov: 76 }],
  },
  /** R53: the Pilot's episode card from the game's own models: Marco and Ingrid suited on the backlot, squaring up to Solvent. */
  'card-pilot': card(FIGHTS.pilot!, [0, 1], { 0: 13, 1: 7 }, 9, { 0: 0.6, 1: 0.5 }, 0.7, { d: 6.2, k: 0.05, big: 1.15, fov: 50, h: 2.1 }),
  /** R53: Previously On's card: Ingrid and Dolly square up to the Gargolem in the garden. */
  'card-previously-on': card(FIGHTS.recap!, [1, 2], { 1: 13, 2: 7 }, 9, { 1: 0.6, 2: 0.5 }, 0.7, { big: 1.3, k: 0.12, fov: 46, h: 1.8 }),
  /** R22: all five side by side, each with their own idle, then two rounds of blows, a hit and a pose. */
  moves: {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place(LINE, true),
    acts: [
      { t: 2000, move: 'attack', seconds: 0.8 },
      { t: 4000, move: 'attack', seconds: 0.8 },
      { t: 6000, move: 'hit', seconds: 1.0 },
      { t: 8000, move: 'cheer', seconds: 1.4 },
      { t: 10500, move: 'attack', seconds: 0.8 },
    ],
    cam: [{ t: 0, pos: [1.2, 1.55, -4.9], look: [0.25, 1.15, 2.25], fov: 46 }],
  },

  // ---------- the trailer, in order ----------

  /** 1. "Five colours! One light!": the five in their stances on Stage 4, as the cover stages them, low, pushing in past Solvent's shoulder. */
  't01-line': {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place(COVER_BACK, true, COVER_SOLVENT),
    face: COVER_LENS,
    faceLens: true,
    seamsByHero: true,
    haze: true,
    monsterShift: COVER_SHIFT,
    monsterFace: COVER_TURN,
    clear: COVER_CLEAR,
    scale: COVER_BIG,
    monsterRest: true,
    lights: COVER_KEY3,
    models: COVER_MODELS,
    nudge: COVER_NUDGE,
    monsterPose: COVER_POSE,
    acts: [{ t: 250, move: 'cheer', seconds: 1.3 }],
    cam: [
      { t: 0, pos: [1.5, 0.7, -2.8], look: [0.5, 1.2, 3.75], fov: 56 },
      { t: 2200, pos: [-0.3, 0.8, -1.9], look: [0.9, 1.55, 3.75], fov: 54 },
    ],
  },
  /** 2. "When the city's gone grey": Greylings shuffle along a grey street, the camera dollying with them. */
  't02-greylings': {
    set: 'grey-park',
    sky: 0x2b2c2f,
    fog: [5, 22],
    actors: [0, 1, 2, 3, 4, 5, 6].map((i) => ({
      use: 'model:extra',
      height: 1.7 + (i % 3) * 0.05,
      path: walk([-7 + i * 1.3 - (i % 2) * 0.4, 0, -1.4 + ((i * 3) % 5) * 0.55], [-3.2 + i * 1.3 - (i % 2) * 0.4, 0, -1.4 + ((i * 3) % 5) * 0.55], 0, 4200),
    })),
    cam: [
      { t: 0, pos: [-3.2, 1.5, 4.2], look: [-2.0, 1.1, -1], fov: 40 },
      { t: 4200, pos: [0.6, 1.4, 4.0], look: [1.6, 1.1, -1], fov: 40 },
    ],
  },
  /** 3-7. The roll call: each of the five in street clothes on their own set, walking at us. */
  't03-marco': rollCall(0, 'grey-park', 0x2b2c2f),
  't04-ingrid': rollCall(1, 'vance-office', 0x0e1a2a, [WARM], 'close', true),
  't05-dolly': rollCall(2, 'party', 0x2a1838, [], 'low'),
  't06-leon': rollCall(3, 'leon-flat', 0x2a2a22, [WARM], 'close', true),
  't07-keisha': rollCall(4, 'arcade', 0x07070c, [WARM, { pos: [-2, 2.5, 0], colour: 0xee6fb0, intensity: 25 }], 'low'),
  /** 8. "Turn it up!": Marco strides in in his jacket; a red glow swells at his chest and lights the street, and out of it he is in the suit, already moving: a guard, then his arm sweeps out into his own stance (the cover's), which the shot stays on as it pushes in. R32: no screen tint (the light is in the scene), and the lens is close enough to read the helmet. */
  't08-morph': {
    set: 'grey-park',
    sky: 0x2b2c2f,
    fog: [5, 22],
    actors: [
      civ(0, walk([-1.5, 0, -1.0], [0, 0, 0], 0, 700), { look: [0.3, 0, 4], to: 720 }),
      suit(0, [{ t: 0, pos: [0, 0, 0] }], { look: [0.3, 0, 4], from: 720, acts: [{ t: 150, move: 'cheer', seconds: 1.1, clip: 'Relax_arms_then_strike_battle_pose' }] }),
    ],
    bursts: [{ t: 720, at: [0.05, 1.25, 0.35], colour: 0xff3b3b, size: 4.2, rise: 260, light: 220 }],
    cam: [
      { t: 0, pos: [1.1, 1.35, 2.5], look: [-0.5, 1.3, -0.4], fov: 36 },
      { t: 720, pos: [0.75, 1.3, 2.3], look: [0, 1.3, 0], fov: 35 },
      { t: 2400, pos: [0.3, 1.2, 1.9], look: [0.15, 1.36, 0], fov: 33 },
    ],
  },
  /** 9. "Can you see it in the sky?": Solvent over the backlot. R32: the shot opens on its clawed hand and its head, never under it, and climbs its front to the roar, the head against the towers. */
  't09-solvent': {
    ep: battleEp(FIGHTS.pilot!),
    seed: 2,
    setup: place({ 0: 32, 1: 33 }, true, 14),
    acts: [{ t: 500, move: 'cheer', seconds: 1.4 }],
    cam: [
      { t: 0, pos: (m) => add(up(mid(v(m, 'monster'), v(m, 'hero:0+hero:1'), 0.8), 0.7), [-1.1, 0, 0]), look: aimHome('monster', 2.3), fov: 52 },
      { t: 2400, pos: (m) => add(up(mid(v(m, 'monster'), v(m, 'hero:0+hero:1'), 0.55), 1.1), [-0.5, 0, 0]), look: aimHome('monster', 2.5), fov: 44 },
    ],
  },
  /** 10. "Spectrum Five!": Marco's strike lands. R32: seen from beside the monster, low, so he comes at the lens with his front to us and the monster looms at the frame's edge; he is alone on the board, nobody idles behind him (the five blows after it are side on). */
  't10-strike': {
    ep: castEp(FIGHTS.full!, [0]),
    seed: 2,
    setup: place(LINE, true),
    cues: [{ t: 150, cue: { kind: 'hero-strike', hero: 0, dmg: 12 } }],
    cam: [
      { t: 0, pos: side('hero:0', 'monster', 3.4, 0.5, 1, 0.8), look: aimHome('hero:0', 1.2, 'monster', 0.58), fov: 44 },
      { t: 1800, pos: side('hero:0', 'monster', 2.9, 0.6, 1, 0.85), look: aimHome('hero:0', 1.35, 'monster', 0.68), fov: 42 },
    ],
  },
  /** 11. "Split the night in two": Violet Lance, Marco and Ingrid's mix, side on so the beam crosses the frame. R32: the two of them alone on the board, and the camera closes in along the beam. */
  't11-violet': {
    ep: castEp(FIGHTS.full!, [0, 1]),
    seed: 2,
    setup: place(LINE, true),
    cues: [{ t: 100, cue: { kind: 'mix', hero: 0, partner: 1, hex: '#8a3ffc', dmg: 30 } }],
    cam: [
      { t: 0, pos: side('hero:0+hero:1', 'monster', 5.2, 1.4, 1, 0.4), look: aimHome('hero:0+hero:1', 1.3, 'monster', 0.5), fov: 44 },
      { t: 1800, pos: side('hero:0+hero:1', 'monster', 3.9, 1.5, 1, 0.6), look: aimHome('hero:0+hero:1', 1.5, 'monster', 0.6), fov: 43 },
    ],
  },
  /** 12-16. "Red, Blue, Yellow, Green and Pink": each hero's blow. */
  't12-blow-red': blow(0),
  't13-blow-blue': blow(1),
  't14-blow-yellow': blow(2),
  't15-blow-green': blow(3),
  't16-blow-pink': blow(4),
  /** 16b. "Come shining through": the cover's line-up again, close. R32: the lens stops on each helmet in turn, a short travel and a longer settle, where it slid past all five too fast to read; they strike their stances, hands inside the frame. */
  't16b-shine': {
    ep: battleEp(FIGHTS.full!),
    seed: 2,
    setup: place(COVER_BACK, true, COVER_SOLVENT),
    face: COVER_LENS,
    faceLens: true,
    seamsByHero: true,
    haze: true,
    monsterShift: COVER_SHIFT,
    monsterFace: COVER_TURN,
    clear: COVER_CLEAR,
    scale: COVER_BIG,
    monsterRest: true,
    lights: COVER_KEY3,
    models: COVER_MODELS,
    nudge: COVER_NUDGE,
    monsterPose: COVER_POSE,
    acts: [{ t: 0, move: 'cheer', seconds: 1.3, clip: 'Relax_arms_then_strike_battle_pose' }],
    cam: rollStops([3, 4, 0, 1, 2], 100, 168),
  },
  /** 17. "When the monsters come for you": the monster's blow lands on Dolly, seen over her shoulder with the monster facing us. R32: she faces it alone. R37: the blow comes a second later, so the lens closes in on the stand-off first and the blow lands on "you". */
  't17-monster': {
    ep: castEp(FIGHTS.static!, [2]),
    seed: 2,
    setup: placeBare(LINE, true),
    cues: [{ t: 1150, cue: { kind: 'monster-hit', target: 2, dmg: 9 } }],
    cam: [
      { t: 0, pos: back('hero:2', 'monster', 3.6, 1.7, -2.0), look: aimHome('monster', 1.4, 'hero:2', 0.3), fov: 42 },
      { t: 2200, pos: back('hero:2', 'monster', 2.8, 1.75, -1.6), look: aimHome('monster', 1.5, 'hero:2', 0.35), fov: 40 },
    ],
  },
  /** 18. The first hole, "Tonight... they're back": the five suited walk at us as one, on Stage 4, the camera low and backing away slower than they come, so they fill the frame. R32: each a step out of time with the next, so they are five people, not one walk copied. R37: a slower walk, so it carries on into the chorus. */
  't18-line': {
    set: 'stage4-reruns',
    sky: 0x1d2230,
    fog: [6, 24],
    lights: [WARM, { pos: [-2.5, 2.2, 0.5], colour: 0x8a6cff, intensity: 22 }],
    actors: [3, 1, 0, 2, 4].map((c, i) => suit(c, walk([-2.2 + i * 1.1, 0, -4.9 - Math.abs(i - 2) * 0.3], [-2.2 + i * 1.1, 0, -1.6 - Math.abs(i - 2) * 0.3], 0, 4200), { phase: 0.3 + ((i * 3) % 5) * 0.21 })),
    cam: [
      { t: 0, pos: [0.5, 0.45, -1.3], look: [0, 1.2, -5], fov: 46 },
      { t: 4200, pos: [0.1, 0.5, 1.1], look: [0, 1.25, -1.8], fov: 46 },
    ],
  },
  /** 18b. "Hold the line": the same blow as shot 17 from the other side, low past the monster, so the cut lands on Dolly's front as she takes it and stands her ground. (R32: this was a second line-up of the five; one is enough.) */
  't18b-hold': {
    ep: castEp(FIGHTS.static!, [2]),
    seed: 2,
    setup: placeBare(LINE, true),
    cues: [{ t: 100, cue: { kind: 'monster-hit', target: 2, dmg: 9 } }],
    clear: ALL_TILES,
    cam: [
      { t: 0, pos: back('monster', 'hero:2', 1.7, 0.6, -1.3), look: aimHome('hero:2', 1.2, 'monster', 0.15), fov: 42 },
      { t: 2000, pos: back('monster', 'hero:2', 0.6, 0.8, -1.5), look: aimHome('hero:2', 1.3), fov: 38 },
    ],
  },
  /** 19. "Cross the beams": Dolly and Leon's Lime Spark. R32: the two alone, side by side, seen from beside the monster with their fronts to us, the beam flying past the lens into it. */
  't19-lime': {
    ep: castEp(FIGHTS.static!, [2, 3]),
    seed: 2,
    setup: placeBare({ 2: 26, 3: 27 }, true),
    clear: ALL_TILES,
    cues: [{ t: 100, cue: { kind: 'mix', hero: 2, partner: 3, hex: '#a6e22e', dmg: 20 } }],
    cam: [
      { t: 0, pos: side('hero:2+hero:3', 'monster', 3.7, 0.8, 1, 0.6), look: aimHome('hero:2+hero:3', 1.3, 'monster', 0.42), fov: 50 },
      { t: 1800, pos: side('hero:2+hero:3', 'monster', 3.3, 0.95, 1, 0.52), look: aimHome('hero:2+hero:3', 1.45, 'monster', 0.46), fov: 48 },
    ],
  },
  /** 20. "Make the colours true": the finale beam of all five into the monster, and the monster goes down. R32: the camera rides along the beams from the line to the monster, and the shot stays for the defeat. */
  't20-finale': {
    ep: battleEp(FIGHTS.rerun!),
    seed: 2,
    setup: placeBare(LINE, true),
    cues: [
      { t: 100, cue: { kind: 'finale', dmg: 60 } },
      { t: 1050, cue: { kind: 'won' } },
    ],
    cam: [
      { t: 0, pos: side(CREW, 'monster', 6.0, 1.5, 1, 0.25), look: aimHome(CREW, 1.2, 'monster', 0.5), fov: 46 },
      { t: 2400, pos: side(CREW, 'monster', 4.0, 1.2, 1, 0.68), look: aimHome(CREW, 1.3, 'monster', 0.6), fov: 42 },
    ],
  },
  /** 20b. The second hole, "they're gonna need a bigger robot": the giant monster over the city. R32: one action, from its first frame: it brings its arm down on the ON AIR tower and the bricks go; the robot is not built yet, so it is not in the fight. (It stood with its back to us for six seconds, the first three of them legs and a wall.) */
  't20b-giant': {
    ep: giantEp('series-finale'),
    seed: 3,
    setup: fitted,
    noRobot: true,
    cues: [{ t: 450, cue: { kind: 'giant-hit', target: 'building', dmg: 8 } }],
    cam: [
      { t: 0, pos: side('titan', 'monster', 7.2, 0.7, 1, 0.9), look: aimHome('monster', 3.4, 'titan', 0.2), fov: 50 },
      { t: 3000, pos: side('titan', 'monster', 5.4, 0.95, 1, 1.0), look: aimHome('monster', 5.0, 'titan', 0.12), fov: 46 },
    ],
  },
  /** 21. "Foam and steel, we build it big": the five mechs fly in over the city, each to its place in the robot's body, and are forged into Full Spectrum from the feet up. R32: the camera tilts down with them and backs off as the robot rises; the combine is a climbing ring of light with geometry either side of it, where it was a swap behind a white flash, and no lamp post stands in front of the robot. */
  't21-mechs': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [20, 90],
    lights: [{ pos: [7, 3, -1], colour: 0xffc890, intensity: 60 }],
    actors: [
      ...MECHS.map((m, i): Actor => {
        const a = (i / 5) * Math.PI * 2 + 0.6;
        const from: V = [DOCK[0] + Math.cos(a) * 8, 8.5 + (i % 2) * 2, DOCK[2] + 3 + Math.sin(a) * 4];
        const to = add(DOCK, DOCKS[i]!);
        return { use: `model:${m}`, height: 3.6, fly: true, path: [{ t: 0, pos: from }, { t: 800 + i * 110, pos: to }], look: [DOCK[0] + 2, 4, 8], to: 2000, forged: 'out' };
      }),
      { use: 'model:combo-a-colossus', height: 9, path: [{ t: 0, pos: DOCK }], look: [DOCK[0] + 2, 0, 8], from: 1400, acts: [{ t: 2000, move: 'cheer', seconds: 1.3, clip: 'Relax_arms_then_strike_battle_pose' }], forged: 'in' },
    ],
    forge: { t: 1400, ms: 600, at: DOCK, y0: -0.2, y1: 9.6, radius: 3.4, colour: 0xfff0c8, light: 260 },
    cam: [
      { t: 0, pos: [DOCK[0] + 2.2, 1.2, 0.5], look: [DOCK[0], 9.5, DOCK[2]], fov: 50 },
      { t: 1400, pos: [DOCK[0] + 2.7, 1.0, 3.0], look: [DOCK[0], 4.4, DOCK[2]], fov: 52 },
      { t: 3300, pos: [DOCK[0] + 3.2, 0.85, 5.6], look: [DOCK[0], 5.0, DOCK[2]], fov: 52 },
    ],
  },
  /** 22. "Full Spectrum": the robot strides down the city road and strikes. R32: one action, hips in the frame, and it walks between the lamp posts, not behind one. */
  't22-colossus': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [20, 90],
    lights: [{ pos: [7, 3, -3], colour: 0xffc890, intensity: 60 }],
    actors: [{ use: 'model:combo-a-colossus', height: 9, path: walk([DOCK[0], 0, -12.5], [DOCK[0], 0, -7.5], 0, 1700), acts: [{ t: 1700, move: 'attack', seconds: 1.0 }] }],
    cam: [
      { t: 0, pos: [DOCK[0] - 1.6, 0.8, 1.6], look: [DOCK[0], 5.4, -12.5], fov: 50 },
      { t: 3400, pos: [DOCK[0] - 2.4, 0.7, 0.0], look: [DOCK[0], 5.2, -7.5], fov: 54 },
    ],
  },
  /** 23. "Five colours, one light. Colorburst!": the finisher in the giant fight, the monster goes down, and the camera tilts up to find the title. R32: the title stands in the sky over the skyline from the shot's first frame (it rose out of nothing behind a tower), clear of the robot and the towers, lit by its own key; the robot is there from the first frame too, with no mechs and no white pulse. */
  't23-finisher': {
    ep: giantEp('series-finale'),
    seed: 3,
    setup: fitted,
    cues: [
      { t: 150, cue: { kind: 'titan-finisher', dmg: 25 } },
      { t: 1000, cue: { kind: 'won' } },
    ],
    cam: [
      { t: 0, pos: side('titan', 'monster', 13.5, 2.6, 1, 0.45), look: aimHome('titan', 4.0, 'monster', 0.5), fov: 40 },
      { t: 1500, pos: side('titan', 'monster', 12.6, 2.2, 1, 0.5), look: aimHome('titan', 4.6, 'monster', 0.55), fov: 41 },
      { t: 2000, pos: side('titan', 'monster', 12.3, 2.05, 1, 0.52), look: TITLE_LOOK, fov: 44 },
      { t: 3900, pos: side('titan', 'monster', 11.2, 1.7, 1, 0.58), look: TITLE_LOOK, fov: 43 },
    ],
    title: { at: -1000, pos: TITLE_AT },
  },
  /** 24. The button: Lord Achrom in the dark of the mast, "What's left of them." R32: he faces the lens, a magenta kicker from the scaffold's side cuts him out of the dark and a low fill sits on the mask, so the face is the brightest thing in the frame; the push in is longer and never stops. */
  't24-achrom': {
    set: 'mast',
    sky: 0x050507,
    fog: [4, 18],
    lights: [
      { pos: [0.4, 0.6, 1.4], colour: 0xb45be0, intensity: 18 },
      { pos: [-2, 4, -2.5], colour: 0xff4d4d, intensity: 25 },
      { pos: [1.9, 2.8, -2.0], colour: 0xff3fd0, intensity: 70 },
      { pos: [-0.5, 2.3, 0.7], colour: 0xe6dcff, intensity: 9 },
    ],
    actors: [{ use: 'model:achrom', height: 3.1, path: [{ t: 0, pos: [0, 0, -1] }], look: [4.3, 0, 1.5] }],
    cam: [
      { t: 0, pos: [0.7, 1.5, 5.4], look: [0, 1.9, -1], fov: 38 },
      { t: 3500, pos: [0.25, 2.15, 2.5], look: [0, 2.5, -1], fov: 32 },
    ],
  },
};

/** Every shot's name, for the capture script. */
/**
 * R61: the episode intro (OP) and outro (ED) films' own shots, generic to every episode: no plot, only the city, the
 * five, the Greylings and the robot. Filmed with `look: 'celpaint'` (the drawn toy look); the cut lists live in
 * tools/op-ed.
 */
const ED_LINE = [-2.4, -1.2, 0, 1.2, 2.4];
/** Street order left to right as the lens sees it from the front: Leon, Ingrid, Marco, Dolly, Keisha. */
const ED_ORDER = [3, 1, 0, 2, 4];
/** op-boom: when each hero's explosion goes off (ms into the shot, Red on the sung word 1 s in) and its colour, by hero index. */
const BOOM_AT = [1150, 1510, 1870, 2230, 2590];
const BOOM_COLOUR = [0xff3b3b, 0x3b7bff, 0xffd23b, 0x3bd16a, 0xff6fb5];
Object.assign(SHOTS, {
  /** OP: the instrumental after the first chorus: a glide down over the night city to meet the robot striding up the road. */
  'op-city': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [24, 110],
    look: 'celpaint',
    lights: [{ pos: [7, 3, -3], colour: 0xffc890, intensity: 60 }],
    actors: [{ use: 'model:combo-a-colossus', height: 9, path: walk([DOCK[0], 0, -16], [DOCK[0], 0, -9], 0, 3200) }],
    cam: [
      { t: 0, pos: [DOCK[0] - 5, 13, 20], look: [DOCK[0], 5, -16], fov: 46 },
      { t: 3200, pos: [DOCK[0] - 2, 7, 6], look: [DOCK[0], 6, -9], fov: 46 },
    ],
  },
  /** ED 1: the five in their suits from behind, side by side on the road, looking up the street at the city; the camera cranes up over them. */
  'ed-back': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [18, 90],
    look: 'celpaint',
    lights: [{ pos: [0, 4, -6], colour: 0xffc890, intensity: 50 }, { pos: [0, 3, 4], colour: 0xb8c4ff, intensity: 18 }],
    actors: ED_ORDER.map((c, i) => suit(c, [{ t: 0, pos: [ED_LINE[i]!, 0, 0] }], { look: [ED_LINE[i]! * 0.4, 0, -30] })),
    cam: [
      { t: 0, pos: [0.4, 1.1, 4.6], look: [0, 1.6, -6], fov: 44 },
      { t: 6000, pos: [0.2, 3.8, 6.2], look: [0, 3.2, -14], fov: 46 },
    ],
  },
  /** ED 2: the five in street clothes walk down the road toward us, out of step, the camera backing away in front of them. */
  'ed-walk': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [12, 70],
    look: 'celpaint',
    lights: [{ pos: [3, 3, 2], colour: 0xffd9a8, intensity: 40 }, { pos: [-3, 3, -6], colour: 0xb8c4ff, intensity: 20 }],
    actors: ED_ORDER.map((c, i) => civ(c, walk([ED_LINE[i]! * 0.8, 0, -9 + (i % 2) * 0.5], [ED_LINE[i]! * 0.8, 0, -1 + (i % 2) * 0.5], 0, 7000), { phase: i * 0.21 })),
    cam: [
      { t: 0, pos: [0.3, 1.5, -2.5], look: [0, 1.4, -9], fov: 38 },
      { t: 7000, pos: [0.1, 1.6, 4.5], look: [0, 1.4, -1], fov: 38 },
    ],
  },
  /** OP, last chorus (sentai reference: the roll call with a coloured explosion behind each hero): the five suited in a line on Stage 4, each striking a pose as an explosion in their colour goes off behind them on their sung name, then all five at once. One second of lead-in before Red. */
  'op-boom': {
    set: 'stage4-reruns',
    sky: 0x14121c,
    fog: [7, 26],
    look: 'celpaint',
    lights: [WARM, { pos: [0, 3, 3], colour: 0xb8c4ff, intensity: 14 }],
    actors: ED_ORDER.map((c, i) => suit(c, [{ t: 0, pos: [ED_LINE[i]! * 0.95, 0, -Math.abs(i - 2) * 0.25] }], {
      look: [ED_LINE[i]! * 0.3, 0, 6],
      acts: [{ t: BOOM_AT[c]! - 650, move: 'cheer', seconds: 1.0, clip: 'Relax_arms_then_strike_battle_pose' }],
    })),
    bursts: [
      ...ED_ORDER.map((c, i) => ({ t: BOOM_AT[c]!, at: [ED_LINE[i]! * 0.95, 1.5, -1.4 - Math.abs(i - 2) * 0.25] as V, colour: BOOM_COLOUR[c]!, size: 2.4, rise: 140, light: 90 })),
      ...ED_ORDER.map((c, i) => ({ t: 2750, at: [ED_LINE[i]! * 1.1, 2.0, -2.2] as V, colour: BOOM_COLOUR[c]!, size: 4.4, rise: 180, light: 140 })),
    ],
    cam: [
      { t: 0, pos: [0, 0.85, 5.6], look: [0, 1.35, -1], fov: 44 },
      { t: 5200, pos: [0, 1.0, 3.9], look: [0, 1.45, -1], fov: 42 },
    ],
  },
  /** ED (sentai reference: the ending dance): the five suited in a line, front on, move as one on the beat (fist pump, punch pose, cheer, then each one's battle stance), and the lens cranes slowly up. The last pose is held as a freeze frame in the cut. */
  'ed-dance': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [14, 80],
    look: 'celpaint',
    lights: [{ pos: [0, 3.5, 4], colour: 0xffd9a8, intensity: 45 }, { pos: [-3, 4, -5], colour: 0xb8c4ff, intensity: 24 }],
    actors: ED_ORDER.map((c, i) => suit(c, [{ t: 0, pos: [ED_LINE[i]!, 0, -Math.abs(i - 2) * 0.3] }], {
      look: [ED_LINE[i]! * 0.3, 0, 8],
      acts: [
        { t: 100, move: 'cheer', seconds: 1.1, clip: 'Victory_Fist_Pump' },
        { t: 1250, move: 'cheer', seconds: 1.0, clip: 'Punch_Pose' },
        { t: 2350, move: 'cheer', seconds: 1.2, clip: 'Victory_Cheer' },
        { t: 3650, move: 'cheer', seconds: 1.0, clip: 'Relax_arms_then_strike_battle_pose' },
      ],
    })),
    cam: [
      { t: 0, pos: [0, 1.2, 5.2], look: [0, 1.25, -1], fov: 42 },
      { t: 6800, pos: [0, 1.9, 5.8], look: [0, 1.15, -1], fov: 40 },
    ],
  },
  /** ED 3: Full Spectrum strides down the road toward us, the camera low and crossing in front of it. */
  'ed-robot': {
    set: 'city',
    sky: 0x0b0b12,
    fog: [20, 90],
    look: 'celpaint',
    lights: [{ pos: [7, 3, -3], colour: 0xffc890, intensity: 60 }, { pos: [-4, 6, 4], colour: 0xb8c4ff, intensity: 30 }],
    actors: [{ use: 'model:combo-a-colossus', height: 9, path: walk([DOCK[0], 0, -15], [DOCK[0], 0, -7], 0, 6200) }],
    cam: [
      { t: 0, pos: [DOCK[0] + 2.4, 0.8, -2], look: [DOCK[0], 5.4, -15], fov: 50 },
      { t: 6200, pos: [DOCK[0] - 3.5, 0.9, 1.5], look: [DOCK[0], 5.6, -7], fov: 50 },
    ],
  },
} satisfies Record<string, Shot>);

export const FILM_SHOTS: readonly string[] = Object.keys(SHOTS);

/** R32: the camera travels at an even pace between its keys, so a shot is already moving on its first frame and still moving on its last (it carries on past the last key at the same pace); the edit cuts inside the move. (Eased moves started and ended at rest, which read as a held frame either side of every cut.) */
function camAt(keys: Key[], t: number, cam: THREE.PerspectiveCamera, home: Marks, live: Marks): void {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]!.t) i++;
  const a = keys[i]!;
  const b = keys[Math.min(i + 1, keys.length - 1)]!;
  const u = b.t > a.t ? Math.max(0, (t - a.t) / (b.t - a.t)) : 0;
  const lerp = (x: V, y: V): THREE.Vector3 => new THREE.Vector3(x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] + (y[2] - x[2]) * u);
  cam.position.copy(lerp(resolve(a.pos, home, live), resolve(b.pos, home, live)));
  const fov = (a.fov ?? 40) + ((b.fov ?? 40) - (a.fov ?? 40)) * u;
  if (cam.fov !== fov) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  const target = lerp(resolve(a.look, home, live), resolve(b.look, home, live));
  cam.lookAt(target);
  cam.userData.focus = cam.position.distanceTo(target);
}

/** Where an actor is at `t`: straight lines between its path's points, at an even pace. */
function pathAt(path: Actor['path'], t: number): V {
  if (t <= path[0]!.t) return path[0]!.pos;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    if (t <= b.t) return mid(a.pos, b.pos, (t - a.t) / Math.max(1, b.t - a.t));
  }
  return path[path.length - 1]!.pos;
}

/** The SPECTRUM FIVE! / RERUN title as a lit, extruded object in the scene. */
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
  line('SPECTRUM FIVE!', 1.6, 1.6, 0xffffff, 0x3a2a6a);
  line('RERUN', 2.4, -1.4, 0xffd23f, 0x6a3a00);
  // R32: its own warm key from below and in front, the city's side, so it reads brighter than the windows under it.
  const key = new THREE.PointLight(0xffdca0, 260, 26, 1.4);
  key.position.set(-3, -5, 9);
  g.add(key);
  return g;
}

interface Built {
  root: THREE.Group;
  actors: { a: Actor; g: THREE.Group; did: Set<object> }[];
  bursts: { b: Burst; s: THREE.Sprite; l: THREE.PointLight | null; core: THREE.Sprite | null }[];
  forge: { f: Forge; below: THREE.Plane; above: THREE.Plane; ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>; lamp: THREE.PointLight } | null;
}

/** A built set with its cast, to stand in for the stage's own world. */
async function buildStage(shot: Shot): Promise<Built> {
  const root = new THREE.Group();
  if (shot.set === 'city') dressCity(root);
  else buildSet(root, setLook(shot.set!));
  const key = new THREE.SpotLight(0xffffff, 60, 30, 0.6, 0.5, 1.4);
  key.position.set(2.5, 7, 5);
  root.add(key, key.target);
  for (const l of shot.lights ?? []) {
    const p = new THREE.PointLight(l.colour, l.intensity, 14, 1.6);
    p.position.set(...l.pos);
    root.add(p);
  }
  if ((shot.actors ?? []).some((a) => a.weapon)) await loadWeaponModels();
  const actors = await Promise.all(
    (shot.actors ?? []).map(async (a) => {
      const g = (await modelCopy(a.use, a.height, a.moves)) ?? new THREE.Group();
      if (a.bind) delete g.userData.rig;
      if (a.weapon) holdWeapon(g, a.weapon);
      const holder = new THREE.Group();
      holder.add(g);
      root.add(holder);
      return { a, g: holder, did: new Set<object>() };
    }),
  );
  const bursts = (shot.bursts ?? []).map((b) => {
    const s = halo(b.at[0], b.at[1], b.at[2], b.colour, 0.01);
    s.visible = false;
    root.add(s);
    const l = b.light ? new THREE.PointLight(b.colour, 0, 16, 1.4) : null;
    const core = b.light ? halo(b.at[0], b.at[1], b.at[2], 0xffffff, 0.01) : null;
    if (l && core) {
      l.position.set(...b.at);
      core.visible = false;
      root.add(l, core);
    }
    return { b, s, l, core };
  });
  let forge: Built['forge'] = null;
  if (shot.forge) {
    const f = shot.forge;
    const below = new THREE.Plane(new THREE.Vector3(0, -1, 0), f.y0);
    const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), -f.y0);
    for (const { a, g } of actors) {
      if (!a.forged) continue;
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const own = (Array.isArray(o.material) ? o.material : [o.material]).map((m: THREE.Material) => {
          const c = m.clone();
          c.clippingPlanes = [a.forged === 'in' ? below : above];
          return c;
        });
        o.material = Array.isArray(o.material) ? own : own[0]!;
      });
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(f.radius, 0.07, 8, 48), new THREE.MeshBasicMaterial({ color: f.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(...f.at);
    ring.visible = false;
    const lamp = new THREE.PointLight(f.colour, 0, 22, 1.3);
    lamp.position.set(...f.at);
    root.add(ring, lamp);
    forge = { f, below, above, ring, lamp };
  }
  return { root, actors, bursts, forge };
}

function flash(colour: string): void {
  const el = document.createElement('div');
  el.className = 'rr-flash';
  el.style.cssText = `position:fixed;inset:0;pointer-events:none;background:${colour};animation:rr-film-flash 450ms ease-out forwards;z-index:50`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 500);
}

/** Steps a built set one frame: who shows, where each stands and faces, their moves, the bursts. */
function stepBuilt(built: Built, ms: number, dt: number, live: boolean, done: Set<object>): void {
  for (const { a, g, did } of built.actors) {
    g.visible = (a.from === undefined || ms >= a.from) && (a.to === undefined || ms < a.to);
    const p = pathAt(a.path, ms);
    const ahead = pathAt(a.path, ms + 50);
    g.position.set(p[0], a.fly ? p[1] : 0, p[2]);
    const moving = Math.hypot(ahead[0] - p[0], ahead[2] - p[2]) > 1e-4;
    if (moving && !a.fly) g.rotation.y = Math.atan2(ahead[0] - p[0], ahead[2] - p[2]);
    else if (a.look) g.rotation.y = Math.atan2(a.look[0] - p[0], a.look[2] - p[2]);
    for (const m of a.acts ?? []) {
      if (live && ms >= m.t && !did.has(m)) {
        did.add(m);
        act(g, m.move, m.seconds, m.clip);
      }
    }
  }
  stepWalks(built.root, dt);
  for (const { a, g, did } of built.actors) {
    if (!live || !a.phase || did.has(a)) continue;
    did.add(a);
    g.traverse((o) => (o.userData.rig as Puppet | undefined)?.mixer.update(a.phase!));
  }
  for (const { b, s, l, core } of built.bursts) {
    const k = (ms - b.t) / (b.rise ? 380 : 600);
    const pre = b.rise && k < 0 ? Math.max(0, 1 + (ms - b.t) / b.rise) : 0;
    s.visible = live && k < 1 && (k >= 0 || pre > 0);
    if (s.visible) {
      const size = b.size ?? 4;
      s.scale.setScalar(b.rise ? size * (k >= 0 ? 1 + 0.25 * k : pre * pre) : size * (0.3 + k));
      s.material.opacity = k >= 0 ? (b.rise ? (1 - k) ** 2 : 1 - k) : pre;
    }
    if (core) {
      core.visible = s.visible;
      core.scale.setScalar(s.scale.x * 0.5);
      core.material.opacity = s.material.opacity;
    }
    if (l) l.intensity = !live || k >= 1 ? 0 : (b.light ?? 0) * (k >= 0 ? (1 - k) ** 2 : pre ** 2);
    if (live && b.flash && ms >= b.t && !done.has(b)) {
      done.add(b);
      flash(b.flash);
    }
  }
  if (built.forge) {
    const { f, below, above, ring, lamp } = built.forge;
    const k = Math.min(1, Math.max(0, (ms - f.t) / f.ms));
    const y = f.y0 + (f.y1 - f.y0) * k;
    below.constant = y;
    above.constant = -y;
    const swell = ms < f.t ? Math.max(0, 1 + (ms - f.t) / 250) : Math.max(0, 1 - Math.max(0, ms - f.t - f.ms) / 300);
    ring.visible = live && swell > 0;
    ring.position.y = y;
    ring.scale.setScalar(0.9 + 0.1 * Math.sin(k * Math.PI));
    ring.material.opacity = 0.9 * swell;
    lamp.position.y = y + 0.4;
    lamp.intensity = live ? f.light * swell : 0;
  }
}

/** `?film=turn&model=<id>[&bind=1][&move=<move>[&clip=<name>][&secs=<n>]][&moves=<clips use>][&front=<degrees>][&tw=<clip>;<bone>:x,y,z;...]`: a turn round one model on a bare set, to check it (`front` holds the camera at that angle round the front, `tw` tries turns on a clip, on any shot). */
function turnShot(q: URLSearchParams): Shot {
  const use = `model:${q.get('model') ?? 'hero-red'}`;
  const h = Number(q.get('h') ?? 2);
  const move = q.get('move') as Move | null;
  return {
    set: 'void',
    sky: 0x9a9aa2,
    fog: [30, 60],
    lights: [WARM],
    actors: [{ use, height: h, ...(q.get('moves') ? { moves: q.get('moves')! } : {}), path: [{ t: 0, pos: [0, 0, 0] }], look: [0, 0, 5], bind: q.get('bind') === '1', ...(q.get('weapon') ? { weapon: q.get('weapon') as WeaponId } : {}), acts: move ? [{ t: 100, move, seconds: Number(q.get('secs') ?? 2), clip: q.get('clip') ?? undefined }] : [] }],
    cam: q.get('front') !== null
      ? [{ t: 0, pos: [Math.sin((Number(q.get('front')) * Math.PI) / 180) * h * 2.4, h * 0.6, Math.cos((Number(q.get('front')) * Math.PI) / 180) * h * 2.4] as V, look: [0, h * 0.5, 0] as V, fov: 40 }]
      : [0, 1, 2, 3, 4].map((i) => ({ t: i * 1000, pos: [Math.sin((i * Math.PI) / 2) * h * 2, h * 0.6, Math.cos((i * Math.PI) / 2) * h * 2] as V, look: [0, h * 0.5, 0] as V, fov: 40 })),
  };
}

export async function startFilm(root: HTMLElement, name: string): Promise<void> {
  const q = new URLSearchParams(location.search);
  q.getAll('tw').forEach((tw) => {
    const [clip, ...bones] = tw.split(';');
    CLIP_TWEAKS[clip!] = Object.fromEntries(bones.filter(Boolean).map((b) => { const [n, r] = b.split(':'); return [n!, r!.split(',').map(Number)]; }));
  });
  q.getAll('rb').forEach((rb) => {
    const [model, bones = ''] = rb.split(';');
    REST_MATCHED[`model:${model}`] = bones.split(',').filter(Boolean);
  });
  q.getAll('mt').forEach((mt) => {
    const [model, ...bones] = mt.split(';');
    MODEL_TWEAKS[`model:${model}`] = Object.fromEntries(bones.filter(Boolean).map((b) => { const [n, r] = b.split(':'); return [n!, r!.split(',').map(Number)]; }));
  });
  q.getAll('hold').forEach((h) => {
    const [clip, ...bones] = h.split(';');
    CLIP_HOLDS[clip!] = Object.fromEntries(bones.filter(Boolean).map((b) => { const [n, r] = b.split(':'); return [n!, r!.split(',').map(Number)]; }));
  });
  const shot = name === 'turn' ? turnShot(q) : SHOTS[name];
  if (shot?.models) Object.assign(FILM_MODELS, shot.models);
  const faces = q.get('face');
  if (shot && faces) shot.face = { ...shot.face, ...Object.fromEntries(faces.split(',').map((f) => f.split(':').map(Number) as [number, number])) };
  const nums = (k: string) => q.get(k)?.split(',').map(Number);
  const cam0 = nums('cam');
  if (shot && cam0) shot.cam = [{ t: 0, pos: [cam0[0]!, cam0[1]!, cam0[2]!], look: [cam0[3]!, cam0[4]!, cam0[5]!], fov: cam0[6]! }];
  const ms = nums('ms');
  if (shot && ms) shot.monsterShift = [ms[0]!, ms[1]!];
  const sc = nums('sc');
  if (shot && sc) shot.scale = [sc[0]!, sc[1]!];
  if (shot && q.get('mf')) shot.monsterFace = Number(q.get('mf'));
  const nd = q.get('nudge');
  if (shot && nd) shot.nudge = Object.fromEntries(nd.split(';').map((f) => { const [c, x, z, y] = f.split(',').map(Number); return [c!, [x!, z!, y ?? 0] as const]; }));
  if (shot && q.get('rest')) shot.monsterRest = q.get('rest') === '1';
  const hz = q.get('hz');
  const mp = q.get('mp');
  if (shot && mp) shot.monsterPose = Object.fromEntries(mp.split(';').map((f) => { const [n, r] = f.split(':'); return [n!, r!.split(',').map(Number) as [number, number, number]]; }));
  const lt = q.get('lt');
  if (shot && lt) shot.lights = lt.split(';').map((f) => { const [x, y, z, c, i] = f.split(','); return { pos: [Number(x), Number(y), Number(z)] as V, colour: Number(`0x${c}`), intensity: Number(i) }; });
  const line = nums('line');
  if (shot && line) shot.setup = place(Object.fromEntries(line.slice(0, 5).map((t, c) => [c, t])), true, line[5] ?? COVER_MONSTER);
  if (!shot) throw new Error(`film: no shot ${name}`);
  const style = document.createElement('style');
  style.textContent =
    'body.rr-film *{visibility:hidden!important;cursor:none!important}body.rr-film canvas.rr-canvas{visibility:visible!important}body.rr-film .rr-flash{visibility:visible!important}body.rr-film{background:#000}' +
    '@keyframes rr-film-flash{from{opacity:1}to{opacity:0}}';
  document.head.appendChild(style);
  document.body.classList.add('rr-film');
  const ep = shot.ep ?? battleEp(FIGHTS.full!);
  const rules = episodeRules(ep);
  let state = rules.init(shot.seed ?? 1);
  if (shot.ep) shot.setup?.(state);
  setFilmBuild();
  const screen = new PhaseScreen(root, ep, { ...PILOT, title: 'film' });
  const cast = [...COLOUR.flatMap((c) => [`model:hero-${c}`, `model:civ-${c}`]), 'model:laugh-track', 'model:recap', 'model:static', 'model:rerun', 'model:extra', 'model:combo-a-colossus'];
  await Promise.all(cast.map((u) => modelCopy(u, 1)));
  screen.enter(state);
  const built = shot.set ? await buildStage(shot) : null;
  const title = shot.title ? buildTitle() : null;
  const plateUrl = shot.plate ? assetUrl(shot.plate) : undefined;
  const plate = plateUrl ? await new THREE.TextureLoader().loadAsync(plateUrl).catch(() => null) : null;
  if (plate) plate.colorSpace = THREE.SRGBColorSpace;
  let t0 = -1;
  let last = -1;
  let home: Marks | null = null;
  let keyed = false;
  let propped = false;
  const done = new Set<object>();
  const lookName = (q.get('look') ?? shot.look) as FilmLook | undefined;
  let drawLook: ((scene: THREE.Scene, cam: THREE.Camera) => void) | null = null;
  const toy = shot.toy || q.get('toy') === '1' ? toyLook(filmStage!.renderer, Number(q.get('ap') ?? 0.0025)) : null;
  setFilmHook({
    draw: lookName && FILM_LOOKS.includes(lookName)
      ? (renderer, scene, cam) => {
          drawLook ??= makeFilmLook(lookName, renderer);
          drawLook(scene, cam);
        }
      : undefined,
    frame(cam, scene, t) {
      const live = t0 >= 0;
      const ms = live ? t - t0 : 0;
      if (built && !built.root.parent) {
        scene.children.forEach((c) => {
          if (c instanceof THREE.Group) c.visible = false;
        });
        scene.add(built.root);
        if (shot.sky !== undefined) scene.background = new THREE.Color(shot.sky);
        if (shot.fog) scene.fog = new THREE.Fog(shot.sky ?? 0x000000, shot.fog[0], shot.fog[1]);
      }
      filmStage?.filmSoft();
      if (shot.nudge && filmStage) for (const [c, d] of Object.entries(shot.nudge)) filmStage.filmNudge(Number(c), d[0], d[1], d[2] ?? 0);
      if (shot.face && filmStage) {
        const marks = filmStage.filmMarks();
        const p0 = shot.cam[0]!.pos;
        const eye = typeof p0 === 'function' ? [cam.position.x, cam.position.y, cam.position.z] : p0;
        for (const [c, yaw] of Object.entries(shot.face)) {
          const at = marks[`hero:${c}`];
          filmStage.filmFace(Number(c), shot.faceLens && at ? Math.atan2(eye[0]! - at.x, eye[2]! - at.z) + yaw : yaw);
        }
      }
      if (shot.noRobot && filmStage) filmStage.filmHideTitan();
      if (shot.monsterFace !== undefined && filmStage) filmStage.filmFaceMonster(shot.monsterFace);
      if (shot.clear && filmStage) filmStage.filmClearTiles(shot.clear);
      if (shot.scale && filmStage) filmStage.filmScale(shot.scale[0], shot.scale[1]);
      if (shot.monsterRest && filmStage) filmStage.filmRestMonster(shot.monsterPose);
      if (shot.monsterShift && filmStage) filmStage.filmShiftMonster(shot.monsterShift[0], shot.monsterShift[1]);
      if (shot.seamsByHero && filmStage) filmStage.filmSeamsByHero();
      if (shot.haze && filmStage) filmStage.filmHaze(hz ? (JSON.parse(hz) as Record<string, unknown>) : undefined);
      if (shot.props && !propped) {
        propped = true;
        for (const p of shot.props) {
          const mats = [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: i === 2 ? p.top : p.side, roughness: 0.8 }));
          const box = new THREE.Mesh(new THREE.BoxGeometry(...p.size), mats);
          box.position.set(...p.at);
          scene.add(box);
        }
      }
      if (!built && shot.lights && !keyed) {
        keyed = true;
        for (const l of shot.lights) {
          const p = new THREE.PointLight(l.colour, l.intensity, 14, 1.6);
          p.position.set(...l.pos);
          scene.add(p);
        }
      }
      if (plate && filmStage) {
        filmStage.filmPlate();
        scene.fog = null;
        const img = plate.image as { width: number; height: number };
        const k = cam.aspect / (img.width / img.height);
        plate.repeat.set(Math.min(1, k), Math.min(1, 1 / k));
        plate.offset.set((1 - plate.repeat.x) / 2, (1 - plate.repeat.y) / 2);
        scene.background = plate;
      }
      const now: Marks = filmStage?.filmMarks() ?? {};
      if (!live || !home) home = now;
      camAt(shot.cam, ms, cam, home, now);
      for (const a of shot.acts ?? []) {
        if (live && ms >= a.t && !done.has(a)) {
          done.add(a);
          act(scene, a.move, a.seconds, a.clip);
        }
      }
      if (built) stepBuilt(built, ms, last < 0 ? 0 : Math.min(0.05, (t - last) / 1000), live, done);
      if (live && filmStage) {
        for (const c of shot.cues ?? []) {
          if (ms >= c.t && !done.has(c)) {
            done.add(c);
            void filmStage.play([c.cue]);
          }
        }
      }
      if (title && shot.title) {
        if (!title.parent) scene.add(title);
        const u = Math.min(1, Math.max(0, (ms - shot.title.at) / 900));
        const k = 1 - (1 - u) ** 3;
        title.visible = u > 0;
        const at = resolve(shot.title.pos, home, now);
        title.position.set(at[0], at[1] - 6 * (1 - k), at[2]);
        title.rotation.y = (shot.title.rotY ?? 0) + (1 - k) * 0.5;
      }
      last = t;
      toy?.dress(scene);
    },
    ...(toy ? { render: (r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) => toy.render(r, scene, cam, (cam.userData.focus as number | undefined) ?? 5) } : {}),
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
