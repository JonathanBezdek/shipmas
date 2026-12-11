const fs = require('fs'), { chromium } = require('playwright');
const L = (n) => fs.readFileSync(`node_modules/lucide-static/icons/${n}.svg`, 'utf8').replace(/stroke="currentColor"/, 'stroke="#ededed"').replace(/stroke-width="2"/, 'stroke-width="1.75"');
const S = (n) => fs.readFileSync(`node_modules/simple-icons/icons/${n}.svg`, 'utf8').replace('<svg', '<svg fill="#ededed"');
const R = '/home/user/shipmas/agent/sandbox/workspace/renderer/';
// Pixel icons from the advent calendar (advent.js), 7 wide; x = colour, w = white.
const px = (rows, col) => `<svg viewBox="0 0 63 ${rows.length * 9}">${rows.flatMap((r, y) => [...r].map((c, x) => c === '.' ? '' : `<rect x="${x * 9}" y="${y * 9}" width="8" height="8" fill="${c === 'w' ? '#ededed' : col}"/>`)).join('')}</svg>`;
const slack = `<svg viewBox="0 0 100 100">
<rect x="0" y="29" width="46" height="15" rx="7.5" fill="#36C5F0"/><rect x="29" y="0" width="15" height="25" rx="7.5" fill="#36C5F0"/>
<rect x="56" y="0" width="15" height="46" rx="7.5" fill="#2EB67D"/><rect x="75" y="29" width="25" height="15" rx="7.5" fill="#2EB67D"/>
<rect x="54" y="56" width="46" height="15" rx="7.5" fill="#ECB22E"/><rect x="56" y="75" width="15" height="25" rx="7.5" fill="#ECB22E"/>
<rect x="29" y="54" width="15" height="46" rx="7.5" fill="#E01E5A"/><rect x="0" y="56" width="25" height="15" rx="7.5" fill="#E01E5A"/></svg>`;
const icons = {
  tree: px(['...x...', '..xxx..', '.xxxxx.', '..xxx..', '.xxxxx.', 'xxxxxxx', '...w...'], '#46a758'),
  rocket: px(['...w...', '..www..', '..w.w..', '..www..', '.wwwww.', 'w.www.w', '..x.x..'], '#0070f3'),
  gift: px(['.x...x.', '..x.x..', '...x...', 'www.www', '.......', 'www.www', 'www.www', 'www.www'], '#FF4D5E'),
  eve: fs.readFileSync(R + 'brand/eve.svg', 'utf8'),
  pr: L('git-pull-request'), merge: L('git-merge'), users: L('users'), smartphone: L('smartphone'), store: L('store'),
  loop: L('refresh-cw'), sunrise: L('sunrise'), clapper: L('clapperboard'), bot: L('bot'), wrench: L('wrench'),
  check: L('check'), palette: L('palette'), pen: L('pen-tool'), globe: L('globe'),
  github: S('github'), x: S('x'), slack,
  aa: `<div style="font:400 140px/1 'Geist Pixel';color:#ededed">Aa</div>`,
};
const pixel = fs.readFileSync(R + 'fonts/GeistPixel-Square.woff2').toString('base64');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 200 } });
  for (const [n, svg] of Object.entries(icons)) {
    const wide = n === 'eve';
    const box = wide ? 'width:334px;height:160px' : 'width:160px;height:160px';
    await p.setContent(`<style>@font-face{font-family:"Geist Pixel";src:url(data:font/woff2;base64,${pixel})}body{margin:0;background:transparent}
      #i{${box};display:flex;align-items:center;justify-content:center}#i svg{width:100%;height:100%;display:block}</style><div id="i">${svg}</div>`);
    await p.evaluate(() => document.fonts.ready);
    await (await p.$('#i')).screenshot({ path: `/home/user/shipmas/video/edit/icons/${n}.png`, omitBackground: true });
  }
  await b.close();
})();
