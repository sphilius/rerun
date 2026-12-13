import { episodeCodec } from '../save/episodeCodec';
import { loadSave, noteEnding, noteLost, noteRatings, recordRun, setInProgress, writeSave, type SaveData } from '../save/save';
import { encodeShareCode } from '../save/shareCode';
import { awardJp, episodeJp, sightingJp } from '../save/crew';
import type { RankNews } from './crewRoom';
import { AUDIENCE_NAMES, EPISODE_VERSION, awaitingChoice, audienceLevel, episodeRules, isNext, isRetry, phaseOf, recordBonus, sightingById, type EpisodeDef, type EpisodeInput, type EpisodeState, type Ending } from '../sim/episode';
import { needsFit, type FitInput, type GiantDef } from '../sim/giant';
import { COLOURS, type Colour } from '../sim/battle';
import { halcyonSlot, type SlotResult } from '../rank/slot';
import { CAST, SEASON, SHOW, forSeason, speakerName, voiceUse, type EpisodeScript, type Scene, type SeasonFacts } from '../story';
import { audio } from './audio';
import { OUTRO } from './view/music';
import { PhaseScreen } from './phaseScreen';
import { AUTO_BOT, AUTO_ENDING, autoActive, autoInput, autoLineMs, isWatching } from './autodrive';
import { stopwatch } from './timings';
import { OUTRO_FILM, OUTRO_SECONDS, playOpening } from './opening';
import { playFilm } from './filmPlayer';
import { hasAsset } from './assets/assets';
import { onAbort, ExitToHome, type Session } from './pause';
import { progressOf, type EpisodeStart } from './resume';
import { autoplayPlan, type AfterEpisode } from './view/autoplay';
import { reportRows } from './view/model';
import { dialEffect } from './view/dial';
import { endingLine, isLastAired, seasonSummary } from './view/season';
import { budgetLine, nextGarageGiant, preparedFit } from './view/garage';
import { shareLink } from '../director/link';
import { playColdOpen } from './coldOpen';
import { cutsceneStage } from './stage/cutscene';
import { HERO_SPEAKERS, suitedIn } from './view/shots';
import { HERO_HEX } from './battleText';

/**
 * One episode from its opening titles to its end card: the opening (R3.3,
 * with Skip intro) leads into the cold open, then the script's running order plays scenes (skippable) and
 * phases on the battle screen. A lost phase gets a retake; when the retakes
 * run out, the network cuts the feed and the episode can start again. The end
 * card shows the score, the report card and the episode's share code.
 */
/** A new seed per play. Randomness lives here, outside the simulation; the seed goes into the share code. */
export function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

