import { voiceUse } from './voices';
import type { Line } from './types';

/**
 * R49.5 (owner, 9 Dec, item 23): Royce Myers on the rangers' earpieces when a
 * camera goes dark. Eight barks for a camera lost while others still roll, and
 * eight angrier ones for the last camera, played before the reset; the
 * expletives are bleeped ([bleep] in the text is a 1 kHz tone in the audio and
 * a bar on screen). Voiced in Royce's approved voice once the owner OKs the
 * ElevenLabs credits; until a file exists the bark shows as text only.
 */
export const FIRST_CAMERA_BARKS: readonly string[] = [
  'We just lost a camera. Do you know what a camera costs? Protect my crew!',
  "I'm looking at static on monitor two. Static doesn't trend. Fix it.",
  "That was our best angle, people! Somebody get between that thing and my crew!",
  'Every dark camera is a viewer changing the channel. Keep. Them. Rolling.',
  'Legal just called. Legal never calls. Cover the crew!',
  "You're heroes, not a blooper reel. Stand in front of the lens, not behind it!",
  'One camera down. The sponsors are watching the feed, and so am I.',
  'That crew has families and union cards. Act like it!',
];

export const LAST_CAMERA_BARKS: readonly string[] = [
  "That's the last [bleep] camera! We're dead air! DEAD AIR! Reset! From the top!",
  'Are you [bleep] kidding me? Every monitor is black! Cut! CUT! Go again!',
  'I have thirty million people staring at a [bleep] test pattern! Back to one!',
  'No cameras, no show, no [bleep] season two! Reset the set!',
  "Oh, that's beautiful. A [bleep] masterpiece of nothing. From the top, and protect my [bleep] crew!",
  'You [bleep]... you [bleep]... Somebody get me a camera that\'s still standing! Reset!',
  "Twenty years I've waited for this broadcast and you give me a [bleep] blackout?! Again!",
  'The network just pulled the [bleep] feed. Do you hear me? We go again, and this time nobody touches my crew!',
];

export const BLEEP = '[bleep]';

/** A bark as a line Royce says (any episode: his voice never changes). */
export const barkLine = (text: string): Line => ({ who: 'vance', text });

/** The asset use of a bark's voice file. */
export const barkUse = (text: string): string => voiceUse('pilot', barkLine(text))!;

/** Every bark once, for the voice manifest and the generation script. */
export const ALL_BARKS: readonly { set: 'first' | 'last'; text: string; use: string }[] = [
  ...FIRST_CAMERA_BARKS.map((text) => ({ set: 'first' as const, text, use: barkUse(text) })),
  ...LAST_CAMERA_BARKS.map((text) => ({ set: 'last' as const, text, use: barkUse(text) })),
];

/**
 * The next bark of a set, so a player hears every one before any repeats: `seen`
 * is how many of that set have played before (kept by the app, not the sim).
 */
export const nextBark = (last: boolean, seen: number): string => {
  const set = last ? LAST_CAMERA_BARKS : FIRST_CAMERA_BARKS;
  return set[((seen % set.length) + set.length) % set.length]!;
};

/** The bark's words split round its bleeps, for the subtitle (a bleep shows as a black bar). */
export const barkParts = (text: string): string[] => text.split(BLEEP);
