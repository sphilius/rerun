import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { fetchAsset, hasAsset } from '../assets/assets';
import { audio } from '../audio';

/**
 * R7.6: Meshy models on the stage. A model is loaded once and handed out as
 * a fresh copy (its own geometry and materials, so the stage can flash and
 * dispose it freely), stood on the floor and scaled to a height. A missing or
 * broken file gives null and the stage keeps its code-drawn shape.
 */
interface Loaded {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const cache = new Map<string, Promise<Loaded | null>>();
/** R35: the uses whose file has been fetched and parsed (or has failed), so a copy of them is made at once. */
const settled = new Set<string>();

/** R28: the film build's stand-ins: a model use and the use whose file a held shot loads in its place (the cover's Solvent with his tail swept out as the target has it, too long for a board tile). */
export const FILM_MODELS: Record<string, string> = {};

function load(use: string): Promise<Loaded | null> {
  let p = cache.get(use);
  if (!p) {
    p = fetchAsset(FILM_MODELS[use] ?? use).then(async (bytes) => {
      if (!bytes) return null;
      try {
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.parseAsync(bytes, './');
        sharpen(gltf.scene);
        return { scene: gltf.scene, clips: gltf.animations };
      } catch {
        return null;
      }
    });
    cache.set(use, p);
    void p.then(() => settled.add(use));
  }
  return p;
}

/**
 * R35: whether a copy of `use` can be made without waiting on the network: its own file and the files it borrows
 * its moves from are in (or have failed, which also means nothing more is coming). A use with no file is ready.
 */
export function modelReady(use: string): boolean {
  if (!hasAsset(use)) return true;
  return settled.has(FILM_MODELS[use] ?? use) && clipsFor(use).every((u) => !hasAsset(u) || settled.has(u));
}

/**
 * R35: starts fetching and parsing models ahead of use (and the clip files they borrow moves from), so the
 * stage they appear on has them ready.
 */
export function preloadModels(uses: readonly string[]): Promise<void> {
  return Promise.all(uses.filter(hasAsset).flatMap((u) => [load(u), ...clipsFor(u).filter(hasAsset).map(load)])).then(() => undefined);
}

/** R18: textures seen at a slant stay sharp (anisotropic filtering; three.js clamps it to what the GPU allows). */
export const ANISOTROPY = 8;

export function sharpen(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const t of Object.values(m as unknown as Record<string, unknown>)) {
        if (t instanceof THREE.Texture) t.anisotropy = ANISOTROPY;
      }
    }
  });
}

/**
 * R18: where a model without moves of its own borrows them. The sharper rebuilt models come from Meshy
 * rigged but without moves; the moves are kept as small skeleton-and-clips files on the same 24 bones.
 * R22: the suits (and the mech forms) also take the relaxed idles, poses and the varied blows of `clips:pose`
 * and `clips:fight`; the street clothes and Royce take everyday idles and a plain walk from `clips:civ`
 * first, and the fight moves after it.
 */
export function clipsFor(use: string): string[] {
  const id = use.replace(/^model:/, '');
  if (/^hero-/.test(id)) return ['clips:suit-moves', 'clips:fight'];
  if (/^combo-/.test(id)) return ['clips:hero', 'clips:pose', 'clips:fight'];
  if (/^civ-/.test(id) || id === 'royce') return ['clips:civ', 'clips:hero', 'clips:fight'];
  if (id === 'laugh-track') return ['clips:monster', 'clips:stance'];
  if (id === 'extra' || /^greyling-/.test(id)) return ['clips:monster', 'clips:fight'];
  if (/^(recap|static|rerun|achrom|rustquill|spoolwick)$/.test(id)) return ['clips:monster'];
  return [];
}

/** R22: the idles a body picks from, by kind: each copy keeps one, so a line of heroes never breathes in step. */
export const SUIT_IDLES: readonly string[] = ['Combat_Idle', 'Idle', 'Long_Breathe_and_Look_Around', 'Idle_03', 'Combat_Stance'];
export const CIV_IDLES: readonly string[] = ['Idle_02', 'Stand_and_Chat', 'Happy_Sway_Standing', 'Idle_3', 'Talk_with_Left_Hand_on_Hip', 'Look_Around_Dumbfounded'];

/**
 * R23: each suit's own stance, the owner's approved pose for who they are; a suit without one keeps the R22 idles.
 * R53.5 (owner, 17 Dec): the suits stand in Meshy's Combat Stance, a breathing idle, where the R23 stances held Red's
 * arm behind his back; the R23 stances stay in `clips:stance` for Solvent and the old cover tweaks.
 */
export const STANCE_OF: Readonly<Record<string, string>> = {
  'model:hero-red': 'Combat_Stance',
  'model:hero-blue': 'Combat_Stance',
  'model:hero-green': 'Combat_Stance',
  'model:hero-pink': 'Combat_Stance',
  'model:hero-yellow': 'Combat_Stance',
  'model:laugh-track': 'Stance_Solvent',
};

