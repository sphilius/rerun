import { COLOURS, moveRange, onGrid, type BattleState, type FightDef } from '../sim/battle';
import { AUDIENCE_NAMES, awaitingNext, awaitingRetry, episodeInputs, episodeRules, phaseOf, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { giantDefFor, type GiantDef, type GiantState } from '../sim/giant';
import { CAST, SHOW, speakerName, voiceUse, type EpisodeScript, type Line } from '../story';
import { audio } from './audio';
import { AUTO_BOT, autoActive, autoInput, autoLineMs, autoPickMs, isWatching } from './autodrive';
import { stopwatch } from './timings';
import { describeEvent } from './battleText';
import { loadSave, setSetting, writeSave, type SaveData } from '../save/save';
import { ExitToHome, onAbort, type Session } from './pause';
import { Stage } from './stage/stage';
import { dialEffect } from './view/dial';
import { battleTip, giantTip, type Tip, type TipId } from './view/rehearsal';
import { reducedMotion } from './stage/juice';
import { dangerOf } from './view/danger';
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
  heroMoves,
  heroThrows,
  nextCursor,
  heroName,
  laughLine,
  gimmickLine,
  type ActionOption,
  type ThrowPick,
} from './view/model';

const NAMES = CAST.map((c) => c.short);
/** R25: how far a drag runs, in pixels, to turn the view one step. */
const DRAG_STEP = 90;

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
  private readonly coachBox: HTMLElement;
  private readonly tipBox: HTMLElement;
  /** R20.6: the Pilot's rehearsal, built from the save's tips seen (null when tips are off, in a replay or under the bot). */
  static rehearsalFor(ep: EpisodeDef): PhaseScreen['rehearsal'] {
    const save = loadSave();
    if (ep.id !== 'pilot' || !save.settings.tips || isWatching() || autoActive()) return null;
    const seen = new Set(save.settings.tipsSeen as TipId[]);
    const keep = (change: (s: SaveData) => SaveData) => writeSave(change(loadSave()));
    return {
      tip: (state) => {
        const phase = phaseOf(ep, state);
        return phase.kind === 'giant' ? giantTip(state.giant!, seen) : state.battle ? battleTip(phase.fight, state.battle, seen) : null;
      },
      shown: (id) => {
        seen.add(id);
        keep((s) => setSetting(s, 'tipsSeen', [...seen]));
      },
      off: () => keep((s) => setSetting(s, 'tips', false)),
    };
  }

  /** R20.6: the Pilot's rehearsal, Royce's tip for a state (null when there is none) and what to do when one is shown or tips are turned off. */
  rehearsal: { tip: (state: EpisodeState) => Tip | null; shown: (id: TipId) => void; off: () => void } | null = null;
  private readonly pop: HTMLElement;
  /** R15.2: the guided cold open's coach, a banner and a lit button for where the fight stands. */
  coach: ((b: BattleState, picking: string | null) => { text: string; match: RegExp } | null) | null = null;
  /** R15.3: the ratings on screen, so a rise shows as a "+N" pop; -1 when a phase has just been entered. */
  private ratingsShown = -1;
  private readonly baseSpeed = loadSave().settings.speed;
  private shown = -1;
  private shownAttempt = -1;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private readonly fast = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Shift') this.stage.speed = (e.type === 'keydown' ? 3 : 1) * this.baseSpeed;
  };
  /** R25: whether the keyboard cursor is walking the board, so the left and right arrows move it instead of turning the view. */
  private cursorOn = false;
  private readonly turnBox: HTMLElement;
  /** R25: Q and E (and the left and right arrows, off the cursor) turn a grid fight's camera an eighth of a turn. */
  private readonly turnKeys = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    const arrow = k === 'arrowleft' || k === 'arrowright';
    if (arrow && this.cursorOn) return;
    const step = k === 'q' || k === 'arrowleft' ? -1 : k === 'e' || k === 'arrowright' ? 1 : 0;
    if (step && this.stage.turnView(step)) {
      if (arrow) e.preventDefault();
    }
  };
  /** R25: a drag across the canvas turns the view, a step per stretch; the click that ends a drag picks nothing. */
  private drag: { x: number; steps: number } | null = null;
  private dragged = false;
  private readonly dragDown = (e: PointerEvent) => {
    this.drag = { x: e.clientX, steps: 0 };
    this.dragged = false;
  };
  private readonly dragMove = (e: PointerEvent) => {
    if (!this.drag || !e.buttons) return;
    const steps = Math.trunc((e.clientX - this.drag.x) / DRAG_STEP);
    while (steps !== this.drag.steps) {
      const one = steps > this.drag.steps ? 1 : -1;
      this.drag.steps += one;
      if (this.stage.turnView(-one)) this.dragged = true;
    }
  };
  private readonly dragUp = () => {
    this.drag = null;
  };
  private readonly eatClick = (e: MouseEvent) => {
    if (!this.dragged) return;
    this.dragged = false;
    e.stopPropagation();
    e.preventDefault();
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
    this.coachBox = div('rr-coach');
    this.tipBox = div('rr-tip');
    this.pop = div('rr-pop');
    const bottom = div('rr-bottom');
    bottom.append(this.log, this.menu, this.cards, this.hint);
    this.el.append(this.overlay, this.top, this.foe, this.side, this.speech, this.coachBox, this.tipBox, this.pop, bottom);
    window.addEventListener('keydown', this.fast);
    window.addEventListener('keyup', this.fast);
    window.addEventListener('keydown', this.turnKeys);
    this.turnBox = div('rr-turn');
    this.turnBox.append(
      button('Q', '⟲', 'Turn the view left (Q, the left arrow, or drag)', () => this.stage.turnView(-1)),
      button('E', '⟳', 'Turn the view right (E, the right arrow, or drag)', () => this.stage.turnView(1)),
    );
    this.turnBox.querySelectorAll('button').forEach((b) => {
      b.classList.add('rr-act-small');
      b.title = b.querySelector('.rr-act-detail')?.textContent ?? '';
    });
    this.el.append(this.turnBox);
    const canvas = this.stage.renderer.domElement;
    canvas.addEventListener('pointerdown', this.dragDown);
    window.addEventListener('pointermove', this.dragMove);
    window.addEventListener('pointerup', this.dragUp);
    this.el.addEventListener('click', this.eatClick, true);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.stage.speed = this.baseSpeed;
    this.stage.stopMotion = loadSave().settings.stopMotion;
    this.stage.reduced = reducedMotion(loadSave().settings.reducedMotion);
    this.el.classList.toggle('rr-still', this.stage.reduced);
    if (AUTO_BOT) this.stage.speed = 8;
    if (isWatching()) this.stage.speed = Math.max(2, this.baseSpeed);
  }

  dispose(): void {
    this.setKeys(null);
    window.removeEventListener('keydown', this.fast);
    window.removeEventListener('keyup', this.fast);
    window.removeEventListener('keydown', this.turnKeys);
    window.removeEventListener('pointermove', this.dragMove);
    window.removeEventListener('pointerup', this.dragUp);
    this.stage.dispose();
    this.el.remove();
  }

  /** Builds the stage for the state's phase when it changed (a new phase, or a retry). */
  enter(state: EpisodeState): void {
    if (state.phase === this.shown && state.attempt === this.shownAttempt) return;
    this.shown = state.phase;
    this.shownAttempt = state.attempt;
    this.log.innerHTML = '';
    this.ratingsShown = -1;
    const phase = phaseOf(this.ep, state);
    if (phase.kind === 'giant') this.stage.setGiant(giantDefFor(phase.giant, state.giant!), state.giant!);
    else this.stage.setBattle(phase.fight, state.battle!);
    this.turnBox.classList.toggle('on', phase.kind !== 'giant' && onGrid(state.battle!));
    this.render(state, -1);
  }

  /** Shows the state and waits for the player's next input. */
  choose(state: EpisodeState): Promise<EpisodeInput> {
    this.enter(state);
    const phase = phaseOf(this.ep, state);
    return new Promise((resolve, reject) => {
      const off = onAbort(this.session?.signal, () => {
        this.setKeys(null);
        this.clearBoardInput();
        this.menu.innerHTML = '';
        clearTimeout(auto);
        reject(new ExitToHome());
      });
      let auto = 0;
      const timed = stopwatch(phase.kind === 'giant' ? 'giant' : 'hero');
      const done = (input: EpisodeInput) => {
        if (!('next' in input) && !('retry' in input)) timed();
        off();
        this.clearBoardInput();
        this.setKeys(null);
        this.menu.innerHTML = '';
        this.showCoach(null);
        this.showTip(null);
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
      this.showTip(this.rehearsal?.tip(state) ?? null);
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
    if (lines.length) this.showCoach(null);
    return new Promise((resolve, reject) => {
      let i = 0;
      const clear = () => {
        audio.hush();
        this.speech.classList.remove('on');
        this.speech.innerHTML = '';
        this.setKeys(null);
        this.el.onclick = null;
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
        this.speech.appendChild(span('rr-more', 'Click or Enter'));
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
      // R15.1: a click anywhere on the screen moves on, not only on the speech box.
      this.el.onclick = (e) => {
        if (!(e.target as HTMLElement | null)?.closest?.('button')) advance();
      };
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
    /** R9.3: who the picked hero is throwing, once chosen: the cursor then walks its landing tiles. */
    let landing: ThrowPick | null = null;
    /** R8.9: walking the keyboard cursor over the board (M, or T for a landing), or -1. */
    let cursor = -1;
    let hover = -1;
    const grid = onGrid(b);
    const tileOf = (c: number) => b.heroes.find((h) => COLOURS.indexOf(h.colour) === c)?.tile;
    const moves = () => (hero >= 0 ? heroMoves(fight, b, hero) : []);
    const throws = () => (hero >= 0 ? heroThrows(fight, b, hero) : []);
    /** The cyan tiles now: a throw's landings, or the picked hero's moves. */
    const reachNow = () => (landing ? landing.tiles : picking ? [] : moves());
    const paint = () => {
      this.cursorOn = cursor >= 0;
      if (!grid) return;
      this.stage.showReach(reachNow(), cursor >= 0 ? cursor : hover);
      this.stage.markHero(picking && !landing ? -1 : hero, hero >= 0 ? tileOf(hero) : undefined);
    };
    const finish = done;
    const moveTo = (t: number): boolean => {
      if (landing) {
        if (!landing.tiles.includes(t)) return false;
        finish({ hero, act: 'throw', who: landing.who, to: t });
        return true;
      }
      if (hero < 0 || picking || !moves().includes(t)) return false;
      finish({ hero, act: 'move', to: t });
      return true;
    };
    const throwOption = (picks: ThrowPick[]): ActionOption => ({
      key: 't',
      label: 'Throw...',
      detail: 'Pick who to throw',
      targets: picks.map((p) => ({ colour: p.colour, ...(p.key ? { key: p.key } : {}), label: p.label, detail: p.detail, input: { hero, act: 'throw', who: p.who, to: p.tiles[0]! } })),
    });
    const land = (p: ThrowPick) => {
      landing = p;
      const at = p.who < 5 ? tileOf(p.who) : b.squads?.[p.who - 5]?.tile;
      cursor = at !== undefined && p.tiles.length ? nextCursor(p.tiles, at, 0) : (p.tiles[0] ?? -1);
      if (cursor === at || cursor < 0) cursor = p.tiles[0] ?? -1;
      draw();
    };
    const startThrow = () => {
      const picks = throws();
      if (!picks.length) return;
      if (picks.length === 1) {
        picking = throwOption(picks);
        return land(picks[0]!);
      }
      picking = throwOption(picks);
      draw();
    };
    /** A target picked from the open pick: a throw's target goes on to its landing, anything else is the input. */
    const chooseTarget = (input: EpisodeInput) => {
      if ('act' in input && input.act === 'throw') {
        const p = throws().find((x) => x.who === input.who);
        if (p) land(p);
        return;
      }
      finish(input);
    };
    const back = () => {
      if (landing) {
        landing = null;
        cursor = -1;
        if (throws().length <= 1) picking = null;
      } else if (cursor >= 0) cursor = -1;
      else picking = null;
      draw();
    };
    const draw = () => {
      this.render(state, hero, landing ? null : picking, cursor >= 0, !!landing);
      this.menu.innerHTML = '';
      paint();
      if (landing) {
        this.menu.appendChild(span('rr-menu-title', `${landing.label}: where to?`));
        this.menu.appendChild(button('Enter', 'Throw here', 'Arrows pick a cyan tile, or click one; Esc goes back', () => moveTo(cursor)));
        return;
      }
      if (picking) {
        const onKeys = picking.targets?.some((t) => t.key);
        this.menu.appendChild(span('rr-menu-title', `${picking.label.replace('...', '')}: pick ${onKeys ? 'a target' : 'a hero'} (or Esc)`));
        for (const t of picking.targets ?? []) {
          this.menu.appendChild(button((t.key ?? HERO_KEYS[t.colour]!).toUpperCase(), t.label, t.detail, () => chooseTarget(t.input)));
        }
        return guide();
      }
      if (hero < 0) return;
      if (cursor >= 0) {
        this.menu.appendChild(span('rr-menu-title', `${heroName(hero)}: where to?`));
        this.menu.appendChild(button('Enter', 'Move here', 'Arrows pick a cyan tile; Esc goes back', () => moveTo(cursor)));
        return;
      }
      this.menu.appendChild(span('rr-menu-title', `${heroName(hero)}'s move`));
      const steps = moves();
      if (steps.length) {
        const h = b.heroes.find((x) => COLOURS.indexOf(x.colour) === hero)!;
        const m = button('M', `Move first (up to ${moveRange(h)} tiles)`, '', () => startCursor());
        m.classList.add('rr-act-small');
        this.menu.appendChild(m);
      }
      const picks = throws();
      if (picks.length) {
        const t = button('T', 'Throw...', picks.map((p) => p.label.replace('Throw ', '')).join(', '), () => startThrow());
        t.classList.add('rr-act-small');
        this.menu.appendChild(t);
      }
      for (const o of heroActions(b, hero, fight)) {
        this.menu.appendChild(button(o.key.toUpperCase(), o.label, o.detail, () => act(o)));
      }
      guide();
    };
    const guide = () => {
      if (!this.coach) return;
      const c = this.coach(b, picking?.label ?? null);
      this.showCoach(c?.text ?? null);
      if (!c) return;
      for (const el of this.menu.querySelectorAll<HTMLElement>('.rr-act')) {
        if (c.match.test(el.querySelector('.rr-act-label')?.textContent ?? '')) el.classList.add('rr-glow');
      }
    };
    const startCursor = () => {
      const steps = moves();
      if (!steps.length) return;
      const at = tileOf(hero) ?? steps[0]!;
      cursor = steps.includes(at) ? at : nextCursor(steps, at, 0) === at ? steps[0]! : nextCursor(steps, at, 0);
      draw();
    };
    const act = (o: ActionOption) => {
      if (o.input) finish(o.input);
      else {
        picking = o;
        draw();
      }
    };
    const pickHero = (c: number) => {
      if (landing) return;
      if (picking) {
        const t = picking.targets?.find((x) => x.colour === c);
        if (t) chooseTarget(t.input);
        return;
      }
      if (heroCards(fight, b).some((card) => card.colour === c && card.ready)) {
        hero = c;
        cursor = -1;
        draw();
      }
    };
    this.cards.onclick = (e) => {
      const card = (e.target as HTMLElement).closest('[data-colour]');
      if (card) pickHero(Number((card as HTMLElement).dataset.colour));
    };
    const canvas = this.stage.renderer.domElement;
    // R8.9: on the board, a click on a cyan tile moves the picked hero there (or lands a throw, R9.3); a click on a ready hero picks them.
    canvas.onpointermove = grid
      ? (e) => {
          const t = this.stage.pickTile(e.clientX, e.clientY);
          if (t === hover) return;
          hover = t;
          canvas.style.cursor = reachNow().includes(t) ? 'pointer' : '';
          paint();
        }
      : null;
    canvas.onclick = grid
      ? (e) => {
          const t = this.stage.pickTile(e.clientX, e.clientY);
          if (t < 0) return;
          if (moveTo(t) || picking) return;
          const there = b.heroes.find((h) => h.tile === t);
          if (there) pickHero(COLOURS.indexOf(there.colour));
        }
      : null;
    this.setKeys((e) => {
      const k = e.key.toLowerCase();
      if (cursor >= 0) {
        const dir = ({ arrowup: 0, arrowright: 1, arrowdown: 2, arrowleft: 3 } as Record<string, 0 | 1 | 2 | 3>)[k];
        if (dir !== undefined) {
          e.preventDefault();
          cursor = nextCursor(reachNow(), cursor, this.stage.boardDirOf(dir));
          return paint();
        }
        if (k === 'enter') return void moveTo(cursor);
        if (k === 'escape' || (k === 'm' && !landing) || (k === 't' && landing)) return back();
        return;
      }
      const c = HERO_KEYS.indexOf(k as (typeof HERO_KEYS)[number]);
      if (c >= 0) return pickHero(c);
      if (k === 'escape') {
        // Esc backs out of a pick first, then pauses.
        if (!picking) return this.session?.pause();
        return back();
      }
      if (picking) {
        const t = picking.targets?.find((x) => x.key === k);
        if (t) chooseTarget(t.input);
        return;
      }
      if (k === 'm' && grid) return startCursor();
      if (k === 't' && grid) return startThrow();
      const o = heroActions(b, hero, fight).find((x) => x.key === k);
      if (o) act(o);
    });
    draw();
  }

  /** R8.9: takes the reach, the ring and the board's pointer handlers away once an input is made. */
  private clearBoardInput(): void {
    this.cursorOn = false;
    this.stage.showReach([]);
    this.stage.markHero(-1, undefined);
    const canvas = this.stage.renderer.domElement;
    canvas.onpointermove = null;
    canvas.onclick = null;
    canvas.style.cursor = '';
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

  private render(state: EpisodeState, selected: number, picking: ActionOption | null = null, walking = false, throwing = false): void {
    const phase = phaseOf(this.ep, state);
    const banked = state.banked;
    this.top.innerHTML = '';
    const show = div('rr-show');
    show.append(span('rr-logo', SHOW.name), span('rr-ep', this.script.number ? `Episode ${this.script.number}: ${this.script.title}` : this.script.title));
    // The ratings-feed dial (R4.8): from episode 3, tonight's audience is always in sight.
    if (this.ep.dial) show.appendChild(span('rr-dial', `Audience: ${AUDIENCE_NAMES[this.ep.audience ?? 0]} (${this.ep.audience ?? 0} of 3) · ${dialEffect(this.ep.audience ?? 0)}`));
    this.top.appendChild(show);
    const rate = div('rr-ratings');
    if (phase.kind === 'giant' && state.giant) {
      const g = state.giant;
      const def = giantDefFor(phase.giant, g);
      rate.append(span('rr-label', 'Ratings'), span('rr-big', String(banked + g.ratings)));
      this.popRatings(rate, g.ratings, banked);
      this.el.classList.toggle('rr-danger', g.outcome === 'ongoing' && dangerOf([{ hp: g.titan.hp, maxHp: g.titan.maxHp }]));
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
    this.popRatings(rate, b.ratings, banked);
    this.el.classList.toggle('rr-danger', b.outcome === 'ongoing' && dangerOf(b.heroes.filter((h) => h.tile !== undefined || !onGrid(b)).filter((h) => !h.down && h.maxHp > 0)));
    this.top.appendChild(rate);
    this.foe.innerHTML = '';
    this.foe.append(bar(fight.monster.name, b.monster.hp, b.monster.maxHp, '#a05bd0'), roundLine(b.round, fight.maxRounds));
    const laugh = laughLine(b);
    if (laugh) {
      const ok = laugh.earned >= laugh.needed;
      const wax = b.wax ? ' and sets on the tiles around it (wax stops a walk; Sunburst melts it)' : '';
      this.foe.appendChild(span(ok ? 'rr-laugh ok' : 'rr-laugh', ok ? `The pressure is on this round (${laugh.earned} ratings).` : `Keep the pressure on: ${laugh.earned} of ${laugh.needed} ratings this round, or Solvent's wax heals it${wax}.`));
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
    const board = onGrid(b);
    if (board && b.outcome === 'ongoing' && (b.monster.aims?.length ?? 0) > 0) {
      this.foe.appendChild(span('rr-laugh', `Red tiles: where ${fight.monster.name} hits at the end of the round.`));
    }
    this.hint.textContent = throwing
      ? 'Arrows move over the cyan tiles (or click one), Enter throws there, Esc goes back.'
      : walking
      ? 'Arrows move over the cyan tiles (orange: in a red aim), Enter moves there, Esc goes back.'
      : picking
        ? picking.targets?.some((t) => t.key)
          ? 'Pick a target with its number. Esc goes back.'
          : 'Pick a hero: click a card or press its letter. Esc goes back.'
        : board
          ? 'Pick who acts: a card, a hero on the board, or R, B, Y, G, P. Click a cyan tile (or M, arrows, Enter) to move first, T to throw someone next to you, then act with 1 to 6 (F for the finale). Your own colour\'s panel hits harder; grey tiles hit softer. Q and E (or a drag) turn the view. Hold Space to speed up.'
          : 'Pick who acts: click a card or press R, B, Y, G or P. Then a move with 1 to 6 (F for the finale). Hold Space to speed up.';
  }

  /** R15.3: a rise in the ratings since the last draw shows as a "+N" that pops and fades by the number. */
  private popRatings(rate: HTMLElement, now: number, banked = 0): void {
    const before = this.ratingsShown;
    this.ratingsShown = now;
    if (before < 0 || now <= before) return;
    rate.classList.add('up');
    // R21: the number counts up to its new total rather than jumping.
    const big = rate.querySelector<HTMLElement>('.rr-big');
    if (big && !this.stage.reduced) {
      const t0 = performance.now();
      const ms = Math.min(900, 250 + (now - before) * 12);
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / ms);
        big.textContent = String(banked + Math.round(before + (now - before) * (1 - (1 - k) ** 3)));
        if (k < 1 && big.isConnected) requestAnimationFrame(step);
      };
      big.textContent = String(banked + before);
      requestAnimationFrame(step);
    }
    // The pop lives outside the top bar, which is drawn again on every pick.
    this.pop.textContent = `+${now - before} ratings`;
    this.pop.classList.remove('on');
    void this.pop.offsetWidth;
    this.pop.classList.add('on');
  }

  /** R20.6: Royce's rehearsal tip, beside the board; it takes no key, and goes with the next move, Got it, or No more tips. */
  private showTip(tip: Tip | null): void {
    this.tipBox.innerHTML = '';
    this.tipBox.classList.toggle('on', !!tip);
    if (!tip) return;
    this.rehearsal?.shown(tip.id);
    const got = document.createElement('button');
    got.textContent = 'Got it';
    got.onclick = () => this.showTip(null);
    const off = document.createElement('button');
    off.textContent = 'No more tips';
    off.onclick = () => {
      this.rehearsal?.off();
      this.rehearsal = null;
      this.showTip(null);
    };
    const row = div('rr-tip-row');
    row.append(got, off);
    this.tipBox.append(span('rr-tip-who', 'Rehearsal · Royce Myers'), span('rr-tip-text', tip.text), row);
  }

  private showCoach(text: string | null): void {
    this.coachBox.textContent = text ?? '';
    this.coachBox.classList.toggle('on', !!text);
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
  screen.rehearsal = PhaseScreen.rehearsalFor(ep);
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
.rr-ratings { position: relative; text-align: right; display: flex; flex-direction: column; }
.rr-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.75; }
.rr-big { font-size: clamp(28px, 3.4vw, 52px); font-weight: 900; line-height: 1; }
.rr-foe { pointer-events: none; position: absolute; top: 30px; left: 50%; transform: translateX(-50%); width: min(44vw, 560px); text-align: center; display: flex; flex-direction: column; gap: 4px; }
.rr-side { pointer-events: none; position: absolute; top: 96px; right: 16px; width: min(26vw, 300px); display: flex; flex-direction: column; gap: 6px; text-align: right; }
.rr-bar { display: flex; flex-direction: column; gap: 2px; }
.rr-bar-label { font-size: clamp(11px, 1vw, 14px); font-weight: 600; text-shadow: 0 1px 3px #000; }
.rr-track { height: 8px; background: #ffffff22; border-radius: 4px; overflow: hidden; }
.rr-fill { height: 100%; transition: width 0.3s; }
.rr-round { font-size: 12px; opacity: 0.8; }
.rr-laugh { font-size: clamp(11px, 1vw, 14px); color: #ffcf6b; }
.rr-laugh.ok { color: #9dffb0; }
.rr-aim { font-weight: 700; color: #ff7b7b; font-size: clamp(12px, 1.1vw, 15px); }
.rr-dim { font-size: 12px; opacity: 0.75; }
.rr-bottom { pointer-events: none; position: absolute; left: 16px; right: 16px; bottom: 12px; display: grid; grid-template-columns: 1fr minmax(260px, 34%); grid-template-areas: "log menu" "cards menu" "hint hint"; gap: 8px; align-items: end; }
.rr-log { grid-area: log; display: flex; flex-direction: column; gap: 2px; font-size: clamp(12px, 1.1vw, 15px); text-shadow: 0 1px 3px #000; }
.rr-line:last-child { font-weight: 700; }
.rr-menu { pointer-events: auto; grid-area: menu; display: flex; flex-direction: column; gap: 4px; max-height: 46vh; overflow-y: auto; }
.rr-menu-title { font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.8; }
.rr-act { display: grid; grid-template-columns: minmax(28px, auto) 1fr; grid-template-areas: "k l" "k d"; text-align: left; gap: 0 8px; padding: 6px 10px; border-radius: 8px; border: 1px solid #ffffff30; background: #12121bdd; color: inherit; font: inherit; cursor: pointer; }
.rr-act-small { padding: 3px 10px; grid-template-areas: "k l"; }
.rr-act-small .rr-act-detail { display: none; }
.rr-act:hover { border-color: #ffffffaa; background: #22223acc; }
.rr-act-key { grid-area: k; align-self: center; font-weight: 800; font-size: 16px; text-align: center; padding: 0 4px; border: 1px solid #ffffff55; border-radius: 6px; }
.rr-act-label { grid-area: l; font-weight: 700; font-size: clamp(13px, 1.1vw, 15px); }
.rr-act-detail { grid-area: d; font-size: 12px; opacity: 0.75; }
.rr-cards { pointer-events: auto; grid-area: cards; display: flex; gap: 8px; flex-wrap: wrap; }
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
.rr-turn { position: absolute; left: 12px; top: 44%; display: none; gap: 6px; pointer-events: auto; }
.rr-turn.on { display: flex; }
.rr-turn .rr-act { padding: 3px 8px; }
.rr-turn .rr-act-label { font-size: 18px; }
.rr-speech { position: absolute; left: 50%; bottom: 34%; transform: translateX(-50%); width: min(70vw, 820px); padding: 14px 18px; border-radius: 12px; background: #000000cc; border: 1px solid #ffffff33; display: none; flex-direction: column; gap: 4px; cursor: pointer; }
.rr-speech.on { display: flex; }
.rr-coach { position: absolute; left: 50%; bottom: clamp(150px, 25vh, 240px); transform: translateX(-50%); max-width: min(80vw, 760px); padding: 10px 18px; border-radius: 10px; background: #0b0a10e6; border: 2px solid #ffd27a; color: #fff6dc; font-weight: 700; font-size: clamp(15px, 1.4vw, 20px); text-align: center; display: none; pointer-events: none; box-shadow: 0 0 24px #ffd27a55; }
.rr-coach.on { display: block; }
.rr-screen::after { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 3; opacity: 0; transition: opacity 0.4s; background: radial-gradient(ellipse at center, transparent 68%, #c0101a2e 86%, #8a00108c 100%); }
.rr-screen.rr-danger::after { opacity: 1; animation: rr-throb 1.1s ease-in-out infinite; }
.rr-screen.rr-still.rr-danger::after { animation: none; opacity: 0.8; }
@keyframes rr-throb { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
.rr-tip { position: absolute; left: 16px; top: clamp(110px, 18vh, 150px); width: min(340px, 30vw); padding: 12px 14px; border-radius: 10px; background: #0b0a10ee; border: 1px solid #9cc4ff88; border-left: 4px solid #9cc4ff; color: #e8eefc; display: none; flex-direction: column; gap: 6px; z-index: 4; box-shadow: 0 6px 24px #0008; animation: rr-tip-in 0.3s ease-out; }
.rr-tip.on { display: flex; }
.rr-tip-who { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #9cc4ff; font-weight: 800; }
.rr-tip-text { font-size: clamp(13px, 1.1vw, 16px); line-height: 1.35; font-style: italic; }
.rr-tip-row { display: flex; gap: 8px; margin-top: 2px; }
.rr-tip-row button { font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 6px; border: 1px solid #ffffff33; background: #ffffff14; color: inherit; cursor: pointer; }
.rr-tip-row button:first-child { background: #9cc4ff; color: #0b0a10; border-color: #9cc4ff; font-weight: 700; }
@keyframes rr-tip-in { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: none; } }
.rr-act.rr-glow { outline: 3px solid #ffd27a; outline-offset: 2px; animation: rr-glow 1s ease-in-out infinite alternate; }
@keyframes rr-glow { from { box-shadow: 0 0 0 #ffd27a00; } to { box-shadow: 0 0 22px #ffd27acc; } }
.rr-ratings.up .rr-big { animation: rr-bump 0.6s ease-out; }
.rr-pop { position: absolute; right: clamp(110px, 10vw, 150px); top: 34px; font-weight: 900; font-size: clamp(18px, 2vw, 28px); color: #ffd27a; text-shadow: 0 2px 6px #000; opacity: 0; pointer-events: none; }
.rr-pop.on { animation: rr-pop 1.8s ease-out forwards; }
@keyframes rr-bump { 0% { transform: scale(1); } 30% { transform: scale(1.35); color: #ffd27a; } 100% { transform: scale(1); } }
@keyframes rr-pop { 0% { opacity: 0; transform: translateY(6px); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px); } }
.rr-who { font-weight: 800; color: #f4c430; text-transform: uppercase; font-size: 13px; letter-spacing: 0.08em; }
.rr-said { font-size: clamp(15px, 1.5vw, 20px); }
.rr-cap { font-size: clamp(14px, 1.4vw, 18px); font-style: italic; opacity: 0.9; }
.rr-more { align-self: flex-end; font-size: 11px; opacity: 0.6; }
`;
  return s;
}
