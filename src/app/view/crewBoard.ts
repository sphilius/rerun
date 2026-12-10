import type { SaveData } from '../../save/save';
import { PICKS_FINAL, crewUnlocked, ironmanOpen, jobLocked, jpOf, rankIn, toNextRank } from '../../save/crew';
import { COLOURS, JOBS, JOB_DEFS, RANK_JP, type Colour, type JobId, type SkillDef } from '../../sim/battle';
import { CAST } from '../../story';

/**
 * R46, the crew board (owner, 9 Dec: "the same type of upgrade, loadout and
 * skill selection screen as XCOM"): what the board shows, worked out from the
 * save. Pure, so it is tested without a browser; crewRoom.ts only draws it.
 *
 * XCOM's armory, in RERUN's words: a roster down the left (rank chevrons and a
 * promotion flag), the chosen Ranger in the middle, and three pages on the
 * right: Promote (the ability tree, two skills a rank, keep one), Job (FF
 * Tactics' job board) and Kit (the loadout: what they take into a fight).
 */

/** Show-business ranks, XCOM's Squaddie to Sergeant: rank 0 to 3 in a job. */
export const RANK_TITLES = ['Rookie', 'Stand-in', 'Co-star', 'Headliner'] as const;

/** What every Ranger takes into a fight, job or none: XCOM's standard loadout. */
export const STANDARD_KIT: readonly { name: string; does: string }[] = [
  { name: 'Move and Dash', does: 'Walk for one action, or dash further for both.' },
  { name: 'Strike', does: 'Hit what is next to you; weak until you morph.' },
  { name: 'Blaster', does: 'Shoot down a line, 2 to 4 tiles; pushes what it hits.' },
  { name: 'Guard', does: 'Halve the hits you take this round.' },
  { name: 'Overwatch', does: 'End the turn ready to shoot what steps into reach.' },
  { name: 'Heal', does: 'Patch up a Ranger next to you.' },
  { name: 'Distract', does: 'Pull the monster\'s aim onto you.' },
  { name: 'Play to the cameras', does: 'Ratings now, at the cost of an action.' },
  { name: 'Morph', does: 'Suit up with the meter: Colorburst!' },
  { name: 'Throw', does: 'Toss a Ranger or a Greyling squad clear of danger.' },
];

/**
 * Role names over the two columns of each job's tree, as XCOM 2 heads its
 * branches (Battle Medic, Combat Hacker): a player may still mix the columns.
 * Column one is each job's first skill at every rank.
 */
export const BRANCHES: Record<JobId, readonly [string, string]> = {
  brawler: ['Crowd-pleaser', 'Scrapper'],
  gunner: ['Marksman', 'Suppressor'],
  guardian: ['The Wall', 'Last Line'],
  medic: ['Field Medic', 'Hype Crew'],
};

export type SkillState = 'kept' | 'passed' | 'open' | 'locked';

export interface SkillView {
  skill: SkillDef;
  /** 1 or 2: the pick setPick takes. */
  pick: 1 | 2;
  state: SkillState;
}

export interface RankView {
  rank: number;
  title: string;
  /** Job points this rank needs in the job. */
  needs: number;
  reached: boolean;
  skills: [SkillView, SkillView];
}

export interface JobView {
  job: JobId;
  name: string;
  blurb: string;
  trait: string;
  rank: number;
  jp: number;
  current: boolean;
}

export interface HeroView {
  colour: Colour;
  index: number;
  name: string;
  short: string;
  colourName: string;
  /** In the roster: has fought (earned points) or has a job. A Ranger who has not joined shows as a locked slot, with no face or name (owner, 9 Dec, item 13). */
  joined: boolean;
  job: JobId | null;
  jobName: string;
  rank: number;
  rankTitle: string;
  jp: number;
  /** Points to the next rank in the job, null at the top or with no job. */
  toNext: number | null;
  /** Points earned with no job, waiting for the first one taken. */
  bank: number;
  /** Ranks reached with no skill kept: XCOM's promotion flag. */
  promotions: number;
  /** A job to pick: banked points and no job. */
  needsJob: boolean;
  /** Ironman and a job taken: the job is theirs for the season. */
  jobLocked: boolean;
  trait: string | null;
  tree: RankView[];
  /** The tree's two column names, for the job held. */
  branches: readonly [string, string] | null;
  jobs: JobView[];
  /** The skills kept in the current job, for the Kit page. */
  kept: SkillDef[];
}

export interface CrewView {
  unlocked: boolean;
  final: boolean;
  heroes: HeroView[];
  /** Promotions and job picks waiting, across the crew. */
  waiting: number;
  toured: boolean;
  /** R46.5: Ironman is on, and whether it can still be switched (nobody has a job yet). */
  ironman: boolean;
  ironmanOpen: boolean;
}

