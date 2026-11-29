import { startTitleCard } from './app/titleCard';

// Entry point. Everything here must draw a first frame with no network access:
// OpenGame reviews entries offline and requires something on screen within 30 s.
const root = document.getElementById('app');
if (!root) throw new Error('RERUN: #app element missing');

const params = new URLSearchParams(window.location.search);
if (params.get('debug') === 'battle') {
  // The R1 debug battle screen. Loaded only behind the switch, so the title card stays as fast as before.
  void import('./app/debugBattle').then((m) => m.startDebugBattle(root, params));
} else {
  startTitleCard(root);
}
