import { describe, expect, it } from 'vitest';
import { SCRIPTS, SIGHTING_SCRIPTS } from '../src/story';
import { SET_LOOKS, between, cameraAt, castOf, marksOf, setLook, shotsOf, wideOn, type Camera } from '../src/app/view/shots';
import type { Scene } from '../src/story/types';

const scene = (lines: Scene['lines']): Pick<Scene, 'lines'> => ({ lines });
const allScenes = [...Object.values(SCRIPTS), ...Object.values(SIGHTING_SCRIPTS)].flatMap((s) => s.scenes);

/** R17.2: how a story scene is staged on the cutscene stage. */
describe('cutscene staging (R17.2)', () => {
  it('gives every art key a scene uses its own set', () => {
    const arts = new Set(allScenes.map((s) => s.art));
    for (const a of arts) expect(SET_LOOKS[a], a).toBeDefined();
    expect(setLook('nowhere').kind).toBe('void');
  });

  it('puts on the set everyone who speaks, in speaking order, and nobody who only narrates', () => {
    const s = scene([
      { who: 'caption', text: 'A town car pulls up.' },
      { who: 'vance', text: 'Twenty years.' },
      { who: 'dex', text: 'And if we say no?' },
      { who: 'announcer', text: 'Next time!' },
      { who: 'vance', text: 'Then nobody pays.' },
    ]);
    expect(castOf(s)).toEqual(['vance', 'dex']);
    expect(castOf(scene([{ who: 'caption', text: 'Later.' }]))).toEqual([]);
  });

  it('stands the crew apart, left to right, and a monster back and across from them', () => {
    const m = marksOf(['dex', 'priya', 'monster']);
    const [dex, priya, monster] = m;
    expect(dex!.x).toBeLessThan(priya!.x);
    expect(priya!.x).toBeLessThan(monster!.x);
    expect(monster!.z).toBeLessThan(dex!.z);
    expect(monster!.big).toBe(true);
    const xs = marksOf(['dex', 'priya', 'sunny', 'theo', 'bea']).map((k) => k.x);
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThan(0.8);
  });

  it('opens every scene wide, gives a speaker a shot on them, holds the shot for a second line by the same speaker', () => {
    const shots = shotsOf(
      scene([
        { who: 'caption', text: 'Stage 4.' },
        { who: 'vance', text: 'Twenty years, and you still hit your marks.' },
        { who: 'vance', text: 'Here is my offer.' },
        { who: 'dex', text: 'And if we say no?' },
        { who: 'caption', text: 'He leaves.' },
      ]),
    );
    expect(shots.map((s) => s.kind)).toEqual(['wide', 'single', 'single', 'over', 'wide']);
    expect(shots[0]!.cut).toBe(true);
    expect(shots[2]!.cut).toBe(false);
    expect(shots[2]!.camera).toEqual(shots[1]!.camera);
    expect(shots[3]!.on).toBe('dex');
  });

  it('answers across the set over the listener’s shoulder', () => {
    const shots = shotsOf(
      scene([
        { who: 'caption', text: 'Storage C.' },
        { who: 'priya', text: 'If the morphers are real, what is in Storage C?' },
        { who: 'dex', text: 'A foam robot.' },
        { who: 'caption', text: 'They go in.' },
      ]),
    );
    expect(shots[2]!.kind).toBe('over');
    const [dex, priya] = [marksOf(['priya', 'dex']).find((m) => m.who === 'dex')!, marksOf(['priya', 'dex']).find((m) => m.who === 'priya')!];
    // The camera sits on the listener's side of the set and looks at the speaker.
    expect(Math.abs(shots[2]!.camera.pos[0] - priya.x)).toBeLessThan(Math.abs(shots[2]!.camera.pos[0] - dex.x) + 1.5);
    expect(shots[2]!.camera.look[0]).toBeCloseTo(dex.x, 3);
  });

  it('gives every line of every scene in the season a shot, every camera in front of the back wall and above the floor', () => {
    for (const sc of allScenes) {
      const shots = shotsOf(sc);
      expect(shots).toHaveLength(sc.lines.length);
      for (const s of shots) {
        expect(s.camera.pos[1]).toBeGreaterThan(0.5);
        expect(s.camera.pos[2]).toBeGreaterThan(-5);
        expect(s.camera.fov).toBeGreaterThan(20);
        expect(s.camera.pos[2]).toBeGreaterThan(s.camera.look[2]);
      }
    }
  });

  it('frames the whole cast in the wide shot', () => {
    const marks = marksOf(['dex', 'priya', 'sunny', 'theo', 'bea']);
    const c = wideOn(marks);
    const half = Math.tan(((c.fov / 2) * Math.PI) / 180) * (16 / 9) * (c.pos[2] - 0);
    for (const m of marks) expect(Math.abs(m.x - c.look[0])).toBeLessThan(half);
  });

  it('eases a camera path between its keys and holds the ends', () => {
    const a: Camera = { pos: [0, 1, 5], look: [0, 1, 0], fov: 40 };
    const b: Camera = { pos: [2, 1, 3], look: [1, 1, 0], fov: 30 };
    const path = [
      { at: 1, camera: a },
      { at: 3, camera: b },
    ];
    expect(cameraAt(path, 0)).toEqual(a);
    expect(cameraAt(path, 9)).toEqual(b);
    const mid = cameraAt(path, 2);
    expect(mid.pos[0]).toBeCloseTo(1, 6);
    expect(mid.fov).toBeCloseTo(35, 6);
    expect(between(a, b, 0.25).pos[0]).toBeLessThan(0.5);
  });
});

describe('cutscene staging: the closing line (R17.2)', () => {
  it('pushes in on a scene’s last line when it lands hard', () => {
    const shots = shotsOf(scene([{ who: 'caption', text: 'Later.' }, { who: 'priya', text: 'They did not.' }, { who: 'dex', text: 'Shine bright!' }]));
    expect(shots[2]!.kind).toBe('push');
  });
});

describe('cutscene staging: suits or street clothes (R17.2)', () => {
  it('dresses the crew in street clothes before the first fight and after the last, in suits between and facing a monster', async () => {
    const { suitedIn } = await import('../src/app/view/shots');
    const pilot = SCRIPTS.pilot!;
    expect(suitedIn(pilot, 'cold-open')).toBe(false);
    expect(suitedIn(pilot, 'confront')).toBe(true);
    expect(suitedIn(pilot, 'deal')).toBe(false);
    expect(suitedIn(pilot, 'stinger')).toBe(false);
    expect(suitedIn(pilot, 'next-time')).toBe(true);
  });
});
