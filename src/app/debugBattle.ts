import { greedyBot, styleBot, type Bot } from '../bots/bots';
import { battleCodec } from '../save/battleCodec';
import { decodeShareCode, encodeShareCode } from '../save/shareCode';
import { seedRng, type RngState } from '../sim/rng';
import {
  COLOURS,
  FIGHTS,
  LAUGH,
  battleRules,
  actionsFor,
  readyHeroes,
  isRerun,
  legalInputs,
  mixFor,
  colourIndex,
  type BattleEvent,
  type BattleInput,
  type BattleState,
} from '../sim/battle';
import { HERO_HEX, colourName, describeEvent, describeInput } from './battleText';

/**
 * A bare debug battle screen behind `?debug=battle`, so the owner can try the
 * battle before the real UI (R3). Plain buttons. Pick who acts next (click a
 * hero card, or press R, B, Y, G, P), then an action (click, or keys 1 to 9;
 * F for the Prism Finale). Options: `&fight=pilot|duo|trio|full&seed=N`, or
 * `&code=...` to load a share code.
 */
export function startDebugBattle(root: HTMLElement, params: URLSearchParams): void {
  document.body.style.overflow = 'auto';
  root.style.position = 'static';
  root.innerHTML = '';
  const page = el('div', 'rr-page');
  root.appendChild(page);
  page.appendChild(style());

  let fightId = FIGHTS[params.get('fight') ?? ''] ? params.get('fight')! : 'duo';
  let seed = Number.parseInt(params.get('seed') ?? '', 10);
  if (!Number.isFinite(seed)) seed = 1;
  let inputs: BattleInput[] = [];
  let botRng: RngState = seedRng(seed);
  let notice = '';
  let picked = 0;

  const code = params.get('code');
  if (code) loadCode(code);

  function loadCode(text: string): void {
    try {
      const replay = decodeShareCode(text, battleCodec);
      const id = replay.rules.replace(/^battle-/, '');
      if (!FIGHTS[id]) throw new Error(`unknown fight ${replay.rules}`);
      fightId = id;
      seed = replay.seed;
      inputs = replay.inputs;
      replayAll();
      notice = `Loaded a share code: ${replay.inputs.length} inputs.`;
    } catch (e) {
      inputs = [];
      notice = `That code did not load: ${(e as Error).message}`;
    }
  }

  function replayAll(): { state: BattleState; log: BattleEvent[][] } {
    const rules = battleRules(FIGHTS[fightId]!);
    let state = rules.init(seed);
    const log: BattleEvent[][] = [];
    for (const i of inputs) {
      state = rules.step(state, i);
      log.push(state.events);
    }
    return { state, log };
  }

  function act(input: BattleInput): void {
    inputs = [...inputs, input];
    notice = '';
    render();
  }

  function botMove(bot: Bot, all = false): void {
    let { state } = replayAll();
    const rules = battleRules(FIGHTS[fightId]!);
    do {
      if (rules.isOver(state)) break;
      let input: BattleInput;
      [input, botRng] = bot.choose(state, FIGHTS[fightId]!, botRng);
      inputs = [...inputs, input];
      state = rules.step(state, input);
    } while (all);
    notice = '';
    render();
  }

  function render(): void {
    const { state, log } = replayAll();
    const rules = battleRules(FIGHTS[fightId]!);
    const fight = FIGHTS[fightId]!;
    page.querySelectorAll(':scope > :not(style)').forEach((n) => n.remove());

    const head = el('div', 'rr-row');
    head.append(el('strong', '', 'RERUN debug battle'));
    const pickFight = document.createElement('select');
    for (const id of Object.keys(FIGHTS)) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = `${id}: ${FIGHTS[id]!.heroes.map(colourName).join(', ')}`;
      o.selected = id === fightId;
      pickFight.appendChild(o);
    }
    const seedBox = document.createElement('input');
    seedBox.type = 'number';
    seedBox.value = String(seed);
    seedBox.className = 'rr-seed';
    head.append(label('Fight', pickFight), label('Seed', seedBox));
    head.append(
      button('New fight', () => {
        fightId = pickFight.value;
        seed = Number.parseInt(seedBox.value, 10) || 0;
        inputs = [];
        botRng = seedRng(seed);
        notice = '';
        render();
      }),
      button('Undo', () => {
        inputs = inputs.slice(0, -1);
        render();
      }, inputs.length === 0),
    );
    page.appendChild(head);

    const m = state.monster;
    const statuses = [
      m.burn ? `burning ${m.burn}` : '',
      m.stunned ? 'stunned' : '',
      m.shield ? `shield ${m.shield}` : '',
      m.exposed ? 'exposed' : '',
    ].filter(Boolean);
    const laughLine = LAUGH.ratingsPerHero * state.heroes.length;
    const info = el('div', 'rr-panel');
    info.append(
      el('div', '', `Round ${state.round} of ${fight.maxRounds} · Meter ${state.meter} / 100 · Ratings ${state.ratings} (this round ${state.roundRatings}; under ${laughLine} and the audience laughs)`),
      bar('Meter', state.meter, 100, '#c9a227'),
      el('div', 'rr-monster', `${fight.monster.name}: ${m.hp} / ${m.maxHp} HP${statuses.length ? ` · ${statuses.join(', ')}` : ''}`),
      bar('Monster', m.hp, m.maxHp, '#8d99ae'),
      el('div', 'rr-dim', state.mixesUsed.length ? `Mixes used: ${state.mixesUsed.join(', ')}` : 'No mixes yet.'),
    );
    page.appendChild(info);

    const heroes = el('div', 'rr-heroes');
    const ready = readyHeroes(state);
    if (!ready.some((h) => colourIndex(h) === picked)) picked = ready[0] ? colourIndex(ready[0]) : -1;
    state.heroes.forEach((h) => {
      const c = colourIndex(h);
      const canAct = ready.includes(h);
      const card = el(canAct ? 'button' : 'div', `rr-hero${c === picked ? ' rr-turn' : ''}${h.down || !canAct ? ' rr-down' : ''}`);
      card.style.borderColor = HERO_HEX[c]!;
      if (canAct) {
        card.dataset.hero = String(c);
        card.addEventListener('click', () => {
          picked = c;
          render();
        });
      }
      card.append(
        el('div', 'rr-name', `${colourName(h.colour)}${canAct ? ` (${colourName(h.colour)[0]})` : ''}${c === picked ? ' · acting' : ''}`),
        el('div', '', `${h.hp} / ${h.maxHp} HP`),
        bar('HP', h.hp, h.maxHp, HERO_HEX[colourIndex(h)]!),
        el('div', 'rr-dim', [h.down ? 'down' : h.morphed ? 'morphed' : 'unmorphed', h.acted ? 'acted' : ''].filter(Boolean).join(' · ')),
      );
      heroes.appendChild(card);
    });
    for (const colour of fight.heroes) {
      const round = fight.arrivals?.[colour];
      if (round === undefined || state.heroes.some((h) => h.colour === colour)) continue;
      const card = el('div', 'rr-hero rr-down');
      card.style.borderColor = HERO_HEX[COLOURS.indexOf(colour)]!;
      card.append(el('div', 'rr-name', colourName(colour)), el('div', 'rr-dim', `runs in at round ${round}`));
      heroes.appendChild(card);
    }
    page.appendChild(el('div', 'rr-dim', 'Pick who acts next: click a card, or press R, B, Y, G or P. Then pick an action with 1 to 9.'));
    page.appendChild(heroes);

    const actions = el('div', 'rr-actions');
    if (rules.isOver(state)) {
      const won = state.outcome === 'won';
      const share = encodeShareCode({ rules: rules.id, version: rules.version, seed, inputs }, battleCodec);
      actions.append(
        el('div', won ? 'rr-won' : 'rr-lost', won ? `WON. Score ${rules.score(state)}.` : `LOST. Score 0 (ratings were ${state.ratings}).`),
        el('div', 'rr-dim', `${inputs.length} inputs over ${state.round} rounds.`),
        el('div', '', 'Share code:'),
        el('code', 'rr-code', share),
      );
    } else {
      const hero = state.heroes.find((h) => colourIndex(h) === picked);
      actions.appendChild(el('div', 'rr-dim', hero ? `${colourName(hero.colour)} acts:` : ''));
      (hero ? actionsFor(state, hero) : []).forEach((input, k) => {
        const b = button(`${k < 9 ? `${k + 1}. ` : ''}${describeInput(state, input)}`, () => act(input));
        if (input.act === 'mix') {
          const mix = mixFor(input.hero, input.partner);
          b.style.borderColor = mix.hex;
          if (isRerun(state, mix.id)) b.textContent += ' · rerun, half ratings';
        }
        b.dataset.key = String(k + 1);
        actions.appendChild(b);
      });
      const finale = legalInputs(state).find((i) => i.act === 'finale');
      if (finale) {
        const b = button(`F. ${describeInput(state, finale)}`, () => act(finale));
        b.dataset.key = 'f';
        b.className = 'rr-finale';
        actions.appendChild(b);
      }
      const bots = el('div', 'rr-row');
      bots.append(
        button('Bot move: greedy', () => botMove(greedyBot)),
        button('Bot move: style', () => botMove(styleBot)),
        button('Style bot plays to the end', () => botMove(styleBot, true)),
      );
      actions.appendChild(bots);
    }
    page.appendChild(actions);

    const load = el('div', 'rr-row');
    const codeBox = document.createElement('input');
    codeBox.placeholder = 'Paste a share code';
    codeBox.className = 'rr-codebox';
    load.append(
      codeBox,
      button('Load code', () => {
        loadCode(codeBox.value);
        render();
      }),
    );
    page.appendChild(load);
    if (notice) page.appendChild(el('div', 'rr-notice', notice));

    const logBox = el('div', 'rr-log');
    log
      .map((events, i) => ({ events, i }))
      .reverse()
      .forEach(({ events, i }) => {
        const entry = el('div', 'rr-entry');
        entry.append(el('span', 'rr-dim', `${i + 1}. `), document.createTextNode(events.map((e) => describeEvent(e)).join(' ')));
        logBox.appendChild(entry);
      });
    page.appendChild(logBox);
  }

  window.addEventListener('keydown', (ev) => {
    if (ev.target instanceof HTMLInputElement) return;
    const key = ev.key.toLowerCase();
    const heroKey = ['r', 'b', 'y', 'g', 'p'].indexOf(key);
    const b =
      heroKey >= 0
        ? page.querySelector<HTMLButtonElement>(`.rr-heroes button[data-hero="${heroKey}"]`)
        : page.querySelector<HTMLButtonElement>(`.rr-actions button[data-key="${key}"]`);
    b?.click();
  });
  render();
}