export async function playEpisode(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, start: EpisodeStart, session?: Session): Promise<{ state: EpisodeState; after: AfterEpisode }> {
  const watching = isWatching();
  // R11.3: a sighting has no opening titles and never takes the season's resume slot.
  const side = sightingById(ep.id) !== undefined;
  const skipIntro = side || start.resumed || autoActive() || loadSave().settings.skipIntro;
  // R15.2: a fresh Pilot opens on "Tonight on Spectrum Five!", a few guided turns, before the titles.
  if (!skipIntro && !watching && script.episode === 'pilot') await playColdOpen(root, script, session);
  await playOpening(root, script, skipIntro, session);
  const whole = start.resumed || watching ? () => undefined : stopwatch('episode');
  const rules = episodeRules(ep);
  const { seed } = start;
  let state = start.state;
  const inputs: EpisodeInput[] = [...start.inputs];
  let screen: PhaseScreen | null = null;
  let at = start.step;
  // Watching a share code (R6.8) saves nothing: it is someone's run, not yours.
  const keep = () => (watching || side ? undefined : saveQuietly((s) => setInProgress(s, progressOf(ep, seed, inputs, at))));
  const apply = (input: EpisodeInput) => {
    inputs.push(input);
    state = rules.step(state, input);
    keep();
  };
  // R5: a Garage giant takes its parts before the fight, and again on a retake.
  // R8.15: the crew fits the Colossus in the Garage at the end of the episode
  // before, so the fight launches with that; only a save that has never been
  // to the Garage opens it here.
  const fitIfNeeded = async () => {
    const phase = phaseOf(ep, state);
    if (phase.kind !== 'giant' || !state.giant || !needsFit(phase.giant, state.giant)) return;
    if (watching) return apply(await autoInput(ep, state));
    const save = loadSave();
    apply(save.garage.prepared ? preparedFit(save, phase.giant) : await chooseLoadout(root, phase.giant, session));
  };
  // The won run is banked once: before the end-of-episode Garage (so tonight's ratings are in its budget), or at the end card.
  let banked = false;
  /** R42: the ranks tonight's job points reached, for the crew room. */
  let ranked: RankNews[] = [];
  const bank = (code: string, score: number, slot: SlotResult) => {
    if (watching || banked || state.outcome !== 'won') return;
    banked = true;
    saveQuietly((s) => {
      const done = side ? s : setInProgress(s, null);
      const best = (s.episodes[ep.id]?.bestScore ?? -1) < score;
      const noted = noteLost(noteRatings(recordRun(done, ep.id, score, code, slot.slot), ep.id, state.report.ratings), ep.id, state.report.greylings?.lost ?? [], state.report.greylings?.finished ?? []);
      // R42: everyone who fought earns job points.
      const paid = awardJp(noted, crewOf(ep), side ? sightingJp(state.report.ratings) : episodeJp(state.report.ratings));
      ranked = paid.ranked;
      const kept = paid.save;
      // R6: the finale keeps the ending its best run took, and every ending seen.
      return state.report.ending ? noteEnding(kept, ep.id, state.report.ending, best) : kept;
    });
  };
  const result = () => {
    const code = encodeShareCode({ rules: rules.id, version: EPISODE_VERSION, seed, inputs }, episodeCodec);
    const score = rules.score(state);
    const par = SEASON.find((e) => e.id === ep.id)?.par ?? sightingById(ep.id)?.par ?? 1;
    return { code, score, slot: halcyonSlot(state.report, par, state.outcome === 'won') };
  };
  // R8.15: after a won episode's last fight, before the tag and stinger, the Garage for next week's giant.
  let repaired = false;
  const repairs = async () => {
    if (watching || repaired || state.outcome !== 'won' || !rules.isOver(state)) return;
    repaired = true;
    const next = nextGarageGiant(ep.id);
    if (!next) return;
    screen?.dispose();
    screen = null;
    const r = result();
    bank(r.code, r.score, r.slot);
    await chooseLoadout(root, next, session, true);
  };

  try {
    for (; at < script.order.length; at++) {
      const step = script.order[at]!;
      keep();
      if ('scene' in step) {
        await repairs();
        const scene = script.scenes.find((s) => s.id === step.scene)!;
        // R6: an ending's scenes play only after that ending was chosen.
        if (scene.ending && scene.ending !== state.report.ending) continue;
        void audio.playPlace({ kind: 'story', episode: ep.id });
        await playScene(root, forSeason(scene, seasonFacts(ep.id, state)), session, script);
        continue;
      }
      if ('choice' in step) {
        screen?.dispose();
        screen = null;
        if (awaitingChoice(state)) apply(watching ? await autoInput(ep, state) : { ending: await chooseEnding(root, ep, script, state, step.prompt, session) });
        continue;
      }
      await fitIfNeeded();
      // R34: the crew's grid and Full Spectrum's fights each have their own music; a retake carries on with it.
      void audio.playPlace({ kind: phaseOf(ep, state).kind === 'giant' ? 'giant' : 'fight', episode: ep.id });
      if (!screen) {
        screen = new PhaseScreen(root, ep, script, session);
        screen.rehearsal = PhaseScreen.rehearsalFor(ep);
      }
      screen.enter(state);
      // A resumed phase picks up where it was, without its intro again.
      if (!(start.resumed && at === start.step)) await screen.say(step.intro);
      for (;;) {
        const input = await screen.choose(state);
        if (isNext(input)) {
          apply(input);
          break;
        }
        if (isRetry(input)) {
          await screen.say(script.retake);
          apply(input);
          await fitIfNeeded();
          screen.enter(state);
          await screen.say(step.intro);
          continue;
        }
        apply(input);
        await screen.play(state);
        if (rules.isOver(state) || awaitingChoice(state)) break;
      }
      if (state.outcome === 'lost') break;
    }
    await repairs();
    screen?.dispose();
    screen = null;
    audio.stopMusic(2);
    if (state.outcome === 'won') whole();
    const { code, score, slot } = result();
    if (state.outcome === 'won') bank(code, score, slot);
    if (!watching && !side) saveQuietly((s) => setInProgress(s, null));
    // R61: a won episode of the season rolls the outro film (its credits over the end-of-episode song), unless intros are skipped.
    const filmed = state.outcome === 'won' && !watching && !side && !autoActive() && !loadSave().settings.skipIntro && hasAsset(OUTRO_FILM)
      ? await playFilm(root, OUTRO_FILM, { music: OUTRO, seconds: OUTRO_SECONDS }, session)
      : false;
    // R42: a new rank or banked points with no job: the crew room, before the end card.
    if (state.outcome === 'won' && !watching && !autoActive()) {
      const room = await import('./crewRoom');
      if (room.crewHasNews(loadSave())) await room.openCrew(root, session, ranked);
    }
    return { state, after: await endCard(root, ep, script, state, score, code, slot, watching, filmed) };
  } finally {
    screen?.dispose();
  }
}

