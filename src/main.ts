import { App } from './app';
import { GUIDE_KEY } from './game/guide';
import { deduce } from './puzzle/deduce';
import { deduceAt } from './puzzle/catalog';
import { setMusicEnabled, sfx, unlockAudio } from './platform/audio';
import { renderAppIcon, renderIconConcept, renderLaunch, renderLeaderboardArt } from './ui/art';

/** The challenge samples page (`npm run build:lab`); false in the game, which drops the branch below. */
const LAB_BUILD = import.meta.env.MODE === 'lab';
if (LAB_BUILD) { try { localStorage.setItem(GUIDE_KEY, 'done'); } catch { /* private mode counts as done */ } }

const app = new App();
if (LAB_BUILD) void import('./lab/lab').then((m) => m.startLab(app));
// Handles for automated play-testing, asset rendering and the console.
Object.assign(window, { __spacedoku: app, __spacedokuArt: { renderAppIcon, renderLaunch, renderIconConcept, renderLeaderboardArt }, __spacedokuDeduce: deduce, __spacedokuDeduceAt: deduceAt, __crystalienAudio: { sfx, setMusicEnabled, unlockAudio } });