function el(tag: string, cls = '', text?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function button(text: string, onClick: () => void, disabled = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  b.disabled = disabled;
  b.addEventListener('click', onClick);
  return b;
}

function label(text: string, control: HTMLElement): HTMLElement {
  const l = el('label', 'rr-label', `${text} `);
  l.appendChild(control);
  return l;
}

function bar(name: string, value: number, max: number, colour: string): HTMLElement {
  const outer = el('div', 'rr-bar');
  outer.setAttribute('role', 'meter');
  outer.setAttribute('aria-label', name);
  outer.setAttribute('aria-valuenow', String(value));
  outer.setAttribute('aria-valuemax', String(max));
  const inner = el('div', 'rr-fill');
  inner.style.width = `${Math.max(0, Math.min(100, (value * 100) / Math.max(1, max)))}%`;
  inner.style.background = colour;
  outer.appendChild(inner);
  return outer;
}

function style(): HTMLStyleElement {
  const s = document.createElement('style');
  s.textContent = `
    .rr-page { font: 15px/1.4 system-ui, sans-serif; color: #f4f1ea; max-width: 960px; margin: 0 auto; padding: 16px; }
    .rr-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 8px 0; }
    .rr-panel { background: #15151f; border-radius: 8px; padding: 12px; margin: 8px 0; }
    .rr-monster { margin-top: 8px; font-weight: 600; }
    .rr-heroes { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; margin: 8px 0; }
    .rr-hero { background: #15151f; border: 2px solid; border-radius: 8px; padding: 8px; opacity: 0.75; }
    button.rr-hero { font: inherit; color: inherit; text-align: left; cursor: pointer; opacity: 0.9; }
    .rr-hero.rr-turn { opacity: 1; box-shadow: 0 0 0 2px #f4f1ea; }
    .rr-actions button.rr-finale { border-color: #f4f1ea; font-weight: 700; }
    .rr-hero.rr-down { opacity: 0.4; }
    .rr-name { font-weight: 700; }
    .rr-dim { color: #9a98a8; font-size: 13px; }
    .rr-bar { height: 8px; background: #2a2a38; border-radius: 4px; overflow: hidden; margin: 4px 0; }
    .rr-fill { height: 100%; }
    .rr-actions { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin: 12px 0; }
    .rr-actions button, .rr-row button { font: inherit; padding: 6px 10px; border-radius: 6px; border: 2px solid #44445a; background: #20202c; color: inherit; cursor: pointer; }
    .rr-actions button:hover, .rr-row button:hover { background: #2c2c3c; }
    button:disabled { opacity: 0.4; cursor: default; }
    .rr-won { font-size: 20px; font-weight: 700; color: #7bd88f; }
    .rr-lost { font-size: 20px; font-weight: 700; color: #ff6b6b; }
    .rr-code { display: block; padding: 8px; background: #20202c; border-radius: 6px; word-break: break-all; user-select: all; }
    .rr-codebox { flex: 1; min-width: 220px; font: inherit; padding: 6px; }
    .rr-seed { width: 90px; font: inherit; }
    .rr-notice { color: #f4c430; }
    .rr-log { background: #101018; border-radius: 8px; padding: 8px 12px; max-height: 320px; overflow: auto; margin: 8px 0 32px; }
    .rr-entry { padding: 2px 0; border-bottom: 1px solid #1d1d28; }
  `;
  return s;
}
