import type { Line, Scene, SpeakerId } from '../../story/types';

/**
 * R17.2: how a story scene is staged, as plain data the cutscene stage draws:
 * which set it plays on, who stands on it and where, whether the crew is in
 * street clothes or suits, and the camera shot for every line. Pure, so the
 * staging is tested without a renderer, and the same shots can drive the
 * trailer's scripted cameras.
 */

/** The kind of set a scene's `art` key is built as. */
export type SetKind =
  | 'studio'
  | 'bleachers'
  | 'park'
  | 'flat'
  | 'office'
  | 'party'
  | 'lobby'
  | 'carpark'
  | 'storage'
  | 'monster'
  | 'city'
  | 'mast'
  | 'garage'
  | 'arcade'
  | 'tram'
  | 'lineup'
  | 'void';

export interface SetLook {
  kind: SetKind;
  /** The floor, the back wall and the key light, as hex numbers. */
  floor: number;
  wall: number;
  light: number;
  /** The crew wears suits here (the scene is mid-fight or after the call). */
  suited: boolean;
}

const look = (kind: SetKind, floor: number, wall: number, light: number, suited = false): SetLook => ({ kind, floor, wall, light, suited });

/** Every `art` key a scene uses, as a set. Unknown keys get the bare stage. */
export const SET_LOOKS: Record<string, SetLook> = {
  studio: look('studio', 0x2a2724, 0x1d2230, 0xffd9a8),
  'monitor-cracks': look('studio', 0x1a1c26, 0x18204a, 0x6f86ff),
  bleachers: look('bleachers', 0x2a2d36, 0x141519, 0xd8dce8),
  'grey-park': look('park', 0x5b5e62, 0x2b2c2f, 0xc8ccd4),
  previously: look('park', 0x4a4f5a, 0x23262e, 0xc8ccd4),
  'leon-flat': look('flat', 0x3a3428, 0x2a2a22, 0xffcf8a),
  evidence: look('flat', 0x3e3a2a, 0x2a2a22, 0xfff1c8),
  'laugh-track': look('monster', 0x2a1a33, 0x120b18, 0xb45be0, true),
  grow: look('city', 0x1d1a24, 0x0b0b12, 0xb45be0, true),
  'titan-prop': look('storage', 0x3a3326, 0x241f18, 0xf3b3b3),
  'craft-table': look('studio', 0x2a2420, 0x4a3a2a, 0xffc88a),
  'vance-office': look('office', 0x141b26, 0x0e1a2a, 0x9cc4ff),
  deposition: look('office', 0x1c2430, 0x26303e, 0xdfe8f5),
  party: look('party', 0x3a2350, 0x2a1838, 0xf4c430),
  recap: look('monster', 0x3a3f48, 0x151820, 0x9aa6b8, true),
  'titan-fist': look('carpark', 0x3a3a3e, 0x1c1c22, 0xffe2a8, true),
  static: look('lobby', 0x2a2d34, 0x20232a, 0xdfe2ea),
  'tower-window': look('city', 0x1a2030, 0x0b0b12, 0xffd27a),
  'stage4-reruns': look('studio', 0x241f2e, 0x1d2230, 0xb45be0, true),
  rerun: look('monster', 0x2a2620, 0x0b0b12, 0xd8c8a0, true),
  mast: look('mast', 0x15151f, 0x0b0b12, 0xff4d4d, true),
  'garage-five': look('garage', 0x3a3326, 0x241f18, 0xee6fb0),
  'dark-city': look('city', 0x0d0d12, 0x000000, 0x5a5a7a),
  renewal: look('city', 0x15151f, 0x0b0b12, 0xffffff, true),
  arcade: look('arcade', 0x1a1424, 0x07070c, 0xb45be0),
  tram: look('tram', 0x2a2f38, 0x14171c, 0xc8d4e8),
  'next-time': look('lineup', 0x1a1a22, 0x0b0b12, 0xffffff, true),
};

export const setLook = (art: string): SetLook => SET_LOOKS[art] ?? look('void', 0x1a1a22, 0x0b0b12, 0xffffff);

/** The heroes' speaker ids, by colour index (as in CAST). */
export const HERO_SPEAKERS: readonly SpeakerId[] = ['dex', 'priya', 'sunny', 'theo', 'bea'];

/**
 * Who never stands on the set: the narration, the voice over the PA, and (R35) the episode's guest, who has no
 * model of their own and read as a capsule with a smiley face; their lines are heard over the shot of whoever
 * they speak to.
 */
const OFFSTAGE: ReadonlySet<SpeakerId> = new Set(['caption', 'announcer', 'director', 'guest']);

