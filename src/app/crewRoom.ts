import { loadSave, writeSave, type SaveData } from '../save/save';
import { jpOf, rankIn, setJob, setPick, toNextRank, unpicked } from '../save/crew';
import { COLOURS, JOBS, JOB_DEFS, type Colour, type JobId } from '../sim/battle';
import { CAST } from '../story';
import { HERO_HEX } from './battleText';
import { onAbort, ExitToHome, type Session } from './pause';
import { stopwatch } from './timings';

/** A rank reached since the crew room last opened, for its news line. */
export interface RankNews {
  colour: Colour;
  job: JobId;
  rank: number;
}

/**
 * R42, the crew room in the Garage (owner, 8 Dec: jobs, XP and skills picked in
 * the Garage, toward FF Tactics and XCOM): put each hero in a job and keep one
 * of the two skills at each rank they have reached. Points earned in a job stay
 * with it, so trying another job costs nothing but time. Opens after a won
 * episode or sighting when there is something to do, and from the Garage. Enter
 * closes it; Esc pauses.
 */
export function openCrew(root: HTMLElement, session?: Session, news: readonly RankNews[] = []): Promise<void> {
  ensureStyles();
  const card = document.createElement('div');
  card.className = 'rr-panel rr-garage rr-crew';
  root.appendChild(card);
  let save = loadSave();
  const timed = stopwatch('garage');

  const keep = (next: SaveData) => {
    save = next;
    try {
      writeSave(save);
    } catch {
      // Storage blocked: the picks still hold for this run.
    }
    draw();
  };

  const draw = () => {
    card.innerHTML = '';
    card.append(
      text('rr-g-where', 'The Garage, the crew'),
      text('rr-g-title', 'Jobs and skills'),
      text('rr-g-next', 'Any hero can take any job. Points earned in a job stay with it, so switching costs nothing. At each rank, keep one of two skills.'),
    );
    for (const n of news) card.appendChild(text('rr-k-news', `${CAST[COLOURS.indexOf(n.colour)]!.short} reached rank ${n.rank} as a ${JOB_DEFS[n.job].name}: pick a skill.`));
    const grid = document.createElement('div');
    grid.className = 'rr-k-grid';
    COLOURS.forEach((c, ci) => grid.appendChild(heroCard(c, ci)));
    card.appendChild(grid);
    const left = unpicked(save).length;
    const go = document.createElement('button');
    go.className = 'rr-e-main rr-g-go';
    go.textContent = left ? `Done for now, ${left} skill${left > 1 ? 's' : ''} to pick (Enter)` : 'Done (Enter)';
    go.onclick = () => finish();
    card.appendChild(go);
    go.focus();
  };

  const heroCard = (c: Colour, ci: number): HTMLElement => {
    const box = document.createElement('div');
    box.className = 'rr-k-hero';
    box.style.borderColor = HERO_HEX[ci]!;
    const cs = save.crew;
    const job = cs?.job[c];
    const bank = cs?.bank[c] ?? 0;
    box.append(text('rr-k-name', `${CAST[ci]!.short} (${CAST[ci]!.colour})`));
    if (bank > 0) box.appendChild(text('rr-k-bank', `${bank} points banked: they go to the first job ${CAST[ci]!.short} takes.`));
    const jobs = document.createElement('div');
    jobs.className = 'rr-k-jobs';
    for (const j of JOBS) {
      const b = document.createElement('button');
      const r = rankIn(cs, c, j);
      b.className = `rr-k-job${job === j ? ' on' : ''}`;
      b.dataset.job = j;
      b.title = `${JOB_DEFS[j].blurb} ${JOB_DEFS[j].trait}`;
      b.append(text('rr-k-jname', JOB_DEFS[j].name), text('rr-k-rank', r ? `Rank ${r}` : jpOf(cs, c, j) ? `${jpOf(cs, c, j)} pts` : 'New'));
      b.onclick = () => keep(setJob(save, c, job === j ? null : j));
      jobs.appendChild(b);
    }
    box.appendChild(jobs);
    if (!job) {
      box.appendChild(text('rr-k-none', 'No job yet: no trait or skills in fights.'));
      return box;
    }
    const def = JOB_DEFS[job];
    const next = toNextRank(cs, c, job);
    box.append(text('rr-k-trait', `${def.trait} ${next === null ? 'Top rank.' : `${next} points to rank ${rankIn(cs, c, job) + 1}.`}`));
    const picks = cs?.picks[c]?.[job] ?? [0, 0, 0];
    const reached = rankIn(cs, c, job);
    def.ranks.forEach((pair, r) => {
      const row = document.createElement('div');
      row.className = 'rr-k-row';
      row.appendChild(text('rr-k-r', `${r + 1}`));
      pair.forEach((sk, k) => {
        const b = document.createElement('button');
        const open = r < reached;
        b.className = `rr-k-skill${picks[r] === k + 1 ? ' on' : ''}${open ? '' : ' locked'}`;
        b.dataset.skill = sk.id;
        b.disabled = !open;
        b.append(text('rr-k-sname', sk.name), text('rr-k-does', sk.does));
        b.onclick = () => keep(setPick(save, c, job, r + 1, (k + 1) as 1 | 2));
        row.appendChild(b);
      });
      box.appendChild(row);
    });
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
      timed();
      off();
      cleanup();
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return session?.pause();
      if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement && !document.activeElement.classList.contains('rr-g-go'))) {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    draw();
  });
}

