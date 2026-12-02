import type { BattleState, FightDef } from '../sim/battle';
import { AUDIENCE_NAMES, awaitingNext, awaitingRetry, episodeInputs, episodeRules, phaseOf, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { giantDefFor, type GiantDef, type GiantState } from '../sim/giant';
import { CAST, SHOW, speakerName, voiceUse, type EpisodeScript, type Line } from '../story';
import { audio } from './audio';
import { AUTO_BOT, autoActive, autoInput, autoLineMs, autoPickMs, isWatching } from './autodrive';
import { stopwatch } from './timings';
import { describeEvent } from './battleText';
import { loadSave } from '../save/save';
import { ExitToHome, onAbort, type Session } from './pause';
import { Stage } from './stage/stage';
import { dialEffect } from './view/dial';
import {
  HERO_KEYS,
  battleCues,
  defaultHero,
  describeGiantEvent,
  finisherHint,
  giantActions,
  giantCues,
  heroActions,
  heroCards,
  heroName,
  laughLine,
  gimmickLine,
  type ActionOption,
} from './view/model';

const NAMES = CAST.map((c) => c.short);

/**
 * The battle screen: the 3D stage with a HUD over it, for one playable phase
 * at a time (the wave, the fight, the giant fight). It shows a state, waits
 * for one input, and animates what that input did. The episode flow (R2.8)
 * decides what comes between phases.
 */
export class PhaseScreen {
  private readonly el: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly stage: Stage;
  private readonly top: HTMLElement;
  private readonly foe: HTMLElement;
  private readonly side: HTMLElement;
  private readonly menu: HTMLElement;
  private readonly cards: HTMLElement;
  private readonly log: HTMLElement;
  private readonly speech: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly baseSpeed = loadSave().settings.speed;
  private shown = -1;
  private shownAttempt = -1;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private readonly fast = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Shift') this.stage.speed = (e.type === 'keydown' ? 3 : 1) * this.baseSpeed;
  };

  constructor(
    root: HTMLElement,
    private readonly ep: EpisodeDef,
    private readonly script: EpisodeScript,
    private readonly session?: Session,
  ) {
    this.el = div('rr-screen');
    root.appendChild(this.el);
    this.el.appendChild(styles());
    this.overlay = div('rr-overlay');
    this.stage = new Stage(this.el, this.overlay);
    this.top = div('rr-top');
    this.foe = div('rr-foe');
    this.side = div('rr-side');
    this.menu = div('rr-menu');
    this.cards = div('rr-cards');
    this.log = div('rr-log');
    this.speech = div('rr-speech');
    this.hint = div('rr-hint');
    const bottom = div('rr-bottom');
    bottom.append(this.log, this.menu, this.cards, this.hint);
    this.el.append(this.overlay, this.top, this.foe, this.side, this.speech, bottom);
    window.addEventListener('keydown', this.fast);
    window.addEventListener('keyup', this.fast);
    this.stage.speed = this.baseSpeed;
    this.stage.stopMotion = loadSave().settings.stopMotion;
    if (AUTO_BOT) this.stage.speed = 8;
    if (isWatching()) this.stage.speed = Math.max(2, this.baseSpeed);
  }

  dispose(): void {
    this.setKeys(null);
    window.removeEventListener('keydown', this.fast);
    window.removeEventListener('keyup', this.fast);
    this.stage.dispose();
    this.el.remove();
  }

  /** Builds the stage for the state's phase when it changed (a new phase, or a retry). */
  enter(state: EpisodeState): void {
    if (state.phase === this.shown && state.attempt === this.shownAttempt) return;
    this.shown = state.phase;
    this.shownAttempt = state.attempt;
    this.log.innerHTML = '';
    const phase = phaseOf(this.ep, state);
    if (phase.kind === 'giant') this.stage.setGiant(giantDefFor(phase.giant, state.giant!), state.giant!);
    else this.stage.setBattle(phase.fight, state.battle!);
    this.render(state, -1);
  }

  /** Shows the state and waits for the player's next input. */
  choose(state: EpisodeState): Promise<EpisodeInput> {
    this.enter(state);
    const phase = phaseOf(this.ep, state);
    return new Promise((resolve, reject) => {
      const off = onAbort(this.session?.signal, () => {
        this.setKeys(null);
        this.menu.innerHTML = '';
        clearTimeout(auto);
        reject(new ExitToHome());
      });
      let auto = 0;
      const timed = stopwatch(phase.kind === 'giant' ? 'giant' : 'hero');
      const done = (input: EpisodeInput) => {
        if (!('next' in input) && !('retry' in input)) timed();
        off();
        this.setKeys(null);
        this.menu.innerHTML = '';
        resolve(input);
      };
      const between = awaitingNext(state) || awaitingRetry(this.ep, state);
      if (isWatching()) {
        // A replay plays its recorded inputs only, the go-on and the retake too: no menu, so no key can change what happened.
        auto = window.setTimeout(() => void autoInput(this.ep, state).then(done), between ? 900 / this.stage.speed : autoPickMs());
        return;
      }
      if (between) {
        // A beat to see how the phase ended before the story moves on.
        auto = window.setTimeout(() => done(episodeInputs(this.ep, state)[0]!), 900 / this.stage.speed);
        return;
      }
      if (phase.kind === 'giant') this.chooseGiant(phase.giant, state.giant!, state, done);
      else this.chooseBattle(phase.fight, state.battle!, state, done);
      if (autoActive()) auto = window.setTimeout(() => void autoInput(this.ep, state).then(done), autoPickMs());
    });
  }

  /** Animates what the last input did, then shows the new state. */
  async play(next: EpisodeState): Promise<void> {
    const attacks =
      (next.battle?.events.filter((e) => e.e === 'monster-hit').length ?? 0) + (next.giant?.events.filter((e) => e.e === 'giant-hit').length ?? 0);
    const timed = stopwatch(attacks > 0 ? 'playback-monster' : 'playback');
    await this.playOut(next);
    timed();
  }

  private async playOut(next: EpisodeState): Promise<void> {
    const phase = phaseOf(this.ep, next);
    if (phase.kind === 'giant' && next.giant) {
      for (const e of next.giant.events) {
        const line = describeGiantEvent(giantDefFor(phase.giant, next.giant), e);
        if (line) this.addLog(line);
      }
      await this.stage.play(giantCues(next.giant.events));
      this.stage.syncGiant(next.giant);
    } else if (next.battle) {
      for (const e of next.battle.events) {
        if (e.e === 'ratings' || e.e === 'round') continue;
        this.addLog(describeEvent(e, NAMES, (phase as { fight: FightDef }).fight.monster.name));
      }
      await this.stage.play(battleCues(next.battle.events));
      const arrived = next.battle.events.flatMap((e) => (e.e === 'arrive' ? [e.hero] : []));
      this.stage.syncBattle(next.battle);
      this.render(next, -1);
      for (const c of arrived) await this.say(this.script.arrivals[c] ?? []);
    }
    this.render(next, -1);
  }

  /** Shows story lines one at a time; Enter, Space or a click moves on. */
  say(lines: readonly Line[]): Promise<void> {
    return new Promise((resolve, reject) => {
      let i = 0;
      const clear = () => {
        audio.hush();
        this.speech.classList.remove('on');
        this.speech.innerHTML = '';
        this.setKeys(null);
        this.speech.onclick = null;
      };
      const off = onAbort(this.session?.signal, () => {
        clear();
        reject(new ExitToHome());
      });
      const show = () => {
        if (i >= lines.length) {
          off();
          clear();
          resolve();
          return;
        }
        const line = lines[i]!;
        this.speech.innerHTML = '';
        if (line.who !== 'caption') this.speech.appendChild(span('rr-who', speakerName(this.script, line.who)));
        this.speech.appendChild(span(line.who === 'caption' ? 'rr-cap' : 'rr-said', line.text));
        this.speech.appendChild(span('rr-more', 'Enter'));
        this.speech.classList.add('on');
        void audio.say(voiceUse(this.script.episode, line));
      };
      let line = stopwatch('line');
      const advance = () => {
        line();
        line = stopwatch('line');
        i += 1;
        show();
      };
      this.speech.onclick = advance;
      if (autoActive()) {
        const tick = window.setInterval(() => (i >= lines.length ? clearInterval(tick) : advance()), autoLineMs());
      }
      this.setKeys((e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advance();
        } else if (e.key === 'Escape') this.session?.pause();
      });
      show();
    });
  }

  // ---------- battle ----------

  private chooseBattle(fight: FightDef, b: BattleState, state: EpisodeState, done: (i: EpisodeInput) => void): void {
    let hero = defaultHero(b);
    let picking: ActionOption | null = null;
    const draw = () => {
      this.render(state, hero, picking);
      this.menu.innerHTML = '';
      if (picking) {
        this.menu.appendChild(span('rr-menu-title', `${picking.label.replace('...', '')}: pick a hero (or Esc)`));
        for (const t of picking.targets ?? []) {
          this.menu.appendChild(button(`${HERO_KEYS[t.colour]!.toUpperCase()}`, t.label, t.detail, () => done(t.input)));
        }
        return;
      }
      if (hero < 0) return;
      this.menu.appendChild(span('rr-menu-title', `${heroName(hero)}'s move`));
      for (const o of heroActions(b, hero)) {
        this.menu.appendChild(button(o.key.toUpperCase(), o.label, o.detail, () => act(o)));
      }
    };
    const act = (o: ActionOption) => {
      if (o.input) done(o.input);
      else {
        picking = o;
        draw();
      }
    };
    const pickHero = (c: number) => {
      if (picking) {
        const t = picking.targets?.find((x) => x.colour === c);
        if (t) done(t.input);
        return;
      }
      if (heroCards(fight, b).some((card) => card.colour === c && card.ready)) {
        hero = c;
        draw();
      }
    };
    this.cards.onclick = (e) => {
      const card = (e.target as HTMLElement).closest('[data-colour]');
      if (card) pickHero(Number((card as HTMLElement).dataset.colour));
    };
    this.setKeys((e) => {
      const k = e.key.toLowerCase();
      const c = HERO_KEYS.indexOf(k as (typeof HERO_KEYS)[number]);
      if (c >= 0) return pickHero(c);
      if (k === 'escape') {
        // Esc backs out of a hero pick first, then pauses.
        if (!picking) return this.session?.pause();
        picking = null;
        return draw();
      }
      if (picking) return;
      const o = heroActions(b, hero).find((x) => x.key === k);
      if (o) act(o);
    });
    draw();
  }

  // ---------- giant ----------

  private chooseGiant(def: GiantDef, g: GiantState, state: EpisodeState, done: (i: EpisodeInput) => void): void {
    this.render(state, -1);
    this.menu.innerHTML = '';
    this.menu.appendChild(span('rr-menu-title', `${giantDefFor(def, g).titan.name}`));
    const options = giantActions(def, g);
    for (const o of options) this.menu.appendChild(button(o.key, o.label, o.detail, () => done(o.input!)));
    this.setKeys((e) => {
      if (e.key === 'Escape') return this.session?.pause();
      const o = options.find((x) => x.key === e.key);
      if (o) done(o.input!);
    });
  }

  // ---------- drawing ----------

  private render(state: EpisodeState, selected: number, picking: ActionOption | null = null): void {
    const phase = phaseOf(this.ep, state);
    const banked = state.banked;
    this.top.innerHTML = '';
    const show = div('rr-show');
    show.append(span('rr-logo', SHOW.name), span('rr-ep', `Episode ${this.script.number}: ${this.script.title}`));
    // The ratings-feed dial (R4.8): from episode 3, tonight's audience is always in sight.
    if (this.ep.dial) show.appendChild(span('rr-dial', `Audience: ${AUDIENCE_NAMES[this.ep.audience ?? 0]} (${this.ep.audience ?? 0} of 3) · ${dialEffect(this.ep.audience ?? 0)}`));
    this.top.appendChild(show);
    const rate = div('rr-ratings');
    if (phase.kind === 'giant' && state.giant) {
      const g = state.giant;
      const def = giantDefFor(phase.giant, g);
      rate.append(span('rr-label', 'Ratings'), span('rr-big', String(banked + g.ratings)));
      this.top.appendChild(rate);
      this.foe.innerHTML = '';
      this.foe.append(bar(def.monster.name, g.monster.hp, g.monster.maxHp, '#a05bd0'), roundLine(g.round, def.maxRounds));
      this.side.innerHTML = '';
      this.side.append(
        bar(def.titan.name, g.titan.hp, g.titan.maxHp, '#f3b3b3'),
        bar(def.building.name, g.building.hp, g.building.maxHp, '#d9d6cf'),
        span('rr-aim', g.outcome !== 'ongoing' ? '' : g.aim === 'building' && g.building.hp > 0 ? `${def.monster.name} is aiming at ${def.building.name}!` : `${def.monster.name} is aiming at the Colossus.`),
        span('rr-dim', `${g.titan.charged ? 'Charged: the next punch doubles. ' : ''}${finisherHint(def, g)}`),
      );
      this.cards.innerHTML = '';
      this.hint.textContent = 'Watch where it aims, then press 1 to 4. Hold Space to speed up.';
      return;
    }
    const b = state.battle!;
    const fight = (phase as { fight: FightDef }).fight;
    rate.append(span('rr-label', 'Ratings'), span('rr-big', String(banked + b.ratings)));
    this.top.appendChild(rate);
    this.foe.innerHTML = '';
    this.foe.append(bar(fight.monster.name, b.monster.hp, b.monster.maxHp, '#a05bd0'), roundLine(b.round, fight.maxRounds));
    const laugh = laughLine(b);
    if (laugh) {
      const ok = laugh.earned >= laugh.needed;
      this.foe.appendChild(span(ok ? 'rr-laugh ok' : 'rr-laugh', ok ? `The pressure is on this round (${laugh.earned} ratings).` : `Keep the pressure on: ${laugh.earned} of ${laugh.needed} ratings this round, or Solvent's wax heals it.`));
    }
    const gimmick = gimmickLine(fight, b);
    if (gimmick) this.foe.appendChild(span('rr-laugh', gimmick));
    this.side.innerHTML = '';
    this.side.appendChild(bar('Morph meter', b.meter, 100, '#f4f1ea'));
    this.cards.innerHTML = '';
    for (const card of heroCards(fight, b)) {
      const c = div(`rr-card${card.colour === selected ? ' sel' : ''}${card.ready ? ' ready' : ''}${!card.present ? ' away' : ''}${card.down ? ' down' : ''}`);
      c.dataset.colour = String(card.colour);
      c.style.setProperty('--hero', card.suitHex);
      const status = !card.present ? 'Not here yet' : card.down ? 'Down' : card.acted ? 'Done this round' : card.morphed ? 'Suited' : 'Street clothes';
      c.append(span('rr-key', card.key.toUpperCase()), span('rr-name', `${card.name}`), span('rr-col', card.suit === card.colour ? card.colourName : `${card.colourName}, in ${card.suitName}`), bar('', card.hp, card.maxHp, card.hex), span('rr-status', status));
      if (picking?.targets?.some((t) => t.colour === card.colour)) c.classList.add('target');
      this.cards.appendChild(c);
    }
    this.hint.textContent = picking
      ? 'Pick a hero: click a card or press its letter. Esc goes back.'
      : 'Pick who acts: click a card or press R, B, Y, G or P. Then a move with 1 to 6 (F for the finale). Hold Space to speed up.';
  }

  private addLog(text: string): void {
    const line = span('rr-line', text);
    this.log.appendChild(line);
    while (this.log.children.length > 4) this.log.firstElementChild?.remove();
  }

  private setKeys(handler: ((e: KeyboardEvent) => void) | null): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = handler;
    if (handler) window.addEventListener('keydown', handler);
  }
}

