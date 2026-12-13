import { COLOURS, GRID, dashRange, knownFight, moveRange, onGrid, type BattleState, type FightDef } from '../sim/battle';
import { AUDIENCE_NAMES, awaitingNext, awaitingRetry, canRetake, episodeInputs, episodeRules, phaseOf, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { giantDefFor, type GiantDef, type GiantState, type Timing } from '../sim/giant';
import { RING, TIMING_NAMES, cornerLine, handView, laneLine, ringTiming, type HandCard } from './view/giantHand';
import { CAST, SHOW, speakerName, voiceUse, type EpisodeScript, type Line } from '../story';
import { audio } from './audio';
import { AUTO_BOT, autoActive, autoInput, autoLineMs, autoPickMs, isWatching } from './autodrive';
import { stopwatch } from './timings';
import { describeEvent } from './battleText';
import { loadSave, setSetting, writeSave, type SaveData } from '../save/save';
import { ExitToHome, onAbort, type Session } from './pause';
import { Stage } from './stage/stage';
import { portrait } from './stage/portraits';
import { HUD_CSS } from './hud';
import { INTERCOM_CSS, bark } from './intercom';
import { dialEffect } from './view/dial';
import { battleTip, giantTip, type Tip, type TipId } from './view/rehearsal';
import { reducedMotion } from './stage/juice';
import { dangerOf } from './view/danger';
import { episodeProgress, gaugeReading, parFor, GAUGE_BANDS } from './view/gauge';
import {
  HERO_KEYS,
  battleCues,
  defaultHero,
  describeGiantEvent,
  finisherHint,
  giantCues,
  heroActions,
  heroCards,
  heroMoves,
  heroPath,
  heroReach,
  heroThrows,
  nextCursor,
  heroName,
  laughLine,
  gimmickLine,
  gimmickChip,
  type ActionOption,
  type ThrowPick,
} from './view/model';

const NAMES = CAST.map((c) => c.short);
/** R48: the log's three views, with their button labels and hover text. */
type LogView = 'compact' | 'full' | 'hidden';
const LOG_VIEWS: readonly [LogView, string, string][] = [
  ['full', 'All', 'The whole log, from the start of the episode'],
  ['compact', 'Last 5', 'The last five lines (point at them to scroll back)'],
  ['hidden', 'Hide', 'Hide the log'],
];
/** R48: lines the log keeps, and an inch in CSS pixels. */
const LOG_KEEP = 600;
const INCH = 96;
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
  /** R48: the log's box, its three view buttons, and how much of it shows (kept in the save). */
  private readonly logBox: HTMLElement;
  private logView: LogView = loadSave().settings.logView;
  private lastRound = 0;
  private readonly speech: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly coachBox: HTMLElement;
  private readonly tipBox: HTMLElement;
  /** R26: the "?" chip by the move tray: the full controls, on hover. */
  private readonly help: HTMLElement;
  /** R26: the badges' portraits by model, once drawn, and the ones asked for. */
  private readonly faces = new Map<string, string>();
  private readonly facesAsked = new Set<string>();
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
  private bandShown = -1;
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

  /** R50: the phases whose first downed Greyling has had its lines. */
  private readonly firstDownSaid = new Set<number>();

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
    this.help = span('rr-help', '?');
    const bottom = div('rr-bottom');
    const tray = div('rr-tray');
    const say = div('rr-say');
    // R48: the hint and a move's detail float above the tray, so pointing at a move never widens it.
    const above = div('rr-above');
    above.append(this.hint, say);
    tray.append(above, this.menu, this.help);
    // R26: a move's one-line detail shows above the tray while the pointer is on it, in place of a second line on every button.
    this.menu.addEventListener('pointerover', (e) => {
      const act = (e.target as HTMLElement | null)?.closest?.('.rr-act');
      say.textContent = act?.querySelector('.rr-act-detail')?.textContent ?? '';
    });
    this.menu.addEventListener('pointerleave', () => (say.textContent = ''));
    bottom.append(this.cards, tray);
    this.logBox = this.buildLogBox();
    this.el.append(this.overlay, this.top, this.foe, this.side, this.logBox, this.speech, this.coachBox, this.tipBox, this.pop, bottom);
    window.addEventListener('resize', this.placeLog);
    window.addEventListener('keydown', this.logKey);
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
    window.removeEventListener('resize', this.placeLog);
    window.removeEventListener('keydown', this.logKey);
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
    this.ratingsShown = -1;
    this.bandShown = -1;
    const phase = phaseOf(this.ep, state);
    // R48: the log keeps the whole episode; each phase (and each retry) starts under its own heading.
    this.lastRound = 0;
    this.addLog(logHeading(phase.kind, phase.kind === 'giant' ? giantDefFor(phase.giant, state.giant!).monster.name : (phase as { fight: FightDef }).fight.monster.name, state.attempt), true);
    this.markRound(phase.kind === 'giant' ? state.giant!.round : state.battle!.round);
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
        if (e.e === 'round') this.markRound(e.round);
        const line = describeGiantEvent(giantDefFor(phase.giant, next.giant), e);
        if (line) this.addLog(line);
      }
      await this.stage.play(giantCues(next.giant.events));
      this.stage.syncGiant(next.giant);
    } else if (next.battle) {
      // R56.1: the first line is what the player's click did; it stays in the log while the
      // round's end (monster blows, Greylings, aims) fills the other lines, so a mix is never pushed out unread.
      let mine = true;
      for (const e of next.battle.events) {
        if (e.e === 'round') this.markRound(e.round);
        if (e.e === 'ratings' || e.e === 'round') continue;
        this.addLog(describeEvent(e, NAMES, (phase as { fight: FightDef }).fight.monster.name), false, mine);
        mine = false;
      }
      await this.stage.play(battleCues(next.battle.events));
      // R49.5: Royce barks on the earpiece when a camera goes dark; on the last one, before the reset.
      const lost = next.battle.events.filter((e) => e.e === 'camera-lost');
      if (lost.length) await bark(this.el, lost.some((e) => e.e === 'camera-lost' && e.last), this.baseSpeed);
      const arrived = next.battle.events.flatMap((e) => (e.e === 'arrive' ? [e.hero] : []));
      this.stage.syncBattle(next.battle);
      this.render(next, -1);
      for (const c of arrived) await this.say(this.script.arrivals[c] ?? []);
      // R50: the first Greyling down in a phase says who they were, once per screen.
      if (!this.firstDownSaid.has(next.phase) && next.battle.events.some((e) => e.e === 'squad-hit' && e.fate === 'downed')) {
        this.firstDownSaid.add(next.phase);
        const step = this.script.order.find((s) => 'phase' in s && s.phase === next.phase);
        if (step && 'firstDown' in step && step.firstDown) await this.say(step.firstDown);
      }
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
    /** The lit tiles now: a throw's landings, or the picked hero's moves. */
    const reachNow = () => (landing ? landing.tiles : picking ? [] : moves());
    const paint = () => {
      this.cursorOn = cursor >= 0;
      if (!grid) return;
      const at = cursor >= 0 ? cursor : hover;
      // R48: XCOM's colours: blue tiles a walk (one action), yellow only a dash reaches (both); the way there drawn as a line.
      const split = !landing && !picking && hero >= 0 ? heroReach(fight, b, hero) : null;
      if (split) this.stage.showReach(split.walk, at, split.dash);
      else this.stage.showReach(reachNow(), at);
      const way = split && at >= 0 ? heroPath(fight, b, hero, at) : null;
      this.stage.showPath(way ? tileOf(hero) : undefined, way?.tiles ?? [], way?.dash);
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
        this.menu.appendChild(button('Enter', 'Throw here', 'Arrows pick a blue tile, or click one; Esc goes back', () => moveTo(cursor)));
        return;
      }
      if (picking) {
        const onKeys = picking.targets?.some((t) => t.key);
        this.menu.appendChild(span('rr-menu-title', `${picking.label.replace('...', '')}: pick ${onKeys ? 'a target' : 'a hero'}`));
        for (const t of picking.targets ?? []) {
          this.menu.appendChild(button((t.key ?? HERO_KEYS[t.colour]!).toUpperCase(), t.label, t.detail, () => chooseTarget(t.input)));
        }
        return guide();
      }
      if (hero < 0) return;
      if (cursor >= 0) {
        this.menu.appendChild(span('rr-menu-title', `${heroName(hero)}: where to?`));
        this.menu.appendChild(button('Enter', 'Move here', 'Arrows pick a tile (blue walks, yellow dashes); Esc goes back', () => moveTo(cursor)));
        return;
      }
      this.menu.appendChild(span('rr-menu-title', `${heroName(hero)}'s move`));
      const steps = moves();
      if (steps.length) {
        const h = b.heroes.find((x) => COLOURS.indexOf(x.colour) === hero)!;
        const m = button('M', 'Move', `Walk up to ${moveRange(h)} tiles for one action, or dash up to ${dashRange(knownFight(b), h)} for both`, () => startCursor());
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
      // R43: the episode's one Retake, once something has happened this round.
      if (canRetake(state)) {
        const z = button('Z', 'Retake the round', 'Once an episode: cut, and reshoot this round from its start. The dice fall the same way.', () => finish({ retake: true }));
        z.classList.add('rr-act-small', 'rr-retake');
        this.menu.appendChild(z);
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
    // R8.9: on the board, a click on a lit tile moves the picked hero there (or lands a throw, R9.3); a click on a ready hero picks them.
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
      if (k === 'z' && canRetake(state)) return finish({ retake: true });
      const o = heroActions(b, hero, fight).find((x) => x.key === k);
      if (o) act(o);
    });
    draw();
  }

  /** R8.9: takes the reach, the ring and the board's pointer handlers away once an input is made. */
  private clearBoardInput(): void {
    this.cursorOn = false;
    this.stage.showReach([]);
    this.stage.showPath(undefined, []);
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
    // The tray names the Colossus's form; its parts (already on the ratings card) stay in the hover text, so the title never runs under the buttons.
    const form = giantDefFor(def, g).titan.name;
    const formTitle = span('rr-menu-title', shortForm(form));
    formTitle.title = form;
    this.menu.appendChild(formTitle);
    // R59: the whole hand, in limb order, every card on its own key; a card that cannot be played says why.
    const cards = handView(def, g);
    const play = (c: HandCard) => {
      if (c.state !== 'ready') return;
      this.runRing(c, (timing) => done(timing === 1 ? { titan: c.card } : { titan: c.card, timing }), () => this.chooseGiant(def, g, state, done));
    };
    for (const c of cards) {
      const b = button(c.key, c.name, c.note, () => play(c)) as HTMLButtonElement;
      b.classList.add('rr-gcard', `rr-gcard-${c.state}`, `rr-limb-${c.limb}`);
      b.disabled = c.state !== 'ready';
      if (c.state === 'resting') b.dataset.rest = String(g.cool[c.limb]);
      b.title = `${c.name} (${c.pilot}): ${c.note}`;
      this.menu.appendChild(b);
    }
    this.setKeys((e) => {
      if (e.key === 'Escape') return this.session?.pause();
      const c = cards.find((x) => x.key === e.key);
      if (c) play(c);
    });
  }

  /**
   * R59: the timing bar. The pointer sweeps once; Space, Enter, the card's key or a click stops it. Gold is perfect,
   * the light band around it clean, the rest sloppy, and a bar left to run out is sloppy. Esc goes back to the hand.
   */
  private runRing(c: HandCard, finish: (t: Timing) => void, back: () => void): void {
    this.menu.innerHTML = '';
    const box = div('rr-ringbox');
    const label = span('rr-ring-label', `${c.name} (${c.pilot}): press Space on the gold`);
    const ring = div('rr-ring');
    const clean = div('rr-ring-clean');
    clean.style.left = `${(RING.centre - RING.cleanHalf) * 100}%`;
    clean.style.width = `${RING.cleanHalf * 200}%`;
    const gold = div('rr-ring-gold');
    gold.style.left = `${(RING.centre - RING.perfectHalf) * 100}%`;
    gold.style.width = `${RING.perfectHalf * 200}%`;
    const pointer = div('rr-ring-pointer');
    ring.append(clean, gold, pointer);
    const result = span('rr-ring-result', '');
    box.append(label, ring, result);
    this.menu.appendChild(box);
    const ms = RING.ms / Math.max(0.25, this.stage.speed);
    const start = performance.now();
    let over = false;
    const stop = (at: number) => {
      if (over) return;
      over = true;
      const t = ringTiming(at);
      pointer.style.left = `${Math.min(1, at) * 100}%`;
      result.textContent = TIMING_NAMES[t];
      result.dataset.timing = String(t);
      audio.sfx(t === 2 ? 'sfx:strike' : 'sfx:ui', t === 2 ? 1.25 : 1);
      window.setTimeout(() => finish(t), 260);
    };
    const tick = () => {
      if (over || !box.isConnected) return;
      const at = (performance.now() - start) / ms;
      if (at >= 1) return stop(1.01);
      pointer.style.left = `${at * 100}%`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    ring.onclick = () => stop((performance.now() - start) / ms);
    this.setKeys((e) => {
      if (e.repeat) return;
      if (e.key === 'Escape') {
        if (over) return;
        over = true;
        return back();
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === c.key) {
        e.preventDefault();
        stop((performance.now() - start) / ms);
      }
    });
  }

  // ---------- drawing ----------

  private render(state: EpisodeState, selected: number, picking: ActionOption | null = null, walking = false, throwing = false): void {
    const phase = phaseOf(this.ep, state);
    const banked = state.banked;
    // R26: the broadcast bug, top left: the show's logo and a short episode tag; the audience dial is one more tag.
    this.top.innerHTML = '';
    const show = div('rr-show');
    const ep = this.script.number ? `Ep ${this.script.number} · ${this.script.title}` : this.script.title;
    const logo = span('rr-logo', SHOW.name.replace(' ', '\n'));
    logo.dataset.text = logo.textContent ?? '';
    show.append(logo, span('rr-ep', ep));
    if (this.ep.dial) {
      const a = this.ep.audience ?? 0;
      const dial = span('rr-dial', `${AUDIENCE_NAMES[a]} ${a}/3`);
      dial.title = `Tonight's audience: ${AUDIENCE_NAMES[a]} (${a} of 3). ${dialEffect(a)}`;
      show.appendChild(dial);
    }
    this.top.appendChild(show);
    const rate = div('rr-ratings');
    this.side.innerHTML = '';
    this.side.appendChild(rate);
    this.foe.innerHTML = '';
    if (phase.kind === 'giant' && state.giant) {
      const g = state.giant;
      const def = giantDefFor(phase.giant, g);
      rate.append(this.gauge(banked + g.ratings, state.phase, g.monster.hp, g.monster.maxHp));
      this.popRatings(rate, g.ratings, banked);
      this.el.classList.toggle('rr-danger', g.outcome === 'ongoing' && dangerOf([{ hp: g.titan.hp, maxHp: g.titan.maxHp }]));
      this.foe.append(chyron(def.monster.name, g.monster.hp, g.monster.maxHp, g.round, def.maxRounds));
      rate.append(meter(def.titan.name, g.titan.hp, g.titan.maxHp, 'rr-m-titan'), meter(def.building.name, g.building.hp, g.building.maxHp, 'rr-m-building'));
      rate.append(meter('Spectrum', g.meter, 100, 'rr-m-morph'));
      if (g.outcome === 'ongoing') {
        // R59: the telegraphed lane, how far the robot has been pushed, and what is charged.
        const lane = laneLine(def, g);
        const c = chip(lane.text, lane.tone);
        c.title = lane.hint;
        this.foe.append(c);
        const corner = cornerLine(g);
        if (corner) this.foe.append(chip(corner, g.back >= 3 ? 'warn' : 'dim'));
      }
      const extra = `${g.titan.charged ? 'Charged: the next heavy doubles. ' : ''}${finisherHint(def, g)}`.trim();
      if (extra) this.foe.append(chip(extra, 'dim'));
      this.cards.innerHTML = '';
      this.hint.textContent = '';
      this.hint.title = '';
      this.placeLog();
      return;
    }
    const b = state.battle!;
    const fight = (phase as { fight: FightDef }).fight;
    rate.append(this.gauge(banked + b.ratings, state.phase, b.monster.hp, b.monster.maxHp), meter('Morph', b.meter, 100, 'rr-m-morph'));
    this.popRatings(rate, b.ratings, banked);
    this.el.classList.toggle('rr-danger', b.outcome === 'ongoing' && dangerOf(b.heroes.filter((h) => h.tile !== undefined || !onGrid(b)).filter((h) => !h.down && h.maxHp > 0)));
    this.foe.append(chyron(fight.monster.name, b.monster.hp, b.monster.maxHp, b.round, fight.maxRounds));
    // R26: what the monster does between rounds, as short chips under the nameplate; the whole rule is in the hover text.
    const laugh = laughLine(b);
    if (laugh && b.outcome === 'ongoing') {
      const ok = laugh.earned >= laugh.needed;
      const wax = b.wax ? ' and sets on the tiles around it (wax stops a walk; Sunburst melts it)' : '';
      const c = chip(ok ? `Pressure on · ${laugh.earned} ratings` : `Keep the pressure on · ${laugh.earned}/${laugh.needed}`, ok ? 'ok' : '');
      c.title = ok ? `The pressure is on this round (${laugh.earned} ratings).` : `Keep the pressure on: ${laugh.earned} of ${laugh.needed} ratings this round, or Solvent's wax heals it${wax}.`;
      this.foe.appendChild(c);
    }
    const gimmick = gimmickChip(fight, b);
    if (gimmick) {
      const c = chip(gimmick, '');
      c.title = gimmickLine(fight, b) ?? '';
      this.foe.appendChild(c);
    }
    const board = onGrid(b);
    if (board && b.outcome === 'ongoing' && (b.monster.aims?.length ?? 0) > 0) {
      const c = chip('Red tiles get hit at round end', 'warn');
      c.title = `Red tiles: where ${fight.monster.name} hits at the end of the round.`;
      this.foe.appendChild(c);
    }
    // R26: the cast as badges, bottom left: a portrait in a ring that is their health, their key, and the name of the one picked.
    this.cards.innerHTML = '';
    for (const card of heroCards(fight, b)) {
      const c = div(`rr-card${card.colour === selected ? ' sel' : ''}${card.ready ? ' ready' : ''}${!card.present ? ' away' : ''}${card.down ? ' down' : ''}${card.acted ? ' acted' : ''}${card.morphed ? ' suited' : ''}`);
      c.dataset.colour = String(card.colour);
      // R48: someone still on the way stays a mystery: no face, colour, name or key until they arrive.
      const unknown = !card.present;
      c.style.setProperty('--hero', unknown ? '#6d6480' : card.suitHex);
      c.style.setProperty('--hp', String(card.maxHp > 0 ? Math.max(0, Math.min(1, card.hp / card.maxHp)) : 0));
      const status = !card.present ? 'Not here yet' : card.down ? 'Down' : card.acted ? 'Done this round' : card.morphed ? 'Suited' : 'Street clothes';
      c.title = `${card.name} (${card.suit === card.colour ? card.colourName : `${card.colourName}, in ${card.suitName}`}): ${card.hp}/${card.maxHp}, ${status.toLowerCase()}.${card.job ? ` ${card.job}.` : ''} Press ${card.key.toUpperCase()}.`;
      const face = div('rr-face');
      if (unknown) {
        c.classList.add('unknown');
        c.title = 'Someone is on the way.';
        face.textContent = '?';
        c.append(face, span('rr-status', 'On the way'));
        this.cards.appendChild(c);
        continue;
      }
      this.paintFace(face, card.colour, card.morphed);
      c.append(face, span('rr-key', card.key.toUpperCase()), span('rr-name', card.name), span('rr-status', card.present && !card.down ? `${card.hp}/${card.maxHp}` : status));
      // R40.1: two pips on the board: the actions this hero has left this round.
      if (board && card.present && !card.down) {
        const pips = div('rr-pips');
        for (let k = 0; k < GRID.actions; k++) pips.appendChild(span(k < card.actions ? 'rr-pip on' : 'rr-pip', ''));
        pips.title = `${card.actions} of ${GRID.actions} actions left this round`;
        c.appendChild(pips);
      }
      if (picking?.targets?.some((t) => t.colour === card.colour)) c.classList.add('target');
      this.cards.appendChild(c);
    }
    // R26: no paragraph of controls on screen; a short line only while a pick or a walk needs one, and the full list on the "?" chip.
    this.hint.textContent = throwing
      ? 'Arrows or a click pick the landing · Enter throws · Esc back'
      : walking
        ? 'Arrows or a click pick a tile: blue walks, yellow dashes · Enter moves · Esc back'
        : picking
          ? picking.targets?.some((t) => t.key)
            ? 'Pick a target with its number · Esc back'
            : 'Pick a hero: a badge or their letter · Esc back'
          : '';
    this.help.title = board
      ? "Pick who acts: a badge, a hero on the board, or R, B, Y, G, P. Each hero has two actions a round (the pips): a walk is one, an attack is one; a far tile is a dash and takes both. Click a blue tile to walk or a yellow one to dash (or M, arrows, Enter); the line shows the way they'll go, T to throw someone next to you, then act with 1 to 6 (F for the finale). Strike hits next to you; the blaster shoots down a clear row or column and shoves the monster. Hold... has Guard, Overwatch and Distract. A crate between you and the monster halves its blast; its bolts stop at the first thing in line. Protect the two studio cameras: lose both and the feed is cut. Your own colour's panel hits harder; grey tiles hit softer. Q and E (or a drag) turn the view. Hold Space to speed up."
      : 'Pick who acts: a badge or R, B, Y, G, P. Then a move with 1 to 6 (F for the finale). Hold Space to speed up.';
    this.help.title += ' L shows all of the log, its last five lines, or none.';
    this.placeLog();
  }

  /** R26: a badge's portrait: the hero's suit once morphed, their street clothes before; their letter until the picture is drawn. */
  private paintFace(face: HTMLElement, colour: number, suited: boolean): void {
    const use = suited ? `model:hero-${COLOURS[colour]}` : `model:civ-${COLOURS[colour]}`;
    const known = this.faces.get(use);
    if (known) {
      face.style.backgroundImage = `url(${known})`;
      return;
    }
    face.classList.add('none');
    if (this.facesAsked.has(use)) return;
    this.facesAsked.add(use);
    void portrait(this.stage.renderer, use).then((url) => {
      if (!url) return;
      this.faces.set(use, url);
      for (const el of this.cards.querySelectorAll<HTMLElement>('.rr-card')) {
        const c = Number(el.dataset.colour);
        const f = el.querySelector<HTMLElement>('.rr-face');
        if (f && c === colour && el.classList.contains('suited') === suited) {
          f.classList.remove('none');
          f.style.backgroundImage = `url(${url})`;
        }
      }
    });
  }

  /** R47: the ratings gauge: a needle against par so far, in four bands; the number waits for the end card. */
  private gauge(earned: number, phase: number, hp: number, maxHp: number): HTMLElement {
    const r = gaugeReading(earned, parFor(this.ep.id), episodeProgress(phase, this.ep.phases.map((ph) => (ph.kind === 'battle' ? ph.fight.monster.hp : ph.giant.monster.hp)), hp, maxHp));
    const box = div(`rr-gauge band-${r.band}`);
    box.dataset.ratings = String(earned);
    box.dataset.band = String(r.band);
    box.title = `Tonight so far: ${r.name}. The needle reads your ratings against what a hit episode would have by now. Style, poses and colour mixes push it right; a slow round lets it sag. The number comes on the end card.`;
    box.innerHTML = gaugeSvg(r.at);
    box.append(span('rr-label', 'Ratings'), span('rr-band', r.name));
    return box;
  }

  private popRatings(rate: HTMLElement, now: number, _banked = 0): void {
    const before = this.ratingsShown;
    this.ratingsShown = now;
    const band = Number(rate.querySelector<HTMLElement>('.rr-gauge')?.dataset.band ?? -1);
    const was = this.bandShown;
    this.bandShown = band;
    if (before < 0 || now <= before) return;
    rate.classList.add('up');
    // R47: no number; the needle swings, and a word pops only when it crosses into a new band.
    if (was < 0 || band === was) return;
    this.pop.textContent = band > was ? `${GAUGE_BANDS[band]} ▲` : `${GAUGE_BANDS[band]} ▼`;
    this.pop.classList.toggle('down', band < was);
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

  /** R48: one line in the log, kept for the whole episode (a heading is a phase's or a round's title); the log follows the newest line unless the player has scrolled back. */
  private addLog(text: string, heading = false, mine = false): void {
    const log = this.log;
    const following = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
    log.appendChild(span(heading ? 'rr-line rr-mark' : mine ? 'rr-line rr-pin' : 'rr-line', text));
    while (log.children.length > LOG_KEEP) log.firstElementChild?.remove();
    if (following || !this.logBox.matches(':hover')) log.scrollTop = log.scrollHeight;
  }

  /** R48: a "Round N" heading in the log when a new round starts. */
  private markRound(round: number): void {
    if (round <= this.lastRound) return;
    this.lastRound = round;
    this.addLog(`Round ${round}`, true);
  }

  /** R48: the log's box: a bar with All, Last 5 and Hide, and the lines under it. */
  private buildLogBox(): HTMLElement {
    const box = div('rr-logbox');
    const bar = div('rr-logbar');
    bar.appendChild(span('rr-logtitle', 'Log'));
    for (const [view, label, help] of LOG_VIEWS) {
      const b = document.createElement('button');
      b.className = 'rr-logbtn';
      b.dataset.view = view;
      b.textContent = label;
      b.title = `${help} (L cycles)`;
      b.onclick = (e) => {
        e.stopPropagation();
        this.setLogView(view);
      };
      bar.appendChild(b);
    }
    box.append(bar, this.log);
    // A click in the log never moves a story line on.
    box.addEventListener('click', (e) => e.stopPropagation());
    this.applyLogView(box);
    return box;
  }

  private setLogView(view: LogView): void {
    this.logView = view;
    writeSave(setSetting(loadSave(), 'logView', view));
    this.applyLogView(this.logBox);
  }

  private applyLogView(box: HTMLElement): void {
    box.dataset.mode = this.logView;
    for (const b of box.querySelectorAll<HTMLElement>('.rr-logbtn')) b.setAttribute('aria-pressed', String(b.dataset.view === this.logView));
    this.placeLog();
    this.log.scrollTop = this.log.scrollHeight;
  }

  /** R48: L cycles the log's view: Last 5, All, Hide. */
  private readonly logKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key.toLowerCase() !== 'l') return;
    if ((e.target as HTMLElement | null)?.closest?.('input, textarea')) return;
    const order: LogView[] = ['compact', 'full', 'hidden'];
    this.setLogView(order[(order.indexOf(this.logView) + 1) % order.length]!);
  };

  /** R48: the box sits just above the badges; opened in full it reaches up to an inch (96 CSS pixels) under the show's bug. */
  private readonly placeLog = () => {
    const box = this.logBox;
    if (!box?.isConnected) return;
    const screen = this.el.getBoundingClientRect();
    const cards = this.cards.getBoundingClientRect();
    const floor = cards.height > 0 ? cards.top : screen.bottom - Math.max(16, screen.height * 0.02);
    // The picked badge's name sits above it, so the box leaves room for it.
    box.style.bottom = `${Math.round(screen.bottom - floor + (cards.height > 0 ? 26 : 10))}px`;
    box.style.top = this.logView === 'full' ? `${Math.round(this.top.getBoundingClientRect().bottom - screen.top + INCH)}px` : '';
  };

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