/** Whether the crew room has something to do: a rank with no skill picked, or a hero with banked points and no job. */
export function crewHasNews(save: SaveData): boolean {
  if (unpicked(save).length) return true;
  return COLOURS.some((c) => (save.crew?.bank[c] ?? 0) > 0 && !save.crew?.job[c]);
}

function text(cls: string, t: string): HTMLElement {
  const s = document.createElement('div');
  s.className = cls;
  s.textContent = t;
  return s;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.rr-crew { position: absolute; inset: 0; z-index: 6; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 10px; font-family: system-ui, sans-serif; color: #f4f1ea; padding: 24px; box-sizing: border-box; overflow-y: auto;
  background: repeating-linear-gradient(90deg,#ffffff06 0 2px,transparent 2px 60px),linear-gradient(160deg,#2a2620,#14161c 70%); }
.rr-crew .rr-g-where, .rr-crew .rr-g-title, .rr-crew .rr-g-next { text-align: center; }
.rr-crew .rr-g-where { font-size: 13px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.8; }
.rr-crew .rr-g-title { font-weight: 900; font-size: clamp(20px, 2.4vw, 34px); }
.rr-crew .rr-g-next { font-size: 14px; opacity: 0.85; max-width: 900px; }
.rr-crew .rr-g-go { font: 700 15px system-ui, sans-serif; padding: 9px 18px; border-radius: 8px; cursor: pointer; }
.rr-k-news { font-size: 14px; color: #ffd27a; font-weight: 700; }
.rr-k-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 10px; width: min(1600px, 98vw); }
.rr-k-hero { border: 2px solid; border-radius: 12px; padding: 10px; background: #00000033; display: flex; flex-direction: column; gap: 6px; }
.rr-k-name { font-weight: 900; font-size: 17px; }
.rr-k-bank { font-size: 12px; color: #ffd27a; }
.rr-k-jobs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.rr-k-job, .rr-k-skill { font: inherit; color: inherit; background: #ffffff0e; border: 1px solid #ffffff33; border-radius: 8px; padding: 5px 6px; cursor: pointer; text-align: left; }
.rr-k-job:hover, .rr-k-job:focus, .rr-k-skill:hover:not(:disabled), .rr-k-skill:focus { border-color: #f4f1ea; outline: none; }
.rr-k-job.on, .rr-k-skill.on { background: #ffd27a22; border-color: #ffd27a; }
.rr-k-jname { font-weight: 800; font-size: 12px; }
.rr-k-rank { font-size: 11px; color: #ffd27a; }
.rr-k-none, .rr-k-trait { font-size: 12px; opacity: 0.85; }
.rr-k-row { display: grid; grid-template-columns: 18px 1fr 1fr; gap: 4px; align-items: stretch; }
.rr-k-r { font-weight: 800; opacity: 0.7; align-self: center; }
.rr-k-skill.locked { opacity: 0.4; cursor: not-allowed; }
.rr-k-sname { font-weight: 800; font-size: 12px; }
.rr-k-does { font-size: 11px; opacity: 0.85; }
`;
  document.head.appendChild(s);
}
