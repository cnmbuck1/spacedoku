// The challenge samples page: a menu of challenge ideas, three boards each. Only the lab build
// (`npm run build:lab`) loads this; the game itself never does.

import type { App } from '../app';
import { LAB, LAB_TWISTS, SLOTS, labLevel } from './samples';
import css from './lab.css?inline';

const KEY = 'crystalien.lab.v2';

function loadCleared(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]); } catch { return new Set(); }
}

export function startLab(app: App) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const cleared = loadCleared();
  const menu = document.createElement('div');
  menu.className = 'lab-menu';
  menu.innerHTML = `<div class="lab-in"><h1>Challenge samples</h1><p>Three ideas to try. The first win on each board earns a free Hint. Boards get harder from left to right. Nothing here touches your real game.</p>${LAB_TWISTS.map((t) => `
    <section class="lab-card"><h2>${LAB[t].name}</h2><p>${LAB[t].blurb}</p><div class="lab-boards">${Array.from({ length: SLOTS }, (_, k) => {
      const { n } = labLevel(t, k);
      return `<button class="btn btn-secondary" data-twist="${t}" data-slot="${k}" aria-label="${LAB[t].name}, board ${k + 1}, ${n} by ${n}">${n}×${n}</button>`;
    }).join('')}</div></section>`).join('')}</div>`;
  document.getElementById('app')!.append(menu);

  const buttons = [...menu.querySelectorAll<HTMLButtonElement>('button')];
  const paint = () => { for (const b of buttons) b.classList.toggle('done', cleared.has(`${b.dataset.twist}:${b.dataset.slot}`)); };
  for (const b of buttons) {
    b.addEventListener('click', () => {
      menu.hidden = true;
      app.playLab(b.dataset.twist as (typeof LAB_TWISTS)[number], Number(b.dataset.slot));
    });
  }
  app.labCleared = (t, slot) => {
    const id = `${t}:${slot}`;
    if (cleared.has(id)) return false;
    cleared.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...cleared])); } catch { /* ticks last for this visit only */ }
    return true;
  };
  app.enterLab(() => { paint(); menu.hidden = false; });
}
