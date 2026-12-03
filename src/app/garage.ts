import { loadSave, setPrepared, writeSave, type SaveData } from '../save/save';
import { PARTS, SLOTS, SLOT_NAMES, loadoutCode, loadoutOf, titanFor, type PartDef } from '../sim/garage';
import type { GiantDef } from '../sim/giant';
import { SHOW } from '../story';
import { AUTO_BOT } from './autodrive';
import { onAbort, ExitToHome, type Session } from './pause';
import { stopwatch } from './timings';
import { buyPart, canBuy, fitLoadout, garageBooks, openingLoadout, owns } from './view/garage';

/**
 * The Garage (R5.5): bolt on what the ratings paid for. Three slots, three
 * parts each. A click (or 1 to 9) on an owned part fits it; on a part the
 * budget covers, it buys and fits it. Enter closes it with what is fitted.
 * Esc pauses. Since R8.15 (owner, 2 Dec) it opens at the end of an episode,
 * after the fight and before the stinger (`after`), and the next giant fight
 * launches with what was fitted; it opens before a fight only for a save that
 * has never been to it.
 */
export function openGarage(root: HTMLElement, def: GiantDef, session?: Session, after = false): Promise<number> {
  ensureStyles();
  const card = document.createElement('div');
  card.className = 'rr-panel rr-garage';
  root.appendChild(card);
  let save = loadSave();
  let fitted = openingLoadout(save);
  const timed = stopwatch('garage');

  const keep = (next: SaveData) => {
    save = next;
    try {
      writeSave(save);
    } catch {
      // Storage blocked: the Garage still works for this run.
    }
  };

  const pick = (part: PartDef) => {
    if (!owns(save, part)) {
      if (!canBuy(save, part)) return;
      keep(buyPart(save, part.id));
    }
    const l = [...loadoutOf(fitted)] as [number, number, number];
    l[SLOTS.indexOf(part.slot)] = PARTS[part.slot].indexOf(part);
    fitted = loadoutCode(l);
    keep(fitLoadout(save, fitted));
    draw();
  };

  const draw = () => {
    const books = garageBooks(save);
    const built = titanFor(def, fitted);
    card.innerHTML = '';
    card.append(
      text('rr-g-where', after ? 'The Garage, after the fight' : 'The Garage'),
      text('rr-g-title', after ? 'Repair and refit the Chroma Colossus' : `Build the Chroma Colossus against ${def.monster.name}`),
      ...(after ? [text('rr-g-next', "Nobody knows what next week's monster will be. What you fit now is what launches.")] : []),
      text('rr-g-budget', `${SHOW.service}'s parts budget: ${books.budget} ratings (season score ${books.season}, spent ${books.spent}). Parts stay bought.`),
    );
    const grid = document.createElement('div');
    grid.className = 'rr-g-grid';
    SLOTS.forEach((slot, si) => {
      const col = document.createElement('div');
      col.className = 'rr-g-slot';
      col.appendChild(text('rr-label', SLOT_NAMES[slot]));
      PARTS[slot].forEach((part, pi) => {
        const isFitted = loadoutOf(fitted)[si] === pi;
        const have = owns(save, part);
        const affordable = canBuy(save, part);
        const b = document.createElement('button');
        b.className = `rr-g-part${isFitted ? ' fitted' : ''}${!have && !affordable ? ' short' : ''}`;
        b.dataset.part = part.id;
        b.disabled = !have && !affordable;
        const price = part.cost === 0 ? 'Free' : have ? 'Owned' : affordable ? `Buy for ${part.cost}` : `Needs ${part.cost}`;
        b.append(text('rr-g-key', String(si * 3 + pi + 1)), text('rr-g-name', part.name), text('rr-g-price', isFitted ? `Fitted · ${price}` : price), text('rr-g-does', part.does), text('rr-g-from', part.from));
        b.onclick = () => pick(part);
        col.appendChild(b);
      });
      grid.appendChild(col);
    });
    card.appendChild(grid);
    const t = built.titan;
    card.append(
      text('rr-g-titan', built.titan.name),
      text('rr-g-stats', `${t.hp} HP · punch ${t.punch[0]} to ${t.punch[1]} · finisher ${built.finisherDmg} from ${built.finisherBelowPct} % HP`),
    );
    const go = document.createElement('button');
    go.className = 'rr-e-main rr-g-go';
    go.textContent = after ? 'Done for the week (Enter)' : 'Launch the Colossus (Enter)';
    go.onclick = () => finish();
    card.appendChild(go);
    go.focus();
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
      keep(setPrepared(save));
      off();
      cleanup();
      resolve(fitted);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return session?.pause();
      if (e.key === 'Enter' && document.activeElement?.classList.contains('rr-g-part') !== true) {
        e.preventDefault();
        return finish();
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= 9) {
        const slot = SLOTS[Math.floor((n - 1) / 3)]!;
        pick(PARTS[slot][(n - 1) % 3]!);
      }
    };
    window.addEventListener('keydown', onKey);
    draw();
    if (AUTO_BOT) void autoFit(def).then((want) => {
      for (const p of want) pick(p);
      window.setTimeout(finish, 60);
    });
  });
}

