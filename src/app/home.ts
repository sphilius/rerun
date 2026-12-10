import { assetUrl, fetchAsset } from './assets/assets';
import { OFFLINE_NOTE, TRAILERS, trailerUrl, type Trailer } from './trailers';
import { OPENING_ASSETS, PREFETCH_AFTER_MS } from './view/prefetch';
import { audio } from './audio';
import { loadSave, type SaveData } from '../save/save';
import { crewUnlocked } from '../save/crew';
import { SHOW, cardOf, infoFor } from '../story';
import { homeModel, type HomeModel, type Tile } from './view/home';
import { ENDING_NAMES, seasonSummary } from './view/season';
import { budgetLine } from './view/garage';
import { reelLine } from './view/reel';
import { renewalFor, renewalLine, type Renewal } from './view/renewal';
import type { EpisodeInfo } from '../story/episodeInfo';

/**
 * Evermore, the streaming service in the story: the network that cancelled the
 * show now streams it. The home screen is plain DOM, so its first frame draws
 * at once with no network; the episode code loads behind it.
 */
export type HomeChoice = { kind: 'play'; id: string; resume: boolean } | { kind: 'settings' } | { kind: 'room' } | { kind: 'map' } | { kind: 'sighting'; id: string } | { kind: 'crew' };

const ART: Record<string, string> = {
  pilot: 'radial-gradient(circle at 70% 35%, #b45be0 0, #4a1f66 38%, #0d0a14 75%)',
  'previously-on': 'repeating-linear-gradient(0deg, #ffffff10 0 2px, transparent 2px 4px), linear-gradient(150deg, #5d6b7a, #1a1f27 70%)',
  cliffhanger: 'linear-gradient(170deg, #ff8a3d 0, #8a2b17 45%, #120806 80%)',
  'finale-part-one': 'repeating-linear-gradient(90deg, #e6394633 0 6px, #2f6fde33 6px 12px, #f4c43033 12px 18px, #2fa84f33 18px 24px), radial-gradient(circle at 50% 45%, #d8c8a0, #0b0a10 70%)',
  'series-finale': 'linear-gradient(115deg, #e6394688, #2f6fde88, #f4c43088, #2fa84f88, #ee6fb088), radial-gradient(circle at 50% 50%, #ffffff, #1b1b24 70%)',
};

/** R7.7: an episode's fal title card over its gradient when the card ships; the gradient alone otherwise (and while it loads). */
function artFor(id: string): string {
  const url = assetUrl(`card:${cardOf(id)}`);
  const base = ART[id] ?? '#222';
  return url ? `url("${url}") center / cover no-repeat, ${base}` : base;
}

export function showHome(root: HTMLElement, save: SaveData = loadSave()): Promise<HomeChoice> {
  ensureStyles();
  const model = homeModel(save);
  const el = div('hc-home');
  root.appendChild(el);
  // R7: the theme loops quietly under Evermore (it starts on the first key or click).
  void audio.playPlace({ kind: 'home' });
  // R35: the opening cast's files come in while the player looks around, one after another so the home screen stays quick.
  setTimeout(() => void OPENING_ASSETS.reduce((p, use) => p.then(() => fetchAsset(use)).then(() => undefined), Promise.resolve()), PREFETCH_AFTER_MS);
  return new Promise((resolve) => {
    const choose = (c: HomeChoice) => {
      audio.stopMusic();
      window.removeEventListener('keydown', onKey);
      el.remove();
      resolve(c);
    };
    let detail: HTMLElement | null = null;
    const openDetail = (t: Tile) => {
      detail?.remove();
      detail = detailPanel(t, model, choose, () => {
        detail?.remove();
        detail = null;
        focusFirst(el);
      });
      el.appendChild(detail);
      focusFirst(detail);
    };
    const openTrailers = () => {
      detail?.remove();
      detail = trailersPanel(() => {
        detail?.remove();
        detail = null;
        void audio.playPlace({ kind: 'home' });
        focusFirst(el);
      });
      el.appendChild(detail);
      focusFirst(detail);
    };
    el.append(topBar(choose, openTrailers), banner(model, choose, openDetail));
    if (model.continuing) el.appendChild(row('Continue watching', [tileEl(model.continuing, openDetail, true)]));
    el.appendChild(row(`${SHOW.name} · Season 1`, model.tiles.map((t) => tileEl(t, openDetail))));
    el.appendChild(castRow(model));
    el.appendChild(text('hc-foot', `${SHOW.service} is a made-up service, and ${SHOW.name} an original show made for this game.`));
    const onKey = (e: KeyboardEvent) => {
      const scope = detail ?? el;
      if (e.key === 'Escape' && detail) {
        e.preventDefault();
        const wasTrailers = detail.classList.contains('hc-trailers');
        detail.remove();
        detail = null;
        if (wasTrailers) void audio.playPlace({ kind: 'home' });
        focusFirst(el);
        return;
      }
      if (e.target instanceof HTMLVideoElement) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        moveFocus(scope, e.key);
        return;
      }
      if ((e.key === 'c' || e.key === 'C') && !detail) {
        e.preventDefault();
        choose({ kind: 'map' });
      }
      if ((e.key === 'j' || e.key === 'J') && !detail) {
        e.preventDefault();
        choose({ kind: 'crew' });
      }
    };
    window.addEventListener('keydown', onKey);
    focusFirst(el);
  });
}

