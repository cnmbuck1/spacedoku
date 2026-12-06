import { App } from './app';
import { deduce } from './puzzle/deduce';
import { deduceAt } from './puzzle/catalog';
import { renderAppIcon, renderIconConcept, renderLaunch } from './ui/art';

const app = new App();
// Handles for automated play-testing, asset rendering and the console.
Object.assign(window, { __spacedoku: app, __spacedokuArt: { renderAppIcon, renderLaunch, renderIconConcept }, __spacedokuDeduce: deduce, __spacedokuDeduceAt: deduceAt });