export function crewView(save: SaveData): CrewView {
  const cs = save.crew;
  const heroes = COLOURS.map((c, i): HeroView => {
    const job = cs?.job[c] ?? null;
    const bank = cs?.bank[c] ?? 0;
    const earned = JOBS.some((j) => jpOf(cs, c, j) > 0);
    const rank = job ? rankIn(cs, c, job) : 0;
    const picks = (job && cs?.picks[c]?.[job]) || [0, 0, 0];
    const tree: RankView[] = job
      ? JOB_DEFS[job].ranks.map((pair, r) => {
          const reached = r < rank;
          const kept = picks[r] ?? 0;
          const skills = pair.map((skill, k): SkillView => {
            const pick = (k + 1) as 1 | 2;
            const state: SkillState = kept === pick ? 'kept' : kept ? (PICKS_FINAL ? 'passed' : 'open') : reached ? 'open' : 'locked';
            return { skill, pick, state };
          }) as [SkillView, SkillView];
          return { rank: r + 1, title: RANK_TITLES[r + 1]!, needs: RANK_JP[r]!, reached, skills };
        })
      : [];
    const promotions = tree.filter((t) => t.reached && !picks[t.rank - 1]).length;
    const kept = tree.flatMap((t) => t.skills.filter((s) => s.state === 'kept').map((s) => s.skill));
    return {
      colour: c,
      index: i,
      name: CAST[i]!.name,
      short: CAST[i]!.short,
      colourName: CAST[i]!.colour,
      joined: !!job || bank > 0 || earned,
      job,
      jobName: job ? JOB_DEFS[job].name : 'Standard kit',
      rank,
      rankTitle: RANK_TITLES[rank]!,
      jp: job ? jpOf(cs, c, job) : bank,
      toNext: job ? toNextRank(cs, c, job) : null,
      bank,
      promotions,
      needsJob: !job && bank > 0,
      jobLocked: jobLocked(save, c),
      trait: job ? JOB_DEFS[job].trait : null,
      tree,
      branches: job ? BRANCHES[job] : null,
      jobs: JOBS.map((j) => ({ job: j, name: JOB_DEFS[j].name, blurb: JOB_DEFS[j].blurb, trait: JOB_DEFS[j].trait, rank: rankIn(cs, c, j), jp: jpOf(cs, c, j), current: job === j })),
      kept,
    };
  });
  // A save that has earned nothing yet (a dev jump, an old save) shows everyone.
  if (!heroes.some((h) => h.joined)) for (const h of heroes) h.joined = true;
  return {
    unlocked: crewUnlocked(save),
    final: PICKS_FINAL,
    heroes,
    waiting: heroes.filter((h) => h.joined).reduce((n, h) => n + h.promotions + (h.needsJob ? 1 : 0), 0),
    toured: !!cs?.toured,
    ironman: !!cs?.ironman,
    ironmanOpen: ironmanOpen(save),
  };
}

/** The page the board opens a Ranger on: Job when they need one, Promote when a skill waits, else Kit. */
export function firstPage(h: HeroView): Page {
  if (h.needsJob || !h.job) return 'job';
  if (h.promotions) return 'promote';
  return 'kit';
}

export type Page = 'promote' | 'job' | 'kit';
export const PAGES: readonly Page[] = ['promote', 'job', 'kit'];

/** The Ranger the board opens on: the first one with something waiting, else the first who has joined. */
export function firstHero(v: CrewView): Colour {
  const joined = v.heroes.filter((h) => h.joined);
  return (joined.find((h) => h.needsJob || h.promotions) ?? joined[0] ?? v.heroes[0]!).colour;
}

/**
 * The walkthrough the first time the board opens, after the Pilot (owner, 9
 * Dec: "introduced as a mini tutorial, similar to how XCOM did their
 * version"). XCOM has Central talk you through your first promotion with the
 * screen still live; here Royce Myers does it in the Rangers' earpieces, in
 * the show's voice. A step that waits for the player names what it waits for.
 */
export interface TourStep {
  id: string;
  /** What the spotlight sits on: a data-tour name in crewRoom.ts. */
  spot: 'roster' | 'hero' | 'tabs' | 'jobs' | 'tree' | 'kit' | 'done';
  /** The page to show for the step. */
  page?: Page;
  line: string;
  /** Advance when this happens instead of on Next. */
  waits?: 'job' | 'pick';
}

export function tourFor(v: CrewView, c: Colour): TourStep[] {
  const h = v.heroes.find((x) => x.colour === c)!;
  const others = v.heroes.filter((x) => x.joined && x.colour !== c).map((x) => x.short);
  const steps: TourStep[] = [
    {
      id: 'notes',
      spot: 'roster',
      line: `Royce here, in your ear. Notes from the network: viewers don't follow colours, they follow roles. From tonight every one of you gets one. This is the crew board.`,
    },
    {
      id: 'points',
      spot: 'hero',
      line: `${h.short} earned ${h.bank || h.jp} job points on the Pilot. With no job they sit in the bank, and the first job ${h.short} takes gets all of them.`,
    },
    {
      id: 'job',
      spot: 'jobs',
      page: 'job',
      waits: 'job',
      line: v.ironman
        ? `Pick ${h.short}'s job. You're running Ironman, so it's ${h.short}'s for the season: no switching later. The trait works from the first fight.`
        : `Pick ${h.short}'s job. Any Ranger can take any job, and you can switch between episodes: points earned in a job stay with that job. Want it permanent? Switch on Ironman before you pick. The trait works from the first fight.`,
    },
    {
      id: 'promote',
      spot: 'tree',
      page: 'promote',
      waits: 'pick',
      line: `That's a promotion. Each rank offers two skills and ${h.short} keeps one. ${v.final ? 'Once you confirm, it is in the script: the other one is gone for this job.' : 'You can change it later.'}`,
    },
    {
      id: 'kit',
      spot: 'kit',
      page: 'kit',
      line: `Good call: the audience won't know what hit them. The kit is what ${h.short} takes into a fight: the standard moves everyone has, the job's trait and the skills kept.`,
    },
    {
      id: 'done',
      spot: 'done',
      line: others.length
        ? `${others.join(' and ')} ${others.length > 1 ? 'are' : 'is'} waiting too. Anyone left without a job fights with the standard kit and banks their points. Points come from every won episode and sighting. Don't make me look bad.`
        : `Points come from every won episode and sighting. Don't make me look bad.`,
    },
  ];
  // No banked points (an odd save): the job step still teaches, the points line goes.
  return h.bank || h.jp ? steps : steps.filter((s) => s.id !== 'points');
}