function topBar(choose: (c: HomeChoice) => void, openTrailers: () => void): HTMLElement {
  const bar = div('hc-top');
  const brand = text('hc-brand', SHOW.service.toUpperCase());
  const nav = div('hc-nav');
  nav.append(text('hc-nav-on', 'Home'), text('hc-nav-dim', 'Originals'), text('hc-nav-dim', 'Live now'));
  const gear = btn('hc-gear', 'Settings', () => choose({ kind: 'settings' }));
  gear.dataset.row = '0';
  const room = btn('hc-gear', "Director's Room", () => choose({ kind: 'room' }));
  room.dataset.row = '0';
  // R11.3: the City map, with the Greyling sightings between episodes.
  const map = btn('hc-gear', 'City map (C)', () => choose({ kind: 'map' }));
  map.dataset.row = '0';
  // R41: the trailers, streamed from the web.
  const trailers = btn('hc-gear', '▶ Trailers', openTrailers);
  trailers.dataset.row = '0';
  // R42: the crew's jobs and skills (the Garage's crew room).
  const crew = btn('hc-gear', 'Crew (J)', () => choose({ kind: 'crew' }));
  crew.dataset.row = '0';
  // R46: the crew board opens after the Pilot; before that the button says so (it still opens, to a card that explains).
  if (!crewUnlocked(loadSave())) {
    crew.classList.add('hc-locked');
    crew.textContent = 'Crew (after the Pilot)';
    crew.title = 'Win the Pilot to open the crew board: jobs, ranks and skills.';
  }
  const right = div('hc-top-right');
  right.append(trailers, crew, map, room, gear);
  bar.append(brand, nav, right);
  return bar;
}

function banner(model: HomeModel, choose: (c: HomeChoice) => void, openDetail: (t: Tile) => void): HTMLElement {
  const b = div('hc-banner');
  const { tile, verb } = model.feature;
  b.style.setProperty('--art', artFor(tile.ep.id));
  const info = div('hc-banner-info');
  info.append(
    text('hc-tag', `An ${SHOW.service} Original · Back by popular demand`),
    text('hc-show', SHOW.name),
    text('hc-meta', '2006 · Cancelled after one season · Now streaming again'),
    text('hc-blurb', 'Twenty years ago it was cancelled mid-arc. Tonight its monsters walk out of the city’s screens, and the only people who know the moves are the original cast.'),
  );
  const buttons = div('hc-banner-buttons');
  const play = btn('hc-play', `▶  ${verb}: Episode ${tile.ep.number}, "${tile.ep.title}"`, () => choose({ kind: 'play', id: tile.ep.id, resume: verb === 'Resume' }));
  const more = btn('hc-more', 'Episode info', () => openDetail(tile));
  play.dataset.row = '1';
  more.dataset.row = '1';
  buttons.append(play, more);
  info.appendChild(buttons);
  const season = seasonSummary(loadSave());
  info.append(
    text(
      'hc-season',
      season.watched === 0
        ? `Season 1 · ${season.aired} episodes streaming now`
        : season.complete
          ? `Season 1 complete · ${season.watched} of ${season.aired} episodes watched · season score ${season.score}${season.ending ? ` · ${ENDING_NAMES[season.ending]}` : ''} · ${season.comingHome} of 213 coming home`
          : `Season 1 so far · ${season.watched} of ${season.aired} episodes watched · season score ${season.score} · ${season.comingHome} of 213 coming home`,
    ),
    ...(season.watched > 0 ? [text('hc-garage', budgetLine(loadSave()))] : []),
    renewalMeter(renewalFor(loadSave())),
  );
  b.appendChild(info);
  return b;
}