/**
 * The finale's choice (R6, beat 9): end the broadcast (the true ending) or go
 * for record ratings (a bonus, and the sequel tease). 1 or 2, or a click; under
 * `?bot=` the bot plays for the score.
 */
function chooseEnding(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, state: EpisodeState, prompt: readonly { who: string; text: string }[], session?: Session): Promise<Ending> {
  const card = panel(root, 'rr-choice');
  card.style.background = 'radial-gradient(circle at 50% 30%, #2a2a44, #07070c 75%)';
  card.append(text('rr-t-show', script.title), ...prompt.map((l) => text('rr-c-prompt', l.text)));
  const bonus = recordBonus(ep, state.report.ratings);
  const row = document.createElement('div');
  row.className = 'rr-c-row';
  card.appendChild(row);
  const option = (key: string, label: string, detail: string) => {
    const b = document.createElement('button');
    b.className = 'rr-c-opt';
    b.append(text('rr-c-label', `${key}. ${label}`), text('rr-c-detail', detail));
    row.appendChild(b);
    return b;
  };
  const end = option('1', 'End the broadcast', 'Pull the feed. The true ending: the show ends, and no bonus.');
  const record = option('2', 'Go for record ratings', `Keep the mast on air: +${bonus} ratings (a quarter of tonight's ${state.report.ratings}), and the monsters keep coming.`);
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener('keydown', onKey);
      card.remove();
    };
    const off = onAbort(session?.signal, () => {
      cleanup();
      reject(new ExitToHome());
    });
    const done = (e: Ending) => {
      off();
      cleanup();
      resolve(e);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') done('end');
      else if (e.key === '2') done('record');
      else if (e.key === 'Escape') session?.pause();
    };
    end.onclick = () => done('end');
    record.onclick = () => done('record');
    window.addEventListener('keydown', onKey);
    end.focus();
    if (AUTO_BOT) window.setTimeout(() => done(AUTO_ENDING), 200);
  });
}

/** The Garage's parts for a Garage giant (R5.5): the Garage screen, loaded when an episode first needs it. */
async function chooseLoadout(root: HTMLElement, def: GiantDef, session?: Session, after = false): Promise<FitInput> {
  const { openGarage } = await import('./garage');
  return openGarage(root, def, session, after);
}

/** Saving is a convenience; the game runs without it. */
function saveQuietly(change: (s: SaveData) => SaveData): void {
  try {
    writeSave(change(loadSave()));
  } catch {
    // Storage blocked or full: play on.
  }
}

