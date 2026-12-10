import { loadSave, writeSave, type SaveData } from '../save/save';
import { setIronman, setJob, setPick, setToured } from '../save/crew';
import { COLOURS, JOB_DEFS, type Colour, type JobId } from '../sim/battle';
import { CAST } from '../story';
import { HERO_HEX } from './battleText';
import { onAbort, ExitToHome, type Session } from './pause';
import { stopwatch } from './timings';
import { PAGES, STANDARD_KIT, crewView, firstHero, firstPage, tourFor, type CrewView, type HeroView, type Page, type TourStep } from './view/crewBoard';

/** A rank reached since the crew room last opened, for its news line. */
export interface RankNews {
  colour: Colour;
  job: JobId;
  rank: number;
}

const PAGE_NAMES: Record<Page, string> = { promote: 'Promote', job: 'Job', kit: 'Kit' };

/**
 * R46, the crew board (owner, 9 Dec): R42's crew room redrawn as XCOM's
 * armory. The roster runs down the left with rank chevrons and a promotion
 * flag; the chosen Ranger fills the middle; Promote, Job and Kit pages sit on
 * the right. A skill is chosen, then confirmed, and a confirmed skill stays
 * (PICKS_FINAL). The board stays shut until the Pilot is won, and the first
 * time it opens Royce walks the player through a job and a promotion
 * (view/crewBoard.ts, tourFor). Colours come from the shared menu palette
 * (var(--ui-*)); a Ranger's own colour is only a stripe.
 *
 * Keys: Up and Down change Ranger, Left and Right change page, Enter is Done,
 * Esc pauses.
 */
