import { describe, expect, it } from 'vitest';
import { BEAT_NAMES, EPISODE_INFO, SEASON, hasAired, infoFor } from '../src/story';

/** Item 8 (owner, 9 Dec): Episode info is in-world paperwork with real tips and lore, never the list of beats. */
describe('Episode info', () => {
  it('every episode in the season has a listing, a call sheet with tips and an archive clipping', () => {
    for (const ep of SEASON) {
      const info = infoFor(ep.id);
      expect(info, ep.id).toBeDefined();
      expect(info!.listing.length).toBeGreaterThan(120);
      expect(info!.callSheet.heading).toMatch(/^Call sheet: /);
      expect(info!.callSheet.notes.length).toBeGreaterThanOrEqual(3);
      expect(info!.archive.source.length).toBeGreaterThan(0);
      expect(info!.archive.text.length).toBeGreaterThan(40);
    }
  });

  it('covers the 8-episode Season 1, Rustquill and Spoolwick included', () => {
    for (const id of ['terms-and-conditions', 'the-notes', 'master-tape']) expect(infoFor(id)).toBeDefined();
    expect(infoFor('the-notes')!.archive.text).toContain('LISA MOORE');
  });

  it('every aired episode has info to show', () => {
    for (const ep of SEASON.filter((e) => hasAired(e.id))) expect(infoFor(ep.id)).toBeDefined();
  });

  it('never lists the beats: no beat name stands alone as a note', () => {
    const beats = new Set(Object.values(BEAT_NAMES).map((b) => b.toLowerCase()));
    for (const info of Object.values(EPISODE_INFO)) for (const n of info.callSheet.notes) expect(beats.has(n.toLowerCase().replace(/\.$/, ''))).toBe(false);
  });

  it('has no em-dashes and names nothing off-brand', () => {
    for (const info of Object.values(EPISODE_INFO)) {
      const all = [info.listing, info.callSheet.heading, ...info.callSheet.notes, info.archive.source, info.archive.text].join(' ');
      expect(all).not.toMatch(/—|Morphin|Zord|Power Rangers|Netflix|Chroma/);
    }
  });
});