/** The monster each episode's `monster` speaker is, as a model id. */
export const EPISODE_MONSTER: Record<string, string> = {
  pilot: 'laugh-track',
  'previously-on': 'recap',
  cliffhanger: 'static',
  'terms-and-conditions': 'rustquill',
  'finale-part-one': 'rerun',
  'the-notes': 'static',
  'master-tape': 'spoolwick',
  'series-finale': 'achrom',
};

/** A figure on the set: who, and where they stand (x across, z toward the camera), facing (radians about y). */
export interface Mark {
  who: SpeakerId;
  x: number;
  z: number;
  face: number;
  /** Large figures (a monster, Lord Achrom) stand back and tower. */
  big: boolean;
}

const BIG: ReadonlySet<SpeakerId> = new Set(['monster', 'achrom']);

/**
 * Who stands on the set, in the order they first speak: everyone who has a
 * line and is not off stage. Heroes go left to right in speaking order; a
 * monster or Lord Achrom stands across from them; Royce and a guest stand on
 * the right. A scene with only captions shows nobody.
 */
export function castOf(scene: Pick<Scene, 'lines'>): SpeakerId[] {
  const out: SpeakerId[] = [];
  for (const l of scene.lines) if (!OFFSTAGE.has(l.who) && !out.includes(l.who)) out.push(l.who);
  return out;
}

/** Where each figure stands: the crew on a shallow arc facing the camera and each other, the big ones back and across. */
export function marksOf(cast: readonly SpeakerId[]): Mark[] {
  const small = cast.filter((w) => !BIG.has(w));
  const big = cast.filter((w) => BIG.has(w));
  const n = small.length;
  const spread = n <= 1 ? 0 : Math.min(1.25, 4.2 / (n - 1));
  // With a big figure on the set, the crew steps left and turns toward it.
  const shift = big.length ? -1.1 : 0;
  const marks: Mark[] = small.map((who, i) => {
    const x = shift + (i - (n - 1) / 2) * spread;
    const z = 0.35 * Math.cos(((i - (n - 1) / 2) / Math.max(1, n)) * Math.PI);
    const face = big.length ? 0.55 : -x * 0.18;
    return { who, x: round(x), z: round(z), face: round(face), big: false };
  });
  big.forEach((who, i) => marks.push({ who, x: round(2.3 + i * 0.6), z: round(-1.4 - i * 0.4), face: -0.5, big: true }));
  return marks;
}

export type ShotKind = 'wide' | 'single' | 'over' | 'push';

/** A camera: where it sits, the point it looks at, and its lens (vertical field of view in degrees). */
export interface Camera {
  pos: readonly [number, number, number];
  look: readonly [number, number, number];
  fov: number;
}

export interface Shot {
  kind: ShotKind;
  /** The figure the shot is on (null: the whole set). */
  on: SpeakerId | null;
  /** Cut (true) or ease from the last shot. */
  cut: boolean;
  camera: Camera;
  /** Seconds the camera keeps drifting after it lands, so a held line still moves. */
  drift: readonly [number, number, number];
}

const WIDE: Camera = { pos: [0, 2.2, 7.2], look: [0, 1.1, 0], fov: 40 };

/** The whole set, from the front. */
export function wideOn(marks: readonly Mark[]): Camera {
  if (!marks.length) return WIDE;
  const xs = marks.map((m) => m.x);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const width = Math.max(...xs) - Math.min(...xs);
  const back = Math.max(6.2, 4.4 + width * 0.9 + (marks.some((m) => m.big) ? 1.2 : 0));
  return { pos: [round(mid * 0.6), 2.1, round(back)], look: [round(mid), 1.15, 0], fov: 40 };
}

/** A figure's head height on the set. */
export const headOf = (m: Mark): number => (m.big ? 2.7 : 1.62);

/** Close on one figure, from a little off axis, framed so the face sits above the subtitles. */
export function singleOn(m: Mark, marks: readonly Mark[], side: 1 | -1): Camera {
  const h = headOf(m);
  const dist = m.big ? 5.2 : 3.1;
  const x = m.x + side * 1.0;
  return { pos: [round(x), round(h + 0.15), round(m.z + dist)], look: [round(m.x), round(h - (m.big ? 0.9 : 0.42)), round(m.z)], fov: m.big ? 42 : 34 };
}

/** Over the shoulder of `from` onto `to`: the listener's back at the frame's edge. */
export function overOn(to: Mark, from: Mark): Camera {
  const h = headOf(to);
  const dx = from.x - to.x;
  const dz = from.z - to.z;
  const len = Math.max(0.01, Math.hypot(dx, dz));
  const ux = dx / len;
  const uz = dz / len;
  // Behind the listener, stepped out to their outer side and up a little.
  const px = from.x + ux * 1.5 + uz * 0.7 + 0.5 * Math.sign(ux || 1);
  const pz = from.z + uz * 1.5 + Math.abs(ux) * 1.9 + 0.9;
  return { pos: [round(px), round(headOf(from) + 0.3), round(pz)], look: [round(to.x), round(h - (to.big ? 0.9 : 0.4)), round(to.z)], fov: 36 };
}