/** R44: Evermore's Renewal meter: whether the show earns a second season, and the two biggest reasons it moved. Hover lists them all. */
function renewalMeter(r: Renewal): HTMLElement {
  const box = div(`hc-renew ${r.tier}`);
  box.dataset.renewal = String(r.value);
  box.title = r.reasons.length ? r.reasons.map((x) => `${x.delta > 0 ? '+' : '−'}${Math.abs(x.delta)}  ${x.label}`).join('\n') : 'Nothing has moved it yet.';
  const head = div('hc-renew-head');
  head.append(text('hc-renew-label', 'Season 2 renewal'), text('hc-renew-tier', r.name));
  const track = div('hc-renew-track');
  const fill = div('hc-renew-fill');
  fill.style.width = `${r.value}%`;
  track.appendChild(fill);
  box.append(head, track, text('hc-renew-why', renewalLine(r)));
  return box;
}

function row(title: string, items: HTMLElement[]): HTMLElement {
  const r = div('hc-row');
  const list = div('hc-tiles');
  list.append(...items);
  r.append(text('hc-row-title', title), list);
  return r;
}

function tileEl(t: Tile, open: (t: Tile) => void, continuing = false): HTMLElement {
  const el = document.createElement('button');
  el.className = `hc-tile${t.state === 'unaired' ? ' unaired' : ''}`;
  el.dataset.row = String(continuing ? 2 : 3);
  el.dataset.episode = t.ep.id;
  const art = div('hc-art');
  art.style.background = artFor(t.ep.id);
  art.append(text('hc-art-num', String(t.ep.number)), text('hc-art-mon', t.ep.monster));
  if (t.state === 'unaired') art.appendChild(text('hc-badge', 'Coming next week'));
  else if (t.slot) art.appendChild(text('hc-badge slot', t.slot));
  if (t.ending) art.appendChild(text('hc-badge ending', t.ending === 'end' ? 'The true ending' : 'Renewed'));
  el.appendChild(art);
  if (t.chapters.length) el.appendChild(chapterBar(t));
  el.append(
    text('hc-tile-title', `${t.ep.number}. ${t.ep.title}`),
    text('hc-tile-syn', t.state === 'unaired' ? t.ep.teaser : t.ep.synopsis),
    text('hc-tile-meta', t.state === 'unaired' ? 'Not aired yet' : t.best !== null ? `Your best: ${t.best} ratings` : 'New episode'),
  );
  if (t.dial) el.appendChild(text('hc-tile-dial', `Tonight's audience: ${t.dial.name}`));
  if (t.reel) el.appendChild(text('hc-tile-dial', t.reel.runs ? `Loopwyrm has seen ${t.reel.reel.length} of your mixes` : 'Loopwyrm has the 2006 reel'));
  el.onclick = () => open(t);
  return el;
}

/** The episode's chapters as marks on a scrubber, filled to where you left off. */
function chapterBar(t: Tile): HTMLElement {
  const bar = div('hc-chapters');
  for (const c of t.chapters) {
    const seg = div('hc-ch');
    seg.style.flexGrow = String(c.width);
    seg.title = c.label;
    const fill = div('hc-ch-fill');
    const p = t.progress ?? (t.state === 'watched' ? 1 : 0);
    fill.style.width = `${Math.max(0, Math.min(1, (p - c.start) / c.width)) * 100}%`;
    seg.appendChild(fill);
    bar.appendChild(seg);
  }
  return bar;
}

