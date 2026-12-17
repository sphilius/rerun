import type { EpisodeScript, Line, SpeakerId } from './types';

/**
 * R7: who voices a line. The cast keep one voice all season; the monster and
 * the guest change voice with the episode. Captions are read, not voiced.
 */
const EPISODE_VOICES: Record<string, Partial<Record<SpeakerId, string>>> = {
  pilot: { monster: 'laugh-track', guest: 'walt' },
  'previously-on': { monster: 'recap', guest: 'walt' },
  cliffhanger: { monster: 'static', guest: 'kid' },
  'terms-and-conditions': { monster: 'rustquill' },
  'finale-part-one': { monster: 'rerun' },
  'the-notes': { monster: 'static' },
  'master-tape': { monster: 'spoolwick' },
  'series-finale': { monster: 'rerun' },
};

export function voiceOf(episode: string, who: SpeakerId): string | null {
  if (who === 'caption') return null;
  return EPISODE_VOICES[episode]?.[who] ?? (who === 'monster' || who === 'guest' ? `${who}-${episode}` : who);
}

/** FNV-1a, 32 bits, as 8 hex digits: a voice file follows its line's exact words. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The asset use of a line's voice (`voice:<voice>-<hash>`), or null for a caption. */
export function voiceUse(episode: string, line: Line): string | null {
  const v = voiceOf(episode, line.who);
  return v ? `voice:${v}-${hash(line.text.trim())}` : null;
}

/** Every spoken line of a script once: scenes, phase intros, the finale's prompt, arrivals and the retake. */
export function spokenLines(script: EpisodeScript): { use: string; voice: string; line: Line }[] {
  const all: Line[] = [
    ...script.scenes.flatMap((s) => s.lines),
    ...script.order.flatMap((s) => ('intro' in s ? [...s.intro, ...(s.firstDown ?? [])] : 'prompt' in s ? s.prompt : [])),
    ...Object.values(script.arrivals).flatMap((l) => l ?? []),
    ...script.retake,
  ];
  const seen = new Set<string>();
  const out: { use: string; voice: string; line: Line }[] = [];
  for (const line of all) {
    const use = voiceUse(script.episode, line);
    if (!use || seen.has(use)) continue;
    seen.add(use);
    out.push({ use, voice: voiceOf(script.episode, line.who)!, line });
  }
  return out;
}