const ART: Record<string, [string, string]> = {
  studio: ['Stage 4, the Evermore lot', 'linear-gradient(160deg,#1d2230,#3a2a1e)'],
  'monitor-cracks': ['The monitor', 'radial-gradient(circle at 60% 40%,#3344aa,#0b0b12 70%)'],
  bleachers: ['Stage 4, the bleachers', 'linear-gradient(180deg,#2a2d36,#141519 60%,#6b6f7a33)'],
  'grey-park': ['The park across the road', 'linear-gradient(160deg,#6b6d70,#2b2c2f)'],
  'leon-flat': ["Leon Thompson's flat", 'linear-gradient(160deg,#2a2a22,#4a4a36)'],
  evidence: ["Leon's floor, covered in settlements", 'repeating-linear-gradient(12deg,#f3efe233 0 18px,transparent 18px 30px),linear-gradient(160deg,#2a2a22,#3e3a2a)'],
  'laugh-track': ['Solvent', 'radial-gradient(circle at 50% 45%,#7d3c98,#0b0b12 70%)'],
  grow: ['Through the roof', 'linear-gradient(0deg,#0b0b12,#4a2366)'],
  'titan-prop': ['Storage C', 'linear-gradient(160deg,#3a3326,#f3b3b355)'],
  'craft-table': ['What is left of Stage 4', 'linear-gradient(160deg,#2a2420,#4a3a2a)'],
  'vance-office': ['Evermore tower, the top floor', 'linear-gradient(160deg,#0e1a2a,#203a5a)'],
  party: ['Funland party hall', 'linear-gradient(160deg,#3a2350,#f4c43055)'],
  previously: ['The park across the road', 'repeating-linear-gradient(0deg,#ffffff14 0 2px,transparent 2px 4px),linear-gradient(160deg,#3a3f4a,#0b0b12)'],
  recap: ['Gargolem', 'repeating-linear-gradient(90deg,#ffffff10 0 3px,transparent 3px 9px),radial-gradient(circle at 50% 45%,#7a8696,#0b0b12 70%)'],
  'titan-fist': ['The car park', 'linear-gradient(160deg,#3a3326,#9aa0b055)'],
  deposition: ['Evermore tower, the forty-first floor', 'linear-gradient(160deg,#1c2430,#3a4656)'],
  static: ['The Evermore lobby', 'repeating-linear-gradient(45deg,#ffffff18 0 1px,transparent 1px 3px),repeating-linear-gradient(-45deg,#ffffff10 0 1px,transparent 1px 4px),#20232a'],
  'tower-window': ['The plaza, under Evermore Tower', 'linear-gradient(0deg,#0b0b12,#2a3a5a 60%,#ffd27a33)'],
  'stage4-reruns': ['Stage 4, the Evermore lot', 'repeating-linear-gradient(0deg,#ffffff10 0 2px,transparent 2px 5px),linear-gradient(160deg,#1d2230,#5a3a6a)'],
  rerun: ['Loopwyrm', 'repeating-linear-gradient(90deg,#e6394622 0 6px,#2f6fde22 6px 12px,#f4c43022 12px 18px,#2fa84f22 18px 24px),radial-gradient(circle at 50% 45%,#d8c8a0,#0b0b12 70%)'],
  mast: ['The Evermore broadcast mast', 'linear-gradient(0deg,#0b0b12,#2a2a4a 55%,#ff4d4d33)'],
  'garage-five': ['The garage', 'linear-gradient(160deg,#3a3326,#ee6fb055)'],
  'dark-city': ['The city, screens off', 'radial-gradient(circle at 50% 20%,#1a1a26,#000 70%)'],
  renewal: ['Every screen in the city', 'linear-gradient(90deg,#e6394666,#2f6fde66,#f4c43066,#2fa84f66,#ee6fb066),#0b0b12'],
  arcade: ['The Old Arcade', 'repeating-linear-gradient(90deg,#b45be022 0 4px,transparent 4px 22px),radial-gradient(circle at 50% 70%,#2a1a3a,#07070c 75%)'],
  tram: ['The Tram Depot', 'repeating-linear-gradient(0deg,#ffffff0c 0 2px,transparent 2px 30px),linear-gradient(170deg,#2a2f38,#0b0b12 70%)'],
  'next-time': ['Next time on Spectrum Five!', 'linear-gradient(90deg,#e6394655,#2f6fde55,#f4c43055,#2fa84f55,#ee6fb055)'],
};

/**
 * R50: the season so far as the scenes see it (Royce's notes kept, and who comes
 * home), counting this run's Greylings as if it were already saved.
 */
function seasonFacts(episode: string, state: EpisodeState): SeasonFacts {
  const g = state.report.greylings;
  const save = loadSave();
  const withRun = g ? noteLost(save.episodes[episode] ? save : recordRun(save, episode, 0, ''), episode, g.lost, g.finished ?? []) : save;
  const { notesKept, comingHome } = seasonSummary(withRun);
  return { notesKept, comingHome };
}

