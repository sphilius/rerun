import { audio, HOME_LOOP_FROM } from './audio';
import { loadSave, type SaveData } from '../save/save';
import { SHOW, SIGHTING_SCRIPTS } from '../story';
import { cityModel, pinByKey, type CityModel, type DistrictView, type SightingPin } from './view/cityMap';

/**
 * The City map (R11.3), from Evermore's home screen (C): the six districts,
 * where each episode happened, and the Greyling sightings the crew can answer
 * between episodes. Plain DOM like the home screen. Click a sighting or press
 * its number to see it, Enter or Play to play it, Esc to go back.
 */
export type MapChoice = { kind: 'sighting'; id: string } | { kind: 'play'; id: string } | { kind: 'home' };

export function showCityMap(root: HTMLElement, save: SaveData = loadSave()): Promise<MapChoice> {
  ensureStyles();
  const model = cityModel(save);
  const el = div('cm-map');
  root.appendChild(el);
  void audio.playMusic('music:theme', { loop: true, from: HOME_LOOP_FROM });
  return new Promise((resolve) => {
    const choose = (c: MapChoice) => {
      audio.stopMusic();
      window.removeEventListener('keydown', onKey);
      el.remove();
      resolve(c);
    };
    const side = div('cm-side');
    let picked: SightingPin | null = null;
    const pick = (p: SightingPin | null) => {
      picked = p;
      el.querySelectorAll('.cm-pin.on').forEach((b) => b.classList.remove('on'));
      if (p) el.querySelector(`[data-sighting="${p.def.id}"]`)?.classList.add('on');
      side.replaceChildren(...sidePanel(model, p, choose));
      side.querySelector<HTMLElement>('.cm-play')?.focus();
    };
    const top = div('cm-top');
    const back = btn('cm-back', `Back to ${SHOW.service} (Esc)`, () => choose({ kind: 'home' }));
    top.append(text('cm-title', 'City map'), text('cm-sum', summary(model)), back);
    const board = div('cm-board');
    for (const d of model.districts) board.appendChild(districtEl(d, pick, choose));
    const body = div('cm-body');
    body.append(board, side);
    el.append(top, body);
    const first = model.districts.flatMap((d) => d.sightings).find((p) => p.def === model.next) ?? null;
    pick(first);
    if (!first) back.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        choose({ kind: 'home' });
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1) {
        const p = pinByKey(model, n);
        if (p) {
          e.preventDefault();
          pick(p);
        }
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const open = model.districts.flatMap((d) => d.sightings).filter((p) => p.key !== null).sort((a, b) => a.key! - b.key!);
        if (!open.length) return;
        const at = picked ? open.indexOf(picked) : -1;
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        pick(open[(at + step + open.length) % open.length]!);
      }
    };
    window.addEventListener('keydown', onKey);
  });
}

function summary(model: CityModel): string {
  if (!model.sighted) return 'No Greylings sighted yet. Win the Pilot, and the city starts calling in.';
  return `${model.cleared} of ${model.sighted} sightings answered · they have earned ${model.ratings} ratings for the Garage`;
}

function districtEl(d: DistrictView, pick: (p: SightingPin) => void, choose: (c: MapChoice) => void): HTMLElement {
  const box = div(`cm-district${d.episode ? ' ep' : ''}`);
  box.style.left = `${d.def.at[0]}%`;
  box.style.top = `${d.def.at[1]}%`;
  box.appendChild(text('cm-dname', d.def.name));
  if (d.episode) {
    const { ep, aired, best } = d.episode;
    const pin = btn('cm-ep', `Episode ${ep.number}: ${ep.title}${best !== null ? ` · best ${best}` : ''}`, () => aired && choose({ kind: 'play', id: ep.id }));
    pin.disabled = !aired;
    box.appendChild(pin);
  }
  for (const p of d.sightings) {
    if (p.state === 'unseen') continue;
    const b = btn(`cm-pin ${p.state}`, `${p.key}  ${p.state === 'cleared' ? `Answered · best ${p.best}` : 'Greylings sighted'}`, () => pick(p));
    b.dataset.sighting = p.def.id;
    box.appendChild(b);
  }
  const unseen = d.sightings.filter((p) => p.state === 'unseen').length;
  if (unseen && !d.sightings.some((p) => p.state !== 'unseen')) box.appendChild(text('cm-quiet', 'Quiet, for now'));
  return box;
}

