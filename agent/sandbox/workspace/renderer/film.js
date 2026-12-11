// shipmas film engine, adapted from the feature-film skill: every frame is a pure function of time.
//
//   const film = Film.mount(stageElement, script); film.render(seconds); film.duration
//
// A script is JSON: { skin, brand, scenes: [{ at, dur, kind, ...props, caption }] }. Scene kinds:
// headline, split, window, pr, terminal, board, feed, command, loop, pipeline, register, matrix,
// decision, files, diff, flow, end. Every scene gets a slow push-in (`push`, default 1.04). Each kind builds its DOM
// once and returns update(local) for the scene's own clock. The stage is 1920 x 1080 CSS pixels; scale it
// with a transform. See ../references/design-system.md for the grammar and ../SKILL.md for the workflow.
(() => {
  // The looks live in skins.json; build.mjs puts them on window.FILM_SKINS before this file runs.
  const SKINS = window.FILM_SKINS || {};
  // A skin is dark when its background is (luminance below one half); picks the logo variant.
  const isDark = (hex = '#000') => {
    const h = hex.replace('#', '');
    const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5;
  };

  const CSS = `
.film{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;overflow:hidden;background:var(--bg);color:var(--ink);font-family:Geist,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.film *{box-sizing:border-box}
.film .sc{position:absolute;inset:0;display:none}
.film .abs{position:absolute}
.film .mono{font-family:"Geist Mono",ui-monospace,monospace}
.film .cap{position:absolute;left:0;right:0;top:960px;text-align:center;font:400 60px/72px "Geist Mono",monospace;color:var(--ink);white-space:pre}
.film .hl{position:absolute;left:0;right:0;text-align:center}
.film .hl .t{font-size:80px;line-height:96px;font-weight:500;letter-spacing:-.035em;color:var(--ink)}
.film .hl .s{margin-top:44px;font-size:66px;line-height:84px;font-weight:400;letter-spacing:-.03em;color:var(--ink2);white-space:pre;font-variant-numeric:tabular-nums}
.film .hl.big .t{font-size:120px;line-height:124px;letter-spacing:-.045em}
.film .w{display:inline-block;white-space:pre}
.film .split-t{position:absolute;left:154px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;font-size:84px;line-height:1.02;font-weight:500;letter-spacing:-.045em;width:700px}
.film .split-t>div{display:block;white-space:normal}
.film .split-b{position:absolute;overflow:visible}
.film .win{position:absolute;left:55px;top:30px;width:1810px;height:900px;border-radius:28px;background:var(--win);border:2px solid var(--winLine);color:var(--winInk);font-family:var(--chatFont);display:flex;flex-direction:column;overflow:hidden}
.film .wh{display:flex;align-items:center;gap:22px;padding:0 50px;height:118px;border-bottom:2px solid var(--winLine);flex:none}
.film .wh b{font-size:46px;font-weight:800;color:var(--winHead)}
.film .wh .ch{font-size:32px;color:var(--winInk2)}
.film .wh .ic{margin-left:auto;display:flex;gap:44px;align-items:center;color:var(--winInk2);font-size:30px}
.film .wh svg,.film .tabs svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.film .tabs{display:flex;gap:44px;padding:0 30px;height:76px;align-items:stretch;border-bottom:2px solid var(--winLine);font-size:32px;color:var(--winInk2);flex:none}
.film .tabs span{display:flex;align-items:center;gap:12px;padding:0 14px}
.film .tabs span:first-child{color:var(--winHead);font-weight:700;border-bottom:4px solid var(--winHead)}
.film .wb{flex:1;display:flex;flex-direction:column;justify-content:flex-end;padding:0 50px 30px;overflow:hidden;gap:44px}
.film .msg{display:grid;grid-template-columns:88px 1fr;gap:22px;align-items:start}
.film .av{width:88px;height:88px;border-radius:16px;display:grid;place-items:center;font-size:44px;font-weight:700;overflow:hidden}
.film .av svg{width:54px;height:54px}
.film .mh{display:flex;align-items:baseline;gap:18px;font-size:30px;color:var(--winInk2)}
.film .mh b{font-size:38px;font-weight:800;color:var(--winHead)}
.film .mh i{font-style:normal;font-size:24px;font-weight:700;background:var(--badge);color:var(--winInk2);padding:2px 9px;border-radius:5px}
.film .mt{font-size:36px;line-height:54px;margin-top:4px}
.film .mt code{font:30px "Geist Mono",monospace;color:var(--code);background:var(--codeBg);border:2px solid var(--codeLine);border-radius:6px;padding:2px 8px}
.film .reps{display:flex;align-items:center;gap:20px;font-size:28px;color:var(--winInk2);margin:-14px 0 -14px}
.film .reps::after{content:"";flex:1;height:2px;background:var(--winLine)}
.film .cmp{flex:none;margin:0 50px 40px;height:116px;border:2px solid var(--winLine);border-radius:18px;display:flex;align-items:center;padding:0 12px 0 30px;font-size:36px;gap:20px}
.film .cmp .tx{flex:1;white-space:nowrap;overflow:hidden}
.film .cmp .ph{color:var(--winInk2)}
.film .snd{height:68px;width:150px;border-radius:10px;display:flex;align-items:center;justify-content:space-evenly;color:var(--winInk2)}
.film .snd svg{width:34px;height:34px;fill:currentColor}
.film .snd.on{background:var(--send);color:var(--sendInk)}
.film .term{position:absolute;left:184px;font:400 44px/70px "Geist Mono",monospace;color:var(--ink);white-space:pre}
.film .cur{display:inline-block;width:.6em;height:1.05em;background:var(--ink);vertical-align:-.15em;margin-left:2px}
.film .bd{position:absolute;inset:0 0 140px 0;font-size:22px}
.film .bh{position:absolute;left:16px;right:16px;top:14px;height:48px;display:flex;align-items:center;gap:22px;font:400 22px "Geist Mono",monospace;color:var(--ink2)}
.film .bh b{font:700 22px Geist,sans-serif;color:var(--ink)}
.film .bh .lv::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--live);margin-right:8px}
.film .bh .rt{margin-left:auto;display:flex;gap:16px;align-items:center;font-family:Geist,sans-serif}
.film .bh u{color:var(--ink)}.film .bh .btn{border:1px solid var(--line);border-radius:8px;padding:8px 16px;color:var(--ink);background:#111}
.film .pn{position:absolute;top:78px;bottom:26px;border:1px solid var(--line);border-radius:6px;overflow:hidden}
.film .pn .ph2{height:52px;display:flex;align-items:center;padding:0 16px;font-weight:700;border-bottom:1px solid var(--line)}
.film .row{height:40px;display:flex;align-items:center;padding:0 16px;gap:16px;white-space:nowrap;overflow:hidden}
.film .row .m{font-family:"Geist Mono",monospace}.film .row .g{color:var(--ink2)}.film .row .r{margin-left:auto;color:var(--ink2)}
.film .row.hi{background:var(--rowHi)}
.film .row .el{overflow:hidden;text-overflow:ellipsis;min-width:0}
.film .sec{height:44px;display:flex;align-items:flex-end;padding:0 16px 6px;gap:10px;font-weight:700}
.film .sec .n{font-weight:400;color:var(--ink2)}.film .sec .d{width:11px;height:11px;border-radius:50%;align-self:center;margin-top:12px}
.film .cnt{position:absolute;left:0;right:0;top:952px;text-align:center;font:400 72px/90px "Geist Mono",monospace;color:var(--ink2);white-space:pre}
.film .cnt b{font-weight:500;color:var(--ink)}
.film .fd{position:absolute;left:960px;top:540px;width:1700px;height:0;overflow:visible}
.film .pr{position:absolute;left:55px;top:30px;width:1810px;height:900px;border-radius:28px;background:var(--prBg);border:2px solid var(--prLine);color:var(--prInk);overflow:hidden}
.film .prh{display:flex;gap:24px;align-items:flex-start;padding:40px 40px 28px;border-bottom:2px solid var(--prLine)}
.film .st{display:inline-flex;align-items:center;gap:12px;height:70px;padding:0 28px;border-radius:40px;font-size:32px;font-weight:600;flex:none}
.film .st svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2.2}
.film .prt b{font-size:38px}.film .prt .nm{color:var(--prInk2);font-size:34px;margin-left:12px}
.film .prt div{font-size:28px;color:var(--prInk2);margin-top:8px}
.film .chip{font:26px "Geist Mono",monospace;color:var(--chipInk);background:var(--chip);border-radius:6px;padding:2px 8px}
.film .pb{padding:56px 50px;display:flex;flex-direction:column;gap:64px;font-size:32px}
.film .box{border:2px solid var(--prLine);border-radius:14px;padding:44px 40px;display:flex;flex-direction:column;gap:12px}
.film .ok{display:flex;gap:22px;align-items:center}.film .ok .c{width:52px;height:52px;border-radius:50%;background:var(--open);color:var(--openInk);display:grid;place-items:center;flex:none}
.film .ok .c.p{background:var(--merged);color:var(--mergedInk)}
.film .ok svg{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:3}
.film .sub2{color:var(--prInk2);font-size:26px}
.film .end{position:absolute;inset:0;display:grid;place-items:center}
.film .end svg{height:120px;width:auto}
.film .mark-word{display:flex;align-items:center;gap:18px;font-size:120px;font-weight:600;letter-spacing:-.05em}
.film .node{position:absolute;display:flex;align-items:center;justify-content:center;gap:14px;border-radius:10px;font-size:30px;font-weight:450;white-space:nowrap;border:1px solid var(--nodeLine);background:var(--node)}
.film .node svg{width:22px;height:22px;fill:none;stroke:var(--ink2);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.film .lsub{position:absolute;font-size:19px;line-height:26px;color:var(--ink2);white-space:nowrap}
.film svg.wires{position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:visible}
.film svg.wires path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.film .sq{display:grid;grid-template-columns:repeat(10,16px);gap:6px;justify-content:center;margin:17px auto 0;width:214px}
.film .sq i{width:16px;height:16px;border-radius:3px;display:block}
.film .pill{display:inline-flex;align-items:center;gap:10px;height:34px;padding:0 16px;border-radius:999px;background:var(--node);border:1px solid var(--line);font:16px "Geist Mono",monospace;white-space:nowrap}
.film .pill::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--accent)}
.film .sd{display:inline-block;width:14px;height:14px;border-radius:50%;flex:none}
.film .rg{position:absolute;left:96px;top:96px;width:1728px;border-radius:28px;background:var(--win);border:2px solid var(--winLine);padding:0 0 18px;overflow:hidden}
.film .rgh{display:flex;align-items:center;gap:18px;height:96px;padding:0 44px;border-bottom:2px solid var(--winLine);font-size:32px;color:var(--winInk2)}
.film .rgh b{color:var(--winHead);font-weight:500}
.film .rgh .rgc{margin-left:auto;font-size:28px;color:var(--winHead);border:2px solid var(--winLine);border-radius:10px;padding:8px 20px}
.film .rgh .rgc:empty{display:none}
.film .rgt{display:flex;gap:18px;padding:22px 44px;font-size:28px;color:var(--winInk2)}
.film .rgt .srch{width:520px;border:2px solid var(--winLine);border-radius:10px;padding:10px 20px}
.film .rgt .flt{border:2px dashed var(--winLine);border-radius:10px;padding:10px 20px}
.film .rgr{display:grid;align-items:center;height:68px;padding:0 44px;border-top:2px solid var(--winLine);font-size:30px;color:var(--winInk);white-space:nowrap;transition:none}
.film .rgr.hd{height:56px;font-size:28px;color:var(--winInk2);border-top:0}
.film .rgr>span{overflow:hidden;text-overflow:ellipsis;padding-right:24px}
.film .rgr .k{font-family:"Geist Mono",monospace;font-size:28px;color:var(--winInk2)}
.film .rgr .tt{color:var(--winHead)}
.film .rgr .tt em{font-style:normal;color:var(--winInk2);margin-left:18px;font-size:28px}
.film .rgr .rst{display:flex;align-items:center;gap:14px}
.film .rgr.dim{opacity:.35!important}
.film .mxc{position:absolute;border:2px solid var(--line);margin:-1px 0 0 -1px}
.film .mxl{position:absolute;font:400 28px Geist,sans-serif;color:var(--ink2);white-space:nowrap}
.film .mxa{position:absolute;font:400 28px Geist,sans-serif;color:var(--ink3);white-space:nowrap}
.film .mxd{position:absolute;left:0;top:0;width:96px;height:44px;border-radius:22px;background:var(--ink);color:var(--bg);font:500 28px/44px "Geist Mono",monospace;text-align:center}
.film .dc{position:absolute;left:180px;top:90px;width:1180px;border-radius:24px;background:var(--win);border:2px solid var(--winLine);padding:52px 60px;color:var(--winInk)}
.film .dct{font-size:44px;font-weight:500;color:var(--winHead);letter-spacing:-.02em}
.film .dcr{margin-top:10px;font-size:30px;color:var(--winInk2)}
.film .dcf{margin-top:36px}
.film .dcf span{font-size:28px;color:var(--winInk2)}
.film .dcf p{margin:8px 0 0;font-size:32px;line-height:46px;color:var(--winInk)}
.film .dcs{margin-top:40px;display:flex;align-items:center;gap:16px;font-size:32px;color:var(--winHead)}
.film .dcb{margin-top:40px;display:flex;gap:20px}
.film .dcb span{font-size:30px;font-weight:500;border-radius:12px;padding:16px 36px}
.film .dcb .b1{background:var(--accent);color:var(--bg)}
.film .dcb .b2{border:2px solid var(--winLine);color:var(--winHead)}
.film .fl{position:absolute;left:160px;width:1600px}
.film .flh{display:flex;justify-content:space-between;font:400 36px "Geist Mono",monospace;color:var(--ink2);padding:0 28px 22px;border-bottom:2px solid var(--line);font-variant-numeric:tabular-nums}
.film .flr{display:grid;grid-template-columns:1fr 150px 150px 380px;align-items:center;gap:24px;height:112px;padding:0 28px;border-bottom:2px solid var(--line);font:400 46px "Geist Mono",monospace;color:var(--ink2);font-variant-numeric:tabular-nums}
.film .flr.hi{color:var(--ink);background:var(--rowHi)}
.film .flr .fp{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.film .flr .f-a{color:var(--open);text-align:right}
.film .flr .f-d{color:var(--bad);text-align:right}
.film .flr .fb{display:flex;height:28px;gap:4px}
.film .flr .fb i{display:block;height:100%;border-radius:3px}
.film .df{position:absolute;left:160px;width:1600px;border:2px solid var(--line);border-radius:18px;overflow:hidden;font:400 42px/68px "Geist Mono",monospace}
.film .dfh{padding:20px 32px;border-bottom:2px solid var(--line);font-size:32px;color:var(--ink2);display:flex;justify-content:space-between}
.film .dfl{display:grid;grid-template-columns:56px 1fr;padding:0 32px 0 20px;white-space:pre;color:var(--ink2)}
.film .dfl .g{text-align:center;color:var(--ink3)}
.film .dfl.add{background:color-mix(in srgb,var(--open) 16%,transparent);color:var(--ink)}
.film .dfl.add .g{color:var(--open)}
.film .dfl.del{background:color-mix(in srgb,var(--bad) 14%,transparent)}
.film .dfl.del .g{color:var(--bad)}
.film .fn{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border-radius:18px;border:2px solid var(--nodeLine);background:var(--node);text-align:center}
.film .fn b{font-size:46px;font-weight:500;letter-spacing:-.02em;white-space:nowrap;color:var(--ink)}
.film .fn span{font:400 24px "Geist Mono",monospace;color:var(--ink2);white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis}
.film .fn.on{border-color:var(--ink);background:var(--nodeHi)}
.film .pl{position:absolute;font:400 22px "Geist Mono",monospace;color:var(--ink2)}
.film .chipw{font:600 18px "Geist Mono",monospace;background:var(--ink);color:var(--bg);border-radius:8px;padding:4px 12px}
`;

  const cl = (x) => Math.min(1, Math.max(0, x));
  const pr = (t, a, d) => cl((t - a) / d);
  const eo = (x) => 1 - (1 - x) ** 3;
  const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const div = (cls, html = '') => {
    const d = document.createElement('div');
    d.className = cls;
    d.innerHTML = html;
    return d;
  };
  const NS = 'http://www.w3.org/2000/svg';
  // Last entry of a timed list whose `at` has passed.
  const current = (list, t) => {
    let c = null;
    for (const e of list) if (t >= (e.at || 0)) c = e;
    return c;
  };
  // "{3>300} people" counts from 3 to 300 as p runs from 0 to 1.
  const counted = (text, p) =>
    text.replace(/\{(\d+(?:\.\d+)?)>(\d+(?:\.\d+)?)\}/g, (_, a, b) => {
      const dp = (b.split('.')[1] || '').length;
      return (Number(a) + (Number(b) - Number(a)) * eo(p)).toFixed(dp);
    });
  const typed = (text, local, cps) => text.slice(0, Math.max(0, Math.floor(local * cps)));
  // Inline `code` in message text.
  const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

  const ICON = {
    user: '<circle cx="12" cy="7" r="4"/><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    keys: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    dots: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    head: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    hash: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h8"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    merge: '<circle cx="6" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="14" r="3"/><path d="M6 9v6M8.5 7.5c4 1 7.5 2.5 9.5 3.5"/>',
    pr: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 9v6M18 15V9a3 3 0 0 0-3-3h-4"/>',
  };
  const icon = (k) => `<svg viewBox="0 0 24 24">${ICON[k] || ''}</svg>`;
  // Avatars: a letter, or one of a few neutral glyphs. Never another company's logo.
  const GLYPH = {
    fx: '<text x="12" y="17" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-weight="600" font-size="15" fill="currentColor">fx</text>',
    spark: '<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    knot: '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M8 12h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    slash: '<circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M7 15 17 9" stroke="#000" stroke-width="2.4" stroke-linecap="round"/>',
    leaf: '<path d="M4 20V11C4 5 9 4 16 4h4v9c0 6-5 7-12 7z" fill="currentColor"/>',
  };
  const avatar = (a = {}) => {
    const bg = a.bg || '#000', ink = a.ink || '#fff';
    const inner = a.glyph ? `<svg viewBox="0 0 24 24" style="color:${esc(ink)}">${GLYPH[a.glyph] || ''}</svg>` : esc(a.letter || '?');
    return `<div class="av" style="background:${esc(bg)};color:${esc(ink)}">${inner}</div>`;
  };

  // A heading whose newly added words fade in from a blur: "Build agents" -> "Build production agents".
  function morph(el, entries, local) {
    const cur = current(entries, local);
    if (el.classList.contains('split-t')) {
      if (!el.firstChild) el.append(document.createElement('div'));
      el = el.firstChild;
    }
    if (!cur) {
      el.innerHTML = '';
      return;
    }
    const idx = entries.indexOf(cur);
    const tok = (x) => x.replace(/\n/g, ' \n ').split(' ').filter(Boolean);
    const prev = idx > 0 ? tok(entries[idx - 1].text) : [];
    const words = tok(cur.text);
    const p = eo(pr(local, cur.at || 0, 0.45));
    let j = 0;
    el.innerHTML = words
      .map((w, i) => {
        const old = j < prev.length && prev[j] === w;
        if (old) j++;
        if (w === '\n') return '<br>';
        const s = old ? '' : ` style="opacity:${p.toFixed(3)};filter:blur(${((1 - p) * 10).toFixed(1)}px)"`;
        const gap = i < words.length - 1 && words[i + 1] !== '\n' ? ' ' : '';
        return `<span class="w"${s}>${esc(w)}${gap}</span>`;
      })
      .join('');
  }

  const KINDS = {};

  // Centred headline with a changing, counting sub-line (board film opening; eve's "Everything you need").
  KINDS.headline = (s, el) => {
    const box = div(`hl${s.size === 'big' ? ' big' : ''}`);
    const t = div('t'), sub = div('s');
    box.append(t, sub);
    el.append(box);
    const titles = typeof s.title === 'string' ? [{ at: 0, text: s.title }] : s.title;
    const subs = s.subs || [];
    return (local) => {
      morph(t, titles, local);
      const cs = current(subs, local);
      if (cs) {
        sub.textContent = counted(cs.text, pr(local, cs.at, cs.count || 1));
        sub.style.opacity = eo(pr(local, cs.at, 0.3));
      } else sub.textContent = '';
      box.style.top = `${s.top ?? 540 - box.offsetHeight / 2 + (s.dy || 0)}px`;
    };
  };

  // Left headline, right vignette (eve film): the vignette is any other kind, scaled into a box.
  KINDS.split = (s, el, ctx) => {
    const t = div('split-t');
    el.append(t);
    const [x, y, w, h] = s.box || [880, 300, 1700, 800];
    const b = div('split-b');
    b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const inner = div('abs');
    const k = s.scale || 0.5;
    inner.style.cssText = `left:0;top:0;width:1920px;height:1080px;transform:scale(${k});transform-origin:0 0`;
    b.append(inner);
    el.append(b);
    const child = s.child ? KINDS[s.child.kind](s.child, inner, ctx) : () => {};
    const titles = typeof s.title === 'string' ? [{ at: 0, text: s.title }] : s.title;
    return (local) => {
      morph(t, titles, local);
      child(local - (s.child?.at || 0));
    };
  };

  // A chat channel or thread window: messages arrive, a reply is typed and sent.
  KINDS.window = (s, el) => {
    const win = div('win');
    if (s.frame) win.style.cssText = `left:${s.frame[0]}px;top:${s.frame[1]}px;width:${s.frame[2]}px;height:${s.frame[3]}px`;
    const head = s.app === 'thread'
      ? div('wh', `<b>Thread</b><span class="ch">${esc(s.channel || '')}</span>`)
      : div('wh', `<span style="display:grid;place-items:center;width:56px;height:56px;border-radius:12px;background:var(--badge)">${icon('hash')}</span><b>${esc(s.channel || '')}</b><span class="ic"><span>${icon('user')} ${esc(s.members || 3)}</span>${icon('head')}${icon('bell')}${icon('search')}${icon('dots')}</span>`);
    win.append(head);
    if (s.app !== 'thread') win.append(div('tabs', `<span>${icon('chat')} Messages</span><span>${icon('doc')} Add canvas</span><span>${icon('doc')} Files &amp; links</span><span>+</span>`));
    const body = div('wb');
    win.append(body);
    const msgs = (s.messages || []).map((m) => {
      const d = div('msg', `${avatar(m.avatar)}<div><div class="mh"><b>${esc(m.who)}</b>${m.app ? '<i>APP</i>' : ''}<span>${esc(m.time || '')}</span></div><div class="mt">${rich(m.text)}</div></div>`);
      body.append(d);
      return { m, d };
    });
    const reps = div('reps');
    if (s.app === 'thread' && msgs.length > 1) msgs[1].d.before(reps);
    const c = s.composer || {};
    const cmp = div('cmp', `<span class="tx"></span><span class="snd"><svg viewBox="0 0 24 24"><path d="M3 20 21 12 3 4v6l12 2-12 2z"/></svg><svg viewBox="0 0 24 24" style="width:22px"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></span>`);
    win.append(cmp);
    el.append(win);
    const tx = cmp.querySelector('.tx'), snd = cmp.querySelector('.snd');
    const ph = c.placeholder || (s.app === 'thread' ? 'Reply…' : `Message ${s.channel || ''}`);
    return (local) => {
      let n = 0;
      for (const { m, d } of msgs) {
        const on = local >= (m.at || 0);
        d.style.display = on ? '' : 'none';
        d.style.opacity = eo(pr(local, m.at || 0, 0.25));
        if (on) n++;
      }
      if (reps.parentNode) {
        reps.style.display = n > 1 ? '' : 'none';
        reps.textContent = `${n - 1} ${n - 1 === 1 ? 'reply' : 'replies'}`;
      }
      const text = c.text && local >= c.at ? typed(c.text, local - c.at, c.cps || 28) : '';
      tx.innerHTML = text ? esc(text) : `<span class="ph">${esc(ph)}</span>`;
      snd.classList.toggle('on', Boolean(text));
    };
  };

  // A code-review card that goes from open to merged.
  KINDS.pr = (s, el) => {
    // Only what the script gives is drawn: no default reviewer, commit or commit count.
    const card = div('pr');
    const n = s.commits ? `${esc(s.commits)} commit${s.commits === 1 ? '' : 's'} ` : '';
    const checks = s.checks || [];
    const review = s.reviewer ? `<div class="box"><div class="ok"><span class="c">${icon('check')}</span><div><b>Changes approved</b><div class="sub2">Approved by ${esc(s.reviewer)}</div></div></div></div>` : '';
    const checkBox = checks.length ? `<div class="box"><div class="ok"><span class="c">${icon('check')}</span><div><b>All checks have passed</b><div class="sub2">${checks.length} successful check${checks.length === 1 ? '' : 's'}</div></div></div>${checks.map((k) => `<div class="sub2" style="padding-left:74px">✓ ${esc(k)}</div>`).join('')}</div>` : '';
    card.innerHTML = `<div class="prh"><span class="st"></span><div class="prt"><b>${esc(s.title)}</b><span class="nm">#${esc(s.number)}</span><div><u class="who">${esc(s.author)}</u> <span class="vb">wants to merge</span> ${n}into <span class="chip">${esc(s.base || 'main')}</span> from <span class="chip">${esc(s.head)}</span></div></div></div>
<div class="pb op">${review}${checkBox}</div>
<div class="pb mg">${s.reviewer ? `<div class="ok"><span class="c">${icon('check')}</span><div><b>${esc(s.reviewer)}</b> approved these changes</div></div>` : ''}
<div class="ok"><span class="c p">${icon('merge')}</span><div><b>${esc(s.mergedBy || s.author)}</b> merged ${s.commit ? `commit <b class="mono">${esc(String(s.commit).slice(0, 7))}</b> ` : ''}into <span class="chip">${esc(s.base || 'main')}</span>${checks.length ? `<div class="sub2">${checks.length} check${checks.length === 1 ? '' : 's'} passed</div>` : ''}</div></div>
<div class="box" style="border-color:var(--merged)"><b>Pull request successfully merged and closed</b><div class="sub2">The <span class="chip">${esc(s.head)}</span> branch can be safely deleted.</div></div></div>`;
    el.append(card);
    const st = card.querySelector('.st'), vb = card.querySelector('.vb');
    const op = card.querySelector('.op'), mg = card.querySelector('.mg'), who = card.querySelector('.who');
    return (local) => {
      const merged = local >= (s.mergeAt ?? 1);
      st.innerHTML = merged ? `${icon('merge')} Merged` : `${icon('pr')} Open`;
      st.style.background = merged ? 'var(--merged)' : 'var(--open)';
      st.style.color = merged ? 'var(--mergedInk)' : 'var(--openInk)';
      vb.textContent = merged ? 'merged' : 'wants to merge';
      who.textContent = merged ? s.mergedBy || s.author : s.author;
      op.style.display = merged ? 'none' : '';
      mg.style.display = merged ? '' : 'none';
    };
  };

  // Typed shell commands with output lines and a block cursor.
  KINDS.terminal = (s, el) => {
    const box = div('term');
    el.append(box);
    const lines = s.lines || [];
    const top = s.top ?? 465 - (lines.length * 70) / 2;
    box.style.top = `${top}px`;
    if (s.left !== undefined) box.style.left = `${s.left}px`;
    return (local) => {
      let html = '', cursorDone = false;
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (local < l.at) {
          if (!cursorDone && i > 0 && lines[i - 1].out !== undefined && l.cmd !== undefined && local >= lines[i - 1].at + 0.3) {
            html += '$ <span class="cur"></span>\n';
            cursorDone = true;
          }
          break;
        }
        if (l.out !== undefined) html += `${esc(l.out)}\n`;
        else {
          const tx = typed(l.cmd, local - l.at, s.cps || 22);
          const next = lines[i + 1];
          const active = !next || local < next.at;
          html += `$ ${esc(tx)}${active ? '<span class="cur"></span>' : ''}\n`;
          if (active) cursorDone = true;
        }
      }
      box.innerHTML = html;
    };
  };

  // Shared rows of the work feed: [channel, who, text].
  const feedRow = (r, age, big) =>
    `<span class="m g" style="width:${big ? 76 : 44}px;flex:none">${esc(age)}</span><span class="m g" style="width:${big ? 270 : 112}px;flex:none">${esc(r[0])}</span><span class="m">${esc(r[1])}</span><span class="g">↳</span><span class="el">${esc(r[2])}</span>`;
  const AGES = [0, 2, 5, 7, 9, 10, 12, 14, 15, 17, 19, 21, 22, 24, 26, 27, 29, 31, 33, 34, 36];

  // The three-panel work board with the count line under it.
  KINDS.board = (s, el) => {
    const W = s.words || ['working', 'ready', 'held', 'done'];
    const bd = div('bd');
    const head = div('bh', `<b>${esc(s.name || 'board')}</b><span class="lv">live</span><span class="hc"></span><span class="rt"><u>JOIN.md</u><span class="btn">Copy the join prompt</span></span>`);
    const ch = div('pn', `<div class="ph2">Channels</div>${(s.channels || []).map((c, i) => `<div class="row${i ? '' : ' hi'}"><span>${esc(c[0])}</span><span class="r">${esc(c[1] ?? '')}</span></div>`).join('')}<div class="ph2" style="border-top:1px solid var(--line)">Agents</div><div class="ag"></div>`);
    ch.style.cssText = 'left:16px;width:332px';
    const fl = div('pn', '<div class="ph2">Flow</div><div class="fr"></div>');
    fl.style.cssText = 'left:366px;width:898px';
    const tk = div('pn', '<div class="ph2">Tasks</div><div class="tl" style="padding-top:6px"></div>');
    tk.style.cssText = 'left:1281px;width:622px';
    bd.append(head, ch, fl, tk);
    const cnt = div('cnt');
    el.append(bd, cnt);
    const hc = head.querySelector('.hc'), ag = ch.querySelector('.ag'), fr = fl.querySelector('.fr'), tl = tk.querySelector('.tl');
    const pool = s.flow || [], tasks = s.tasks || [], agents = s.agents || [];
    const dot = (c) => `<span class="d" style="background:var(--${c})"></span>`;
    return (local) => {
      const k = current(s.keys || [], local) || { working: 0, ready: 0, held: 0, done: 0 };
      const v = [k.working, k.ready, k.held, k.done];
      hc.innerHTML = v.map((n, i) => `<b class="mono" style="font-weight:500">${n}</b> ${W[i]}`).join(' · ');
      cnt.innerHTML = v.map((n, i) => `<b>${n}</b> ${W[i]}`).join(' ·  ');
      const off = Math.floor(local / (s.rowEvery || 0.45)) + (s.flowStart || 0);
      let rows = '';
      for (let i = 0; i < 20 && pool.length; i++) rows += `<div class="row${i ? '' : ' hi'}">${feedRow(pool[(((off - i) % pool.length) + pool.length) % pool.length], `${AGES[i]}s`, false)}</div>`;
      fr.innerHTML = rows;
      ag.innerHTML = agents.map((a, i) => `<div class="row"><span class="m">${esc(a)}</span><span class="r">${i < k.working ? '1 held' : `${(i * 7) % 40}s`}</span></div>`).join('');
      let html = '';
      const sec = (name, n, c) => `<div class="sec">${dot(c)}${esc(name)} <span class="n">${n}</span></div>`;
      let i = 0;
      if (k.working) {
        html += sec('Working', k.working, 'work');
        for (let j = 0; j < k.working; j++, i++) { const t = tasks[i % tasks.length]; html += `<div class="row"><span class="el">${esc(t[0])}</span><span class="m" style="margin-left:auto">${esc(t[1])}</span><span class="m g">lease ${3 + (j % 2)}m</span></div>`; }
      }
      if (k.ready) {
        html += sec('Ready', k.ready, 'ready');
        for (let j = 0; j < k.ready; j++, i++) html += `<div class="row"><span class="el">${esc(tasks[i % tasks.length][0])}</span><span class="r m">1m</span></div>`;
      }
      if (k.done) {
        html += sec('Done', k.done, 'done');
        for (let j = 0; j < k.done; j++, i++) html += `<div class="row g"><span class="el">${esc(tasks[i % tasks.length][0])}</span><span class="r m">${2 + (j % 5)}m</span></div>`;
      }
      tl.innerHTML = html;
    };
  };

  // The work feed zoomed in: rows push in from the top.
  KINDS.feed = (s, el) => {
    const wrap = div('abs', `<div style="position:absolute;left:0;top:0;right:0;height:120px;display:flex;align-items:center;padding-left:40px;font-size:56px;font-weight:700;border-bottom:2px solid var(--line)">${esc(s.title || 'Flow')}</div><div class="fb" style="position:absolute;left:0;right:0;top:122px;bottom:0;overflow:hidden"></div>`);
    wrap.style.cssText = 'left:960px;top:0;width:1960px;height:930px;border-left:2px solid var(--line)';
    if (s.full) wrap.style.cssText = 'left:0;top:0;width:1920px;height:930px';
    el.append(wrap);
    const fb = wrap.querySelector('.fb');
    const pool = s.rows || [];
    return (local) => {
      const f = local / (s.rowEvery || 1.1);
      const k = Math.floor(f), u = eio(pr(f - k, 0, 0.35));
      let html = '';
      for (let i = 0; i < 9; i++) {
        const r = pool[(k + (s.start || 0) - i + pool.length * 50) % pool.length];
        const y = (i - 1 + u) * 104 + 30;
        html += `<div class="row${i === 0 ? ' hi' : ''}" style="position:absolute;left:0;right:0;top:${y.toFixed(1)}px;height:104px;font-size:52px;padding-left:40px;gap:44px">${feedRow(r, `${AGES[i]}s`, true)}</div>`;
      }
      fb.innerHTML = html;
    };
  };

  // One big typed command, the install line at the end of a launch film.
  KINDS.command = (s, el) => {
    const box = div('abs mono');
    box.style.cssText = `left:${s.x ?? 250}px;top:${540 - (s.size || 88) * 0.65}px;font-size:${s.size || 88}px;line-height:1.3;white-space:pre`;
    el.append(box);
    return (local) => {
      box.innerHTML = `${esc(typed(s.text, local - (s.typeAt || 0), s.cps || 14))}<span class="cur"></span>`;
    };
  };

  // End card: a word (the repo) in type and a mono line under it (the PR), or a logo from logos/ in place of the word.
  KINDS.end = (s, el, ctx) => {
    const box = div('end');
    const logo = s.logo && (window.FILM_LOGOS || {})[s.logo];
    const variant = isDark(SKINS[ctx.skinName]?.bg) ? 'dark' : 'light';
    const mark = ctx.brand[ctx.skinName] || (logo && (logo[variant] || logo.dark || logo.light)) || `<div class="mark-word">${esc(s.word || '')}</div>`;
    box.innerHTML = `<div class="em">${mark}</div>`;
    if (s.url) box.firstChild.insertAdjacentHTML('beforeend', `<div class="mono" style="text-align:center;margin-top:${logo ? 48 : 36}px;font-size:24px;letter-spacing:.3em;color:var(--ink2)">${esc(s.url)}</div>`);
    if (s.by) box.firstChild.insertAdjacentHTML('beforeend', `<div style="text-align:center;margin-top:20px;font-size:30px;color:var(--ink2)">${esc(s.by)}</div>`);
    el.append(box);
    const em = box.firstChild;
    return (local) => {
      const p = eo(pr(local, 0.1, 0.6));
      em.style.opacity = p;
      em.style.transform = `scale(${(0.97 + 0.03 * p).toFixed(4)})`;
    };
  };

  // Steps along a line per item (eve's software factory): dots fill, a chip lands at the end.
  KINDS.pipeline = (s, el) => {
    const steps = s.steps || ['Triage', 'Plan', 'Build', 'Review'];
    const items = s.items || [];
    const X0 = s.x ?? 700, DX = s.dx ?? 170, Y0 = s.y ?? 380, DY = s.dy ?? 104;
    const wrap = div('abs');
    // `zoom` scales the whole pipeline around the stage centre, for a full-screen scene.
    wrap.style.cssText = `left:0;top:0;width:1920px;height:1080px;transform-origin:960px 540px;transform:scale(${s.zoom || 1})`;
    wrap.innerHTML = steps.map((t, i) => `<div class="pl" style="left:${X0 + i * DX - 90}px;width:180px;text-align:center;white-space:nowrap;top:${Y0 - 80}px">${esc(t)}</div>`).join('');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'wires');
    wrap.append(svg);
    el.append(wrap);
    const rows = items.map((it, r) => {
      const y = Y0 + r * DY;
      const lab = div('pl', esc(it.label));
      lab.style.cssText = `left:${X0 - 160}px;top:${y - 15}px;color:var(--ink)`;
      const chip = div('abs chipw', esc(it.chip || 'Merged'));
      chip.style.cssText = `left:${X0 + (steps.length - 1) * DX + 34}px;top:${y - 18}px`;
      wrap.append(lab, chip);
      const base = document.createElementNS(NS, 'path');
      base.setAttribute('d', `M${X0} ${y}H${X0 + (steps.length - 1) * DX}`);
      base.setAttribute('stroke', 'var(--ink3)');
      base.setAttribute('stroke-width', '2');
      const fill = document.createElementNS(NS, 'path');
      fill.setAttribute('d', `M${X0} ${y}H${X0 + (steps.length - 1) * DX}`);
      fill.setAttribute('stroke', 'var(--ink)');
      fill.setAttribute('stroke-width', '3');
      svg.append(base, fill);
      const dots = steps.map((_, i) => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', X0 + i * DX);
        c.setAttribute('cy', y);
        c.setAttribute('r', '11');
        c.setAttribute('stroke-width', '2');
        svg.append(c);
        return c;
      });
      return { it, fill, dots, chip, lab, len: (steps.length - 1) * DX };
    });
    return (local) => {
      for (const r of rows) {
        const t0 = r.it.at || 0;
        const vis = pr(local, t0, 0.3);
        r.lab.style.opacity = vis;
        const prog = cl((local - t0) / (r.it.dur || 2.4)) * (steps.length - 1) * (r.it.stopAt ?? 1);
        r.fill.style.strokeDasharray = `${r.len}`;
        r.fill.style.strokeDashoffset = r.len * (1 - prog / (steps.length - 1));
        r.fill.style.opacity = vis;
        r.dots.forEach((c, i) => {
          const on = prog >= i - 0.001;
          c.setAttribute('fill', on ? 'var(--ink)' : 'var(--bg)');
          c.setAttribute('stroke', on ? 'var(--ink)' : 'var(--ink3)');
          c.style.opacity = vis;
        });
        r.chip.style.opacity = prog >= steps.length - 1 - 0.001 ? eo(pr(local, t0 + (r.it.dur || 2.4), 0.25)) : 0;
      }
    };
  };

  // Status dot tones, as the app's LifecycleStatus names them.
  const TONE = { blue: 'var(--held)', yellow: 'var(--work)', teal: 'var(--done)', red: 'var(--bad)', gray: 'var(--ready)', ended: 'var(--ink3)' };
  const dot = (tone) => `<i class="sd" style="background:${TONE[tone] || TONE.gray}"></i>`;

  // A register as the app draws it: breadcrumb, toolbar, one line per record, status dots. Rows appear at
  // their `at`; `changes` switch a row's status ([{ at, row, status, tone }]); `focus` lifts one row.
  KINDS.register = (s, el) => {
    const cols = s.columns || ['ID', 'Title', 'Owner', 'Residual', 'Status'];
    // A null width takes the space left over (the title column by default), so the row always fits the panel.
    const widths = s.widths || [130, null, 240, 210, 360];
    const tpl = widths.map((w) => (w ? `${w}px` : 'minmax(0, 1fr)')).join(' ');
    const box = div('rg');
    box.innerHTML = `<div class="rgh"><span>${esc(s.crumb || '')}</span><span class="sl">/</span><b>${esc(s.title || 'Risks')}</b><span class="rgc">${esc(s.action || '')}</span></div>
      <div class="rgt"><span class="srch">${esc(s.search || 'Search risks…')}</span><span class="flt">Status</span><span class="flt">Owner</span></div>
      <div class="rgr hd" style="grid-template-columns:${tpl}">${cols.map((c) => `<span>${esc(c)}</span>`).join('')}</div>`;
    const rows = (s.rows || []).map((r) => {
      const row = div('rgr');
      row.style.gridTemplateColumns = tpl;
      row.innerHTML = `<span class="k">${esc(r.key)}</span><span class="tt">${esc(r.title)}<em>${esc(r.meta || '')}</em></span><span>${esc(r.owner || '')}</span><span>${esc(r.level || '')}</span><span class="rst">${dot(r.tone)}<span>${esc(r.status)}</span></span>`;
      box.append(row);
      return { r, row, st: row.querySelector('.rst') };
    });
    el.append(box);
    const changes = s.changes || [];
    return (local) => {
      rows.forEach(({ r, row, st }, i) => {
        const p = eo(pr(local, r.at ?? 0.2 + i * (s.rowEvery ?? 0.18), 0.35));
        row.style.opacity = p;
        row.style.transform = `translateY(${((1 - p) * 18).toFixed(1)}px)`;
        const ch = current(changes.filter((c) => c.row === i), local);
        const now = ch ? ch : r;
        const key = `${now.tone}|${now.status}`;
        if (st.dataset.k !== key) {
          st.dataset.k = key;
          st.innerHTML = `${dot(now.tone)}<span>${esc(now.status)}</span>`;
        }
        const f = s.focus && s.focus.row === i ? pr(local, s.focus.at, 0.3) : 0;
        row.style.background = f ? `color-mix(in srgb, var(--rowHi) ${Math.round(f * 100)}%, transparent)` : '';
        row.classList.toggle('dim', Boolean(s.focus) && local >= s.focus.at && s.focus.row !== i);
      });
    };
  };

  // A likelihood x impact matrix. Each risk is a labelled dot that moves from its inherent cell to its
  // residual cell between `move` and `move + dur`, leaving a faint trail.
  KINDS.matrix = (s, el) => {
    const xs = s.likelihoods || ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost certain'];
    const ys = s.impacts || ['Negligible', 'Low', 'Medium', 'High', 'Critical'];
    const C = s.cell || 150, X0 = s.x ?? 260, Y0 = s.y ?? 60;
    const wrap = div('abs');
    wrap.style.cssText = 'left:0;top:0;width:1920px;height:1080px';
    let html = '';
    ys.forEach((yl, r) => {
      const row = ys.length - 1 - r;
      html += `<div class="mxl" style="left:${X0 - 230}px;top:${Y0 + row * C + C / 2 - 16}px;width:210px;text-align:right">${esc(yl)}</div>`;
      xs.forEach((_, c) => { html += `<div class="mxc" style="left:${X0 + c * C}px;top:${Y0 + row * C}px;width:${C}px;height:${C}px"></div>`; });
    });
    xs.forEach((xl, c) => { html += `<div class="mxl" style="left:${X0 + c * C}px;top:${Y0 + ys.length * C + 16}px;width:${C}px;text-align:center;white-space:normal;line-height:32px">${esc(xl)}</div>`; });
    html += `<div class="mxa" style="left:${X0 + xs.length * C + 24}px;top:${Y0 + ys.length * C + 16}px">${esc(s.xLabel || 'Likelihood')}</div>`;
    html += `<div class="mxa" style="left:${X0 - 230}px;top:${Y0 - 44}px;width:210px;text-align:right">${esc(s.yLabel || 'Impact')}</div>`;
    wrap.innerHTML = html;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'wires');
    wrap.append(svg);
    el.append(wrap);
    const pos = ([l, i], k, n) => {
      const c = xs.indexOf(l), r = ys.length - 1 - ys.indexOf(i);
      const off = n > 1 ? (k - (n - 1) / 2) * (s.spread ?? 52) : 0;
      return [X0 + c * C + C / 2, Y0 + r * C + C / 2 + off];
    };
    const risks = s.risks || [];
    const slot = (field) => {
      const seen = {};
      return risks.map((rk) => {
        const id = rk[field].join('|');
        seen[id] = (seen[id] || 0) + 1;
        return [seen[id] - 1, id];
      }).map(([k, id]) => pos(id.split('|'), k, risks.filter((x) => x[field].join('|') === id).length));
    };
    const from = slot('inherent'), to = slot('residual');
    const items = risks.map((rk, i) => {
      const trail = document.createElementNS(NS, 'path');
      trail.setAttribute('stroke', 'var(--ink3)');
      trail.setAttribute('stroke-width', '2');
      trail.setAttribute('stroke-dasharray', '6 8');
      trail.setAttribute('fill', 'none');
      svg.append(trail);
      const d = div('mxd', esc(rk.key));
      wrap.append(d);
      return { rk, i, trail, d };
    });
    return (local) => {
      for (const { rk, i, trail, d } of items) {
        const vis = eo(pr(local, rk.at ?? 0.2 + i * 0.15, 0.3));
        const m = eio(pr(local, (s.move ?? 1.6) + i * (s.moveEvery ?? 0.12), s.moveDur ?? 1.1));
        const [ax, ay] = from[i], [bx, by] = to[i];
        const x = ax + (bx - ax) * m, y = ay + (by - ay) * m;
        d.style.opacity = vis;
        d.style.transform = `translate(${(x - 48).toFixed(1)}px,${(y - 22).toFixed(1)}px)`;
        trail.setAttribute('d', `M${ax} ${ay}L${x.toFixed(1)} ${y.toFixed(1)}`);
        trail.style.opacity = m > 0 ? 1 : 0;
      }
    };
  };

  // A decision card (the risk acceptance): fields, a state line with a status dot, two buttons. At `clickAt`
  // the primary button presses and the state line and dot change to `after`.
  KINDS.decision = (s, el) => {
    const card = div('dc');
    card.innerHTML = `<div class="dct">${esc(s.title || 'Risk acceptance')}</div>
      <div class="dcr">${esc(s.record || '')}</div>
      ${(s.fields || []).map((f) => `<div class="dcf"><span>${esc(f[0])}</span><p>${esc(f[1])}</p></div>`).join('')}
      <div class="dcs"></div>
      <div class="dcb"><span class="b1">${esc(s.primary || 'Approve')}</span><span class="b2">${esc(s.secondary || 'Reject')}</span></div>`;
    card.style.left = `${s.x ?? 180}px`;
    card.style.top = `${s.y ?? 90}px`;
    el.append(card);
    const st = card.querySelector('.dcs'), b1 = card.querySelector('.b1'), b2 = card.querySelector('.b2');
    return (local) => {
      const p = eo(pr(local, 0.1, 0.4));
      card.style.opacity = p;
      card.style.transform = `translateY(${((1 - p) * 24).toFixed(1)}px)`;
      const done = local >= (s.clickAt ?? 2);
      const now = done ? s.after : s.before;
      const key = done ? 'a' : 'b';
      if (st.dataset.k !== key) {
        st.dataset.k = key;
        st.innerHTML = `${dot(now.tone)}<span>${esc(now.text)}</span>`;
      }
      const press = pr(local, (s.clickAt ?? 2) - 0.15, 0.15) * (1 - pr(local, s.clickAt ?? 2, 0.2));
      b1.style.transform = `scale(${(1 - press * 0.05).toFixed(3)})`;
      const gone = 1 - pr(local, (s.clickAt ?? 2) + 0.2, 0.3);
      b1.style.opacity = gone;
      b2.style.opacity = gone;
    };
  };

  // The flow-loop diagram of the first teardown: nodes built in order, then a pulse runs the loop.
  KINDS.loop = (s, el) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'wires');
    svg.setAttribute('viewBox', '0 0 1920 1080');
    const nodes = {};
    for (const n of s.nodes) {
      let d;
      if (n.grid) {
        d = div('node', `<div style="text-align:center;padding-top:24px;width:100%;align-self:flex-start"><div style="font-size:30px;line-height:36px">${esc(n.label)}</div><div class="sq">${[...n.grid].map((c) => `<i style="background:var(--${{ W: 'ink2', N: 'work', R: 'held', D: 'line' }[c] || 'line'})"></i>`).join('')}</div></div>`);
      } else d = div('node', `${icon(n.icon)}<span>${esc(n.label)}</span>`);
      d.style.cssText = `left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px`;
      const sub = div('lsub', esc(n.sub || ''));
      sub.style.cssText = n.subRight ? `right:${1920 - n.subAt[0]}px;top:${n.subAt[1]}px` : `left:${n.subAt[0]}px;top:${n.subAt[1]}px;transform:translateX(-50%)`;
      el.append(d, sub);
      nodes[n.id] = { n, d, sub };
    }
    el.append(svg);
    const pillBox = div('abs', '<span class="pill"></span>');
    pillBox.style.cssText = 'left:0;right:0;top:263px;text-align:center';
    el.append(pillBox);
    const pill = pillBox.firstChild;
    const W = s.wires.map((w) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', w.d);
      p.setAttribute('stroke', 'var(--wire)');
      p.setAttribute('stroke-width', '1.5');
      const ch = document.createElementNS(NS, 'path');
      ch.setAttribute('d', 'M-4 -7L3 0L-4 7');
      ch.setAttribute('stroke', 'var(--wire)');
      ch.setAttribute('stroke-width', '1.5');
      ch.setAttribute('transform', `translate(${w.chev[0]} ${w.chev[1]}) rotate(${w.chev[2]})`);
      const tr = document.createElementNS(NS, 'path');
      tr.setAttribute('d', w.d);
      tr.setAttribute('stroke', 'var(--accent)');
      tr.setAttribute('stroke-width', '2');
      svg.append(p, ch, tr);
      const len = p.getTotalLength();
      p.style.strokeDasharray = len;
      tr.style.strokeDasharray = `70 ${len + 70}`;
      return { p, ch, tr, len, at: w.at };
    });
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '5');
    dot.setAttribute('fill', 'var(--accent)');
    svg.append(dot);
    const order = s.order, hop = s.hop || 0.7, steps = (s.loops || 2) * order.length;
    return (local) => {
      for (const id of order) {
        const o = nodes[id], a = eo(pr(local, o.n.at, 0.45));
        o.d.style.opacity = a;
        o.sub.style.opacity = a;
      }
      W.forEach((w) => {
        w.p.style.strokeDashoffset = w.len * (1 - eio(pr(local, w.at, 0.55)));
        w.ch.style.opacity = pr(local, w.at + 0.25, 0.15);
        w.tr.style.opacity = 0;
      });
      const L = local - s.loopAt;
      const hl = {};
      for (let k = 0; k <= steps; k++) {
        const d = L - k * hop, b = Math.min(pr(d, -0.08, 0.1), 1 - pr(d, 0.35, 0.2)), id = order[k % order.length];
        hl[id] = Math.max(hl[id] || 0, b);
      }
      for (const id of order) {
        const h = hl[id] || 0;
        nodes[id].d.style.borderColor = h > 0.5 ? 'var(--nodeLineHi)' : 'var(--nodeLine)';
        nodes[id].d.style.background = h > 0.5 ? 'var(--nodeHi)' : 'var(--node)';
      }
      dot.style.opacity = 0;
      let po = 0;
      if (L >= 0 && L < steps * hop) {
        const k = Math.floor(L / hop), u = L - k * hop, w = W[k % W.length];
        pill.textContent = s.pill[k % s.pill.length];
        po = Math.min(pr(u, 0, 0.1), 1 - pr(u, hop - 0.12, 0.12));
        if (u >= 0.25) {
          const pos = eio(cl((u - 0.25) / 0.45)) * w.len, pt = w.p.getPointAtLength(pos);
          dot.setAttribute('cx', pt.x);
          dot.setAttribute('cy', pt.y);
          dot.style.opacity = 1;
          w.tr.style.opacity = 0.9;
          w.tr.style.strokeDashoffset = 70 - pos;
        }
      }
      pillBox.style.opacity = po;
    };
  };

  // The changed files, as the PR lists them: rows come in one by one, + and − count up and a bar grows to
  // each file's share of the change. `focus` lifts one row (the file the clip is about).
  const shortPath = (f, max = 40) => {
    if (f.length <= max) return f;
    const parts = f.split('/');
    let out = parts.pop();
    while (parts.length && out.length + parts.at(-1).length + 3 <= max) out = `${parts.pop()}/${out}`;
    return `…/${out}`.slice(-max);
  };
  KINDS.files = (s, el) => {
    const rows = (s.files || []).slice(0, 6);
    const max = Math.max(1, ...rows.map((f) => (f.additions || 0) + (f.deletions || 0)));
    const box = div('fl');
    const head = div('flh', '<span class="l"></span><span class="r"></span>');
    box.append(head);
    const every = s.rowEvery ?? 0.3;
    const R = rows.map((f, i) => {
      const r = div(`flr${s.focus === i ? ' hi' : ''}`, `<span class="fp">${esc(shortPath(f.file, 28))}</span><span class="f-a"></span><span class="f-d"></span><span class="fb"><i style="background:var(--open)"></i><i style="background:var(--bad)"></i></span>`);
      box.append(r);
      const [ba, bd] = r.querySelectorAll('.fb i');
      return { f, r, t0: 0.25 + i * every, a: r.querySelector(".f-a"), d: r.querySelector(".f-d"), ba, bd };
    });
    el.append(box);
    const total = s.total || rows.length;
    const adds = s.additions ?? rows.reduce((n, f) => n + (f.additions || 0), 0);
    const dels = s.deletions ?? rows.reduce((n, f) => n + (f.deletions || 0), 0);
    const hl = head.querySelector('.l'), hr = head.querySelector('.r');
    return (local) => {
      const g0 = eo(pr(local, 0.2, 0.25 + rows.length * every));
      hl.textContent = `${total} file${total === 1 ? '' : 's'} changed`;
      hr.innerHTML = `<span style="color:var(--open)">+${Math.round(adds * g0)}</span>  <span style="color:var(--bad)">−${Math.round(dels * g0)}</span>`;
      for (const o of R) {
        const v = eo(pr(local, o.t0, 0.3)), g = eo(pr(local, o.t0 + 0.1, 0.8));
        o.r.style.opacity = v;
        o.r.style.transform = `translateY(${((1 - v) * 18).toFixed(1)}px)`;
        o.a.textContent = `+${Math.round((o.f.additions || 0) * g)}`;
        o.d.textContent = o.f.deletions ? `−${Math.round(o.f.deletions * g)}` : '';
        o.ba.style.width = `${(((o.f.additions || 0) / max) * 372 * g).toFixed(1)}px`;
        o.bd.style.width = `${(((o.f.deletions || 0) / max) * 372 * g).toFixed(1)}px`;
      }
      box.style.top = `${(s.top ?? 480) - box.offsetHeight / 2}px`;
    };
  };

  // A few lines of the diff, as the PR shows them: a file header, then the lines one after another, added
  // lines tinted. Lines start with "+", "-" or a space, as in a patch.
  KINDS.diff = (s, el) => {
    const lines = (s.lines || []).slice(0, 10);
    const box = div('df', `<div class="dfh"><span>${esc(shortPath(s.file || '', 56))}</span><span>${s.label ? esc(s.label) : ''}</span></div>`);
    const every = s.lineEvery ?? 0.16;
    const L = lines.map((t, i) => {
      const sign = t[0] === '+' || t[0] === '-' ? t[0] : ' ';
      const d = div(`dfl${sign === '+' ? ' add' : sign === '-' ? ' del' : ''}`, `<span class="g">${sign === '-' ? '−' : sign}</span><span>${esc(sign === ' ' && t[0] !== ' ' ? t : t.slice(1))}</span>`);
      box.append(d);
      return { d, t0: 0.3 + i * every };
    });
    el.append(box);
    return (local) => {
      for (const o of L) {
        const v = eo(pr(local, o.t0, 0.25));
        o.d.style.opacity = v;
        o.d.style.transform = `translateX(${((1 - v) * -24).toFixed(1)}px)`;
      }
      box.style.top = `${(s.top ?? 480) - box.offsetHeight / 2}px`;
    };
  };

  // A small diagram: boxes in a row joined by wires that draw in, then a dot runs along them and lights
  // each box it reaches, over and over. For "this goes to that goes to that".
  KINDS.flow = (s, el) => {
    const nodes = (s.nodes || []).slice(0, 5);
    const n = nodes.length;
    const W = n > 4 ? 290 : 340, H = 190, Y = (s.top ?? 480) - H / 2;
    const gap = n > 1 ? Math.min(220, (1780 - n * W) / (n - 1)) : 0;
    const X0 = 960 - (n * W + (n - 1) * gap) / 2;
    const step = s.step ?? 0.45, hop = s.hop ?? 0.6;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'wires');
    svg.setAttribute('viewBox', '0 0 1920 1080');
    el.append(svg);
    const N = nodes.map((nd, i) => {
      const d = div('fn', `<b>${esc(nd.label)}</b>${nd.sub ? `<span>${esc(nd.sub)}</span>` : ''}`);
      d.style.cssText = `left:${X0 + i * (W + gap)}px;top:${Y}px;width:${W}px;height:${H}px`;
      el.append(d);
      return { d, t0: 0.2 + i * step };
    });
    const wires = N.slice(1).map((_, i) => {
      const x1 = X0 + i * (W + gap) + W + 14, x2 = X0 + (i + 1) * (W + gap) - 14, y = Y + H / 2;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x1} ${y}H${x2}`);
      p.setAttribute('stroke', 'var(--ink3)');
      p.setAttribute('stroke-width', '3');
      p.setAttribute('fill', 'none');
      const ch = document.createElementNS(NS, 'path');
      ch.setAttribute('d', `M${x2 - 12} ${y - 10}L${x2} ${y}L${x2 - 12} ${y + 10}`);
      ch.setAttribute('stroke', 'var(--ink3)');
      ch.setAttribute('stroke-width', '3');
      ch.setAttribute('fill', 'none');
      // The lit copy of the wire: the pulse draws it in as it travels, so the whole path lights up.
      const hi = document.createElementNS(NS, 'path');
      hi.setAttribute('d', `M${x1} ${y}H${x2}`);
      hi.setAttribute('stroke', 'var(--ink)');
      hi.setAttribute('stroke-width', '4');
      hi.setAttribute('fill', 'none');
      const hch = ch.cloneNode();
      hch.setAttribute('stroke', 'var(--ink)');
      hch.setAttribute('stroke-width', '4');
      svg.append(p, ch, hi, hch);
      return { p, ch, hi, hch, x1, x2, y, len: x2 - x1, t0: N[i].t0 + 0.2 };
    });
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '9');
    dot.setAttribute('fill', 'var(--ink)');
    svg.append(dot);
    const built = 0.2 + n * step + 0.2;
    return (local) => {
      N.forEach((o) => {
        const v = eo(pr(local, o.t0, 0.35));
        o.d.style.opacity = v;
        o.d.style.transform = `translateY(${((1 - v) * 20).toFixed(1)}px)`;
        o.d.classList.remove('on');
      });
      wires.forEach((w) => {
        const v = eio(pr(local, w.t0, step));
        w.p.style.strokeDasharray = `${w.len}`;
        w.p.style.strokeDashoffset = `${w.len * (1 - v)}`;
        w.ch.style.opacity = v >= 0.98 ? 1 : 0;
      });
      dot.style.opacity = 0;
      wires.forEach((w) => {
        w.hi.style.opacity = 0;
        w.hch.style.opacity = 0;
      });
      if (local >= built && n > 1) {
        // One run: the pulse travels box to box and leaves the wires lit behind it, the path holds lit,
        // then fades and the next run starts.
        const run = (n - 1) * hop, hold = 0.7, fade = 0.35, cycle = run + hold + fade;
        const u = (local - built) % cycle, head = Math.min(u / hop, n - 1);
        const alpha = 1 - eio(pr(u, run + hold, fade));
        wires.forEach((w, k) => {
          const f = eio(cl(head - k));
          w.hi.style.strokeDasharray = `${w.len}`;
          w.hi.style.strokeDashoffset = `${w.len * (1 - f)}`;
          w.hi.style.opacity = f > 0 ? alpha : 0;
          w.hch.style.opacity = f >= 0.98 ? alpha : 0;
          if (f > 0 && f < 1) {
            dot.setAttribute('cx', w.x1 + w.len * f);
            dot.setAttribute('cy', w.y);
            dot.style.opacity = 1;
          }
        });
        N.forEach((o, k) => o.d.classList.toggle('on', alpha > 0.5 && head >= k - 0.05));
      }
    };
  };

  function mount(stage, script, skinName) {
    if (!document.getElementById('film-css')) {
      const st = document.createElement('style');
      st.id = 'film-css';
      st.textContent = CSS;
      document.head.append(st);
    }
    stage.classList.add('film');
    stage.innerHTML = '';
    const name = skinName || script.skin || 'reference';
    for (const c of [...stage.classList]) if (c.startsWith('skin-')) stage.classList.remove(c);
    stage.classList.add(`skin-${name}`);
    const skin = { ...(SKINS[name] || SKINS.reference), ...(script.skins?.[name] || {}) };
    for (const [k, v] of Object.entries(skin)) stage.style.setProperty(`--${k}`, v);
    const ctx = { brand: script.brand || {}, skinName: name };
    // A scene without `dur` takes its kind's own length; a scene without `at` starts when the one before ends.
    let prevEnd = 0;
    const specs = script.scenes.map((spec) => {
      const s = spec.ref ? { ...script.shared?.[spec.ref], ...spec } : { ...spec };
      if (s.dur === undefined && KINDS[s.kind]?.duration) s.dur = KINDS[s.kind].duration(s);
      if (s.at === undefined) s.at = prevEnd;
      prevEnd = s.at + s.dur;
      return s;
    });
    const scenes = specs.map((s) => {
      const el = div('sc');
      stage.append(el);
      // A slow push-in keeps every scene moving: the picture scales from 1 to `push` over the scene, around
      // `pushAt` (default the centre). End cards and the advent intro hold still unless they ask for it.
      const layer = div('abs');
      layer.style.cssText = `left:0;top:0;width:1920px;height:1080px;transform-origin:${(s.pushAt || [960, 470]).map((v) => `${v}px`).join(' ')}`;
      el.append(layer);
      const push = s.push ?? (s.kind === 'end' || s.kind === 'advent' ? 1 : 1.04);
      const kindUpd = KINDS[s.kind](s, layer, ctx);
      const upd = (local) => {
        kindUpd(local);
        if (push !== 1) layer.style.transform = `scale(${(1 + (push - 1) * eio(cl(local / s.dur))).toFixed(4)})`;
      };
      let cap = null;
      if (s.caption) {
        cap = div('cap');
        el.append(cap);
      }
      const caps = typeof s.caption === 'string' ? [{ at: 0, text: s.caption }] : s.caption || [];
      const capUpd = (local) => {
        if (cap) cap.textContent = current(caps, local)?.text || '';
      };
      return { s, el, upd: (local) => { upd(local); capUpd(local); } };
    });
    const duration = Math.max(...specs.map((s) => s.at + s.dur));
    function render(t) {
      for (const { s, el, upd } of scenes) {
        const local = t - s.at, fi = s.fadeIn ?? 0.12, fo = s.fadeOut ?? 0.12;
        const last = s.at + s.dur >= duration;
        const op = Math.min(fi ? pr(local, 0, fi) : local >= 0 ? 1 : 0, last ? 1 : 1 - pr(local, s.dur - fo, fo));
        if (op <= 0 || local < 0 || (local > s.dur && !last)) {
          el.style.display = 'none';
          continue;
        }
        el.style.display = 'block';
        el.style.opacity = op;
        upd(local);
      }
    }
    return { render, duration };
  }

  // `kinds` lets an add-on such as advent.js register a scene kind.
  window.Film = { mount, skins: Object.keys(SKINS), kinds: KINDS };
})();
