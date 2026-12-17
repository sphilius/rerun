/**
 * The story as data. Every line the player reads lives in src/story, so the
 * owner can rewrite the plot, the cast and the antagonist without touching
 * code. Names are placeholders until the owner approves them.
 */
export type SpeakerId = 'caption' | 'dex' | 'priya' | 'sunny' | 'theo' | 'bea' | 'vance' | 'achrom' | 'director' | 'monster' | 'announcer' | 'guest' | 'greyling';

export interface Line {
  who: SpeakerId;
  text: string;
  /**
   * R50, Royce's notes: said only when the season so far kept most of Royce's
   * notes (`kept`) or ignored most of them (`ignored`); see forSeason. A
   * caption may also hold {home}, the number of the 213 coming home.
   */
  notes?: 'kept' | 'ignored';
}

/** A scene takes no input: the player reads it or skips it. `art` names a placeholder still the screen draws. */
export interface Scene {
  id: string;
  /** The classic episode beat it plays (1 to 10, the owner's list of 29 Nov). */
  beat: number;
  art: string;
  /** The chapter name on the scrubber, when the beat's name is not enough. */
  chapter?: string;
  /** R6: played only after this ending of the finale's choice. */
  ending?: 'end' | 'record';
  lines: readonly Line[];
}

/** One step of an episode's running order: a scene, or a playable phase by its index in the episode. */
export type Step =
  | { scene: string }
  /** `firstDown` (R50): said once, the first time a Greyling goes down in this phase. */
  | { phase: number; beat: number; chapter?: string; intro: readonly Line[]; firstDown?: readonly Line[] }
  /** R6: the finale's choice (beat 9), after the last phase: one input, end the broadcast or record ratings. */
  | { choice: true; beat: number; chapter?: string; prompt: readonly Line[] };

export interface EpisodeScript {
  episode: string;
  number: number;
  title: string;
  scenes: readonly Scene[];
  order: readonly Step[];
  /** Lines said mid-fight when a hero runs in, by colour index. */
  arrivals: Partial<Record<number, readonly Line[]>>;
  /** Shown after a lost phase, before the retry. */
  retake: readonly Line[];
  /** Names for this episode's speakers where they differ from the defaults: the monster, a guest (R4). */
  speakers?: Partial<Record<SpeakerId, string>>;
}
