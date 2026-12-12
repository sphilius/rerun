import { audio } from './audio';
import { loadSave, type SaveData } from '../save/save';
import { SHOW, SIGHTING_SCRIPTS } from '../story';
import { cityModel, fogged, pinByKey, routeBetween, weekOf, ROADS, TRAM, type CityModel, type DistrictView, type SightingPin } from './view/cityMap';
import { DISTRICTS, SIGHTING_ROUNDS, type DistrictId } from '../sim/episode';
import { AUTO_BOT } from './autodrive';
import { RENEWAL_SLIP } from './view/renewal';

/** R20.1: where the crew's van was last parked, for this page. */
let vanAt: DistrictId = 'backlot';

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
  void audio.playPlace({ kind: 'city' });
  return new Promise((resolve) => {
    let leaving = false;
    const choose = (c: MapChoice) => {
      if (leaving) return;
      leaving = true;
      window.removeEventListener('keydown', onKey);
      // R20.1: the van drives to the district first, then the scene starts.
      const to = c.kind === 'sighting' ? picked?.def.district : c.kind === 'play' ? DISTRICTS.find((d) => d.episodes?.includes(c.id))?.id : undefined;
      const ms = to && AUTO_BOT === null ? drive(to) : 0;
      window.setTimeout(() => {
        audio.stopMusic();
        el.remove();
        resolve(c);
      }, ms);
    };
    const side = div('cm-side');
    let picked: SightingPin | null = null;
    const pick = (p: SightingPin | null) => {
      picked = p;
      el.querySelectorAll('.cm-pin.on').forEach((b) => b.classList.remove('on'));
      if (p) el.querySelector(`[data-sighting="${p.def.id}"]`)?.classList.add('on');
      if (p) drive(p.def.district);
      side.replaceChildren(...sidePanel(model, p, choose));
      side.querySelector<HTMLElement>('.cm-play')?.focus();
    };
    const top = div('cm-top');
    const back = btn('cm-back', `Back to ${SHOW.service} (Esc)`, () => choose({ kind: 'home' }));
    top.append(text('cm-title', 'City map'), text('cm-week', `Week ${Math.min(5, weekOf(save))}`), text('cm-sum', summary(model)), back);
    const board = div('cm-board');
    board.appendChild(citySvg(model));
    const van = div('cm-van');
    van.title = "The crew's van";
    const place = (id: DistrictId) => {
      const d = DISTRICTS.find((x) => x.id === id)!;
      van.style.left = `${d.at[0]}%`;
      van.style.top = `${d.at[1] + 9}%`;
    };
    place(vanAt);
    // Drives the van along the roads to `to`, a leg at a time; returns how long it takes.
    const LEG = 380;
    let legs: number[] = [];
    const drive = (to: DistrictId): number => {
      legs.forEach((t) => clearTimeout(t));
      const route = routeBetween(vanAt, to).slice(1);
      legs = route.map((id, i) => window.setTimeout(() => place(id), i * LEG));
      vanAt = to;
      return route.length * LEG + 150;
    };
    for (const d of model.districts) board.appendChild(districtEl(d, pick, choose));
    board.appendChild(van);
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

/** R20.1: the drawn city under the districts: a river, blocks of buildings, the roads between districts and the tram line. */
function citySvg(model: CityModel): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.classList.add('cm-svg');
  const el = (tag: string, attrs: Record<string, string | number>) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    svg.appendChild(e);
    return e;
  };
  el('path', { d: 'M -2 92 C 20 84, 30 98, 52 92 S 80 80, 102 88 L 102 102 L -2 102 Z', fill: '#16233a', opacity: 0.9 });
  el('path', { d: 'M -2 92 C 20 84, 30 98, 52 92 S 80 80, 102 88', fill: 'none', stroke: '#2f6fde55', 'stroke-width': 0.4 });
  // Blocks of buildings, the same every time: a lattice with gaps, nudged by a fixed hash.
  for (let gx = 0; gx < 20; gx++) {
    for (let gy = 0; gy < 17; gy++) {
      const h = (gx * 73 + gy * 151) % 97;
      if (h < 30) continue;
      const x = gx * 5 + (h % 3) * 0.4;
      const y = gy * 5.2 + ((h >> 2) % 3) * 0.3;
      if (y > 84 + Math.sin(x / 9) * 4) continue;
      el('rect', { x, y, width: 3 + (h % 4) * 0.35, height: 3 + ((h >> 1) % 4) * 0.4, fill: h % 11 === 0 ? '#2a2236' : '#1b1a24', rx: 0.3 });
      if (h % 7 === 0) el('rect', { x: x + 1, y: y + 1, width: 0.6, height: 0.6, fill: '#ffd27a', opacity: 0.55 });
    }
  }
  const at = (id: DistrictId) => DISTRICTS.find((d) => d.id === id)!.at;
  for (const [a, b] of ROADS) {
    const [x1, y1] = at(a);
    const [x2, y2] = at(b);
    el('line', { x1, y1, x2, y2, stroke: '#3a3846', 'stroke-width': 2.2, 'stroke-linecap': 'round' });
    el('line', { x1, y1, x2, y2, stroke: '#ffd27a55', 'stroke-width': 0.25, 'stroke-dasharray': '1.2 1.2' });
  }
  const tram = TRAM.map((id) => at(id).join(',')).join(' ');
  el('polyline', { points: tram, fill: 'none', stroke: '#b45be088', 'stroke-width': 0.5, 'stroke-dasharray': '0.4 0.9' });
  for (const d of model.districts) {
    const [x, y] = d.def.at;
    el('ellipse', { cx: x, cy: y, rx: 11, ry: 9, fill: d.episodes.length ? '#ffd27a' : '#b45be0', opacity: fogged(d) ? 0.03 : 0.08 });
  }
  return svg;
}