/** A scene: a placeholder still with its lines one at a time. A click anywhere, Enter or Space moves on; S or the Skip button skips the scene; Esc pauses. */
export function playScene(root: HTMLElement, scene: Scene, session?: Session, script?: EpisodeScript): Promise<void> {
  const [place, bg] = ART[scene.art] ?? [scene.art, '#0b0b12'];
  const card = panel(root, 'rr-scene');
  card.style.background = bg;
  const where = text('rr-s-where', place);
  const box = document.createElement('div');
  box.className = 'rr-s-box';
  const skip = document.createElement('button');
  skip.className = 'rr-s-skip';
  skip.textContent = 'Skip scene (S)';
  card.append(where, box, skip);
  // R17.3: the scene plays on a set with its speakers, the camera on each line's shot; the card is the fallback.
  const staged = scene.lines.length ? cutsceneStage() : null;
  if (staged) {
    card.classList.add('rr-staged');
    staged.open(card, scene, script?.episode ?? '', script ? suitedIn(script, scene.id) : false);
  }
  wipe(card, scene);
  return new Promise((resolve, reject) => {
    let i = 0;
    const cleanup = () => {
      window.removeEventListener('keydown', onKey);
      audio.hush();
      staged?.close();
      card.remove();
    };
    const off = onAbort(session?.signal, () => {
      cleanup();
      reject(new ExitToHome());
    });
    const finish = () => {
      off();
      cleanup();
      resolve();
    };
    const show = () => {
      if (i >= scene.lines.length) return finish();
      const line = scene.lines[i]!;
      box.innerHTML = '';
      if (line.who !== 'caption') box.appendChild(text('rr-who', speakerName(script, line.who)));
      box.appendChild(text(line.who === 'caption' ? 'rr-cap' : 'rr-said', line.text));
      box.appendChild(text('rr-more', 'Click or Enter'));
      staged?.line(i);
      if (script) void audio.say(voiceUse(script.episode, line));
    };
    let line = stopwatch('line');
    const next = () => {
      line();
      line = stopwatch('line');
      i += 1;
      show();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S') finish();
      else if (e.key === 'Escape') session?.pause();
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        next();
      }
    };
    skip.onclick = (e) => {
      e.stopPropagation();
      finish();
    };
    // R15.1: the whole card moves on, not just the text box, so a first click anywhere reads the next line.
    card.onclick = next;
    window.addEventListener('keydown', onKey);
    show();
    if (autoActive()) {
      const tick = window.setInterval(() => (card.isConnected ? (i += 1, show()) : clearInterval(tick)), autoLineMs());
    }
  });
}

/** R17.4: a wipe across the screen as a scene comes in, in the colour of its first speaker (white for a caption). */
function wipe(card: HTMLElement, scene: Scene): void {
  const first = scene.lines[0]?.who;
  const hero = first ? HERO_SPEAKERS.indexOf(first) : -1;
  const el = document.createElement('div');
  el.className = 'rr-wipe';
  el.style.background = hero >= 0 ? HERO_HEX[hero]! : '#f4f1ea';
  card.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
  window.setTimeout(() => el.remove(), 900);
}

/**
 * The end card: score, report card and share code, then what comes next. With
 * autoplay on, a won episode counts down to the next one (or back to Evermore
 * with the next episode's teaser until it airs); Esc cancels the countdown.
 */