/**
 * CS.6 (owner, 17 Dec): in a cutscene the cast are in a conversation, so each stands in an everyday talking idle
 * from `clips:civ` (the suits borrow it too) instead of the battle stance: picked one by one against the owner's
 * notes (no forward head, no loose wrists, each its own).
 */
export const TALK_OF: Readonly<Record<string, string>> = {
  'model:civ-red': 'Idle_3',
  'model:civ-blue': 'Talk_with_Left_Hand_on_Hip',
  'model:civ-yellow': 'Talk_Passionately',
  'model:civ-green': 'Talk_with_Hands_Open',
  'model:civ-pink': 'Idle_3',
  'model:royce': 'Talk_with_Hands_Open',
  'model:hero-red': 'Idle_3',
  'model:hero-blue': 'Talk_with_Left_Hand_on_Hip',
  'model:hero-yellow': 'Talk_Passionately',
  'model:hero-green': 'Talk_with_Hands_Open',
  'model:hero-pink': 'Stand_and_Chat',
};

/** CS.6: the idle a model takes in a cutscene, or null where it keeps its own. */
export function talkIdleOf(use: string): string | null {
  const key = use.startsWith('model:') ? use : `model:${use}`;
  return TALK_OF[key] ?? null;
}

/** R22: which idles a model takes. R23: a suit with a stance stands in it. */
export function idlesFor(use: string): readonly string[] {
  const stance = STANCE_OF[use.startsWith('model:') ? use : `model:${use}`];
  if (stance) return [stance];
  const id = use.replace(/^model:/, '');
  if (/^civ-/.test(id) || id === 'royce') return CIV_IDLES;
  if (/^(hero|combo)-/.test(id)) return SUIT_IDLES;
  return [];
}

/**
 * R22: the cast's own idles, by their place in SUIT_IDLES or CIV_IDLES (CS.4, owner 17 Dec: Marco out of the suit upright in Idle_3, so Ingrid moves to the hand on her hip): Marco ready, Ingrid composed, Dolly
 * catching her breath, Leon in his old stance, Keisha restless; out of the suit, much the same people.
 */
export const IDLE_OF: Readonly<Record<string, number>> = {
  'model:hero-red': 0,
  'model:hero-blue': 1,
  'model:hero-yellow': 2,
  'model:hero-green': 4,
  'model:hero-pink': 3,
  'model:civ-red': 3,
  'model:civ-blue': 4,
  'model:civ-yellow': 2,
  'model:civ-green': 1,
  'model:civ-pink': 5,
  'model:royce': 4,
};

/** R22: a small number from a name, so each body's idle and timing differ but stay the same from run to run. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const copies = new Map<string, number>();

/**
 * R50: the share of a model's box height that is its body, for a model that holds something taller than
 * itself. modelCopy fits the body to the height asked for, so the thing it holds does not shrink it
 * (Grove Weevil's lance stands 1.75 on a body of 1.30, Ground Knight's sword tip 1.83 on 1.75).
 */
export const BODY_SHARE: Readonly<Record<string, number>> = { 'model:mech-grove-weevil': 1.3 / 1.749, 'model:combo-ground-knight': 1.75 / 1.826 };

/** The scale that stands `use`'s body `height` tall, from the height of its whole box. */
export function fitScale(use: string, boxHeight: number, height: number): number {
  return boxHeight > 0 ? height / (boxHeight * (BODY_SHARE[use] ?? 1)) : 1;
}

/**
 * A copy of the model for `use`, standing on y = 0, centred, `height` tall; null when there is none.
 * R16: `clipsFrom` lends a model its moves from another on the same Meshy skeleton (every Meshy rig
 * names its 24 bones alike): the street clothes move like the suits, Lord Achrom like the monsters.
 */
export async function modelCopy(use: string, height: number, clipsFrom?: string, talk = false): Promise<THREE.Group | null> {
  if (!hasAsset(use)) return null;
  const src = await load(use);
  if (!src) return null;
  const talking = talk ? talkIdleOf(use) : null;
  const own = clipsFrom ? [clipsFrom] : Object.keys(movesOf(src.clips)).length ? [] : clipsFor(use);
  const lendUses = talking && !own.includes('clips:civ') && own.length ? [...own, 'clips:civ'] : own;
  const lenders = (await Promise.all(lendUses.filter((u) => hasAsset(u)).map((u) => load(u)))).filter((l): l is Loaded => !!l && l.clips.length > 0);
  const key = use.startsWith('model:') ? use : `model:${use}`;
  const fix = clipsFrom ? undefined : MODEL_TWEAKS[key];
  const clips = lenders.length ? lenders.flatMap((l) => l.clips.map((c) => {
    let b = borrowed(c, hipsHeight(src.scene) / (hipsHeight(l.scene) || 1));
    const rebase = REST_MATCHED[key];
    if (rebase) b = restMatched(b, restOf(l.scene), restOf(src.scene), rebase);
    return fix ? tweakClip(b, fix, {}) : b;
  })) : src.clips;
  const n = copies.get(use) ?? 0;
  copies.set(use, n + 1);
  const copy = cloneSkinned(src.scene);
  copy.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry = o.geometry.clone();
      o.material = Array.isArray(o.material) ? o.material.map((m: THREE.Material) => m.clone()) : (o.material as THREE.Material).clone();
    }
  });
  const rig = clips.length ? puppetOf(copy, clips, { idles: talking ? [talking] : idlesFor(use), seed: (IDLE_OF[use] ?? seedOf(use)) + n * 7, stride: STRIDE_PER_HEIGHT * height }) : null;
  copy.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(copy, true);
  const size = box.getSize(new THREE.Vector3());
  const k = fitScale(use, size.y, height);
  const centre = box.getCenter(new THREE.Vector3());
  copy.position.set(-centre.x * k, -box.min.y * k, -centre.z * k);
  copy.scale.setScalar(k);
  const g = new THREE.Group();
  g.add(copy);
  if (rig) g.userData.rig = rig;
  return g;
}