export function openCrew(root: HTMLElement, session?: Session, news: readonly RankNews[] = []): Promise<void> {
  ensureStyles();
  const card = document.createElement('div');
  card.className = 'rr-panel rr-crew';
  root.appendChild(card);
  let save = loadSave();
  const timed = stopwatch('garage');
  let view: CrewView = crewView(save);
  let sel: Colour = firstHero(view);
  let page: Page = firstPage(heroOf(view, sel));
  /** A skill chosen and waiting for Confirm: rank 1 to 3 and the pick. */
  let pending: { rank: number; pick: 1 | 2 } | null = null;
  /** R46.5: a job chosen under Ironman, waiting for its confirm. */
  let pendingJob: JobId | null = null;
  /** The skill kept this moment, flashed once (XCOM's lock-in). */
  let justKept: string | null = null;
  let tour: TourStep[] | null = view.unlocked && !view.toured ? tourFor(view, sel) : null;
  let step = 0;

  /** R46: suit portraits from the game's own models (stage/portraits.ts), drawn once through a small renderer of the board's own. */
  const faces = new Map<Colour, string>();
  void paintFaces(view.heroes.filter((h) => h.joined).map((h) => h.colour), (c, url) => {
    faces.set(c, url);
    for (const el of card.querySelectorAll<HTMLElement>(`[data-face="${c}"]`)) el.style.backgroundImage = `url(${url})`;
  });
  const face = (el: HTMLElement, c: Colour) => {
    el.dataset.face = c;
    const url = faces.get(c);
    if (url) el.style.backgroundImage = `url(${url})`;
    return el;
  };

  const keep = (next: SaveData) => {
    save = next;
    try {
      writeSave(save);
    } catch {
      // Storage blocked: the picks still hold for this run.
    }
    view = crewView(save);
    draw();
  };

  const endTour = () => {
    tour = null;
    keep(setToured(save));
  };
  const advance = () => {
    if (!tour) return;
    step++;
    if (step >= tour.length) return endTour();
    if (tour[step]!.page) page = tour[step]!.page!;
    pending = null;
    pendingJob = null;
    draw();
  };
  const waitedFor = (what: 'job' | 'pick') => {
    if (tour && tour[step]?.waits === what) advance();
  };

  const draw = () => {
    card.innerHTML = '';
    if (!view.unlocked) return drawLocked();
    const h = heroOf(view, sel);
    card.append(top(h), body(h));
    // The walkthrough docks as a band above the footer, so it never covers the Ranger's numbers or the skills.
    if (tour) card.appendChild(coach(tour[step]!));
    card.appendChild(footer());
    const spot = tour?.[step]?.spot;
    if (spot) card.querySelector(`[data-tour="${spot}"]`)?.classList.add('rr-x-spot');
    (['.rr-x-coach .rr-x-next', '.rr-x-confirm', '.rr-x-done'].map((q) => card.querySelector<HTMLElement>(q)).find(Boolean) ?? null)?.focus();
  };

  const drawLocked = () => {
    const box = div('rr-x-locked');
    box.append(
      text('rr-x-kicker', 'Evermore · Crew board'),
      text('rr-x-title', 'Opens after the Pilot'),
      text('rr-x-line', 'Until the Pilot airs, every Ranger fights with the standard kit. Win it and the network hands out roles: jobs, ranks and skills.'),
    );
    const back = button('rr-x-done', 'Back (Enter)', () => finish());
    box.appendChild(back);
    card.appendChild(box);
    back.focus();
  };

  const top = (h: HeroView): HTMLElement => {
    const bar = div('rr-x-top');
    const titles = div('rr-x-titles');
    titles.append(text('rr-x-kicker', 'Evermore · Crew board'), text('rr-x-title', h.joined ? h.name : 'Not on the crew yet'));
    const wait = text('rr-x-wait', view.waiting ? `${view.waiting} waiting: promotions and jobs to pick` : 'Nothing waiting');
    if (view.waiting) wait.classList.add('on');
    const right = div('rr-x-topright');
    if (view.ironman) right.appendChild(text('rr-x-ironbadge', 'Ironman'));
    right.appendChild(wait);
    bar.append(titles, right);
    return bar;
  };

  const body = (h: HeroView): HTMLElement => {
    const b = div('rr-x-body');
    b.append(roster(), hero(h), pages(h));
    return b;
  };

  const roster = (): HTMLElement => {
    const list = div('rr-x-roster');
    list.dataset.tour = 'roster';
    for (const h of view.heroes) {
      const row = document.createElement('button');
      row.className = `rr-x-row${h.colour === sel ? ' on' : ''}${h.joined ? '' : ' unknown'}`;
      row.dataset.hero = h.colour;
      row.style.setProperty('--hero', HERO_HEX[h.index]!);
      if (!h.joined) {
        row.disabled = true;
        row.append(text('rr-x-chip', '?'), stack(text('rr-x-rname', 'Not on the crew yet'), text('rr-x-rjob', 'Joins later in the season')));
        list.appendChild(row);
        continue;
      }
      row.append(face(text('rr-x-chip', h.short[0]!), h.colour), stack(text('rr-x-rname', h.short), text('rr-x-rjob', `${h.jobName}${h.job ? ` · ${h.rankTitle}` : ''}`)), chevrons(h.rank));
      if (h.promotions || h.needsJob) row.appendChild(text('rr-x-flag', h.needsJob ? 'Job' : 'Promote'));
      row.onclick = () => {
        if (tour) return;
        sel = h.colour;
        page = firstPage(h);
        pending = null;
        pendingJob = null;
        draw();
      };
      list.appendChild(row);
    }
    return list;
  };

  const hero = (h: HeroView): HTMLElement => {
    const box = div('rr-x-hero');
    box.dataset.tour = 'hero';
    box.style.setProperty('--hero', HERO_HEX[h.index]!);
    const plate = div('rr-x-plate');
    plate.append(face(text('rr-x-big', h.short[0]!), h.colour), text('rr-x-colour', `${h.colourName} Ranger`));
    box.appendChild(plate);
    box.append(text('rr-x-name', h.short), text('rr-x-job', h.job ? `${h.jobName} · ${h.rankTitle}` : 'Standard kit · no job'), chevrons(h.rank));
    if (h.job) {
      const of = h.toNext === null ? 1 : h.jp / (h.jp + h.toNext);
      box.append(meter(of), text('rr-x-pts', h.toNext === null ? `${h.jp} points · top rank` : `${h.jp} points · ${h.toNext} to ${rankName(h.rank + 1)}`));
      box.appendChild(text('rr-x-trait', `Trait: ${h.trait}`));
    } else {
      box.appendChild(text('rr-x-pts', h.bank ? `${h.bank} points banked for the first job` : 'No points yet'));
    }
    return box;
  };

  const pages = (h: HeroView): HTMLElement => {
    const wrap = div('rr-x-pages');
    const tabs = div('rr-x-tabs');
    tabs.dataset.tour = 'tabs';
    for (const p of PAGES) {
      const t = button(`rr-x-tab${p === page ? ' on' : ''}`, PAGE_NAMES[p], () => {
        if (tour) return;
        page = p;
        pending = null;
        pendingJob = null;
        draw();
      });
      t.dataset.page = p;
      if (p === 'promote' && h.promotions) t.appendChild(text('rr-x-dot', String(h.promotions)));
      if (p === 'job' && h.needsJob) t.appendChild(text('rr-x-dot', '!'));
      tabs.appendChild(t);
    }
    wrap.appendChild(tabs);
    wrap.appendChild(page === 'promote' ? promotePage(h) : page === 'job' ? jobPage(h) : kitPage(h));
    return wrap;
  };

  const promotePage = (h: HeroView): HTMLElement => {
    const box = div('rr-x-page rr-x-tree');
    box.dataset.tour = 'tree';
    if (!h.job) {
      box.append(text('rr-x-note', `${h.short} has no job yet, so there is nothing to promote. Take a job first.`), button('rr-x-act', 'Choose a job', () => ((page = 'job'), draw())));
      return box;
    }
    box.appendChild(text('rr-x-head', `${h.jobName} ranks`));
    const heads = div('rr-x-rank rr-x-branches');
    heads.append(div(''), text('rr-x-branch', h.branches![0]), text('rr-x-branch', h.branches![1]));
    box.appendChild(heads);
    for (const r of h.tree) {
      const row = div(`rr-x-rank${r.reached ? '' : ' locked'}`);
      const label = div('rr-x-rlabel');
      label.append(chevrons(r.rank), text('rr-x-rtitle', r.title), text('rr-x-rneed', r.reached ? 'Reached' : `${r.needs} pts`));
      row.appendChild(label);
      for (const s of r.skills) {
        const chosen = pending?.rank === r.rank && pending.pick === s.pick;
        const b = document.createElement('button');
        b.className = `rr-x-skill ${s.state}${chosen ? ' chosen' : ''}${justKept === s.skill.id ? ' flash' : ''}`;
        b.dataset.skill = s.skill.id;
        b.disabled = s.state !== 'open';
        b.append(text('rr-x-sname', s.skill.name), text('rr-x-sdoes', s.skill.does));
        if (s.state === 'kept') b.appendChild(text('rr-x-stag', 'Kept'));
        if (s.state === 'passed') b.appendChild(text('rr-x-stag', 'Not taken'));
        b.onclick = () => {
          pending = chosen ? null : { rank: r.rank, pick: s.pick };
          draw();
        };
        row.appendChild(b);
      }
      box.appendChild(row);
    }
    if (pending) {
      const p = pending;
      const sk = h.tree[p.rank - 1]!.skills[p.pick - 1]!.skill;
      // XCOM 2's CONFIRM ABILITY SELECTION: a modal that says plainly the pick is for good.
      const veil = div('rr-x-veil');
      const modal = div('rr-x-modal');
      modal.setAttribute('role', 'dialog');
      modal.append(
        text('rr-x-mtitle', 'Confirm skill'),
        text('rr-x-mline', view.final ? `You can't remove or change a kept skill. Keep ${sk.name} for ${h.short} as a ${h.jobName}?` : `Keep ${sk.name} for ${h.short}?`),
        text('rr-x-mdoes', sk.does),
      );
      const row = div('rr-x-mrow');
      row.append(
        button('rr-x-skip rr-x-no', 'No', () => {
          pending = null;
          pendingJob = null;
          draw();
        }),
        button('rr-x-confirm', `Keep ${sk.name}`, () => {
          pending = null;
          pendingJob = null;
          justKept = sk.id;
          keep(setPick(save, sel, h.job!, p.rank, p.pick));
          justKept = null;
          waitedFor('pick');
        }),
      );
      modal.appendChild(row);
      veil.appendChild(modal);
      card.appendChild(veil);
    } else if (h.promotions) {
      box.appendChild(text('rr-x-note on', `Promotion ready: pick one of the two skills at ${h.tree.find((t) => t.reached && t.skills.every((s) => s.state === 'open'))?.title ?? 'the new rank'}.`));
    }
    return box;
  };

  const takeJob = (j: JobId) => {
    pendingJob = null;
    pending = null;
    pendingJob = null;
    keep(setJob(save, sel, j));
    if (tour && tour[step]?.waits === 'job') {
      // The banked points rank them up at once: the tour goes on to the promotion.
      advance();
      if (!heroOf(view, sel).promotions) advance();
    }
  };

  const jobPage = (h: HeroView): HTMLElement => {
    const box = div('rr-x-page rr-x-jobs');
    box.dataset.tour = 'jobs';
    box.appendChild(text('rr-x-head', 'Jobs'));
    // R46.5: Ironman, chosen before anyone has a job (XCOM sets it at the start of a campaign).
    if (view.ironmanOpen) {
      const row = div('rr-x-iron');
      const sw = button(`rr-x-switch${view.ironman ? ' on' : ''}`, view.ironman ? 'Ironman: on' : 'Ironman: off', () => {
        keep(setIronman(save, !view.ironman));
        if (tour) {
          tour = tourFor(view, sel);
          draw();
        }
      });
      sw.dataset.ironman = view.ironman ? 'on' : 'off';
      sw.setAttribute('aria-pressed', String(view.ironman));
      row.append(sw, text('rr-x-note', 'Ironman makes each Ranger\'s first job permanent for the season. Choose now: it locks once anyone takes a job.'));
      box.appendChild(row);
    } else if (view.ironman) {
      box.appendChild(text('rr-x-note on', h.jobLocked ? `Ironman: ${h.short} is a ${h.jobName} for the season.` : `Ironman: the job ${h.short} takes is theirs for the season.`));
    } else {
      box.appendChild(text('rr-x-note', 'Switch any time between episodes. Points earned in a job stay with that job.'));
    }
    const grid = div('rr-x-jgrid');
    for (const j of h.jobs) {
      const b = document.createElement('button');
      b.className = `rr-x-jobcard${j.current ? ' on' : ''}${h.jobLocked && !j.current ? ' shut' : ''}`;
      b.dataset.job = j.job;
      b.disabled = h.jobLocked && !j.current;
      b.append(
        text('rr-x-jname', j.name),
        text('rr-x-jrank', j.current ? `Current · ${rankName(j.rank)}` : j.rank ? rankName(j.rank) : j.jp ? `${j.jp} pts` : 'New'),
        text('rr-x-jblurb', j.blurb),
        text('rr-x-jtrait', `Trait: ${j.trait}`),
        text('rr-x-jfirst', `First rank: ${JOB_DEFS[j.job].ranks[0]!.map((s) => s.name).join(' or ')}`),
      );
      b.onclick = () => {
        if (j.current || h.jobLocked) return;
        if (view.ironman) {
          pendingJob = j.job;
          draw();
          return;
        }
        takeJob(j.job);
      };
      grid.appendChild(b);
    }
    box.appendChild(grid);
    if (h.job && !tour && !h.jobLocked) box.appendChild(button('rr-x-act quiet', 'Back to the standard kit', () => keep(setJob(save, sel, null))));
    if (pendingJob) {
      const pj = pendingJob;
      const veil = div('rr-x-veil');
      const modal = div('rr-x-modal');
      modal.setAttribute('role', 'dialog');
      modal.append(text('rr-x-mtitle', 'Ironman'), text('rr-x-mline', `This is permanent: ${h.short} stays a ${JOB_DEFS[pj].name} for the season. Make ${h.short} a ${JOB_DEFS[pj].name}?`), text('rr-x-mdoes', `Trait: ${JOB_DEFS[pj].trait}`));
      const row = div('rr-x-mrow');
      row.append(
        button('rr-x-skip rr-x-no', 'No', () => {
          pendingJob = null;
          draw();
        }),
        button('rr-x-confirm', `Make ${h.short} a ${JOB_DEFS[pj].name}`, () => takeJob(pj)),
      );
      modal.appendChild(row);
      veil.appendChild(modal);
      card.appendChild(veil);
    }
    return box;
  };

  const kitPage = (h: HeroView): HTMLElement => {
    const box = div('rr-x-page rr-x-kit');
    box.dataset.tour = 'kit';
    box.appendChild(text('rr-x-head', `${h.short}'s kit`));
    const slots = div('rr-x-slots');
    const slot = (kind: string, name: string, does: string, cls = '') => {
      const s = div(`rr-x-slot${cls}`);
      s.append(text('rr-x-skind', kind), text('rr-x-sname', name), text('rr-x-sdoes', does));
      slots.appendChild(s);
    };
    slot('Job', h.job ? h.jobName : 'None', h.job ? `Trait: ${h.trait}` : 'No trait. Take a job on the Job page.', h.job ? ' hi' : ' empty');
    for (let r = 0; r < 3; r++) {
      const k = h.tree[r];
      const kept = k?.skills.find((s) => s.state === 'kept');
      slot(`${k?.title ?? ['Stand-in', 'Co-star', 'Headliner'][r]} skill`, kept ? kept.skill.name : k?.reached ? 'Pick one' : 'Locked', kept ? kept.skill.does : k?.reached ? 'A promotion is waiting on the Promote page.' : `Reach ${k?.title ?? 'this rank'} in a job.`, kept ? ' hi' : ' empty');
    }
    box.appendChild(slots);
    box.appendChild(text('rr-x-head small', 'Standard kit, every Ranger'));
    const list = div('rr-x-std');
    for (const m of STANDARD_KIT) {
      const row = div('rr-x-stdrow');
      row.append(text('rr-x-sname', m.name), text('rr-x-sdoes', m.does));
      list.appendChild(row);
    }
    box.appendChild(list);
    return box;
  };

  const footer = (): HTMLElement => {
    const f = div('rr-x-foot');
    for (const n of news) f.appendChild(text('rr-x-news', `${CAST[COLOURS.indexOf(n.colour)]!.short} reached ${rankName(n.rank)} as a ${JOB_DEFS[n.job].name}.`));
    f.appendChild(text('rr-x-keys', '↑ ↓ Ranger · ← → Page · Enter Done · Esc Pause'));
    const left = view.waiting;
    const done = button('rr-x-done', left ? `Done for now, ${left} still waiting (Enter)` : 'Done (Enter)', () => finish());
    done.dataset.tour = 'done';
    f.appendChild(done);
    return f;
  };

  const coach = (s: TourStep): HTMLElement => {
    const box = div('rr-x-coach');
    box.append(text('rr-x-who', 'Royce Myers · Head of Content · in your earpiece'), text('rr-x-say', s.line));
    const row = div('rr-x-crow');
    row.appendChild(text('rr-x-step', `${step + 1} / ${tour!.length}`));
    if (s.waits) row.appendChild(text('rr-x-hint', s.waits === 'job' ? 'Pick a job to go on' : 'Pick a skill and confirm it to go on'));
    else row.appendChild(button('rr-x-next', step === tour!.length - 1 ? 'Got it' : 'Next', advance));
    row.appendChild(button('rr-x-skip', 'Skip the walkthrough', endTour));
    box.appendChild(row);
    return box;
  };

  let finish: () => void = () => undefined;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener('keydown', onKey);
      card.remove();
    };
    const off = onAbort(session?.signal, () => {
      cleanup();
      reject(new ExitToHome());
    });
    finish = () => {
      // Leaving part way through the walkthrough counts as seen: it is not forced on the player twice.
      if (tour) {
        tour = null;
        try {
          writeSave(setToured(save));
        } catch {
          // Storage blocked: it shows again next time.
        }
      }
      timed();
      off();
      cleanup();
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pending || pendingJob) {
          pending = null;
          pendingJob = null;
          draw();
          return;
        }
        return session?.pause();
      }
      const onButton = document.activeElement instanceof HTMLButtonElement && card.contains(document.activeElement);
      if (e.key === 'Enter') {
        if (onButton && !(document.activeElement as HTMLElement).classList.contains('rr-x-done')) return;
        e.preventDefault();
        if (tour) {
          if (!tour[step]!.waits) advance();
          return;
        }
        finish();
        return;
      }
      if (!view.unlocked || tour) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const joined = view.heroes.filter((h) => h.joined);
        const at = joined.findIndex((h) => h.colour === sel);
        sel = joined[(at + (e.key === 'ArrowDown' ? 1 : joined.length - 1)) % joined.length]!.colour;
        page = firstPage(heroOf(view, sel));
        pending = null;
        pendingJob = null;
        draw();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (onButton && (document.activeElement as HTMLElement).closest('.rr-x-jgrid, .rr-x-rank')) return;
        e.preventDefault();
        page = PAGES[(PAGES.indexOf(page) + (e.key === 'ArrowRight' ? 1 : PAGES.length - 1)) % PAGES.length]!;
        pending = null;
        pendingJob = null;
        draw();
      }
    };
    window.addEventListener('keydown', onKey);
    if (tour?.[0]?.page) page = tour[0].page;
    draw();
  });
}

