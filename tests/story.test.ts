import { describe, expect, it } from 'vitest';
import { EPISODES } from '../src/sim/episode';
import { CAST, SCRIPTS, SPEAKERS, type EpisodeScript, type Line } from '../src/story';

const allLines = (s: EpisodeScript): Line[] => [
  ...s.scenes.flatMap((sc) => sc.lines),
  ...s.order.flatMap((st) => ('phase' in st ? st.intro : 'choice' in st ? st.prompt : [])),
  ...Object.values(s.arrivals).flatMap((l) => l ?? []),
  ...s.retake,
];

describe.each(Object.keys(SCRIPTS))('story script: %s', (id) => {
  const script = SCRIPTS[id]!;
  const ep = EPISODES[id]!;

  it('belongs to an episode that exists', () => {
    expect(ep).toBeDefined();
    expect(script.episode).toBe(ep.id);
  });

  it('plays every playable phase once, in order', () => {
    const phases = script.order.flatMap((st) => ('phase' in st ? [st.phase] : []));
    expect(phases).toEqual(ep.phases.map((_, i) => i));
  });

  it('names only scenes it has, each once, and every scene is used', () => {
    const used = script.order.flatMap((st) => ('scene' in st ? [st.scene] : []));
    expect(new Set(used).size).toBe(used.length);
    expect([...used].sort()).toEqual(script.scenes.map((s) => s.id).sort());
  });

  it('keeps the beats in the classic order', () => {
    const beats = script.order.map((st) => ('scene' in st ? script.scenes.find((s) => s.id === st.scene)!.beat : st.beat));
    // Each ending on its own keeps the order too (R6).
    for (const ending of ['end', 'record']) {
      const path = script.order.filter((st) => !('scene' in st) || [undefined, ending].includes(script.scenes.find((s) => s.id === st.scene)!.ending));
      const b = path.map((st) => ('scene' in st ? script.scenes.find((s) => s.id === st.scene)!.beat : st.beat));
      expect([...b].sort((x, y) => x - y)).toEqual(b);
    }
    expect([...beats].sort((a, b) => a - b)).toEqual(beats);
    expect(beats[0]).toBe(1);
  });

  it('has no empty lines and only known speakers', () => {
    for (const l of allLines(script)) {
      expect(l.text.trim().length).toBeGreaterThan(0);
      expect(Object.keys(SPEAKERS)).toContain(l.who);
    }
  });

  it('has the finale\'s choice only if its episode ends on one: once, after the last phase, with scenes for both endings after it (R6)', () => {
    const at = script.order.findIndex((st) => 'choice' in st);
    const endings = script.scenes.filter((s) => s.ending);
    if (!ep.choice) {
      expect(at).toBe(-1);
      expect(endings).toEqual([]);
      return;
    }
    expect(script.order.filter((st) => 'choice' in st)).toHaveLength(1);
    const lastPhase = script.order.reduce((last, st, i) => ('phase' in st ? i : last), -1);
    expect(at).toBeGreaterThan(lastPhase);
    const after = script.order.slice(at + 1).flatMap((st) => ('scene' in st ? [script.scenes.find((s) => s.id === st.scene)!] : []));
    for (const ending of ['end', 'record'] as const) expect(after.some((s) => s.ending === ending)).toBe(true);
    const before = script.order.slice(0, at).flatMap((st) => ('scene' in st ? [script.scenes.find((s) => s.id === st.scene)!] : []));
    expect(before.every((s) => !s.ending)).toBe(true);
  });

  it('gives arrival lines only to heroes who can arrive', () => {
    for (const c of Object.keys(script.arrivals)) expect(Number(c)).toBeLessThan(CAST.length);
  });
});

describe('original IP', () => {
  it('no line names the show it riffs on or a real streaming service', () => {
    const banned = /power rangers|morphin|zord|netflix|super sentai/i;
    for (const s of Object.values(SCRIPTS)) for (const l of allLines(s)) expect(banned.test(l.text), l.text).toBe(false);
    for (const c of CAST) expect(banned.test(c.name)).toBe(false);
  });
});