function castRow(model: HomeModel): HTMLElement {
  const items = model.cast.map((c) => {
    const card = div(`hc-cast c-${c.colour.toLowerCase()}`);
    card.append(text('hc-cast-col', c.colour), text('hc-cast-name', c.name), text('hc-cast-joins', `From episode ${c.joins}`));
    return card;
  });
  return row('The original cast', items);
}

function detailPanel(t: Tile, _model: HomeModel, choose: (c: HomeChoice) => void, close: () => void): HTMLElement {
  const shade = div('hc-detail');
  const card = div('hc-detail-card');
  const art = div('hc-art big');
  art.style.background = artFor(t.ep.id);
  art.append(text('hc-art-num', String(t.ep.number)), text('hc-art-mon', t.ep.monster));
  const info = t.state === 'unaired' ? undefined : infoFor(t.ep.id);
  card.append(art, text('hc-show small', `Episode ${t.ep.number}: "${t.ep.title}"`), text('hc-blurb', t.state === 'unaired' ? t.ep.teaser : (info?.listing ?? t.ep.synopsis)));
  if (t.state !== 'unaired') {
    // Item 8 (owner, 9 Dec): Episode info is the production's own paperwork, not the beat list.
    if (info) card.appendChild(infoSheets(info));
    if (t.best !== null) card.appendChild(text('hc-tile-meta', `Your best: ${t.best} ratings${t.slot ? ` · ${t.slot}` : ''}${t.ending ? ` · ${ENDING_NAMES[t.ending]}` : ''}`));
    if (t.endings.length === 1) card.appendChild(text('hc-tile-meta', 'There is another ending.'));
    if (t.reel) card.appendChild(text('hc-tile-dial', reelLine(t.reel)));
    if (t.dial) card.appendChild(text('hc-tile-dial', `Tonight's audience: ${t.dial.name} (level ${t.dial.level} of 3${t.dial.measured ? `, from your ratings in "${t.dial.from}"` : ', a normal night until you finish the episode before'}). ${t.dial.effect}`));
  } else {
    card.appendChild(text('hc-tile-meta', 'Not aired yet. Coming next week.'));
  }
  const buttons = div('hc-banner-buttons');
  if (t.state !== 'unaired') {
    if (t.progress !== null) buttons.appendChild(btn('hc-play', '▶  Resume', () => choose({ kind: 'play', id: t.ep.id, resume: true })));
    buttons.appendChild(btn(t.progress !== null ? 'hc-more' : 'hc-play', t.progress !== null ? 'Start over' : '▶  Play', () => choose({ kind: 'play', id: t.ep.id, resume: false })));
  }
  buttons.appendChild(btn('hc-more', 'Close (Esc)', close));
  for (const b of Array.from(buttons.children)) (b as HTMLElement).dataset.row = '9';
  card.appendChild(buttons);
  shade.appendChild(card);
  shade.onclick = (e) => {
    if (e.target === shade) close();
  };
  return shade;
}

/** The call sheet (real tips, as staging notes) and the archive clipping (lore) of an aired episode. */
export function infoSheets(info: EpisodeInfo): HTMLElement {
  const box = div('hc-info');
  const sheet = div('hc-info-sheet');
  sheet.appendChild(text('hc-info-head', info.callSheet.heading));
  const notes = document.createElement('ul');
  notes.className = 'hc-info-notes';
  for (const n of info.callSheet.notes) {
    const li = document.createElement('li');
    li.textContent = n;
    notes.appendChild(li);
  }
  sheet.appendChild(notes);
  const clip = div('hc-info-clip');
  clip.append(text('hc-info-source', `From the archive: ${info.archive.source}`), text('hc-info-quote', info.archive.text));
  box.append(sheet, clip);
  return box;
}

