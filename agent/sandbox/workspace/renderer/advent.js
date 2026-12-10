// The Shipmas advent intro, a scene kind for the feature-film engine: `{ "kind": "advent", "day": 9 }`.
//
// A terminal types "15 days until Christmas Eve", runs it, brings it back with arrow up, deletes "Eve" and
// "Christmas" word by word (Ctrl+W) and types "Shipmas e", which Tab completes to the eve wordmark. The eve flies
// onto door 24 of an advent calendar (24 doors of different sizes, a ragged outline, numbers shuffled); the
// doors already shipped swing open with their pixel icons, the camera moves into today's door, it opens, a
// pixel gift of the logo builds and its red ribbon is tied, and the date shows in Geist Pixel. With `next`, a last screen follows:
// the SHIPMAS wordmark slides in on its speed trails, then "Coming December 11th".
//
// Props: day (1 to 24, required); next (the next ship's day, or a text such as "next week", optional); label (the
// door's text, default "December 9th"); opened (icon names for the doors already open, cycled). Leave out `dur`:
// the scene takes the time it needs (about 11.5 s, 14.5 s with `next`), and a scene without `at` follows it.
// Needs the Geist Pixel font and the brand marks `eve` and `shipmas`: build.mjs adds them when a script uses
// this kind. Colours are Geist's colour scales, not Secani's: Shipmas is its own campaign look.
(() => {
  const BOW = '#FF4D5E'; // the logo's bow red
  const C = { blue: '#0070f3', red: '#e5484d', amber: '#ffb224', green: '#46a758', teal: '#12a594', purple: '#8e4ec6', pink: '#e93d82', ink: '#ededed' };
  // Pixel icons, 7 wide. x = the icon's colour, w = white, . = empty.
  const ICONS = {
    // The shipmas logo's gift, with its ribbon (r) tied in the bow's red.
    gift: { rows: ['.x...x.', '..x.x..', '...x...', 'wwwrwww', 'rrrrrrr', 'wwwrwww', 'wwwrwww', 'wwwrwww'], x: BOW, r: BOW },
    star: { rows: ['...x...', '...x...', 'xxxxxxx', '.xxxxx.', '..xxx..', '.xx.xx.', 'x.....x'], x: C.amber },
    tree: { rows: ['...x...', '..xxx..', '.xxxxx.', '..xxx..', '.xxxxx.', 'xxxxxxx', '...w...'], x: C.green },
    rocket: { rows: ['...w...', '..www..', '..w.w..', '..www..', '.wwwww.', 'w.www.w', '..x.x..'], x: C.blue },
    candle: { rows: ['...x...', '..xxx..', '...x...', '..www..', '..www..', '..www..', '.wwwww.'], x: C.amber },
    snowflake: { rows: ['x..x..x', '.x.x.x.', '..xxx..', 'xxxxxxx', '..xxx..', '.x.x.x.', 'x..x..x'], x: C.teal },
    ornament: { rows: ['...w...', '..xxx..', '.xxxxx.', 'xx.x.xx', 'xxxxxxx', '.xxxxx.', '..xxx..'], x: C.purple },
    cane: { rows: ['..xwx..', '.w...x.', '.x...w.', '.....x.', '.....w.', '.....x.', '.....w.'], x: C.red },
    heart: { rows: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...', '.......'], x: C.pink },
  };
  const ORDER = ['star', 'tree', 'rocket', 'candle', 'snowflake', 'ornament', 'cane', 'heart'];
  // The calendar: columns of [width, top, [[height, door]...]] from the 96 px margin, 20 px gaps.
  const COLS = [
    [140, 210, [[240, 7], [300, 15]]],
    [170, 120, [[190, 3], [260, 20], [220, 11]]],
    [130, 300, [[280, 18], [170, 2], [180, 13]]],
    [190, 150, [[210, 1], [230, 9], [250, 22]]],
    [330, 96, [[460, 24], [300, 16]]],
    [140, 240, [[170, 5], [300, 21], [190, 4]]],
    [180, 110, [[300, 19], [330, 10]]],
    [128, 260, [[230, 23], [160, 6], [250, 14]]],
    [160, 170, [[260, 8], [200, 17], [200, 12]]],
  ];
  const GAP = 20;
  const CSS = `
.adv{position:absolute;inset:0;background:var(--bg,#0a0a0a);overflow:hidden}
.adv .px{font-family:"Geist Pixel","Geist Mono",monospace}
.av-grid{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}
.av-door{position:absolute;perspective:1100px}
.av-in{position:absolute;inset:0;border-radius:8px;background:#050505;box-shadow:inset 0 0 0 2px #1f1f1f}
.av-in svg{position:absolute;left:50%;top:50%}
.av-pn{position:absolute;inset:0;transform-origin:0 50%;transform-style:preserve-3d}
.av-f,.av-b{position:absolute;inset:0;border-radius:8px;backface-visibility:hidden}
.av-f{background:#111;border:2px solid #262626}
.av-b{background:#0c0c0c;border:2px solid #1f1f1f;transform:rotateY(180deg)}
.av-n{position:absolute;left:16px;top:12px;font-size:32px;line-height:36px;color:#6b6b6b}
.av-door.today .av-f{border-color:#ededed}
.av-door.today .av-n{color:#ededed}
.av-door.eve .av-n{font-size:64px;line-height:68px;left:28px;top:24px;color:#a1a1a1}
.av-door.eve .av-f .av-eve{position:absolute;left:50%;top:50%;width:200px;margin:-10px 0 0 -100px}
.av-eve svg{display:block;width:100%;height:auto}
.av-ln{position:absolute;white-space:pre;font:400 64px/96px "Geist Mono",monospace;color:#ededed}
.av-ln .av-eve{display:inline-block;width:156px;vertical-align:-1px;margin:0 16px 0 2px}
.av-cur{display:inline-block;width:.6em;height:1.05em;background:#ededed;vertical-align:-.15em;margin-left:2px}
.av-fly{position:absolute;left:0;top:0;width:156px;transform-origin:0 0;display:none}
.av-day{position:absolute;left:0;right:0;top:748px;text-align:center;font-size:48px;line-height:56px;color:#a1a1a1}
.av-lk{position:absolute;left:50%;top:388px;width:904px;margin-left:-452px}
.av-lk svg{display:block;width:100%;height:auto}
.av-nx{position:absolute;left:0;right:0;top:660px;text-align:center;font:400 48px/56px Geist,sans-serif;color:#a1a1a1;letter-spacing:-.02em}`;

  const cl = (x) => Math.min(1, Math.max(0, x));
  const pr = (t, a, d) => cl((t - a) / d);
  const eo = (x) => 1 - (1 - x) ** 3;
  const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const back = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
  const cells = (ic) => {
    const out = [];
    ic.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') out.push({ x, y, fill: ch === 'w' ? C.ink : ch === 'r' ? ic.r : ic.x, bow: ch === 'x', ribbon: ch === 'r' }); }));
    return out;
  };
  const svgIcon = (ic) => `<svg viewBox="0 0 63 ${ic.rows.length * 9}">${cells(ic).map((c) => `<rect x="${c.x * 9}" y="${c.y * 9}" width="8" height="8" fill="${c.fill}"/>`).join('')}</svg>`;
  const rnd = (i, seed) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };
  // Key presses with a person's uneven rhythm.
  const typeAt = (text, from, seed) => {
    const at = [];
    let t = from;
    for (let i = 0; i < text.length; i++) { t += 0.032 + 0.034 * rnd(i, seed) + (text[i - 1] === ' ' ? 0.035 : 0); at.push(t); }
    return at;
  };
  const count = (arr, t) => { let n = 0; while (n < arr.length && arr[n] <= t) n++; return n; };

  // The terminal's timeline: when each key lands, and O, when the calendar begins.
  function plan(s) {
    const left = 24 - s.day;
    const L1 = left === 0 ? 'Today is Christmas Eve' : `${left} ${left === 1 ? 'day' : 'days'} until Christmas Eve`;
    const KEEP = L1.slice(0, -'Christmas Eve'.length);
    const P = { L1, KEEP, L2: 'Shipmas e', words: [L1, `${KEEP}Christmas `, KEEP] };
    P.k1 = typeAt(L1, 0.45, 1);
    P.enter = P.k1.at(-1) + 0.3; // Enter: the line runs, a new prompt waits
    P.up = P.enter + 0.55; // arrow up: the line comes back
    P.del = [P.up + 0.4, P.up + 0.72]; // Ctrl+W twice: "Eve", then "Christmas"
    P.k2 = typeAt(P.L2, P.del.at(-1) + 0.28, 2);
    P.tab = P.k2.at(-1) + 0.26; // Tab completes "e" to the eve wordmark
    P.O = P.tab + 1.6; // the line rests, then the eve flies and the calendar begins
    return P;
  }
  // Seconds the scene needs: the terminal, the calendar and the gift, and the "coming" screen with `next`.
  // The calendar's beats, in seconds after O: the camera moves in, today's door opens, the gift is wrapped.
  const ZOOM = 1.8, DOOR = 2.35, GIFT = 2.6, NEXT = 5.0, END = 8.0;
  const length = (s) => plan(s).O + (s.next ? END : NEXT + 0.4);

  function advent(s, el, ctx) {
    if (!document.getElementById('film-advent-css')) {
      const st = document.createElement('style');
      st.id = 'film-advent-css';
      st.textContent = CSS;
      document.head.append(st);
    }
    const TODAY = s.day;
    const P = plan(s);
    const O = P.O;
    const EVE = `<span class="av-eve">${ctx.brand.eve || ''}</span>`;
    const opened = s.opened?.length ? s.opened : ORDER;
    const root = document.createElement('div');
    root.className = 'adv';
    el.append(root);

    const grid = document.createElement('div');
    grid.className = 'av-grid';
    const doors = {};
    let x = 96;
    for (const [w, top, list] of COLS) {
      let y = top;
      for (const [h, n] of list) {
        const r = { x, y, w, h };
        const d = document.createElement('div');
        d.className = `av-door${n === TODAY ? ' today' : ''}${n === 24 ? ' eve' : ''}`;
        Object.assign(d.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        const ic = n < TODAY ? ICONS[opened[(n - 1) % opened.length]] || ICONS.star : null;
        d.innerHTML = `<div class="av-in">${ic ? svgIcon(ic) : ''}</div><div class="av-pn"><div class="av-f"><div class="av-n px">${n}</div>${n === 24 ? EVE : ''}</div><div class="av-b"></div></div>`;
        const icon = d.querySelector('.av-in svg');
        if (icon) { const z = Math.min(104, Math.min(w, h) * 0.62); Object.assign(icon.style, { width: `${z}px`, height: `${z}px`, margin: `${-z / 2}px 0 0 ${-z / 2}px` }); }
        grid.append(d);
        doors[n] = { d, r, pn: d.querySelector('.av-pn'), icon };
        y += h + GAP;
      }
      x += w + GAP;
    }
    const intro = document.createElement('div');
    intro.innerHTML = '<div class="av-ln"></div><div class="av-ln"></div>';
    const [l1, l2] = intro.children;
    const X = Math.round((1920 - (P.L1.length + 2) * 0.6 * 64) / 2);
    Object.assign(l1.style, { left: `${X}px`, top: '444px' });
    Object.assign(l2.style, { left: `${X}px`, top: '540px' });
    const fly = document.createElement('div');
    fly.className = 'av-fly av-eve';
    fly.innerHTML = ctx.brand.eve || '';

    // The gift, pixel by pixel at 56 px a unit: the box from the bottom up, the ribbon up its middle and out to
    // the sides, then the bow from its knot out. `at` is when each pixel lands, in seconds after GIFT.
    const U = 56, gx0 = (1920 - 7 * U) / 2 + 4, gy0 = 236;
    const big = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    big.setAttribute('width', '1920');
    big.setAttribute('height', '1080');
    big.style.cssText = 'position:absolute;left:0;top:0';
    const gift = cells(ICONS.gift).map((c) => {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('width', U - 8);
      r.setAttribute('height', U - 8);
      r.setAttribute('fill', c.fill);
      big.append(r);
      const at = c.bow
        ? 0.95 + ((2 - c.y) * 2 + (c.x > 3 ? 1 : 0)) * 0.06
        : c.ribbon
          ? 0.5 + (c.x === 3 ? 7 - c.y : 4 + Math.abs(c.x - 3)) * 0.05
          : ((7 - c.y) * 3 + Math.abs(c.x - 3) * 0.4) * 0.025;
      return { ...c, r, at };
    });
    const day = document.createElement('div');
    day.className = 'av-day px';
    day.textContent = s.label || `December ${ordinal(TODAY)}`;
    const next = document.createElement('div');
    next.style.cssText = 'position:absolute;inset:0';
    if (s.next) next.innerHTML = `<div class="av-lk">${ctx.brand.shipmas || ''}</div><div class="av-nx">Coming ${esc(typeof s.next === 'number' ? `December ${ordinal(s.next)}` : s.next)}</div>`;
    const lk = next.querySelector('.av-lk'), nx = next.querySelector('.av-nx');
    root.append(intro, grid, fly, big, day, next);

    const T = doors[TODAY], E = doors[24];
    const dEve = E.d.querySelector('.av-f .av-eve');
    const tx = T.r.x + T.r.w / 2, ty = T.r.y + T.r.h / 2;
    // The doors already shipped open one after another, all within about a second.
    const step = Math.min(0.09, 1.1 / Math.max(1, TODAY - 1));
    const swing = (pn, p) => { pn.style.transform = `rotateY(${(-100 * p).toFixed(2)}deg)`; };

    return (t) => {
      // The terminal. The cursor stays solid while keys are pressed and blinks once the hands rest.
      const cur = (last) => (t - last < 0.45 || Math.floor((t - last - 0.45) / 0.5) % 2 === 1 ? '<span class="av-cur"></span>' : '');
      const n1 = count(P.k1, t);
      l1.innerHTML = t < P.enter ? `$ ${esc(P.L1.slice(0, n1))}${cur(n1 ? P.k1[n1 - 1] : 0)}` : `$ ${esc(P.L1)}`;
      l1.style.color = t < P.enter ? '#ededed' : '#8f8f8f'; // a line that ran steps back
      let line2 = '';
      if (t >= P.enter && t < P.up) line2 = `$ ${cur(P.enter)}`;
      else if (t >= P.up && t < P.k2[0]) {
        const d = count(P.del, t);
        line2 = `$ ${esc(P.words[d])}${cur(d ? P.del[d - 1] : P.up)}`;
      } else if (t >= P.k2[0] && t < P.tab) {
        const n2 = count(P.k2, t);
        line2 = `$ ${esc(P.KEEP + P.L2.slice(0, n2))}${cur(P.k2[n2 - 1])}`;
      } else if (t >= P.tab) line2 = `$ ${esc(P.KEEP)}Shipmas ${EVE}${t < O - 0.5 ? cur(P.tab) : ''}`;
      l2.innerHTML = line2;
      intro.style.opacity = 1 - pr(t, O - 0.5, 0.3);

      // The same eve leaves the terminal and lands on door 24, which keeps it.
      const ev = l2.querySelector('.av-eve');
      const F0 = O - 0.5, F1 = O + 0.5;
      const box = el.getBoundingClientRect();
      if (ev && t >= P.tab && t < F1 && box.width > 0) {
        const k0 = box.width / 1920, er = ev.getBoundingClientRect();
        const sx = (er.left - box.left) / k0, sy = (er.top - box.top) / k0;
        const dx = E.r.x + E.r.w / 2 - 100, dy = E.r.y + E.r.h / 2 - 10;
        const f = eio(pr(t, F0, F1 - F0)), k = 1 + f * (200 / 156 - 1);
        fly.style.display = 'block';
        fly.style.transform = `translate(${(sx + (dx - sx) * f).toFixed(1)}px,${(sy + (dy - sy) * f).toFixed(1)}px) scale(${k.toFixed(3)})`;
        ev.style.visibility = 'hidden';
      } else fly.style.display = 'none';
      if (dEve) dEve.style.visibility = t >= F1 ? 'visible' : 'hidden';

      // The calendar, without text: the doors appear, the doors already shipped open in date order.
      const c = t - O;
      for (const [key, { d, pn, icon }] of Object.entries(doors)) {
        const n = Number(key);
        d.style.opacity = eo(pr(c, 0.15 + ((n * 7) % 24) * 0.018, 0.25));
        if (n < TODAY) {
          swing(pn, eo(pr(c, 0.55 + (n - 1) * step, 0.4)));
          if (icon) icon.style.transform = `scale(${Math.max(0, back(pr(c, 0.65 + (n - 1) * step, 0.3))).toFixed(3)})`;
        }
      }
      // The camera moves into today's door, which ends 580 px high, so the gift pops out of it.
      const z = eio(pr(c, ZOOM, 0.8));
      const sc = 1 + z * (580 / T.r.h - 1);
      grid.style.transform = `translate(${(tx + (960 - tx) * z - tx * sc).toFixed(1)}px,${(ty + (540 - ty) * z - ty * sc).toFixed(1)}px) scale(${sc.toFixed(3)})`;
      for (const [n, { d }] of Object.entries(doors)) if (Number(n) !== TODAY) d.style.filter = `opacity(${(1 - z).toFixed(3)})`;
      swing(T.pn, eio(pr(c, DOOR, 0.45)));
      for (const g of gift) {
        const k = eo(pr(c, GIFT + g.at, g.ribbon ? 0.14 : 0.22));
        const gx = gx0 + g.x * U + (U - 8) / 2, gy = gy0 + g.y * U + (U - 8) / 2;
        g.r.setAttribute('transform', `translate(${(gx - ((U - 8) / 2) * k).toFixed(1)} ${(gy - ((U - 8) / 2) * k).toFixed(1)}) scale(${k.toFixed(3)})`);
        g.r.style.opacity = k > 0 ? 1 : 0;
      }
      day.style.opacity = eo(pr(c, GIFT + 1.4, 0.35));
      // With `next`: the door gives way to the SHIPMAS wordmark, then the date of the next ship.
      const away = s.next ? 1 - pr(c, NEXT, 0.35) : 1;
      grid.style.opacity = big.style.opacity = away;
      day.style.opacity *= away;
      if (lk) {
        next.style.opacity = 1 - pr(c, END - 0.3, 0.3);
        lk.style.opacity = eo(pr(c, NEXT + 0.3, 0.3));
        lk.style.transform = `translateX(${((1 - eo(pr(c, NEXT + 0.3, 0.6))) * -260).toFixed(1)}px)`;
        nx.style.opacity = eo(pr(c, NEXT + 1.2, 0.35));
        nx.style.transform = `translateY(${((1 - eo(pr(c, NEXT + 1.2, 0.35))) * 10).toFixed(1)}px)`;
      }
    };
  }
  advent.duration = length;
  window.Film.kinds.advent = advent;
})();
