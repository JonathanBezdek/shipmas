// Renders the Shipmas intro video with shipmas's own film engine (agent/sandbox/workspace/renderer):
// film.js, the advent scene from advent.js, and one extra kind for the closing line, "until Christmas <eve>".
//
//   node video/render.mjs [video/script.json] [--out video/shipmas.mp4] [--stills 3,30]
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const R = join(here, "../agent/sandbox/workspace/renderer");
const require = createRequire(join(R, "package.json"));
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
}
const { buildPage } = await import(join(R, "build.mjs"));

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const file =
  process.argv[2] && !process.argv[2].startsWith("--")
    ? process.argv[2]
    : join(here, "script.json");
const script = JSON.parse(readFileSync(file, "utf8"));
const out = arg("out", join(here, "shipmas.mp4"));

// The closing line: "Ship like never before", then "until Christmas" with the eve wordmark for "Eve".
const SHIPLINE = `
(() => {
  const pr = (t, a, d) => Math.min(1, Math.max(0, (t - a) / d));
  const eo = (x) => 1 - (1 - x) ** 3;
  Film.kinds.shipline = (s, el, ctx) => {
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px';
    box.innerHTML = '<div class="a" style="font-size:96px;line-height:110px;font-weight:500;letter-spacing:-.04em;color:var(--ink)">Ship like never before</div>'
      + '<div class="b" style="display:flex;align-items:center;gap:28px;font-size:96px;line-height:110px;font-weight:500;letter-spacing:-.04em;color:var(--ink2)">until Christmas<span style="display:inline-block;width:232px;margin-top:10px">' + (ctx.brand.eve || 'Eve') + '</span></div>';
    el.append(box);
    const a = box.querySelector('.a'), b = box.querySelector('.b');
    return (t) => {
      const pa = eo(pr(t, 0.05, 0.5)), pb = eo(pr(t, 1.0, 0.5));
      a.style.opacity = pa; a.style.transform = 'translateY(' + ((1 - pa) * 16).toFixed(1) + 'px)';
      b.style.opacity = pb; b.style.transform = 'translateY(' + ((1 - pb) * 16).toFixed(1) + 'px)';
    };
  };
})();`;

// build.mjs loads advent.js and the eve / shipmas marks only for a script with an intro: ask for one, then
// drop the intro scene it prepends, so the advent scene sits where this script puts it.
let html = buildPage({ ...script, intro: { day: 11 } }, {});
html = html.replace(
  /let script = (.*);\n  if \(script\.intro\) \{[\s\S]*?\n  \}\n  const film/,
  (_, json) =>
    `let script = ${json};\n  script = { ...script, brand: { eve: ${JSON.stringify(readFileSync(join(R, "brand/eve.svg"), "utf8").trim())}, shipmas: ${JSON.stringify(readFileSync(join(R, "brand/shipmas.svg"), "utf8").trim())} } };\n  delete script.intro;\n  window.FILM_SCRIPT = script;\n  const film`,
);
html = html.replace(
  "<script>\n{\n  let script",
  `<script>${SHIPLINE}</script>\n<script>\n{\n  let script`,
);
if (!html.includes("delete script.intro"))
  throw new Error(
    "build.mjs changed; update the page patch in video/render.mjs",
  );
const dir = mkdtempSync(join(tmpdir(), "shipmas-video-"));
const page = join(dir, "video.html");
writeFileSync(page, html);

const stills = arg("stills");
// --alpha: a transparent background, for PNG overlays.
const alpha = process.argv.includes("--alpha");
if (alpha) {
  html = html
    .replace("background:#000}", "background:transparent}")
    .replace(
      "window.FILM_SCRIPT = script;",
      "script.skins = { reference: { bg: 'transparent' } };\n  window.FILM_SCRIPT = script;",
    );
  writeFileSync(page, html);
}
const browser = await chromium.launch({
  args: ["--disable-gpu", "--font-render-hinting=none"],
});
const tab = await browser.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: stills && !alpha ? 0.5 : 1,
});
page && (await tab.goto(`file://${page}`));
await tab.evaluate(() => document.fonts.ready);
let duration = await tab.evaluate(() => window.FILM.duration());
// --scene N: only that scene (0-based), from its start to its end.
const sceneIx = arg("scene");
let from = 0;
if (sceneIx !== undefined) {
  const span = await tab.evaluate((i) => {
    let prev = 0;
    const out = window.FILM_SCRIPT.scenes.map((s) => {
      const dur = s.dur ?? Film.kinds[s.kind].duration(s);
      const at = s.at ?? prev;
      prev = at + dur;
      return { at, dur };
    });
    return out[i];
  }, Number(sceneIx));
  from = span.at;
  duration = span.at + span.dur;
  console.log(
    `scene ${sceneIx}: ${span.at.toFixed(2)} to ${duration.toFixed(2)} s`,
  );
}
console.log(`duration ${duration.toFixed(2)} s`);
if (stills) {
  for (const t of stills.split(",").map(Number)) {
    await tab.evaluate((s) => window.FILM.seek(s), t);
    const p = out.replace(/\.mp4$/, "") + `-${t.toFixed(2)}.png`;
    await tab.screenshot({ path: p, omitBackground: alpha });
    console.log(`wrote ${p}`);
  }
} else {
  const fps = Number(arg("fps", 30));
  const ff = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "18",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      out,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = new Promise((r, j) =>
    ff.on("close", (c) => (c === 0 ? r() : j(new Error(`ffmpeg exited ${c}`)))),
  );
  const frames = Math.round((duration - from) * fps);
  for (let f = 0; f < frames; f++) {
    await tab.evaluate((s) => window.FILM.seek(s), from + f / fps);
    const png = await tab.screenshot({ type: "png" });
    if (!ff.stdin.write(png))
      await new Promise((r) => ff.stdin.once("drain", r));
    if (f % (fps * 5) === 0) console.log(`frame ${f}/${frames}`);
  }
  ff.stdin.end();
  await done;
  console.log(`wrote ${out}`);
}
await browser.close();