/** R41: the trailers, newest first; picking one plays it full width in the same card, with the browser's own controls. */
export function trailersPanel(close: () => void, list: readonly Trailer[] = TRAILERS): HTMLElement {
  audio.stopMusic();
  const shade = div('hc-detail hc-trailers');
  const card = div('hc-detail-card hc-trailer-card');
  const player = document.createElement('video');
  player.className = 'hc-trailer-video';
  player.controls = true;
  player.playsInline = true;
  player.preload = 'none';
  const status = text('hc-tile-meta hc-trailer-status', '');
  const nowTitle = text('hc-show small', list[0]?.title ?? 'Trailers');
  const play = (t: Trailer) => {
    nowTitle.textContent = t.title;
    status.textContent = '';
    player.poster = trailerUrl(t.poster);
    player.src = trailerUrl(t.file);
    void player.play().catch(() => undefined);
  };
  player.onerror = () => {
    status.textContent = OFFLINE_NOTE;
  };
  if (list[0]) player.poster = trailerUrl(list[0].poster);
  const pick = div('hc-trailer-list');
  for (const t of list) {
    const b = btn('hc-trailer-pick', '', () => play(t));
    b.append(text('hc-tile-title', `▶  ${t.title}`), text('hc-tile-meta', t.note));
    b.dataset.row = '8';
    b.dataset.trailer = t.id;
    pick.appendChild(b);
  }
  const buttons = div('hc-banner-buttons');
  const shut = btn('hc-more', 'Close (Esc)', () => {
    player.pause();
    close();
  });
  shut.dataset.row = '9';
  buttons.appendChild(shut);
  card.append(nowTitle, player, status, pick, buttons);
  shade.appendChild(card);
  shade.onclick = (e) => {
    if (e.target === shade) {
      player.pause();
      close();
    }
  };
  return shade;
}