/**
 * R16: a clip made for another body of the same skeleton keeps its turns but
 * not its bone lengths: only the hips may move, so a taller or shorter body is
 * never stretched.
 */
export function borrowed(clip: THREE.AnimationClip, hipsScale = 1): THREE.AnimationClip {
  const tracks = clip.tracks
    .filter((t) => t.name.endsWith('.quaternion') || t.name === 'Hips.position')
    .map((t) => {
      if (t.name !== 'Hips.position' || hipsScale === 1) return t;
      const c = t.clone();
      c.values = c.values.map((v) => v * hipsScale);
      return c;
    });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/**
 * R64: bones whose rest turn on a model's own rig differs from the rig its moves were made on, per model. A borrowed
 * turn is the lender's rest times the move, so on these bones it is re-based onto the body's own rest (own rest times
 * inverse lender rest times the key). The rebuilt Solvent's spine, neck and head rest far off the lender's, which threw
 * his head over one shoulder in every move; his legs and tail keep the borrowed turns, which stand him well.
 */
export const REST_MATCHED: Record<string, readonly string[]> = {
  'model:laugh-track': ['Spine', 'Spine01', 'Spine02', 'neck', 'Head', 'headfront', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'],
};

/** R64: every named node's rest turn in a model (a clips file's skeleton has no skinned mesh, so its joints are plain nodes). */
export function restOf(scene: THREE.Object3D): Map<string, THREE.Quaternion> {
  const rest = new Map<string, THREE.Quaternion>();
  scene.traverse((o) => {
    if (o.name && !rest.has(o.name)) rest.set(o.name, o.quaternion.clone());
  });
  return rest;
}

/** R64: a borrowed clip's turns on `bones` re-based from the lender's rest to the body's own: own rest x inverse lender rest x key. */
export function restMatched(clip: THREE.AnimationClip, from: Map<string, THREE.Quaternion>, to: Map<string, THREE.Quaternion>, bones: readonly string[]): THREE.AnimationClip {
  const k = new THREE.Quaternion();
  const tracks = clip.tracks.map((t) => {
    const bone = t.name.slice(0, t.name.lastIndexOf('.'));
    const [a, b] = [from.get(bone), to.get(bone)];
    if (!t.name.endsWith('.quaternion') || !bones.includes(bone) || !a || !b || a.angleTo(b) < 1e-4) return t;
    const r = b.clone().multiply(a.clone().invert());
    const c = t.clone();
    for (let i = 0; i < c.values.length; i += 4) r.clone().multiply(k.fromArray(c.values, i)).normalize().toArray(c.values, i);
    return c;
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/** R16: how high the hips sit in the model's rest pose, in its own units (0 without a Hips bone). */
function hipsHeight(scene: THREE.Object3D): number {
  const hips = scene.getObjectByName('Hips');
  return hips ? Math.abs(hips.position.y) : 0;
}

/** R7.15: the moves a rigged model can make, read from its clip names. */
export type Move = 'walk' | 'idle' | 'attack' | 'hit' | 'cheer' | 'fall';

const MOVE_NAMES: Record<Move, RegExp> = {
  walk: /walk|run/i,
  idle: /stance|idle/i,
  attack: /attack|punch|slash|swing/i,
  hit: /hit|react/i,
  cheer: /taunt|cheer|victory/i,
  fall: /knock_?down|death|dying/i,
};

/**
 * R22: the clips a one-shot move takes turns with, by name, in order; a model plays those it has. The new
 * Meshy library moves (jabs, hooks, an uppercut, a kick, a combo, reactions and victory poses) mean a hero
 * no longer throws the same punch twice in a row.
 */
/**
 * R35 (jam feedback, "the red ranger moves like a limp noodle"): the board's blows are the four tight ones from
 * guard. The spinning roundhouse, the long combo and the kung-fu routine threw the limbs wide and read as floppy on
 * a small figure; a body with none of the four still falls back to the first clip that reads as a blow.
 * R53.5 (owner's picks, 17 Dec): the suits' own stance, walk, hits, falls and cheers come first (`clips:suit-moves`, free
 * Meshy presets converted onto the suits' skeleton); the board's blows stay the four from guard (the picked blows turn
 * the hips 75 to 136 degrees); the street clothes and the combined forms keep the R22 to R35 moves.
 */
export const POOLS: Readonly<Partial<Record<Move, readonly string[]>>> = {
  walk: ['Walking', 'Walk_Fight_Forward'],
  attack: ['Left_Jab_from_Guard', 'Right_Jab_from_Guard', 'Left_Hook_from_Guard', 'Right_Uppercut_from_Guard'],
  hit: ['Hit_Reaction_1', 'Face_Punch_Reaction_1', 'Hit_Reaction_to_Waist', 'Hit_Reaction', 'Face_Punch_Reaction', 'Hit_Reaction_2'],
  cheer: ['Cheer_with_Both_Hands_Up', 'Motivational_Cheer', 'Show_Both_Arm_Muscles', 'happy_jump_m', 'Punch_Pose', 'Victory_Fist_Pump', 'Relax_arms_then_strike_battle_pose', 'Victory_Cheer', 'Victory'],
  fall: ['Knock_Down', 'Shot_and_Fall_Backward'],
};

/**
 * R22: every clip a move can play, in turn order: the named pool first (`idles` for the idle), else the
 * first clip whose name fits the move, as before.
 */
export function poolsOf(clips: readonly THREE.AnimationClip[], idles: readonly string[] = []): Partial<Record<Move, THREE.AnimationClip[]>> {
  const out: Partial<Record<Move, THREE.AnimationClip[]>> = {};
  const first = movesOf(clips);
  (Object.keys(MOVE_NAMES) as Move[]).forEach((m) => {
    const names = m === 'idle' ? idles : (POOLS[m] ?? []);
    const named = names.map((n) => clips.find((c) => c.name === n)).filter((c): c is THREE.AnimationClip => !!c);
    const list = named.length ? named : first[m] ? [first[m]] : [];
    if (list.length) out[m] = list;
  });
  return out;
}

/** Which clip plays each move: by name, with a lone clip taken as the walk. */
export function movesOf(clips: readonly THREE.AnimationClip[]): Partial<Record<Move, THREE.AnimationClip>> {
  const out: Partial<Record<Move, THREE.AnimationClip>> = {};
  (Object.keys(MOVE_NAMES) as Move[]).forEach((m) => {
    const c = clips.find((x) => MOVE_NAMES[m].test(x.name));
    if (c) out[m] = c;
  });
  if (!out.walk && clips.length === 1) out.walk = clips[0];
  return out;
}

/**
 * Holds the hips over their first spot across a clip, so a move plays on the
 * spot and the stage alone decides where a puppet stands (a hit reaction
 * otherwise carries the model a metre out of its mark).
 */
/**
 * R23: hand-set turns laid over a stance, per clip and bone, in degrees about the bone's own axes (x, y, z); a
 * fourth number on `Hips` lowers or raises the hips by that many metres. Text-to-motion gets a stance's attitude,
 * these set the hands and the lean where the owner's approved pose puts them. R24, matched to the locked cover target:
 * Marco's left arm points straight at the monster with his right fist down at his side; Keisha, on Marco's stance with
 * her left arm aimed palm out (scripts/aim-clip.py), drops into a wide upright lunge with her right fist on her hip;
 * Dolly, on Ingrid's calm stance with both arms aimed into finger guns, cocks her hip; Leon plants his feet wider;
 * Solvent stands up into his hunch. R28 (owner: Red's arm and Pink's legs looked stretched): Marco's right arm hangs
 * straight down to his fist, and Keisha's lunge is narrower with her palm arm bent, so the suit's hip panels stretch less.
 * R50 (owner: on the rebuilt suits Ingrid's and Leon's crossed arms sank into their chest armour; swinging them forward
 * looked worse): their upper arms swing out to the sides instead, so Ingrid's lower hand rests on her hip and Leon's
 * hands sit on his hips, outside the body. R50.12 (owner: Leon's forearms showed behind his back; Ingrid should read
 * apart from him): Leon's forearms open so his knuckles rest on his hips from every side; Ingrid bows her head into
 * her raised palm, a face-palm. R50.10 (owner: "Give pink a new pose"): Keisha drops the cover lunge and
 * stands upright in her own stance clip, palm out, which also stops the lunge from stretching her waist.
 */
export const CLIP_TWEAKS: Record<string, Record<string, readonly number[]>> = {
  Stance_Red: { LeftArm: [-25, 0, 0], LeftHand: [40, 0, 0], RightArm: [-50, -15, 0] },
  Stance_Yellow: { Hips: [0, 0, 8], neck: [0, 0, 12] },
  Stance_Green: { RightUpLeg: [0, 0, 14], LeftUpLeg: [0, 0, -14] },
  Stance_Solvent: { Hips: [-40, 0, 0], LeftUpLeg: [40, 0, 0], RightUpLeg: [40, 0, 0] },
};

/**
 * R50: bones a stance holds still against their parent, per clip and bone, as the bone's own rotation (x, y, z, w).
 * Where a hand has to rest on the body (crossed arms, a palm over a visor), turning a generated pose by eye left it
 * sunk in or hovering, so these come from the posing kit in scripts/pose-arms, which lands each palm on a spot on the suit's own
 * surface and keeps the forearm outside the body. Held against the chest, the arms ride its breathing.
 */
export const CLIP_HOLDS: Record<string, Record<string, readonly number[]>> = {
  Stance_Blue: {
    LeftShoulder: [-0.55736, -0.34300, -0.56514, 0.50231],
    LeftArm: [0.14546, 0.58137, -0.69052, 0.40501],
    LeftForeArm: [0.31487, -0.47993, -0.55927, 0.59811],
    LeftHand: [-0.22358, -0.36950, 0.08375, 0.89804],
    RightShoulder: [-0.51463, 0.46125, 0.50532, 0.51677],
    RightArm: [-0.01652, -0.38663, 0.65190, 0.65213],
    RightForeArm: [0.41159, 0.31848, 0.76581, 0.37776],
    RightHand: [0.29266, 0.17779, -0.19224, 0.91967],
    neck: [0.03693, 0.03061, -0.10352, 0.99347],
    Head: [0.33658, -0.03595, 0.08979, 0.93668],
  },
  Stance_Green: {
    LeftShoulder: [-0.51933, -0.42210, -0.50663, 0.54355],
    LeftArm: [0.37382, 0.43015, -0.70324, 0.42506],
    LeftForeArm: [0.34735, -0.28757, -0.41171, 0.79192],
    LeftHand: [0.19657, -0.15701, -0.37700, 0.89139],
    RightShoulder: [-0.50776, 0.42875, 0.53823, 0.51833],
    RightArm: [0.00847, -0.52609, 0.71380, 0.46222],
    RightForeArm: [0.34424, 0.31007, 0.50102, 0.73098],
    RightHand: [-0.19817, 0.20651, 0.40559, 0.86809],
  },
};

/**
 * R45: turns laid over every move a model borrows, per model and bone, in the same form as CLIP_TWEAKS. A rebuilt body
 * whose head sits differently on its neck than the body the moves were made on keeps its face up through them. The
 * Greylings (each mask a model of its own; the smiling mask is the plain `model:extra`) hunch, so their heads lift.
 * R64.6 (owner, 17 Dec): Solvent's left arm hangs open at his side like the right, not under his chin.
 * Moves lent on purpose (`clipsFrom`, such as clips made on the body's own skeleton) set their own head pose and skip these.
 */
const GREYLING_LIFT: Record<string, readonly number[]> = { neck: [-35, 0, 0], Head: [-30, 0, 0] };
export const MODEL_TWEAKS: Record<string, Record<string, readonly number[]>> = {
  'model:extra': GREYLING_LIFT,
  'model:greyling-crying': GREYLING_LIFT,
  'model:greyling-angry': GREYLING_LIFT,
  'model:greyling-disgusted': GREYLING_LIFT,
  'model:greyling-scared': GREYLING_LIFT,
  'model:laugh-track': { LeftArm: [-30, 0, 40] },
};

/** R23: a clip with its CLIP_TWEAKS laid over every key. R50: its CLIP_HOLDS first. */
export function tweakClip(clip: THREE.AnimationClip, tweaks = CLIP_TWEAKS[clip.name], holds = CLIP_HOLDS[clip.name]): THREE.AnimationClip {
  if (!tweaks && !holds) return clip;
  const c = clip.clone();
  const q = new THREE.Quaternion();
  const k = new THREE.Quaternion();
  const D = Math.PI / 180;
  c.tracks.forEach((t) => {
    const [bone, prop] = [t.name.slice(0, t.name.lastIndexOf('.')), t.name.slice(t.name.lastIndexOf('.') + 1)];
    const hold = holds?.[bone];
    if (hold && prop === 'quaternion') {
      for (let i = 0; i < t.values.length; i += 4) t.values.set(hold, i);
    }
    const tw = tweaks?.[bone];
    if (!tw) return;
    const v = t.values;
    if (prop === 'quaternion') {
      q.setFromEuler(new THREE.Euler(tw[0]! * D, tw[1]! * D, tw[2]! * D, 'XYZ'));
      for (let i = 0; i < v.length; i += 4) {
        k.fromArray(v, i).multiply(q).normalize().toArray(v, i);
      }
    } else if (prop === 'position' && tw[3] !== undefined) {
      for (let i = 1; i < v.length; i += 3) v[i]! += tw[3]!;
    }
  });
  return c;
}

export function pinRoot(clip: THREE.AnimationClip): THREE.AnimationClip {
  const c = tweakClip(clip).clone();
  c.tracks.forEach((t) => {
    if (!/hips\.position$/i.test(t.name)) return;
    const v = t.values;
    for (let i = 3; i < v.length; i += 3) {
      v[i] = v[0]!;
      v[i + 2] = v[2]!;
    }
  });
  return c;
}

/** R7.15: a rigged model's moves, kept on the model's group. */
export interface Puppet {
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<Move, THREE.AnimationAction>>;
  current: Move | null;
  /** A one-shot move playing, which the walk and the idle wait for. */
  once: Move | null;
  /** Where in its clip the one-shot ends: the end of its slice. */
  until: number;
  last: THREE.Vector3 | null;
  /** R14: one-shots played so far, to take turns between a clip's slices. */
  count: number;
  /** R22: every clip each move can play, and the action playing now. */
  pool: Partial<Record<Move, THREE.AnimationAction[]>>;
  playing: THREE.AnimationAction | null;
  /** R22: this copy's own number: which idle it keeps, and where its turns start. */
  seed: number;
  /** R35: metres a second the walk covers at rate 1 for this body (0: unknown, walk at WALK_RATE). */
  stride: number;
  /** R35: down on the floor after its fall, staying there until stood up. */
  down: boolean;
  /** R35: the body's facing last step, to see it turn on the spot. */
  yaw: number | null;
}

/**
 * R14: the part of a long Meshy clip a move plays, and the moment in it that
 * lands (a fist at full reach, read from the hands' and feet's distance from
 * the hips). The hero punch clip is a 7-second routine; one slice of it at
 * near its own speed reads as a blow, where the whole clip squeezed into half
 * a second read as a twitch.
 */
export interface Slice {
  from: number;
  to: number;
  hit: number;
}

export const SLICES: Record<string, readonly Slice[]> = {
  Kung_Fu_Punch: [
    { from: 1.1, to: 2.0, hit: 1.6 },
    { from: 2.5, to: 3.35, hit: 2.93 },
    { from: 3.35, to: 4.2, hit: 3.8 },
  ],
  Attack: [{ from: 0.35, to: 1.75, hit: 1.05 }],
  Hit_Reaction: [{ from: 0, to: 1.1, hit: 0.43 }],
  Victory_Cheer: [{ from: 0, to: 1.5, hit: 0.4 }],
  Chest_Pound_Taunt: [{ from: 3.3, to: 4.6, hit: 3.93 }],
  // R22: the blow of each library move, read from the farthest reach of a hand or foot from the hips.
  Left_Jab_from_Guard: [{ from: 0, to: 1.1, hit: 0.5 }],
  Left_Hook_from_Guard: [{ from: 0, to: 0.85, hit: 0.33 }],
  Right_Jab_from_Guard: [{ from: 0, to: 1.2, hit: 0.57 }],
  Right_Uppercut_from_Guard: [{ from: 0, to: 1.0, hit: 0.63 }],
  Roundhouse_Kick: [{ from: 0.3, to: 2.2, hit: 1.4 }],
  Punch_Combo: [{ from: 0.6, to: 2.0, hit: 1.37 }],
  Hit_Reaction_2: [{ from: 0, to: 1.3, hit: 0.25 }],
  Face_Punch_Reaction: [{ from: 0, to: 1.6, hit: 0.2 }],
  Victory_Fist_Pump: [{ from: 0, to: 1.5, hit: 0.4 }],
  Punch_Pose: [{ from: 0.8, to: 3.2, hit: 2.2 }],
  Victory: [{ from: 0, to: 2.6, hit: 0.9 }],
  Relax_arms_then_strike_battle_pose: [{ from: 2.4, to: 4.0, hit: 3.73 }],
  // R53.5: the suits' own moves (Meshy presets), the blow read the same way.
  Hit_Reaction_1: [{ from: 0, to: 1.2, hit: 0.25 }],
  Hit_Reaction_to_Waist: [{ from: 0, to: 1.63, hit: 0.25 }],
  Face_Punch_Reaction_1: [{ from: 0, to: 2.2, hit: 0.3 }],
  Cheer_with_Both_Hands_Up: [{ from: 0, to: 1.87, hit: 0.67 }],
  Motivational_Cheer: [{ from: 0, to: 3.0, hit: 1.93 }],
  Show_Both_Arm_Muscles: [{ from: 0, to: 1.87, hit: 1.0 }],
  happy_jump_m: [{ from: 3.5, to: 6.5, hit: 5.02 }],
};

/** The slice a clip plays the `n`th time, or the whole clip with its middle as the blow. */
export function sliceOf(clip: THREE.AnimationClip, n: number): Slice {
  const list = SLICES[clip.name];
  return list?.length ? list[n % list.length]! : { from: 0, to: clip.duration, hit: clip.duration / 2 };
}

/** How far a one-shot may be sped up or slowed to fit the time the stage gives it. */
export const RATE_RANGE: readonly [number, number] = [0.8, 1.5];

/** Seconds two moves blend over, so a puppet never pops from one pose to the next. */
export const BLEND = 0.18;

/** R35: a blow snaps up into its guard instead of melting into it, so it reads pose to pose. */
export const ATTACK_BLEND = 0.08;

/**
 * Hands a model its moves and stands it in its stance (or its first walk pose). R22: a copy keeps one idle
 * from `idles` by its `seed`, starts it part way through and breathes at its own pace, so bodies side by
 * side never move in step.
 */
export function puppetOf(copy: THREE.Object3D, clips: readonly THREE.AnimationClip[], opts: { idles?: readonly string[]; seed?: number; stride?: number } = {}): Puppet {
  const mixer = new THREE.AnimationMixer(copy);
  const seed = opts.seed ?? 0;
  const pool: Puppet['pool'] = {};
  Object.entries(poolsOf(clips, opts.idles)).forEach(([m, list]) => {
    pool[m as Move] = list.map((clip) => {
      const a = mixer.clipAction(pinRoot(clip));
      if (m !== 'walk' && m !== 'idle') {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      return a;
    });
  });
  const actions: Puppet['actions'] = {};
  (Object.keys(pool) as Move[]).forEach((m) => {
    const list = pool[m]!;
    actions[m] = list[m === 'idle' ? seed % list.length : 0];
  });
  const p: Puppet = { mixer, actions, current: null, once: null, until: 0, last: null, count: 0, pool, playing: null, seed, stride: opts.stride ?? 0, down: false, yaw: null };
  if (actions.idle) {
    show(p, 'idle', idleRate(seed), (seed % 97) / 97 * actions.idle.getClip().duration, 0);
  } else show(p, 'walk', 1, 0, 0);
  mixer.update(0);
  return p;
}

/** R22: a copy's idle pace, a little either side of the clip's own. */
export function idleRate(seed: number): number {
  return 0.9 + ((seed >>> 3) % 5) * 0.05;
}

/** Starts a move from `from` seconds into its clip, blending out of the last one over `blend` seconds. */
function show(p: Puppet, m: Move, rate = 1, from = 0, blend = BLEND): void {
  const next = p.actions[m];
  if (!next) return;
  const prev = p.playing;
  next.reset();
  next.timeScale = rate;
  next.time = from;
  next.setEffectiveWeight(1);
  next.play();
  if (prev && prev !== next) {
    if (blend > 0) next.crossFadeFrom(prev, blend, false);
    else prev.stop();
  }
  p.current = m;
  p.playing = next;
}

/** Every puppet under `root`. */
function puppets(root: THREE.Object3D): Puppet[] {
  const out: Puppet[] = [];
  root.traverse((o) => {
    const p = o.userData.rig as Puppet | undefined;
    if (p) out.push(p);
  });
  return out;
}

/**
 * Plays a one-shot move on every puppet under `root`, squeezed into
 * `seconds` of stage time. Puppets without that move stay as they are.
 * Returns whether any puppet made it.
 */
export function act(root: THREE.Object3D, move: Move, seconds: number, named?: string): boolean {
  return actTimed(root, move, seconds, named) !== null;
}

/**
 * R14: plays one slice of a one-shot move on every puppet under `root`,
 * at near its own speed (sped up or slowed only within RATE_RANGE to come
 * near `seconds`). Returns the stage seconds until its blow lands, so the
 * stage can land the damage on it, or null when no puppet has the move.
 */
export function actTimed(root: THREE.Object3D, move: Move, seconds: number, named?: string): number | null {
  let hit: number | null = null;
  puppets(root).forEach((p) => {
    const list = p.pool[move];
    if (!list?.length || (p.down && move !== 'fall')) return;
    const turn = p.count + p.seed;
    const a = (named ? list.find((x) => x.getClip().name === named) : undefined) ?? list[turn % list.length]!;
    p.actions[move] = a;
    const s = sliceOf(a.getClip(), Math.floor(turn / list.length));
    p.count += 1;
    const rate = Math.min(RATE_RANGE[1], Math.max(RATE_RANGE[0], (s.to - s.from) / Math.max(0.05, seconds)));
    show(p, move, rate, s.from, move === 'attack' ? ATTACK_BLEND : BLEND);
    p.once = move;
    p.until = s.to;
    hit ??= (s.hit - s.from) / rate;
  });
  return hit;
}

/**
 * Steps every rigged model under `root` by `dt` seconds: a one-shot move
 * plays to its end, then the walk while it crosses the floor, else its
 * stance (or, with no stance, the walk snapped back to its first pose, the way
 * a puppet is reset between shots).
 */
export function stepWalks(root: THREE.Object3D, dt: number): void {
  const at = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  root.traverse((o) => {
    const p = o.userData.rig as Puppet | undefined;
    if (!p) return;
    o.getWorldPosition(at);
    o.getWorldQuaternion(q);
    const yaw = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
    const moved = p.last ? Math.hypot(at.x - p.last.x, at.z - p.last.z) : 0;
    const turned = p.yaw === null ? 0 : Math.abs(Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)));
    p.last = (p.last ?? new THREE.Vector3()).copy(at);
    p.yaw = yaw;
    if (p.once) {
      const a = p.actions[p.once]!;
      p.mixer.update(dt);
      if (a.time < Math.min(p.until, a.getClip().duration) - 1e-3) return;
      p.once = null;
    }
    // R35: a body on the floor stays there, held on its fall's last pose, until it is stood up.
    if (p.down) return;
    // A snap of the facing (a set-up, a cut) is not a turn: only a turn spread over frames steps round.
    const turning = dt > 0 && turned < 0.5 && turned / dt > TURN_STEP_SPEED;
    if (moved > 0.001 || turning) {
      o.getWorldScale(scale);
      const rate = walkRate(dt > 0 ? moved / dt : 0, p.stride * scale.x, turning);
      if (p.current !== 'walk') show(p, 'walk', rate);
      else p.actions.walk!.timeScale = rate;
      const walk = p.actions.walk!;
      const before = walk.time;
      p.mixer.update(dt);
      if (footfalls(before, dt * rate, walk.getClip().duration) > 0) footstep(o, bodyHeight(p, scale.x) >= HEAVY_HEIGHT);
    } else if (p.actions.idle) {
      if (p.current !== 'idle') show(p, 'idle', idleRate(p.seed));
      p.mixer.update(dt);
    } else if (p.mixer.time !== 0 || p.current !== 'walk') {
      show(p, 'walk', 1, 0, 0);
      p.mixer.setTime(0);
    }
  });
}

/**
 * Jam feedback (Teyra, 9 Dec: no footstep sounds): told once a footfall of a walking body, two to a walk cycle.
 * Plays a step on the effects bus; tests swap it with setFootstepHook.
 */
export type FootstepHook = (body: THREE.Object3D, heavy: boolean) => void;

const playStep: FootstepHook = (_body, heavy) => audio.step(heavy);
let footstep: FootstepHook = playStep;

/** Sets what a footfall does; `null` puts the sound back. */
export function setFootstepHook(hook: FootstepHook | null): void {
  footstep = hook ?? playStep;
}

/** Metres tall from which a walking body is heavy (a monster, a giant, the robot): its steps thud. People are under 2. */
export const HEAVY_HEIGHT = 2.2;

/**
 * How tall a walking body stands in the world: the height modelCopy fitted it to (kept in its stride) times the
 * scale of the wrapper and its parents. A puppet with no stride counts as a person scaled by `scale`.
 */
export function bodyHeight(p: Pick<Puppet, 'stride'>, scale: number): number {
  return (p.stride > 0 ? p.stride / STRIDE_PER_HEIGHT : 1.8) * scale;
}

/** How many footfalls a walk passes going from `time` on by `advance` seconds of a clip `duration` long: one each half cycle. */
export function footfalls(time: number, advance: number, duration: number): number {
  if (duration <= 0 || advance <= 0) return 0;
  const half = duration / 2;
  return Math.floor((time + advance) / half) - Math.floor(time / half);
}

/**
 * R35 (jam feedback: bodies glided across the board): the walk's pace for a body moving `speed` metres a second
 * whose walk covers `stride` metres a second at rate 1, so the feet keep up with the floor instead of skating;
 * a body turning on the spot takes slow steps (TURN_RATE). With no stride known, the old brisk WALK_RATE.
 */
export function walkRate(speed: number, stride: number, turning = false): number {
  if (stride <= 0) return WALK_RATE;
  const pace = speed / stride;
  if (turning && pace < TURN_RATE) return TURN_RATE;
  return Math.min(WALK_RATE_RANGE[1], Math.max(WALK_RATE_RANGE[0], pace));
}

/** R35: how fast a walk may be played to keep up with its body, slowest to fastest. */
export const WALK_RATE_RANGE: readonly [number, number] = [0.7, 2.6];

/** R35: the walk's pace while a body turns on the spot: small steps round. */
export const TURN_RATE = 0.9;

/** R35: radians a second of turning on the spot that make a body step round instead of spinning on planted feet. */
export const TURN_STEP_SPEED = 1.2;

/** R35: metres a second the shipped walk covers at rate 1, per metre of body height (the bake-off's `Walking`: 1.28 m/s on 1.8 m). */
export const STRIDE_PER_HEIGHT = 1.28 / 1.8;

/**
 * R35 (jam feedback: a downed hero or Greyling tipped over stiff as a board): puts every puppet under `root` that
 * can fall on the floor with its fall (`Knock_Down`), held there, or stands it back up into its idle. Returns
 * whether any puppet under `root` has a fall, so the stage tips over only the bodies that cannot.
 */
export function setDowned(root: THREE.Object3D, down: boolean, seconds = 1.1): boolean {
  let any = false;
  puppets(root).forEach((p) => {
    if (!p.pool.fall?.length) return;
    any = true;
    if (down === p.down) return;
    if (down) {
      p.down = false;
      actTimed(fallOnly(root, p), 'fall', seconds);
      p.down = true;
    } else {
      p.down = false;
      p.once = null;
      show(p, p.actions.idle ? 'idle' : 'walk', p.actions.idle ? idleRate(p.seed) : 1);
    }
  });
  return any;
}

/** Whether any puppet under `root` can fall. */
export function canFall(root: THREE.Object3D): boolean {
  return puppets(root).some((p) => !!p.pool.fall?.length);
}

/** A stand-in root holding only `p`, so a fall plays on one puppet. */
function fallOnly(_root: THREE.Object3D, p: Puppet): THREE.Object3D {
  const o = new THREE.Object3D();
  o.userData.rig = p;
  return o;
}

/** Walk cycles a second of moving: brisk, so a lunge reads as steps. */
export const WALK_RATE = 1.6;

/** The first mesh with a standard material, for flashes and sway. */
export function firstMesh(o: THREE.Object3D): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null {
  let found: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  o.traverse((x) => {
    if (!found && x instanceof THREE.Mesh && x.material instanceof THREE.MeshStandardMaterial) found = x as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  });
  return found;
}
