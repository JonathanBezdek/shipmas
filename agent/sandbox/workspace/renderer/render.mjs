// Renders a clip script to MP4, or to PNG stills, in headless Chromium, frame by frame.
//
//   node render.mjs <clip.json> --out clip.mp4 [--skin reference|light] [--fps 30] [--from 0] [--to <end>]
//   node render.mjs <clip.json> --out clip.mp4 --stills 2,7,13      (or --stills auto: each scene as it lands)
//
// Needs ffmpeg for video. Chromium comes from the `playwright` package (installed by the sandbox's prepare);
// set FILM_CHROMIUM to use another binary. Fonts are inlined, so nothing loads from the network.
// The last stdout line is `RESULT {json}` with the output paths and the render time.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { buildPage } from './build.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const file = process.argv[2];
if (!file) {
  console.error('usage: render.mjs <clip.json> --out clip.mp4 [--skin reference] [--stills 2,7|auto]');
  process.exit(1);
}
const started = Date.now();
const script = JSON.parse(readFileSync(file, 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'shipclip-'));
const page = join(dir, 'clip.html');
writeFileSync(page, buildPage(script, { skin: arg('skin') }));
const out = arg('out', file.replace(/\.json$/, '.mp4'));
const stills = arg('stills');

// Stills are for the model's self-check: 960 px wide is enough to read and keeps each image small.
const scale = stills ? Number(arg('still-width', 960)) / 1920 : 1;
const browser = await chromium.launch({
  ...(process.env.FILM_CHROMIUM ? { executablePath: process.env.FILM_CHROMIUM } : {}),
  args: ['--disable-gpu', '--font-render-hinting=none'],
});
const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
await tab.goto(`file://${page}`);
await tab.evaluate(() => document.fonts.ready);
const duration = await tab.evaluate(() => window.FILM.duration());
const result = { duration };

if (stills) {
  // `auto`: half a second before each scene's cut, when its lines are typed and its numbers have landed.
  const times =
    stills === 'auto'
      ? script.scenes.map((s) => Math.max(s.at, s.at + s.dur - 0.5))
      : stills.split(',').map(Number);
  result.stills = [];
  for (const t of times) {
    await tab.evaluate((s) => window.FILM.seek(s), t);
    const path = out.replace(/\.mp4$/, '') + `-${t.toFixed(2)}.png`;
    await tab.screenshot({ path });
    result.stills.push({ at: Number(t.toFixed(2)), path });
    console.log(`wrote ${path}`);
  }
} else {
  const fps = Number(arg('fps', 30));
  const from = Number(arg('from', 0));
  const to = Number(arg('to', duration));
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exited ${c}`)))));
  const frames = Math.round((to - from) * fps);
  for (let f = 0; f < frames; f++) {
    await tab.evaluate((s) => window.FILM.seek(s), from + f / fps);
    const png = await tab.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % fps === 0) console.log(`frame ${f}/${frames}`);
  }
  ff.stdin.end();
  await done;
  result.video = out;
  result.frames = frames;
  console.log(`wrote ${out}`);
}
await browser.close();
result.seconds = Number(((Date.now() - started) / 1000).toFixed(1));
console.log(`RESULT ${JSON.stringify(result)}`);