/** Whether the crew room has something to do: the walkthrough not yet seen, a rank with no skill picked, or a hero with banked points and no job. Nothing before the Pilot is won. */
export function crewHasNews(save: SaveData): boolean {
  const v = crewView(save);
  if (!v.unlocked) return false;
  return !v.toured || v.waiting > 0;
}

/** Draws each Ranger's suit portrait, then lets the renderer go. A browser without WebGL keeps the letters. */
async function paintFaces(colours: readonly Colour[], done: (c: Colour, url: string) => void): Promise<void> {
  if (!colours.length) return;
  try {
    const [THREE, { portrait }] = await Promise.all([import('three'), import('./stage/portraits')]);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    try {
      await Promise.all(
        colours.map(async (c) => {
          const url = await portrait(renderer, `model:hero-${c}`);
          if (url) done(c, url);
        }),
      );
    } finally {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  } catch {
    // No WebGL: the letters stay.
  }
}

const heroOf = (v: CrewView, c: Colour): HeroView => v.heroes.find((h) => h.colour === c)!;
const rankName = (r: number): string => ['Rookie', 'Stand-in', 'Co-star', 'Headliner'][r] ?? `rank ${r}`;

function chevrons(rank: number): HTMLElement {
  const s = div('rr-x-chev');
  s.title = rankName(rank);
  for (let i = 1; i <= 3; i++) s.appendChild(div(i <= rank ? 'on' : ''));
  return s;
}

function meter(of: number): HTMLElement {
  const m = div('rr-x-meter');
  const f = div('rr-x-fill');
  f.style.width = `${Math.round(Math.max(0, Math.min(1, of)) * 100)}%`;
  m.appendChild(f);
  return m;
}

function stack(...els: HTMLElement[]): HTMLElement {
  const s = div('rr-x-stack');
  s.append(...els);
  return s;
}

function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const s = div(cls);
  s.textContent = t;
  return s;
}

