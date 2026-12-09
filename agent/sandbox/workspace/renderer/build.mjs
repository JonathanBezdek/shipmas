// Builds the page that render.mjs screenshots: the engine, the skins, the script and the fonts inlined, so a
// render needs no network. Internal step only; shipmas ships the MP4 and stills, not this page.
//
//   node build.mjs <clip.json> [--out clip.html] [--skin reference|light]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};

const font = (file, family) => {
  const data = readFileSync(join(here, 'fonts', file)).toString('base64');
  return `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${data}) format("woff2");font-weight:100 900;font-style:normal;font-display:block}`;
};

// Logos the end card can show (`end.logo`): logos/<name>-dark.svg for dark skins, -light.svg for light ones.
export const logos = () => {
  const out = {};
  for (const f of readdirSync(join(here, 'logos'))) {
    const m = f.match(/^(.+)-(dark|light)\.svg$/);
    if (m) (out[m[1]] ||= {})[m[2]] = readFileSync(join(here, 'logos', f), 'utf8');
  }
  return out;
};

export const skins = () => JSON.parse(readFileSync(join(here, 'skins.json'), 'utf8'));

// The Shipmas advent intro (advent.js): its scene kind, the Geist Pixel font and the eve and shipmas marks.
const brand = (name) => readFileSync(join(here, 'brand', `${name}.svg`), 'utf8').trim();

/**
 * One page with everything inlined. `window.FILM.seek(t)` draws any time; `window.FILM.duration()`.
 * With `script.intro` ({ day, label? }) the advent intro plays first and every scene moves back by its length.
 * The intro isn't part of the clip script's timing, so the clip-style rules and the stills ignore it.
 */
export function buildPage(script, { skin } = {}) {
  const engine = readFileSync(join(here, 'film.js'), 'utf8');
  const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const start = skin || script.skin || 'reference';
  const intro = script.intro ? readFileSync(join(here, 'advent.js'), 'utf8') : '';
  const pixel = script.intro
    ? `@font-face{font-family:"Geist Pixel";src:url(data:font/woff2;base64,${readFileSync(join(here, 'fonts', 'GeistPixel-Square.woff2')).toString('base64')}) format("woff2");font-display:block}`
    : '';
  const marks = script.intro ? { eve: brand('eve'), shipmas: brand('shipmas') } : {};
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<style>${font('Geist-Variable.woff2', 'Geist')}${font('GeistMono-Variable.woff2', 'Geist Mono')}${pixel}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#000}
#stage{position:absolute;left:0;top:0}</style></head><body>
<div id="stage"></div>
<script>window.FILM_SKINS=${json(skins())};window.FILM_LOGOS=${json(logos())};</script>
<script>${engine}</script>
${intro ? `<script>${intro}</script>` : ''}
<script>
{
  let script = ${json(script)};
  if (script.intro) {
    // The intro first; every scene of the clip moves back by its length.
    const advent = { kind: 'advent', at: 0, ...script.intro };
    const d = Film.kinds.advent.duration(advent);
    script = {
      ...script,
      brand: { ...${json(marks)}, ...script.brand },
      scenes: [{ ...advent, dur: d }, ...script.scenes.map((s) => ({ ...s, at: s.at + d }))],
    };
  }
  const film = Film.mount(document.getElementById('stage'), script, ${json(start)});
  window.FILM = { seek: (t) => film.render(t), duration: () => film.duration };
  film.render(0);
}
</script></body></html>`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: build.mjs <clip.json> [--out clip.html] [--skin reference]');
    process.exit(1);
  }
  const script = JSON.parse(readFileSync(file, 'utf8'));
  const out = arg('out', file.replace(/\.json$/, '.html'));
  writeFileSync(out, buildPage(script, { skin: arg('skin') }));
  console.log(`wrote ${out}`);
}