/** Arrow keys move between focusable buttons: left and right within a row, up and down to the nearest one in the next row. */
function moveFocus(scope: HTMLElement, key: string): void {
  const items = Array.from(scope.querySelectorAll<HTMLElement>('button[data-row]'));
  if (!items.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !items.includes(cur)) return items[0]!.focus();
  const r = cur.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const row = Number(cur.dataset.row);
  let best: HTMLElement | null = null;
  let bestD = Infinity;
  for (const it of items) {
    if (it === cur) continue;
    const q = it.getBoundingClientRect();
    const x = q.left + q.width / 2;
    const y = q.top + q.height / 2;
    const ir = Number(it.dataset.row);
    const ok =
      key === 'ArrowLeft' ? ir === row && x < cx : key === 'ArrowRight' ? ir === row && x > cx : key === 'ArrowUp' ? ir < row : ir > row;
    if (!ok) continue;
    const d = key === 'ArrowUp' || key === 'ArrowDown' ? Math.abs(ir - row) * 10000 + Math.abs(x - cx) : Math.abs(x - cx) + Math.abs(y - cy);
    if (d < bestD) {
      bestD = d;
      best = it;
    }
  }
  best?.focus();
  best?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function focusFirst(scope: HTMLElement): void {
  const first = scope.querySelector<HTMLElement>('.hc-play') ?? scope.querySelector<HTMLElement>('.hc-trailer-pick') ?? scope.querySelector<HTMLElement>('button[data-row]');
  first?.focus();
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
.hc-home { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; background: #0b0a10; font-family: system-ui, sans-serif; color: #f1ede6; padding-bottom: 40px; }
.hc-home button { font: inherit; color: inherit; cursor: pointer; }
.hc-home button:focus-visible, .hc-home button:focus { outline: 3px solid #f1ede6; outline-offset: 2px; }
.hc-top { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; gap: 28px; padding: 14px clamp(16px, 4vw, 56px); background: linear-gradient(#0b0a10, #0b0a10e0 70%, transparent); }
.hc-brand { font-weight: 900; letter-spacing: 0.32em; font-size: clamp(18px, 1.8vw, 26px); color: #ffd27a; text-shadow: 0 0 18px #ffb34766; }
.hc-nav { display: flex; gap: 18px; font-size: 14px; flex: 1; }
.hc-nav-on { font-weight: 700; }
.hc-nav-dim { opacity: 0.45; }
.hc-top-right { display: flex; gap: 8px; }
.hc-gear { border: 1px solid #ffffff44; background: #ffffff10; border-radius: 8px; padding: 6px 12px; }
.hc-gear.hc-locked { opacity: 0.55; border-style: dashed; }
.hc-banner { position: relative; min-height: clamp(300px, 52vh, 620px); display: flex; align-items: flex-end; padding: 0 clamp(16px, 4vw, 56px) 36px; background: linear-gradient(90deg, #0b0a10 0, #0b0a10cc 35%, transparent 70%), linear-gradient(0deg, #0b0a10 0, transparent 40%), var(--art); }
.hc-banner-info { max-width: min(640px, 92vw); display: flex; flex-direction: column; gap: 10px; }
.hc-tag { font-size: 12px; text-transform: uppercase; letter-spacing: 0.18em; color: #ffd27a; }
.hc-show { font-weight: 900; font-size: clamp(36px, 5.4vw, 84px); line-height: 1; background: linear-gradient(90deg,#e63946,#2f6fde,#f4c430,#2fa84f,#ee6fb0); -webkit-background-clip: text; background-clip: text; color: transparent; }
.hc-show.small { font-size: clamp(22px, 2.4vw, 34px); }
.hc-meta { font-size: 13px; opacity: 0.7; }
.hc-blurb { font-size: clamp(14px, 1.2vw, 17px); line-height: 1.45; opacity: 0.9; }
.hc-info { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
.hc-info-sheet { background: #f1ede6; color: #1b1a20; border-radius: 6px; padding: 10px 14px; font-family: 'Courier New', ui-monospace, monospace; font-size: 13px; line-height: 1.45; box-shadow: 0 2px 10px #0008; }
.hc-info-head { font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid #1b1a2055; padding-bottom: 4px; margin-bottom: 6px; }
.hc-info-notes { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
.hc-info-clip { border-left: 3px solid #ffd27a; padding: 4px 0 4px 12px; }
.hc-info-source { font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; color: #ffd27a; margin-bottom: 4px; }
.hc-info-quote { font-style: italic; font-size: 14px; line-height: 1.45; opacity: 0.9; }
.hc-banner-buttons { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 6px; }
.hc-season { font-size: 13px; color: #ffd27a; letter-spacing: 0.02em; }
.hc-garage { font-size: 12px; opacity: 0.8; }
.hc-renew { width: min(420px, 100%); margin-top: 4px; display: flex; flex-direction: column; gap: 4px; cursor: help; }
.hc-renew-head { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; }
.hc-renew-label { opacity: 0.75; }
.hc-renew-tier { font-weight: 700; color: var(--renew); }
.hc-renew-track { position: relative; height: 8px; border-radius: 999px; background: #ffffff1f; overflow: hidden; box-shadow: inset 0 1px 2px #0008;
  background-image: linear-gradient(90deg, transparent calc(25% - 1px), #ffffff40 25%, transparent calc(25% + 1px), transparent calc(50% - 1px), #ffffff40 50%, transparent calc(50% + 1px), transparent calc(75% - 1px), #ffffff40 75%, transparent calc(75% + 1px)); }
.hc-renew-fill { height: 100%; border-radius: 999px; background: var(--renew); box-shadow: 0 0 10px var(--renew); transition: width 0.6s ease-out; }
.hc-renew-why { font-size: 12px; opacity: 0.8; }
.hc-renew.watch { --renew: #ff5b6b; }
.hc-renew.bubble { --renew: #ffb13d; }
.hc-renew.trending { --renew: #7ad7ff; }
.hc-renew.likely { --renew: #5fe08a; }
.hc-play { border: 0; background: #f1ede6; color: #0b0a10 !important; font-weight: 800; padding: 10px 20px; border-radius: 8px; font-size: clamp(14px, 1.1vw, 17px); }
.hc-more { border: 1px solid #ffffff55; background: #ffffff18; padding: 10px 18px; border-radius: 8px; }
.hc-row { padding: 18px clamp(16px, 4vw, 56px) 0; }
.hc-row-title { font-weight: 800; font-size: clamp(15px, 1.3vw, 20px); margin-bottom: 10px; }
.hc-tiles { display: flex; gap: 14px; overflow-x: auto; padding: 4px 4px 10px; }
.hc-tile { flex: 0 0 clamp(220px, 21vw, 340px); text-align: left; border: 0; background: #16141d; border-radius: 10px; padding: 0 0 12px; display: flex; flex-direction: column; gap: 6px; overflow: hidden; transition: transform 0.15s; }
.hc-tile:hover, .hc-tile:focus { transform: translateY(-3px); }
.hc-tile.unaired { opacity: 0.6; }
.hc-tile > div:not(.hc-art):not(.hc-chapters) { padding: 0 12px; }
.hc-art { position: relative; aspect-ratio: 16 / 9; display: flex; align-items: flex-end; justify-content: space-between; padding: 8px 12px; box-sizing: border-box; }
.hc-art.big { border-radius: 10px; width: 100%; }
.hc-art-num { font-weight: 900; font-size: clamp(40px, 4vw, 64px); line-height: 0.9; opacity: 0.9; text-shadow: 0 2px 10px #000; }
.hc-art-mon { font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; font-size: 12px; text-shadow: 0 1px 6px #000; }
.hc-badge { position: absolute; top: 8px; left: 8px; font-size: 11px; font-weight: 800; background: #000000aa; border: 1px solid #ffffff55; border-radius: 4px; padding: 2px 6px; text-transform: uppercase; letter-spacing: 0.08em; }
.hc-badge.ending { top: auto; bottom: 8px; background: #ffffffdd; color: #0b0a10; }
.hc-badge.slot { background: #ffd27a; color: #0b0a10; border-color: #ffd27a; }
.hc-chapters { display: flex; gap: 2px; height: 4px; margin: 0 !important; padding: 0 !important; }
.hc-ch { background: #ffffff2a; position: relative; overflow: hidden; }
.hc-ch-fill { position: absolute; inset: 0 auto 0 0; background: #e63946; }
.hc-tile-title { font-weight: 800; font-size: clamp(14px, 1.1vw, 16px); }
.hc-tile-syn { font-size: 13px; opacity: 0.8; line-height: 1.35; }
.hc-tile-meta { font-size: 12px; opacity: 0.6; }
.hc-tile-dial { font-size: 12px; color: #ffd27a; padding: 0 10px 8px; }
.hc-cast { flex: 0 0 clamp(150px, 13vw, 200px); background: #16141d; border-radius: 10px; padding: 10px 12px; border-top: 4px solid var(--c); display: flex; flex-direction: column; gap: 3px; }
.hc-cast.c-red { --c: #e63946; } .hc-cast.c-blue { --c: #2f6fde; } .hc-cast.c-yellow { --c: #f4c430; } .hc-cast.c-green { --c: #2fa84f; } .hc-cast.c-pink { --c: #ee6fb0; }
.hc-cast-col { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: var(--c); font-weight: 800; }
.hc-cast-name { font-weight: 700; font-size: 14px; }
.hc-cast-joins { font-size: 12px; opacity: 0.6; }
.hc-foot { padding: 28px clamp(16px, 4vw, 56px) 0; font-size: 11px; opacity: 0.45; }
.hc-detail { position: fixed; inset: 0; z-index: 10; background: #000000b0; display: flex; align-items: center; justify-content: center; padding: 20px; }
.hc-detail-card { width: min(560px, 94vw); max-height: 90vh; overflow-y: auto; background: #16141d; border-radius: 14px; padding: 18px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 20px 60px #000; }
.hc-trailer-card { width: min(1100px, 96vw); }
.hc-trailer-video { width: 100%; aspect-ratio: 16 / 9; background: #000; border-radius: 10px; }
.hc-trailer-list { display: flex; gap: 10px; flex-wrap: wrap; }
.hc-trailer-pick { flex: 1 1 240px; text-align: left; border: 1px solid #ffffff33; background: #ffffff10; border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px; }
.hc-trailer-status { color: #ffd27a; opacity: 1; }
`;
  document.head.appendChild(s);
}
