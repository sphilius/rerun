import { COLOURS, type Colour, type FightDef, type HeroState } from './types';

/**
 * R42 (combat redesign phase 2, owner 8 Dec: lean toward FF Tactics and XCOM):
 * jobs. Any hero can take any job in the Garage; a job gives a trait at once,
 * and at each of its three ranks the player picks one of two skills, as in
 * XCOM's promotions. Job points are earned per hero per job, as in FF Tactics,
 * so a hero who changes job keeps what they learned in the old one.
 *
 * The sim only reads the crew a fight is built with (FightDef.crew): what a
 * hero has earned is kept in the save, like the Garage's parts, and the crew
 * travels in the episode's rules id (`-c`, two characters a hero), so a share
 * code replays the same fight anywhere. A fight with no crew plays exactly as
 * before. Every name and number is a placeholder for the owner to change.
 */
export type JobId = 'brawler' | 'gunner' | 'guardian' | 'medic';
export const JOBS: readonly JobId[] = ['brawler', 'gunner', 'guardian', 'medic'];

export type SkillId =
  | 'haymaker'
  | 'flurry'
  | 'riposte'
  | 'tumble'
  | 'showstopper'
  | 'second-wind'
  | 'steady-aim'
  | 'heavy-rounds'
  | 'hair-trigger'
  | 'point-blank'
  | 'deadeye'
  | 'pin'
  | 'shield-wall'
  | 'taunt'
  | 'iron-suit'
  | 'overguard'
  | 'stand-firm'
  | 'last-stand'
  | 'pep-talk'
  | 'hype'
  | 'revive'
  | 'field-dressing'
  | 'triage'
  | 'rally';

export interface SkillDef {
  id: SkillId;
  name: string;
  does: string;
}

export interface JobDef {
  id: JobId;
  name: string;
  /** One line for the Garage. */
  blurb: string;
  trait: string;
  /** Rank 1 to 3, two skills each: the player keeps one. */
  ranks: readonly (readonly [SkillDef, SkillDef])[];
}

export const JOB_DEFS: Record<JobId, JobDef> = {
  brawler: {
    id: 'brawler',
    name: 'Brawler',
    blurb: 'Up close and loud: the stunt fighter the cameras follow.',
    trait: 'Strikes do 1 more.',
    ranks: [
      [
        { id: 'haymaker', name: 'Haymaker', does: 'A strike to the monster\'s face does 3 more.' },
        { id: 'flurry', name: 'Flurry', does: 'A second strike in the same turn does 4 more.' },
      ],
      [
        { id: 'riposte', name: 'Riposte', does: 'Braced and hit by the monster: hit back for 4.' },
        { id: 'tumble', name: 'Tumble', does: 'A dash goes a tile further.' },
      ],
      [
        { id: 'showstopper', name: 'Showstopper', does: 'A finishing strike pays the flair of a mix.' },
        { id: 'second-wind', name: 'Second Wind', does: 'Once a fight, a blow that would put you down leaves you on 1 HP.' },
      ],
    ],
  },
  gunner: {
    id: 'gunner',
    name: 'Sharpshooter',
    blurb: 'Holds the back line with the blaster.',
    trait: 'Blaster reaches a tile further.',
    ranks: [
      [
        { id: 'steady-aim', name: 'Steady Aim', does: 'Blaster shots are 15 % likelier to hit.' },
        { id: 'heavy-rounds', name: 'Heavy Rounds', does: 'Blaster shots do 2 more.' },
      ],
      [
        { id: 'hair-trigger', name: 'Hair Trigger', does: 'Overwatch shots lose no aim.' },
        { id: 'point-blank', name: 'Point Blank', does: 'Fire the blaster at something right next to you.' },
      ],
      [
        { id: 'deadeye', name: 'Deadeye', does: 'Blaster shots lose no aim with distance.' },
        { id: 'pin', name: 'Pin Down', does: 'A blaster hit on the monster keeps it from walking next round.' },
      ],
    ],
  },
  guardian: {
    id: 'guardian',
    name: 'Bodyguard',
    blurb: 'Stands in front of the crew, the cameras and the Greylings.',
    trait: '8 more HP.',
    ranks: [
      [
        { id: 'shield-wall', name: 'Shield Wall', does: 'Braced: heroes next to you take half from the monster too.' },
        { id: 'taunt', name: 'Taunt', does: 'Distract also braces you.' },
      ],
      [
        { id: 'iron-suit', name: 'Iron Suit', does: 'A suit break leaves you 12 HP, not 5.' },
        { id: 'overguard', name: 'Overguard', does: 'Braced, you take a quarter of a blow, not half.' },
      ],
      [
        { id: 'stand-firm', name: 'Stand Firm', does: 'Bracing costs no action.' },
        { id: 'last-stand', name: 'Last Stand', does: 'At a quarter HP or less, your strikes and shots do 4 more.' },
      ],
    ],
  },
  medic: {
    id: 'medic',
    name: 'Stage Medic',
    blurb: 'Keeps the crew on its feet and the show on the air.',
    trait: 'Heals 5 more, a tile further.',
    ranks: [
      [
        { id: 'pep-talk', name: 'Pep Talk', does: 'A heal also adds 10 to the morph meter.' },
        { id: 'hype', name: 'Hype', does: 'Playing to the cameras pays 4 more ratings.' },
      ],
      [
        { id: 'revive', name: 'Revive', does: 'Heal a downed hero back onto their feet.' },
        { id: 'field-dressing', name: 'Field Dressing', does: 'At the end of each round, heroes next to you heal 3.' },
      ],
      [
        { id: 'triage', name: 'Triage', does: 'A heal on a hero at a quarter HP or less is doubled.' },
        { id: 'rally', name: 'Rally', does: 'While you stand, every hero strikes for 1 more.' },
      ],
    ],
  },
};