function endCard(root: HTMLElement, ep: EpisodeDef, script: EpisodeScript, state: EpisodeState, score: number, code: string, slot: SlotResult, watching = false, filmed = false): Promise<AfterEpisode> {
  const card = panel(root, 'rr-end');
  const won = state.outcome === 'won';
  // R55: the outro song plays once over a won episode's wrap; R61: after the outro film it has already played with the credits.
  if (won && !filmed) void audio.playMusic(OUTRO, { loop: false });
  // A replay from the Director's Room counts down to nothing and goes back to the room.
  const plan: ReturnType<typeof autoplayPlan> = watching
    ? { primary: { kind: 'home' }, label: "Back to the Director's Room", countdown: null, upcoming: null }
    : sightingById(ep.id)
      ? { primary: won ? { kind: 'home' } : { kind: 'again' }, label: won ? 'Back to the City map' : 'Try again', countdown: null, upcoming: null }
      : autoplayPlan(ep.id, won, loadSave().settings.autoplay);
  if (watching) card.appendChild(text('rr-label', "Director's Room: a replay, re-run from its share code"));
  card.append(
    text('rr-t-show', won ? `"${script.title}": that's a wrap` : 'The network cut the feed'),
    text('rr-e-score', won ? `Score ${score}` : 'No score this time: the retakes ran out.'),
  );
  if (won && state.report.ending) {
    const line = endingLine(state.report.ending, state.report.recordBonus ?? 0, loadSave().episodes[ep.id]?.endings?.length ?? 1);
    card.appendChild(text('rr-e-ending', watching ? line.replace(/^You /, 'They ').replace(/ (There is another ending|You have seen both endings)\.$/, '') : line));
  }
  const slotBox = document.createElement('div');
  slotBox.className = 'rr-e-slot';
  slotBox.append(
    text('rr-label', `${SHOW.service} gives you`),
    text('rr-e-slotname', slot.slot),
    text('rr-e-grades', `Popularity ${slot.popularity} · Performance ${slot.performance} (${slot.performancePoints}/100)`),
    text('rr-e-note', slot.note),
  );
  card.appendChild(slotBox);
  // R42: the job points everyone who fought earned tonight.
  if (won && !watching) {
    const jp = sightingById(ep.id) ? sightingJp(state.report.ratings) : episodeJp(state.report.ratings);
    const who = crewOf(ep).map((c) => CAST[COLOURS.indexOf(c)]!.short);
    card.appendChild(text('rr-e-note', `Job points: +${jp} each for ${who.join(', ')}. Jobs and skills: Crew on the home screen, or J in the Garage.`));
  }
  const table = document.createElement('table');
  table.className = 'rr-e-table';
  for (const [k, v] of reportRows(state.report, ep.note)) {
    const tr = document.createElement('tr');
    tr.append(cell('th', k), cell('td', v));
    table.appendChild(tr);
  }
  card.appendChild(table);
  if (won) {
    const share = document.createElement('div');
    share.className = 'rr-e-share';
    share.append(text('rr-label', 'Share code (replays this exact episode in the Director\'s Room)'), text('rr-e-code', code));
    const copy = document.createElement('button');
    copy.className = 'rr-s-skip';
    copy.textContent = 'Copy';
    copy.onclick = () => void navigator.clipboard?.writeText(code).then(() => (copy.textContent = 'Copied'), () => undefined);
    share.appendChild(copy);
    // R6.7: a link that opens this run in the Director's Room, and its QR code, both made here with no server.
    const link = shareLink(location.href, code);
    const copyLink = document.createElement('button');
    copyLink.className = 'rr-s-skip';
    copyLink.textContent = 'Copy link';
    copyLink.onclick = () => void navigator.clipboard?.writeText(link).then(() => (copyLink.textContent = 'Link copied'), () => undefined);
    const qrBtn = document.createElement('button');
    qrBtn.className = 'rr-s-skip';
    qrBtn.textContent = 'QR code';
    const qrBox = document.createElement('div');
    qrBox.className = 'rr-e-qr';
    qrBtn.onclick = () => {
      if (qrBox.childElementCount) {
        qrBox.innerHTML = '';
        qrBtn.textContent = 'QR code';
        return;
      }
      void import('../director/qr').then(({ qrSvg }) => {
        qrBox.innerHTML = qrSvg(link);
        qrBtn.textContent = 'Hide QR';
      });
    };
    share.append(copyLink, qrBtn);
    card.append(share, qrBox);
  }
  if (won && ep.dial && !watching) {
    const next = audienceLevel(state.report.ratings, SEASON.find((e) => e.id === ep.id)?.par ?? 1);
    card.appendChild(text('rr-e-next', `Tonight's ${state.report.ratings} ratings set next week's audience: ${AUDIENCE_NAMES[next]} (${next} of 3). ${dialEffect(next)}`));
  }
  const season = seasonSummary(loadSave());
  if (won && isLastAired(ep.id) && !watching) {
    const box = document.createElement('div');
    box.className = 'rr-e-slot';
    box.append(
      text('rr-label', season.complete ? `${SHOW.name}, season 1 complete: every episode watched` : `${SHOW.name}, the season so far: ${season.watched} of ${season.aired} episodes`),
      text('rr-e-slotname', `Season score ${season.score}`),
      ...season.episodes.map((e) => text('rr-e-grades', `${e.number}. ${e.title}: ${e.best !== null ? `${e.best}${e.slot ? `, ${e.slot}` : ''}` : 'not watched yet'}`)),
    );
    card.appendChild(box);
  }
  // R5.7: tonight's ratings may have raised the season's best, and with it the Garage budget.
  if (won && !watching) card.appendChild(text('rr-e-next', budgetLine(loadSave())));
  if (plan.upcoming) {
    card.appendChild(text('rr-e-next', `Next on ${SHOW.service}: Episode ${plan.upcoming.number}, "${plan.upcoming.title}". Coming next week. ${plan.upcoming.teaser}`));
  }
  const row = document.createElement('div');
  row.className = 'rr-e-buttons';
  const count = text('rr-e-count', '');
  card.append(row, count);
  return new Promise((resolve) => {
    let left = plan.countdown;
    let timer = 0;
    const finish = (a: AfterEpisode) => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
      card.remove();
      resolve(a);
    };
    const cancel = () => {
      clearInterval(timer);
      left = null;
      count.textContent = 'Autoplay cancelled.';
      cancelBtn.remove();
    };
    const button = (label: string, cls: string, f: () => void) => {
      const b = document.createElement('button');
      b.className = cls;
      b.textContent = label;
      b.onclick = f;
      row.appendChild(b);
      return b;
    };
    const main = button(`${plan.label} (Enter)`, 'rr-e-main', () => finish(plan.primary));
    if (plan.primary.kind !== 'again' && !watching) button('Play again', 'rr-e-alt', () => finish({ kind: 'again' }));
    if (plan.primary.kind !== 'home') button(sightingById(ep.id) ? 'Back to the City map' : 'Back to Evermore', 'rr-e-alt', () => finish({ kind: 'home' }));
    const cancelBtn = button('Cancel autoplay (Esc)', 'rr-e-alt', cancel);
    const tick = () => {
      if (left === null) return;
      if (left <= 0) return finish(plan.primary);
      count.textContent = plan.primary.kind === 'play' ? `Next episode in ${left}` : `Back to ${SHOW.service} in ${left}`;
      left -= 1;
    };
    if (left === null) cancelBtn.remove();
    else {
      tick();
      timer = window.setInterval(tick, 1000);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        finish(plan.primary);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (left !== null) cancel();
        else finish({ kind: 'home' });
      }
    };
    window.addEventListener('keydown', onKey);
    main.focus();
  });
}