/** R48: the log's heading for a phase: what is being fought, and the retry number after a retake. */
export function logHeading(kind: string, monster: string, attempt: number): string {
  const what = kind === 'giant' ? `Giant fight: ${monster}` : `vs ${monster}`;
  return attempt > 0 ? `${what} (take ${attempt + 1})` : what;
}

/** A Colossus form's name without its list of parts: "Guardian (wrecking arm, steel frame)" reads "Guardian". */
export function shortForm(name: string): string {
  return name.replace(/\s*\(.*$/, '');
}

function span(cls: string, text: string): HTMLElement {
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  return s;
}

/** R26: the monster's nameplate, top centre: its name, a slim health bar with the numbers in it, and the round on a disc. */
function chyron(name: string, hp: number, maxHp: number, round: number, maxRounds: number): HTMLElement {
  const plate = div('rr-chyron');
  const body = div('rr-chy-body');
  const track = div('rr-track');
  const fill = div('rr-fill');
  fill.style.width = `${Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100))}%`;
  track.append(fill, span('rr-chy-hp', `${hp}/${maxHp}`));
  body.append(span('rr-chy-name', name), track);
  const disc = div('rr-round');
  disc.style.setProperty('--left', String(Math.max(0, Math.min(1, 1 - (round - 1) / Math.max(1, maxRounds)))));
  disc.append(span('rr-round-label', 'Round'), span('rr-round-n', `${round}/${maxRounds}`));
  disc.title = `Round ${round} of ${maxRounds}`;
  plate.append(body, disc);
  return plate;
}

/** R26: a slim labelled meter inside the ratings card (the morph meter, the Colossus, the building). */
/** R47: the gauge face: four band arcs on a half dial and a needle at `at` (0 to 1). */
function gaugeSvg(at: number): string {
  const arc = (a0: number, a1: number, cls: string) => {
    const p = (a: number, r: number) => `${(50 - r * Math.cos(Math.PI * a)).toFixed(2)} ${(52 - r * Math.sin(Math.PI * a)).toFixed(2)}`;
    return `<path class="${cls}" d="M ${p(a0, 40)} A 40 40 0 0 1 ${p(a1, 40)}" />`;
  };
  const e = [0, 0.6 / 1.6, 0.9 / 1.6, 1.2 / 1.6, 1];
  const deg = (-90 + 180 * at).toFixed(1);
  return `<svg class="rr-dialface" viewBox="0 0 100 58" aria-hidden="true">${[0, 1, 2, 3].map((i) => arc(e[i]! + 0.006, e[i + 1]! - 0.006, `rr-arc rr-arc-${i}`)).join('')}<g class="rr-needle" style="transform: rotate(${deg}deg)"><path d="M 48.6 52 L 50 16 L 51.4 52 Z" /></g><circle class="rr-hub" cx="50" cy="52" r="4.2" /></svg>`;
}

function meter(label: string, value: number, max: number, cls: string): HTMLElement {
  const wrap = div(`rr-meter ${cls}`);
  const track = div('rr-track');
  const fill = div('rr-fill');
  fill.style.width = `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%`;
  track.appendChild(fill);
  wrap.append(track, span('rr-meter-label', `${label} ${value}/${max}`));
  return wrap;
}

/** R26: a short note under the nameplate; `tone` is "", "ok", "warn" or "dim". */
function chip(text: string, tone: string): HTMLElement {
  return span(`rr-chip${tone ? ` ${tone}` : ''}`, text);
}

function button(key: string, label: string, detail: string, onClick: () => void): HTMLElement {
  const b = document.createElement('button');
  b.className = 'rr-act';
  b.append(span(key.length > 1 ? 'rr-act-key wide' : 'rr-act-key', key), span('rr-act-label', label.replace(/^"|"$/g, '').replace(/\.\.\.$/, '…')), span('rr-act-detail', detail));
  b.dataset.key = key.toLowerCase();
  if (detail) b.title = detail;
  b.onclick = onClick;
  return b;
}

function styles(): HTMLStyleElement {
  const s = document.createElement('style');
  s.textContent = HUD_CSS + INTERCOM_CSS;
  return s;
}