/** The numbers the skills use, in one place. */
export const JOB_TUNING = {
  brawlerStrike: 1,
  haymaker: 3,
  flurry: 4,
  riposte: 4,
  tumble: 1,
  gunnerRange: 1,
  steadyAim: 15,
  heavyRounds: 2,
  guardianHp: 8,
  ironSuitHp: 12,
  lastStand: 4,
  medicHeal: 5,
  medicReach: 1,
  pepTalk: 10,
  hype: 4,
  fieldDressing: 3,
  rally: 1,
} as const;

/** Job points a job needs for ranks 1, 2 and 3 (counted from 0 in that job). */
export const RANK_JP = [60, 160, 320] as const;

/** A hero's job and the skill kept at each rank reached: 0 none yet, 1 the first, 2 the second. */
export interface Build {
  job: JobId;
  picks: readonly [number, number, number];
}

export type Crew = Partial<Record<Colour, Build>>;

/** The skills a build has. */
export function skillsOf(b: Build | undefined): SkillId[] {
  if (!b) return [];
  const def = JOB_DEFS[b.job];
  const out: SkillId[] = [];
  b.picks.forEach((p, r) => {
    if (p === 1 || p === 2) out.push(def.ranks[r]![p - 1]!.id);
  });
  return out;
}

/** The hero's job in this fight, if they have one. */
export const jobOf = (fight: FightDef | undefined, hero: HeroState): JobId | undefined => fight?.crew?.[hero.colour]?.job;

/** Whether a hero has a skill in this fight. */
export function hasSkill(fight: FightDef | undefined, hero: HeroState, skill: SkillId): boolean {
  const b = fight?.crew?.[hero.colour];
  return !!b && skillsOf(b).includes(skill);
}

const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';

/** A crew as the rules id writes it: two characters a hero in colour order, the job (0 none, 1 to 4) and the picks (p1 * 9 + p2 * 3 + p3). Empty for no crew. */
export function crewCode(crew: Crew | undefined): string {
  if (!crew || !COLOURS.some((c) => crew[c])) return '';
  return COLOURS.map((c) => {
    const b = crew[c];
    if (!b) return '00';
    return `${JOBS.indexOf(b.job) + 1}${B36[b.picks[0] * 9 + b.picks[1] * 3 + b.picks[2]]}`;
  }).join('');
}

/** The crew a code names, or null when it is not one (a rank picked after a missing one included). */
export function crewOfCode(code: string): Crew | null {
  if (!/^[0-4][0-9a-q]{1}(?:[0-4][0-9a-q]){4}$/.test(code)) return null;
  const crew: Crew = {};
  for (let i = 0; i < COLOURS.length; i++) {
    const j = Number(code[i * 2]);
    const n = B36.indexOf(code[i * 2 + 1]!);
    const picks = [Math.floor(n / 9), Math.floor(n / 3) % 3, n % 3] as const;
    if (j === 0) {
      if (n !== 0) return null;
      continue;
    }
    if ((picks[0] === 0 && (picks[1] || picks[2])) || (picks[1] === 0 && picks[2])) return null;
    crew[COLOURS[i]!] = { job: JOBS[j - 1]!, picks };
  }
  return crewCode(crew) === code ? crew : null;
}

/** The rank a job has reached on this many job points, 0 to 3. */
export const rankOf = (jp: number): number => RANK_JP.filter((n) => jp >= n).length;