function button(cls: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = cls;
  b.textContent = label;
  b.onclick = onClick;
  return b;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  // Every colour is a shared menu token (src/app/palette.ts) with a fallback, so the board follows the palette the owner picks.
  s.textContent = `
.rr-crew { --x-bg: var(--ui-bg, #0e1116); --x-panel: var(--ui-panel, #161b22ee); --x-hi: var(--ui-panel-hi, #1f2630); --x-edge: var(--ui-edge, #2c3440); --x-text: var(--ui-text, #e8eaed); --x-dim: var(--ui-dim, #8b95a3);
  --x-acc: var(--ui-accent, #4fc3d9); --x-gold: var(--ui-accent-2, #e0b34a); --x-gold-ink: var(--ui-accent-2-ink, #14110a); --x-r: var(--ui-radius, 4px);
  position: absolute; inset: 0; z-index: 6; display: flex; flex-direction: column; gap: 12px; padding: 20px 28px 16px; box-sizing: border-box; overflow: hidden;
  font-family: var(--ui-body, system-ui, sans-serif); color: var(--x-text);
  background: radial-gradient(120% 80% at 50% 0%, #ffffff0a, transparent 60%), var(--x-bg); }
.rr-crew button { font: inherit; color: inherit; cursor: pointer; text-transform: none; letter-spacing: normal; }
.rr-crew .rr-x-sdoes, .rr-crew .rr-x-rjob, .rr-crew .rr-x-jblurb, .rr-crew .rr-x-jtrait, .rr-crew .rr-x-jfirst { font-family: var(--ui-body, system-ui, sans-serif); text-transform: none; letter-spacing: normal; }
.rr-crew button:focus-visible { outline: 2px solid var(--x-acc); outline-offset: 2px; }
.rr-x-top { display: flex; align-items: flex-end; justify-content: space-between; border-bottom: 1px solid var(--x-edge); padding-bottom: 10px; }
.rr-x-kicker { font: 600 12px var(--ui-font, system-ui, sans-serif); letter-spacing: 0.2em; text-transform: uppercase; color: var(--x-dim); }
.rr-x-title { font: 700 clamp(22px, 2.4vw, 34px) var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.04em; }
.rr-x-wait { font: 600 13px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.1em; color: var(--x-dim); }
.rr-x-wait.on { color: var(--x-gold); }
.rr-x-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(210px, 18%) minmax(240px, 26%) 1fr; gap: 16px; }
.rr-x-roster { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; }
.rr-x-row { position: relative; display: flex; align-items: center; gap: 10px; padding: 8px 10px; text-align: left; background: var(--x-panel); border: 1px solid var(--x-edge); border-left: 4px solid var(--hero); border-radius: var(--x-r); }
.rr-x-row:hover:not(:disabled), .rr-x-row.on { background: var(--x-hi); border-color: var(--x-acc); border-left-color: var(--hero); }
.rr-x-row.unknown { --hero: var(--x-edge); opacity: 0.55; cursor: default; }
.rr-x-chip { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: var(--x-r); background: #0006; border: 1px solid var(--hero); font: 700 18px var(--ui-font, system-ui, sans-serif); background-size: cover; background-position: center; }
.rr-x-chip[style*="background-image"], .rr-x-big[style*="background-image"] { color: transparent; }
.rr-x-stack { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.rr-x-rname { font: 600 15px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.05em; }
.rr-x-rjob { font-size: 12px; color: var(--x-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rr-x-flag { position: absolute; top: 5px; right: 30px; padding: 1px 6px; border-radius: var(--x-r); background: var(--x-gold); color: var(--x-gold-ink); font: 700 10px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.08em; }
.rr-x-chev { display: flex; flex-direction: column; gap: 2px; flex: none; }
.rr-x-chev > div { width: 16px; height: 5px; clip-path: polygon(0 0, 50% 60%, 100% 0, 100% 40%, 50% 100%, 0 40%); background: var(--x-edge); }
.rr-x-chev > div.on { background: var(--x-gold); }
.rr-x-hero { display: flex; flex-direction: column; gap: 8px; padding: 14px; background: var(--x-panel); border: 1px solid var(--x-edge); border-radius: var(--x-r); overflow-y: auto; }
.rr-x-plate { position: relative; aspect-ratio: 4 / 5; max-height: 46vh; border-radius: var(--x-r); overflow: hidden; display: grid; place-items: center;
  background: linear-gradient(180deg, transparent 55%, #000a), repeating-linear-gradient(135deg, #ffffff06 0 6px, transparent 6px 14px), linear-gradient(160deg, color-mix(in srgb, var(--hero) 35%, #000), #0b0d12); border-bottom: 3px solid var(--hero); }
.rr-x-big { position: absolute; inset: 0; display: grid; place-items: center; font: 700 min(20vh, 160px) var(--ui-font, system-ui, sans-serif); color: #ffffff1c; background-size: cover; background-position: center 30%; -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent); mask-image: linear-gradient(180deg, #000 70%, transparent); }
.rr-x-colour { position: absolute; left: 12px; bottom: 10px; font: 600 12px var(--ui-font, system-ui, sans-serif); letter-spacing: 0.2em; text-transform: uppercase; }
.rr-x-name { font: 700 26px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.04em; }
.rr-x-job { font-size: 14px; color: var(--x-dim); }
.rr-x-hero .rr-x-chev { flex-direction: row; }
.rr-x-hero .rr-x-chev > div { width: 22px; height: 8px; }
.rr-x-meter { height: 6px; background: #0008; border: 1px solid var(--x-edge); border-radius: 2px; overflow: hidden; }
.rr-x-fill { height: 100%; background: var(--x-gold); }
.rr-x-pts, .rr-x-trait { font-size: 13px; color: var(--x-dim); }
.rr-x-trait { color: var(--x-text); }
.rr-x-pages { display: flex; flex-direction: column; min-height: 0; gap: 8px; }
.rr-x-tabs { display: flex; gap: 4px; }
.rr-x-tab { position: relative; padding: 8px 22px; background: var(--x-panel); border: 1px solid var(--x-edge); border-radius: var(--x-r); font: 600 14px var(--ui-font, system-ui, sans-serif) !important; text-transform: uppercase; letter-spacing: 0.12em; color: var(--x-dim) !important; }
.rr-x-tab.on { color: var(--x-text) !important; border-color: var(--x-acc); box-shadow: inset 0 -3px 0 var(--x-acc); }
.rr-x-dot { position: absolute; top: -7px; right: -5px; min-width: 16px; padding: 0 4px; border-radius: 8px; background: var(--x-gold); color: var(--x-gold-ink); font-size: 11px; line-height: 16px; letter-spacing: 0; }
.rr-x-page { flex: 1; min-height: 0; overflow-y: auto; padding: 14px; background: var(--x-panel); border: 1px solid var(--x-edge); border-radius: var(--x-r); display: flex; flex-direction: column; gap: 10px; }
.rr-x-head { font: 600 15px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.14em; color: var(--x-dim); }
.rr-x-head.small { font-size: 12px; margin-top: 6px; }
.rr-x-note { font-size: 13px; color: var(--x-dim); }
.rr-x-note.on { color: var(--x-gold); }
.rr-x-rank { display: grid; grid-template-columns: 110px 1fr 1fr; gap: 8px; align-items: stretch; }
.rr-x-rlabel { display: flex; flex-direction: column; justify-content: center; gap: 3px; }
.rr-x-rlabel .rr-x-chev { flex-direction: row; }
.rr-x-rtitle { font: 600 14px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.08em; }
.rr-x-rneed { font-size: 11px; color: var(--x-dim); }
.rr-x-skill { position: relative; text-align: left; padding: 10px 12px; min-height: 72px; background: #0004; border: 1px solid var(--x-edge); border-radius: var(--x-r); display: flex; flex-direction: column; gap: 4px; }
.rr-x-skill.open { border-color: var(--x-gold); box-shadow: inset 0 0 0 1px #0000; }
.rr-x-skill.open:hover, .rr-x-skill.chosen { background: color-mix(in srgb, var(--x-gold) 16%, transparent); }
.rr-x-skill.chosen { box-shadow: inset 0 0 0 2px var(--x-gold); }
.rr-x-skill.kept { border-color: var(--x-acc); background: color-mix(in srgb, var(--x-acc) 18%, transparent); cursor: default; }
.rr-x-skill.flash { animation: rr-x-flash 0.45s ease-out; }
@keyframes rr-x-flash { 0% { filter: brightness(2.2); transform: scale(1.03); } 100% { filter: none; transform: none; } }
.rr-x-branches { margin-bottom: -4px; }
.rr-x-branch { font: 600 11px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.16em; color: var(--x-dim); padding-left: 2px; }
.rr-x-skill.passed { opacity: 0.38; cursor: default; }
.rr-x-skill.locked { opacity: 0.62; cursor: not-allowed; }
.rr-x-rank.locked .rr-x-rtitle { color: var(--x-dim); }
.rr-x-sname { font: 600 14px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.05em; }
.rr-x-sdoes { font-size: 12.5px; color: var(--x-dim); line-height: 1.35; }
.rr-x-skill.kept .rr-x-sdoes, .rr-x-skill.chosen .rr-x-sdoes { color: var(--x-text); }
.rr-x-stag { position: absolute; top: 6px; right: 8px; font: 700 10px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.1em; color: var(--x-acc); }
.rr-x-skill.passed .rr-x-stag { color: var(--x-dim); }
.rr-x-confirm, .rr-x-act { padding: 9px 18px; border-radius: var(--x-r); border: 1px solid var(--x-gold); background: var(--x-gold); color: var(--x-gold-ink) !important; font: 700 14px var(--ui-font, system-ui, sans-serif) !important; text-transform: uppercase; letter-spacing: 0.08em; white-space: nowrap; }
.rr-x-act { align-self: flex-start; }
.rr-x-act.quiet { background: transparent; color: var(--x-dim) !important; border-color: var(--x-edge); font-size: 12px !important; }
.rr-x-jgrid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.rr-x-jobcard { text-align: left; padding: 12px; background: #0004; border: 1px solid var(--x-edge); border-radius: var(--x-r); display: flex; flex-direction: column; gap: 4px; }
.rr-x-jobcard:hover { border-color: var(--x-acc); background: var(--x-hi); }
.rr-x-jobcard.on { border-color: var(--x-gold); box-shadow: inset 0 0 0 1px var(--x-gold); cursor: default; }
.rr-x-jname { font: 700 17px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.05em; }
.rr-x-jrank { font: 600 11px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.1em; color: var(--x-gold); }
.rr-x-jblurb { font-size: 12.5px; color: var(--x-dim); }
.rr-x-jtrait { font-size: 13px; }
.rr-x-jfirst { font-size: 12px; color: var(--x-dim); }
.rr-x-slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.rr-x-slot { padding: 10px; border: 1px solid var(--x-edge); border-radius: var(--x-r); background: #0004; display: flex; flex-direction: column; gap: 4px; min-height: 92px; }
.rr-x-slot.hi { border-color: var(--x-acc); }
.rr-x-slot.empty { border-style: dashed; }
.rr-x-slot.empty .rr-x-sname { color: var(--x-dim); }
.rr-x-skind { font: 600 10px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.14em; color: var(--x-dim); }
.rr-x-std { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 16px; }
.rr-x-stdrow { display: grid; grid-template-columns: 150px 1fr; gap: 8px; padding: 4px 0; border-bottom: 1px solid #ffffff0d; }
.rr-x-stdrow .rr-x-sname { font-size: 12.5px; }
.rr-x-foot { display: flex; align-items: center; gap: 16px; border-top: 1px solid var(--x-edge); padding-top: 10px; }
.rr-x-news { font-size: 13px; color: var(--x-gold); }
.rr-x-keys { flex: 1; font: 500 12px var(--ui-font, system-ui, sans-serif); letter-spacing: 0.1em; text-transform: uppercase; color: var(--x-dim); }
.rr-x-done { padding: 9px 20px; border-radius: var(--x-r); border: 1px solid var(--x-acc); background: var(--ui-act, #1f2630); font: 700 14px var(--ui-font, system-ui, sans-serif) !important; text-transform: uppercase; letter-spacing: 0.1em; }
.rr-x-spot { position: relative; z-index: 3; outline: 2px solid var(--x-gold) !important; outline-offset: 3px; animation: rr-x-pulse 1.6s ease-in-out infinite; }
@keyframes rr-x-pulse { 50% { outline-color: color-mix(in srgb, var(--x-gold) 40%, transparent); } }
.rr-x-coach { flex: none; padding: 10px 16px; border-radius: var(--x-r); background: #0b0d12f2; border: 1px solid var(--x-gold); border-left-width: 4px; display: flex; flex-direction: column; gap: 6px; }
.rr-x-veil { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; background: #000000a6; }
.rr-x-modal { width: min(520px, 90vw); padding: 18px 20px; border-radius: var(--x-r); background: var(--x-hi); border: 1px solid var(--x-gold); box-shadow: 0 18px 60px #000c; display: flex; flex-direction: column; gap: 10px; }
.rr-x-mtitle { font: 700 18px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.12em; color: var(--x-gold); }
.rr-x-mline { font-size: 15px; line-height: 1.4; }
.rr-x-mdoes { font-size: 13px; color: var(--x-dim); }
.rr-x-mrow { display: flex; justify-content: flex-end; align-items: center; gap: 12px; margin-top: 4px; }
.rr-x-who { font: 600 11px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.16em; color: var(--x-gold); }
.rr-x-say { font-size: 15px; line-height: 1.45; }
.rr-x-crow { display: flex; align-items: center; gap: 12px; }
.rr-x-step { font-size: 12px; color: var(--x-dim); flex: 1; }
.rr-x-hint { font-size: 12px; color: var(--x-gold); }
.rr-x-next { padding: 7px 18px; border-radius: var(--x-r); border: 1px solid var(--x-gold); background: var(--x-gold); color: var(--x-gold-ink) !important; font: 700 13px var(--ui-font, system-ui, sans-serif) !important; text-transform: uppercase; letter-spacing: 0.08em; }
.rr-x-skip { padding: 6px 10px; border: 0; background: transparent; color: var(--x-dim) !important; font-size: 12px; text-decoration: underline; }
.rr-x-topright { display: flex; align-items: center; gap: 14px; }
.rr-x-ironbadge { padding: 3px 10px; border: 1px solid var(--x-gold); border-radius: var(--x-r); color: var(--x-gold); font: 700 12px var(--ui-font, system-ui, sans-serif); text-transform: uppercase; letter-spacing: 0.16em; }
.rr-x-iron { display: flex; align-items: center; gap: 12px; padding: 8px 10px; border: 1px dashed var(--x-edge); border-radius: var(--x-r); }
.rr-x-switch { flex: none; padding: 7px 14px; border-radius: var(--x-r); border: 1px solid var(--x-edge); background: #0005; font: 700 13px var(--ui-font, system-ui, sans-serif) !important; text-transform: uppercase !important; letter-spacing: 0.1em !important; color: var(--x-dim) !important; }
.rr-x-switch.on { border-color: var(--x-gold); color: var(--x-gold-ink) !important; background: var(--x-gold); }
.rr-x-jobcard.shut { opacity: 0.45; cursor: not-allowed; }
.rr-x-locked { margin: auto; max-width: 520px; padding: 24px; display: flex; flex-direction: column; gap: 10px; text-align: center; align-items: center; background: var(--x-panel); border: 1px solid var(--x-edge); border-radius: var(--x-r); }
.rr-x-line { font-size: 14px; color: var(--x-dim); }
@media (max-width: 1100px) { .rr-x-body { grid-template-columns: 200px 1fr; } .rr-x-hero { display: none; } .rr-x-slots { grid-template-columns: repeat(2, 1fr); } }
`;
  document.head.appendChild(s);
}