function districtEl(d: DistrictView, pick: (p: SightingPin) => void, choose: (c: MapChoice) => void): HTMLElement {
  const box = div(`cm-district${d.episodes.length ? ' ep' : ''}${fogged(d) ? ' fog' : ''}`);
  box.style.left = `${d.def.at[0]}%`;
  box.style.top = `${d.def.at[1]}%`;
  box.appendChild(text('cm-dname', d.def.name));
  for (const { ep, aired, best } of d.episodes) {
    const pin = btn('cm-ep', `Episode ${ep.number}: ${ep.title}${best !== null ? ` · best ${best}` : ''}`, () => aired && choose({ kind: 'play', id: ep.id }));
    pin.disabled = !aired;
    box.appendChild(pin);
  }
  for (const p of d.sightings) {
    if (p.state === 'unseen') continue;
    const what = p.def.kind === 'investigation' ? 'Lead: a man missing' : p.def.kind === 'rescue' ? 'Rescue: people trapped' : 'Greylings sighted';
    const slip = p.slipping;
    const b = btn(`cm-pin ${p.state} ${p.def.kind}${slip ? ' slipping' : ''}`, `${p.key}  ${p.state === 'cleared' ? `Answered · best ${p.best}` : what}${slip ? ` · renewal −${RENEWAL_SLIP}` : ''}`, () => pick(p));
    b.dataset.sighting = p.def.id;
    box.appendChild(b);
  }
  const unseen = d.sightings.filter((p) => p.state === 'unseen').length;
  if (fogged(d)) box.appendChild(text('cm-quiet', 'Unexplored'));
  else if (unseen && !d.sightings.some((p) => p.state !== 'unseen')) box.appendChild(text('cm-quiet', 'Quiet, for now'));
  return box;
}

