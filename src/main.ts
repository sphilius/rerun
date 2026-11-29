import { startTitleCard } from './app/titleCard';

// Entry point. Everything here must draw a first frame with no network access:
// OpenGame reviews entries offline and requires something on screen within 30 s.
const root = document.getElementById('app');
if (!root) throw new Error('RERUN: #app element missing');
startTitleCard(root);