/** The auto-driving bot buys and fits what its giant bot would fit, part by part, keeping the foam part where the budget falls short. */
async function autoFit(def: GiantDef): Promise<PartDef[]> {
  const [{ EPISODE_BOTS }, { seedRng }, { partsOf }] = await Promise.all([import('../bots/episodeBots'), import('../sim/rng'), import('../sim/garage')]);
  const bot = EPISODE_BOTS.find((b) => b.name === AUTO_BOT) ?? EPISODE_BOTS[EPISODE_BOTS.length - 1]!;
  const [loadout] = bot.giant.fit(def, seedRng(1));
  return partsOf(loadout);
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
.rr-garage { background: repeating-linear-gradient(90deg,#ffffff06 0 2px,transparent 2px 60px),linear-gradient(160deg,#2a2620,#14161c 70%); overflow-y: auto; justify-content: safe center; gap: 10px; }
.rr-g-where { font-size: 13px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.8; }
.rr-g-title { font-weight: 900; font-size: clamp(20px, 2.4vw, 34px); text-align: center; }
.rr-g-next { font-size: 14px; opacity: 0.85; text-align: center; }
.rr-g-budget { font-size: 14px; color: #ffd27a; text-align: center; max-width: 90vw; }
.rr-g-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; width: min(1100px, 94vw); }
.rr-g-slot { display: flex; flex-direction: column; gap: 8px; }
.rr-g-part { position: relative; text-align: left; font: inherit; color: inherit; background: #ffffff0e; border: 1px solid #ffffff33; border-radius: 10px; padding: 8px 10px 8px 34px; cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
.rr-g-part:hover:not(:disabled), .rr-g-part:focus { border-color: #f4f1ea; outline: none; }
.rr-g-part.fitted { background: #ffd27a22; border-color: #ffd27a; }
.rr-g-part.short { opacity: 0.45; cursor: not-allowed; }
.rr-g-key { position: absolute; left: 10px; top: 8px; font-weight: 800; opacity: 0.7; }
.rr-g-name { font-weight: 800; font-size: 15px; }
.rr-g-price { font-size: 12px; color: #ffd27a; }
.rr-g-does { font-size: 13px; opacity: 0.9; }
.rr-g-from { font-size: 11px; opacity: 0.6; font-style: italic; }
.rr-g-titan { font-weight: 800; font-size: clamp(15px, 1.6vw, 20px); text-align: center; }
.rr-g-stats { font-size: 13px; opacity: 0.85; }
.rr-g-go { font: 700 15px system-ui, sans-serif; padding: 9px 18px; border-radius: 8px; cursor: pointer; }
.rr-g-go:focus { outline: 3px solid #f4f1ea; outline-offset: 2px; }
@media (max-width: 760px) { .rr-g-grid { grid-template-columns: 1fr; } }
`;
  document.head.appendChild(s);
}