function sidePanel(model: CityModel, p: SightingPin | null, choose: (c: MapChoice) => void): HTMLElement[] {
  if (!p) return [text('cm-s-head', 'Nothing to answer'), text('cm-s-line', model.sighted ? 'Every sighting so far is answered. More come in after each episode.' : 'Sightings come in after each episode you win.')];
  const district = model.districts.find((d) => d.def.id === p.def.district)!;
  const script = SIGHTING_SCRIPTS[p.def.id];
  const line = script?.scenes[0]?.lines[0]?.text ?? '';
  const out = [text('cm-s-head', script?.title ?? district.def.name), text('cm-s-blurb', district.def.blurb), text('cm-s-line', line)];
  const kind = p.def.kind;
  out.push(text('cm-s-kind', kind === 'investigation' ? 'Investigation' : kind === 'rescue' ? 'Rescue' : 'Sighting'));
  // R49.3: each Greyling is its own unit now; the count and the rounds come from the fight.
  const fight = p.def.ep.phases[0]?.kind === 'battle' ? p.def.ep.phases[0].fight : undefined;
  const foes = `${fight?.squads?.length ?? 0} Greylings, ${fight?.maxRounds ?? SIGHTING_ROUNDS} rounds`;
  out.push(
    text(
      'cm-s-meta',
      kind === 'investigation'
        ? `Look round first: three clues and a witness. Work out where they hide and the crew catches them with their backs turned. Then ${foes}.`
        : kind === 'rescue'
          ? `Three people trapped on the floor. Step onto each one to bring them out (+8 ratings) before a Greyling gets next to them. ${foes}.`
          : `${foes}, no monster.`,
    ),
  );
  out.push(text('cm-s-meta', 'Its ratings go to the Garage, not the season score.'));
  if (p.slipping) out.push(text('cm-s-meta cm-s-slip', `Left behind since a later episode aired: Evermore's renewal meter is down ${RENEWAL_SLIP} until you answer it.`));
  if (p.state === 'cleared') {
    out.push(text('cm-s-meta', `Your best: ${p.best} ratings. ${p.lost ? `${p.lost} of them were destroyed and won't come home.` : 'Everyone in it is coming home.'}`));
  }
  const verb = kind === 'investigation' ? 'Investigate' : kind === 'rescue' ? 'Go to the rescue' : 'Answer it';
  out.push(btn('cm-play', p.state === 'cleared' ? '▶  Play again (Enter)' : `▶  ${verb} (Enter)`, () => choose({ kind: 'sighting', id: p.def.id })));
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
  background: radial-gradient(circle at 82% 58%, #5a3a6a55, transparent 30%), radial-gradient(circle at 62% 30%, #2a3a5a66, transparent 28%), linear-gradient(160deg, #15131c, #0b0a10); }
.cm-district { z-index: 2; }
.cm-svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.cm-week { font-weight: 800; font-size: 13px; padding: 3px 10px; border-radius: 999px; background: #ffd27a22; color: #ffd27a; letter-spacing: 0.08em; text-transform: uppercase; }
.cm-district.fog { filter: blur(0.6px) grayscale(0.8); opacity: 0.55; border-style: dashed; }
.cm-van { position: absolute; z-index: 3; width: 34px; height: 20px; margin: -10px 0 0 -17px; border-radius: 6px 9px 4px 4px; pointer-events: none;
  background: linear-gradient(90deg, #e63946 0 20%, #2f6fde 20% 40%, #f4c430 40% 60%, #2fa84f 60% 80%, #ee6fb0 80%); box-shadow: 0 3px 0 #000a, 0 0 14px #ffffff55;
  transition: left 0.38s ease-in-out, top 0.38s ease-in-out; }
.cm-van::before, .cm-van::after { content: ''; position: absolute; bottom: -5px; width: 8px; height: 8px; border-radius: 50%; background: #111; border: 2px solid #888; }
.cm-van::before { left: 4px; } .cm-van::after { right: 4px; }
.cm-district { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; gap: 4px; align-items: stretch; min-width: 150px; max-width: 210px; background: #16141dee; border: 1px solid #ffffff33; border-radius: 10px; padding: 8px 10px; }
.cm-district.ep { border-color: #ffd27a88; }
.cm-dname { font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; }
.cm-ep { border: 0; background: #ffd27a22; color: #ffd27a !important; border-radius: 6px; padding: 3px 6px; font-size: 12px; text-align: left; }
.cm-ep:disabled { opacity: 0.4; cursor: default; }
.cm-pin { border: 1px solid #9aa0b088; background: #9aa0b022; border-radius: 6px; padding: 4px 8px; font-size: 12px; text-align: left; }
.cm-pin.open { border-color: #b45be0; background: #b45be033; animation: cm-pulse 1.6s ease-in-out infinite; }
.cm-pin.open.rescue { border-color: #ffd23a; background: #ffd23a22; }
.cm-pin.slipping { border-color: #ff5b6b; box-shadow: 0 0 0 1px #ff5b6b66; }
.cm-s-slip { color: #ff8b96; }
.cm-pin.open.investigation { border-color: #5bc0e0; background: #5bc0e022; }
.cm-pin.cleared { opacity: 0.75; }
.cm-pin.on { outline: 2px solid #f1ede6; }
.cm-quiet { font-size: 11px; opacity: 0.45; }
@keyframes cm-pulse { 50% { box-shadow: 0 0 14px #b45be0aa; } }
.cm-side { flex: 0 0 clamp(240px, 24vw, 340px); background: #16141d; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.cm-s-head { font-weight: 900; font-size: 18px; }
.cm-s-blurb { font-size: 12px; opacity: 0.6; }
.cm-s-line { font-size: 15px; line-height: 1.45; }
.cm-s-kind { font-size: 11px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #b45be0; }
.cm-s-meta { font-size: 12px; color: #ffd27a; line-height: 1.4; }
.cm-play { border: 0; background: #f1ede6; color: #0b0a10 !important; font-weight: 800; padding: 10px 16px; border-radius: 8px; margin-top: 6px; }
`;
  document.head.appendChild(s);
}