function sidePanel(model: CityModel, p: SightingPin | null, choose: (c: MapChoice) => void): HTMLElement[] {
  if (!p) return [text('cm-s-head', 'Nothing to answer'), text('cm-s-line', model.sighted ? 'Every sighting so far is answered. More come in after each episode.' : 'Sightings come in after each episode you win.')];
  const district = model.districts.find((d) => d.def.id === p.def.district)!;
  const script = SIGHTING_SCRIPTS[p.def.id];
  const line = script?.scenes[0]?.lines[0]?.text ?? '';
  const out = [text('cm-s-head', script?.title ?? district.def.name), text('cm-s-blurb', district.def.blurb), text('cm-s-line', line)];
  out.push(text('cm-s-meta', 'Two squads of Greylings, no monster, five rounds. Its ratings go to the Garage, not the season score.'));
  if (p.state === 'cleared') {
    out.push(text('cm-s-meta', `Your best: ${p.best} ratings. ${p.lost ? `${p.lost} of them were destroyed and won't come home.` : 'Everyone in it is coming home.'}`));
  }
  out.push(btn('cm-play', p.state === 'cleared' ? '▶  Play again (Enter)' : '▶  Answer it (Enter)', () => choose({ kind: 'sighting', id: p.def.id })));
  return out;
}

function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const d = div(cls);
  d.textContent = t;
  return d;
}

function btn(cls: string, label: string, onClick: () => void): HTMLButtonElement {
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
  s.textContent = `
.cm-map { position: absolute; inset: 0; display: flex; flex-direction: column; background: #0b0a10; color: #f1ede6; font-family: system-ui, sans-serif; overflow: hidden; }
.cm-map button { font: inherit; color: inherit; cursor: pointer; }
.cm-map button:focus-visible, .cm-map button:focus { outline: 3px solid #f1ede6; outline-offset: 2px; }
.cm-top { display: flex; align-items: center; gap: 20px; padding: 14px clamp(16px, 3vw, 40px); }
.cm-title { font-weight: 900; font-size: clamp(20px, 2vw, 30px); color: #ffd27a; letter-spacing: 0.06em; }
.cm-sum { flex: 1; font-size: 13px; opacity: 0.8; }
.cm-back { border: 1px solid #ffffff44; background: #ffffff10; border-radius: 8px; padding: 6px 12px; }
.cm-body { flex: 1; display: flex; gap: 18px; padding: 0 clamp(16px, 3vw, 40px) 20px; min-height: 0; }
.cm-board { position: relative; flex: 1; border-radius: 14px; border: 1px solid #ffffff22; overflow: hidden;
  background: repeating-linear-gradient(90deg, #ffffff08 0 2px, transparent 2px 80px), repeating-linear-gradient(0deg, #ffffff08 0 2px, transparent 2px 80px),
  radial-gradient(circle at 82% 58%, #5a3a6a55, transparent 30%), radial-gradient(circle at 62% 30%, #2a3a5a66, transparent 28%), linear-gradient(160deg, #15131c, #0b0a10); }
.cm-district { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; gap: 4px; align-items: stretch; min-width: 150px; max-width: 210px; background: #16141dee; border: 1px solid #ffffff33; border-radius: 10px; padding: 8px 10px; }
.cm-district.ep { border-color: #ffd27a88; }
.cm-dname { font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; }
.cm-ep { border: 0; background: #ffd27a22; color: #ffd27a !important; border-radius: 6px; padding: 3px 6px; font-size: 12px; text-align: left; }
.cm-ep:disabled { opacity: 0.4; cursor: default; }
.cm-pin { border: 1px solid #9aa0b088; background: #9aa0b022; border-radius: 6px; padding: 4px 8px; font-size: 12px; text-align: left; }
.cm-pin.open { border-color: #b45be0; background: #b45be033; animation: cm-pulse 1.6s ease-in-out infinite; }
.cm-pin.cleared { opacity: 0.75; }
.cm-pin.on { outline: 2px solid #f1ede6; }
.cm-quiet { font-size: 11px; opacity: 0.45; }
@keyframes cm-pulse { 50% { box-shadow: 0 0 14px #b45be0aa; } }
.cm-side { flex: 0 0 clamp(240px, 24vw, 340px); background: #16141d; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.cm-s-head { font-weight: 900; font-size: 18px; }
.cm-s-blurb { font-size: 12px; opacity: 0.6; }
.cm-s-line { font-size: 15px; line-height: 1.45; }
.cm-s-meta { font-size: 12px; color: #ffd27a; line-height: 1.4; }
.cm-play { border: 0; background: #f1ede6; color: #0b0a10 !important; font-weight: 800; padding: 10px 16px; border-radius: 8px; margin-top: 6px; }
`;
  document.head.appendChild(s);
}