/** Plays a whole episode's phases on the screen with no scenes between them (the R2.7 check; R2.8 adds the scenes). */
export async function runPhasesOnly(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, seed: number, from = 0): Promise<EpisodeState> {
  const rules = episodeRules(ep);
  const screen = new PhaseScreen(root, ep, script);
  let state = rules.init(seed);
  if (from > 0) {
    // Debug: let the style bot play up to the asked phase.
    const { EPISODE_BOTS, chooseEpisodeInput } = await import('../bots/episodeBots');
    const { seedRng } = await import('../sim/rng');
    let rng = seedRng(seed);
    while (state.phase < from && !rules.isOver(state)) {
      let input: EpisodeInput;
      [input, rng] = chooseEpisodeInput(ep, state, EPISODE_BOTS[2]!, rng);
      state = rules.step(state, input);
    }
  }
  while (!rules.isOver(state)) {
    const input = await screen.choose(state);
    const next = rules.step(state, input);
    if (!('next' in input) && !('retry' in input)) await screen.play(next);
    state = next;
  }
  return state;
}


function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

function span(cls: string, text: string): HTMLElement {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

function bar(label: string, value: number, max: number, colour: string): HTMLElement {
  const wrap = div('rr-bar');
  if (label) wrap.appendChild(span('rr-bar-label', `${label} ${value}/${max}`));
  const track = div('rr-track');
  const fill = div('rr-fill');
  fill.style.width = `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%`;
  fill.style.background = colour;
  track.appendChild(fill);
  wrap.appendChild(track);
  return wrap;
}

function roundLine(round: number, max: number): HTMLElement {
  return span('rr-round', `Round ${round} of ${max}`);
}

function button(key: string, label: string, detail: string, onClick: () => void): HTMLElement {
  const b = document.createElement('button');
  b.className = 'rr-act';
  b.append(span('rr-act-key', key), span('rr-act-label', label), span('rr-act-detail', detail));
  b.onclick = onClick;
  return b;
}

function styles(): HTMLStyleElement {
  const s = document.createElement('style');
  s.textContent = `
.rr-screen { position: absolute; inset: 0; overflow: hidden; font-family: system-ui, sans-serif; color: #f4f1ea; user-select: none; }
.rr-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.rr-overlay { position: absolute; inset: 0; pointer-events: none; }
.rr-float { position: absolute; transform: translate(-50%, -50%); font-weight: 800; font-size: clamp(18px, 2.4vw, 34px); text-shadow: 0 2px 6px #000; animation: rr-up linear forwards; }
@keyframes rr-up { from { opacity: 1; margin-top: 0; } to { opacity: 0; margin-top: -60px; } }
.rr-flash { position: absolute; inset: 0; animation: rr-fade ease-out forwards; }
@keyframes rr-fade { from { opacity: 1; } to { opacity: 0; } }
.rr-top { position: absolute; top: 12px; left: 16px; right: 16px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; }
.rr-show { display: flex; flex-direction: column; }
.rr-logo { font-weight: 900; font-size: clamp(18px, 2.2vw, 30px); letter-spacing: 0.04em; background: linear-gradient(90deg,#e63946,#2f6fde,#f4c430,#2fa84f,#ee6fb0); -webkit-background-clip: text; background-clip: text; color: transparent; }
.rr-ep { font-size: clamp(12px, 1.1vw, 16px); opacity: 0.8; }
.rr-dial { font-size: clamp(11px, 1vw, 14px); color: #ffd27a; max-width: calc(50vw - min(22vw, 280px) - 28px); }
.rr-ratings { text-align: right; display: flex; flex-direction: column; }
.rr-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.75; }
.rr-big { font-size: clamp(28px, 3.4vw, 52px); font-weight: 900; line-height: 1; }
.rr-foe { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); width: min(44vw, 560px); text-align: center; display: flex; flex-direction: column; gap: 4px; }
.rr-side { position: absolute; top: 96px; right: 16px; width: min(26vw, 300px); display: flex; flex-direction: column; gap: 6px; text-align: right; }
.rr-bar { display: flex; flex-direction: column; gap: 2px; }
.rr-bar-label { font-size: clamp(11px, 1vw, 14px); font-weight: 600; text-shadow: 0 1px 3px #000; }
.rr-track { height: 8px; background: #ffffff22; border-radius: 4px; overflow: hidden; }
.rr-fill { height: 100%; transition: width 0.3s; }
.rr-round { font-size: 12px; opacity: 0.8; }
.rr-laugh { font-size: clamp(11px, 1vw, 14px); color: #ffcf6b; }
.rr-laugh.ok { color: #9dffb0; }
.rr-aim { font-weight: 700; color: #ff7b7b; font-size: clamp(12px, 1.1vw, 15px); }
.rr-dim { font-size: 12px; opacity: 0.75; }
.rr-bottom { position: absolute; left: 16px; right: 16px; bottom: 12px; display: grid; grid-template-columns: 1fr minmax(260px, 34%); grid-template-areas: "log menu" "cards menu" "hint hint"; gap: 8px; align-items: end; }
.rr-log { grid-area: log; display: flex; flex-direction: column; gap: 2px; font-size: clamp(12px, 1.1vw, 15px); text-shadow: 0 1px 3px #000; }
.rr-line:last-child { font-weight: 700; }
.rr-menu { grid-area: menu; display: flex; flex-direction: column; gap: 4px; max-height: 46vh; overflow-y: auto; }
.rr-menu-title { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.8; }
.rr-act { display: grid; grid-template-columns: 28px 1fr; grid-template-areas: "k l" "k d"; text-align: left; gap: 0 8px; padding: 6px 10px; border-radius: 8px; border: 1px solid #ffffff30; background: #12121bdd; color: inherit; font: inherit; cursor: pointer; }
.rr-act:hover { border-color: #ffffffaa; background: #22223acc; }
.rr-act-key { grid-area: k; align-self: center; font-weight: 800; font-size: 16px; text-align: center; border: 1px solid #ffffff55; border-radius: 6px; }
.rr-act-label { grid-area: l; font-weight: 700; font-size: clamp(13px, 1.1vw, 15px); }
.rr-act-detail { grid-area: d; font-size: 12px; opacity: 0.75; }
.rr-cards { grid-area: cards; display: flex; gap: 8px; flex-wrap: wrap; }
.rr-card { position: relative; width: clamp(110px, 11vw, 160px); padding: 8px 10px 8px 12px; border-radius: 10px; background: #12121bdd; border: 2px solid #ffffff22; border-left: 6px solid var(--hero); cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
.rr-card.ready { border-color: #ffffff55; border-left-color: var(--hero); }
.rr-card.sel { border-color: var(--hero); box-shadow: 0 0 0 2px var(--hero); }
.rr-card.target { box-shadow: 0 0 0 3px #fff; }
.rr-card.away, .rr-card.down { opacity: 0.45; }
.rr-key { position: absolute; top: 6px; right: 8px; font-weight: 800; opacity: 0.7; }
.rr-name { font-weight: 800; }
.rr-col { font-size: 11px; opacity: 0.7; }
.rr-status { font-size: 11px; opacity: 0.85; }
.rr-hint { grid-area: hint; font-size: 12px; opacity: 0.7; }
.rr-speech { position: absolute; left: 50%; bottom: 34%; transform: translateX(-50%); width: min(70vw, 820px); padding: 14px 18px; border-radius: 12px; background: #000000cc; border: 1px solid #ffffff33; display: none; flex-direction: column; gap: 4px; cursor: pointer; }
.rr-speech.on { display: flex; }
.rr-who { font-weight: 800; color: #f4c430; text-transform: uppercase; font-size: 13px; letter-spacing: 0.08em; }
.rr-said { font-size: clamp(15px, 1.5vw, 20px); }
.rr-cap { font-size: clamp(14px, 1.4vw, 18px); font-style: italic; opacity: 0.9; }
.rr-more { align-self: flex-end; font-size: 11px; opacity: 0.6; }
`;
  return s;
}
