// Inlines the preview build's script and stylesheet into one self-contained HTML file.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'preview';
let html = readFileSync(join(dir, 'index.html'), 'utf8');
const assets = readdirSync(join(dir, 'assets'));
for (const f of assets) {
  const body = readFileSync(join(dir, 'assets', f), 'utf8');
  if (f.endsWith('.js')) {
    html = html.replace(new RegExp(`<script type="module" crossorigin src="./assets/${f.replace('.', '\\.')}"></script>`), () => `<script type="module">${body.replace(/<\/script/g, '<\\/script')}</script>`);
  } else if (f.endsWith('.css')) {
    html = html.replace(new RegExp(`<link rel="stylesheet" crossorigin href="./assets/${f.replace('.', '\\.')}">`), () => `<style>${body}</style>`);
  }
}
if (dir === 'preview-lab') {
  const about = 'A playable page of four puzzle challenge ideas for Crystalien, a sudoku-style alien logic game: No crosses, Lights out, In order and One life. Pick a board, read the short rules card and play it by tapping crystals.';
  html = html.replace('<title>Crystalien</title>', () => `<title>Crystalien challenge samples</title>\n  <meta name="claude:search" content="${about}">`);
}
if (/assets\//.test(html)) throw new Error('Unresolved asset reference left in preview HTML');
writeFileSync(join(dir, 'spacedoku.html'), html);
console.log(`${dir}/spacedoku.html: ${(html.length / 1024).toFixed(1)} KB`);

// Artifact flavour: the claude.ai artifact host supplies its own document skeleton and viewport meta.
const body = html.match(/<body>([\s\S]*)<\/body>/)[1];
const head = html.match(/<head>([\s\S]*)<\/head>/)[1]
  .replace(/<meta charset[^>]*>/, '')
  .replace(/<meta name="viewport"[^>]*>/, '')
  .replace(/<meta name="apple-[^>]*>/g, '')
  .replace(/<meta name="theme-color"[^>]*>/, '');
const title = '<title>Crystalien</title>';
const artifact = `${title}\n${head.replace(title, '')}\n${body}`;
writeFileSync(join(dir, 'spacedoku-artifact.html'), artifact);
console.log(`${dir}/spacedoku-artifact.html: ${(artifact.length / 1024).toFixed(1)} KB`);
