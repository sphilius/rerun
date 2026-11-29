
// Entry point. Everything here must draw a first frame with no network access:
// OpenGame reviews entries offline and requires something on screen within 30 s.
const root = document.getElementById('app');
if (!root) throw new Error('RERUN: #app element missing');

const params = new URLSearchParams(window.location.search);
if (params.get('debug') === 'battle') {
  // The R1 debug battle screen. Loaded only behind the switch, so the title card stays as fast as before.
  void import('./app/debugBattle').then((m) => m.startDebugBattle(root, params));
} else if (params.get('debug') === 'screen') {
  // The R2.7 battle screen on its own: the Pilot's three phases with no scenes between them.
  void Promise.all([import('./app/phaseScreen'), import('./sim/episode'), import('./story')]).then(([m, e, s]) =>
    m.runPhasesOnly(root, e.EPISODES.pilot!, s.PILOT, Number.parseInt(params.get('seed') ?? '1', 10) || 1, Number.parseInt(params.get('from') ?? '0', 10) || 0),
  );
} else {
  // The Pilot, start to end. The title card draws at once with no network; the episode loads behind it.
  void Promise.all([import('./app/episodeFlow'), import('./sim/episode'), import('./story')]).then(([f, e, s]) =>
    f.playEpisodeLoop(root, e.EPISODES.pilot!, s.PILOT),
  );
}