/** A slow push in on a figure for a line that lands hard (an exclamation, a question at the end of a scene). */
export function pushOn(m: Mark): Camera {
  const c = singleOn(m, [], 1);
  return { pos: [round(c.pos[0] - 0.4), c.pos[1], round(c.pos[2] - 0.6)], look: c.look, fov: c.fov - 3 };
}

const loud = (l: Line): boolean => /!\s*$|\?\s*$/.test(l.text) && l.text.length < 90;

/**
 * The shot for every line of a scene. The first line opens wide (the
 * establishing shot), captions go wide, a speaker gets a single, a reply to
 * someone else on the set an over-the-shoulder, the scene's last loud line
 * a push in. Consecutive lines by the same speaker hold the shot (no cut).
 */
export function shotsOf(scene: Pick<Scene, 'lines'>): Shot[] {
  const marks = marksOf(castOf(scene));
  const at = (w: SpeakerId) => marks.find((m) => m.who === w);
  const shots: Shot[] = [];
  let side: 1 | -1 = 1;
  let prev: SpeakerId | null = null;
  scene.lines.forEach((l, i) => {
    const m = at(l.who);
    const last = shots[shots.length - 1];
    let shot: Shot;
    if (i === 0 || !m) {
      shot = { kind: 'wide', on: null, cut: i === 0 || last?.kind !== 'wide', camera: wideOn(marks), drift: [0.25, 0, -0.35] };
    } else if (l.who === prev && last) {
      shot = { ...last, cut: false, drift: [last.drift[0] * -1, 0, -0.15] };
    } else {
      const listener = prev ? at(prev) : undefined;
      const isLast = i === scene.lines.length - 1;
      if (isLast && loud(l)) shot = { kind: 'push', on: l.who, cut: true, camera: pushOn(m), drift: [0, 0, -0.3] };
      else if (listener && listener !== m) shot = { kind: 'over', on: l.who, cut: true, camera: overOn(m, listener), drift: [0.08, 0, -0.12] };
      else {
        side = side === 1 ? -1 : 1;
        shot = { kind: 'single', on: l.who, cut: true, camera: singleOn(m, marks, side), drift: [side * 0.12, 0, -0.18] };
      }
    }
    shots.push(shot);
    prev = m ? l.who : prev;
  });
  return shots;
}

/** Where the camera is `k` (0 to 1) of the way along the path from `a` to `b`, eased. */
export function between(a: Camera, b: Camera, k: number): Camera {
  const e = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
  const mix = (x: readonly [number, number, number], y: readonly [number, number, number]) => [x[0] + (y[0] - x[0]) * e, x[1] + (y[1] - x[1]) * e, x[2] + (y[2] - x[2]) * e] as const;
  return { pos: mix(a.pos, b.pos), look: mix(a.look, b.look), fov: a.fov + (b.fov - a.fov) * e };
}

/**
 * A scripted camera path: keys at seconds, eased between. The trailer uses
 * it for its film-set shots; a cutscene's line is a path of one ease and a
 * drift.
 */
export interface PathKey {
  at: number;
  camera: Camera;
}

export function cameraAt(path: readonly PathKey[], t: number): Camera {
  if (!path.length) return WIDE;
  if (t <= path[0]!.at) return path[0]!.camera;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    if (t <= b.at) return between(a.camera, b.camera, (t - a.at) / Math.max(1e-6, b.at - a.at));
  }
  return path[path.length - 1]!.camera;
}

/** The camera moved by a drift over `s` seconds (slow, so a held line still breathes). */
export function drifted(c: Camera, drift: readonly [number, number, number], s: number): Camera {
  const k = Math.min(1, s / 6);
  return { ...c, pos: [c.pos[0] + drift[0] * k, c.pos[1] + drift[1] * k, c.pos[2] + drift[2] * k] };
}

/**
 * Whether the crew is in suits for a scene: between the episode's first and
 * last fights, face to face with a monster or Lord Achrom, or on a set that is
 * only ever suited (the lineup for Next time). Before the first fight and after
 * the last they are in street clothes.
 */
export function suitedIn(script: { order: readonly ({ scene: string } | object)[]; scenes: readonly Pick<Scene, 'id' | 'art' | 'lines'>[] }, sceneId: string): boolean {
  const sc = script.scenes.find((s) => s.id === sceneId);
  if (!sc) return false;
  if (sc.art === 'next-time' || sc.lines.some((l) => BIG.has(l.who))) return true;
  const at = script.order.findIndex((o) => 'scene' in o && o.scene === sceneId);
  if (at < 0) return false;
  const phase = (o: object) => 'phase' in o;
  return script.order.slice(0, at).some(phase) && script.order.slice(at + 1).some(phase);
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