function panel(root: HTMLElement, cls: string): HTMLElement {
  ensureStyles();
  const d = document.createElement('div');
  d.className = `rr-panel ${cls}`;
  root.appendChild(d);
  return d;
}

function text(cls: string, t: string): HTMLElement {
  const s = document.createElement('div');
  s.className = cls;
  s.textContent = t;
  return s;
}

function cell(tag: 'th' | 'td', t: string): HTMLElement {
  const c = document.createElement(tag);
  c.textContent = t;
  return c;
}

let styled = false;
function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.rr-panel { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; font-family: system-ui, sans-serif; color: #f4f1ea; padding: 24px; box-sizing: border-box; }
.rr-title { background: transparent; justify-content: flex-end; padding-bottom: 12vh; cursor: pointer; }
.rr-t-show { font-weight: 900; font-size: clamp(26px, 4vw, 60px); background: linear-gradient(90deg,#e63946,#2f6fde,#f4c430,#2fa84f,#ee6fb0); -webkit-background-clip: text; background-clip: text; color: transparent; text-align: center; }
.rr-t-ep { font-size: clamp(16px, 1.8vw, 26px); }
.rr-t-go { font-size: 14px; opacity: 0.75; animation: rr-blink 1.6s infinite; }
@keyframes rr-blink { 50% { opacity: 0.3; } }
.rr-scene { justify-content: flex-end; padding-bottom: 10vh; }
.rr-staged { background: #000 !important; }
.rr-staged > .rr-s-box { position: relative; z-index: 1; }
.rr-staged > .rr-s-where, .rr-staged > .rr-s-skip { z-index: 2; }
.rr-cut-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; z-index: 0; }
.rr-staged::before, .rr-staged::after { content: ''; position: absolute; left: 0; right: 0; height: 7vh; background: #000; z-index: 1; pointer-events: none; animation: rr-bars 0.5s ease-out both; }
.rr-staged::before { top: 0; transform-origin: top; }
.rr-staged::after { bottom: 0; transform-origin: bottom; }
@keyframes rr-bars { from { transform: scaleY(0); } }
.rr-staged .rr-s-where { top: calc(7vh + 14px); }
.rr-staged .rr-s-skip { top: calc(7vh + 10px); }
.rr-wipe { position: absolute; inset: 0; z-index: 3; pointer-events: none; transform-origin: right; animation: rr-wipe 0.55s cubic-bezier(.7,0,.3,1) both; }
@keyframes rr-iris { from { clip-path: circle(0% at 50% 45%); } to { clip-path: circle(150% at 50% 45%); } }
@keyframes rr-wipe { 0% { transform: scaleX(1); } 100% { transform: scaleX(0); } }
.rr-s-where { position: absolute; top: 24px; left: 28px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.8; }
.rr-s-box { width: min(76vw, 900px); padding: 16px 20px; border-radius: 12px; background: #000000b0; border: 1px solid #ffffff33; display: flex; flex-direction: column; gap: 6px; cursor: pointer; }
.rr-s-box .rr-who { font-weight: 800; color: #f4c430; text-transform: uppercase; font-size: 13px; letter-spacing: 0.08em; }
.rr-s-box .rr-said { font-size: clamp(16px, 1.7vw, 22px); }
.rr-s-box .rr-cap { font-size: clamp(15px, 1.5vw, 20px); font-style: italic; opacity: 0.9; }
.rr-s-box .rr-more { align-self: flex-end; font-size: 11px; opacity: 0.6; }
.rr-s-skip { position: absolute; top: 18px; right: 22px; padding: 6px 12px; border-radius: 8px; border: 1px solid #ffffff55; background: #00000088; color: inherit; font: inherit; cursor: pointer; }
.rr-e-share .rr-s-skip { position: static; }
.rr-end { background: radial-gradient(circle at 50% 30%, #23233a, #07070c 75%); overflow-y: auto; animation: rr-iris 0.6s cubic-bezier(.2,.8,.2,1) both; justify-content: safe center; gap: 10px; }
.rr-e-score { font-size: clamp(22px, 2.6vw, 40px); font-weight: 800; }
.rr-e-table { border-collapse: collapse; font-size: clamp(13px, 1.2vw, 16px); }
.rr-e-table th { text-align: left; font-weight: 500; opacity: 0.75; padding: 3px 18px 3px 0; }
.rr-e-table td { text-align: right; font-weight: 700; }
.rr-e-share { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; max-width: 90vw; }
.rr-e-code { font-family: ui-monospace, monospace; font-size: 13px; word-break: break-all; max-width: 60vw; background: #ffffff12; padding: 6px 10px; border-radius: 6px; user-select: text; }
.rr-e-slot { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 18px; border: 1px solid #ffd27a66; border-radius: 10px; background: #ffd27a10; }
.rr-e-slotname { font-weight: 900; font-size: clamp(20px, 2.2vw, 32px); color: #ffd27a; }
.rr-e-grades { font-size: 13px; opacity: 0.85; }
.rr-e-note { font-size: 12px; opacity: 0.65; font-style: italic; }
.rr-e-qr { width: min(240px, 40vh); }
.rr-e-qr:empty { display: none; }
.rr-e-qr svg { width: 100%; height: auto; display: block; border-radius: 6px; }
.rr-e-ending { max-width: min(640px, 90vw); text-align: center; font-size: 16px; font-weight: 700; color: #ffd27a; }
.rr-e-next { max-width: min(640px, 90vw); text-align: center; font-size: 14px; opacity: 0.8; }
.rr-e-buttons { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.rr-e-buttons button { font: 700 15px system-ui, sans-serif; padding: 9px 18px; border-radius: 8px; cursor: pointer; }
.rr-e-main { background: #f4f1ea; color: #07070c; border: 0; }
.rr-e-alt { background: #ffffff14; color: #f4f1ea; border: 1px solid #ffffff55; }
.rr-e-buttons button:focus { outline: 3px solid #f4f1ea; outline-offset: 2px; }
.rr-e-count { font-size: 13px; opacity: 0.75; min-height: 1em; }
.rr-choice { gap: 18px; }
.rr-c-prompt { font-size: clamp(18px, 2vw, 28px); text-align: center; max-width: min(760px, 90vw); }
.rr-c-row { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; }
.rr-c-opt { width: min(360px, 42vw); min-width: 240px; padding: 16px 18px; border-radius: 12px; border: 1px solid #ffffff55; background: #ffffff12; color: #f4f1ea; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 6px; font: inherit; }
.rr-c-opt:hover, .rr-c-opt:focus { background: #ffffff26; outline: 3px solid #f4f1ea; outline-offset: 2px; }
.rr-c-label { font-weight: 800; font-size: 18px; }
.rr-c-detail { font-size: 14px; opacity: 0.85; }
.rr-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.75; }
`;
  document.head.appendChild(s);
}

/** R42: the heroes who fight in an episode's battles, who earn its job points. */
function crewOf(ep: EpisodeDef): Colour[] {
  const out = new Set<Colour>();
  for (const p of ep.phases) if (p.kind === 'battle') for (const c of p.fight.heroes) out.add(c);
  return [...out];
}
