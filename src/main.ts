
// Entry point. Everything here must draw a first frame with no network access:
// OpenGame reviews entries offline and requires something on screen within 30 s.
import { DEV_TOOLS } from './app/devtools';
import { startApp } from './app/shell';
import { applyPalette } from './app/palette';

applyPalette();
const root = document.getElementById('app');
if (!root) throw new Error('RERUN: #app element missing');

const params = new URLSearchParams(window.location.search);
// R32: the switches below are dev tools; the release build has none of them and always opens the home screen.
const debug = DEV_TOOLS ? params.get('debug') : null;
const film = DEV_TOOLS ? params.get('film') : null;
if (debug === 'battle') {
  // The R1 debug battle screen. Loaded only behind the switch, so the title card stays as fast as before.
  void import('./app/debugBattle').then((m) => m.startDebugBattle(root, params));
} else if (debug === 'screen') {
  // The R2.7 battle screen on its own: an episode's phases with no scenes between them (?ep= picks it, the Pilot by default).
  void Promise.all([import('./app/phaseScreen'), import('./sim/episode'), import('./story')]).then(([m, e, s]) => {
    const id = params.get('ep') ?? 'pilot';
    const def = e.EPISODES[id] ?? e.EPISODES.pilot!;
    m.runPhasesOnly(root, def, s.playableScript(def.id) ?? s.PILOT, Number.parseInt(params.get('seed') ?? '1', 10) || 1, Number.parseInt(params.get('from') ?? '0', 10) || 0);
  });
} else if (debug === 'scene') {
  // R17: one story scene on the cutscene stage, again and again: ?debug=scene&ep=pilot&scene=bleachers. For checking shots and for the trailer.
  void Promise.all([import('./app/episodeFlow'), import('./story')]).then(async ([m, s]) => {
    const script = s.playableScript(params.get('ep') ?? 'pilot')!;
    const ids = params.get('scene') ? [params.get('scene')!] : script.scenes.map((x) => x.id);
    for (;;) for (const id of ids) await m.playScene(root, script.scenes.find((x) => x.id === id)!, undefined, script);
  });
} else if (film) {
  // R19: the trailer's film build, one shot with the HUD off and a scripted camera. Never reached from the game.
  void import('./app/film').then((m) => m.startFilm(root, film));
} else {
  // Evermore's home screen: plain DOM, drawn at once with no network. Episodes load when chosen.
  void startApp(root);
}
