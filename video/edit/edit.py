"""Cuts the talking-head takes into the Shipmas challenge video.

    python3 video/edit/edit.py <dir with the four .mov takes> [--out video/edit/shipmas-final.mp4]

What it does: turns the phone takes upright into 1920 x 1080, keeps only the spoken parts listed in KEEP
(pauses shortened, flubbed takes dropped), levels the sound, cuts to the graphics in video/graphics/ where
PANELS says (word-timed boxes over the picture), burns in subtitles in Geist, and ends on the end card. Times are seconds in each source take,
found with a speech recognizer and the loudness of the audio.
"""

import subprocess, sys, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
GFX = os.path.join(HERE, "..", "graphics")
src_dir = sys.argv[1]
out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(HERE, "shipmas-final.mp4")
FONT_DIR = sys.argv[sys.argv.index("--fonts") + 1] if "--fonts" in sys.argv else HERE

# The takes in recording order (file name prefixes).
TAKES = ["7171a06e", "c98f2670", "c8d7dfac", "5d148cfc"]
files = [os.path.join(src_dir, next(f for f in os.listdir(src_dir) if f.startswith(t))) for t in TAKES]

# What to keep of each take; anything else (the flubbed starts, a dropped line) is cut.
KEEP = [
    [(0.0, 14.39)],
    [(0.55, 12.61), (16.76, 18.89)],  # drops "I think it's a fun way to communicate" and a false start
    [(1.37, 6.38)],  # drops the first "Setting it up"
    [(2.04, 11.28), (11.86, 15.8)],  # drops the first "So you can easily customize"
]

# Subtitles: (take, from, to, text), source times. Long lines are split into chunks of up to 6 words.
SUBS = [
    (0, 0.05, 2.0, "Oh yeah, Christmas Eve is coming."),
    (0, 2.85, 4.45, "And you love to ship a lot."),
    (0, 4.45, 6.62, "Sometimes hundreds of PRs a day."),
    (0, 6.8, 11.28, "But with that much shipping, it's hard for your teammates, your users, or maybe your customers to keep up."),
    (0, 12.12, 14.39, "So, to keep everyone in the loop, I built a little project."),
    (1, 0.6, 2.23, "It's called Shipmas."),
    (1, 2.63, 7.5, "Every morning, Shipmas goes through everything you merged the day before and turns it into a video."),
    (1, 7.78, 10.6, "It posts it in Slack, so everyone knows what's going on,"),
    (1, 10.96, 12.61, "and you can share it on X if you like."),
    (1, 16.83, 18.89, "I think it's a fun way to keep everyone updated."),
    (2, 1.44, 3.95, "Setting it up is super easy: just point your agent to the repo,"),
    (2, 4.1, 6.38, "and it comes with a setup skill, and that's it."),
    (3, 2.11, 3.95, "You can also easily customize the video."),
    (3, 4.0, 7.64, "For this challenge, I kept it close to the Vercel design system"),
    (3, 8.0, 11.28, "and used the Geist Pixel font a lot, which I really like."),
    (3, 11.9, 13.6, "So go to shipmas.dev"),
    (3, 13.6, 15.8, "and outship everyone during the holidays."),
]

# Overlays: a translucent box at the top left, each line appearing on the word it shows. (take, from, to,
# lines); a line is (source time it appears, style, text). Styles: t title, s sub, m mono, p Geist Pixel,
# eve (the text, then the eve logo), logo (the SHIPMAS lockup), count (counts up to the number in the text).
PANELS = [
    (0, 0.7, 2.6, [(0.7, "eve", "Christmas")]),
    (0, 5.3, 6.62, [(5.3, "count", "100+ PRs"), (6.4, "s", "a day")]),
    (0, 8.4, 11.28, [(8.4, "t", "Teammates"), (9.1, "t", "Users"), (10.1, "t", "Customers")]),
    (0, 12.6, 14.39, [(12.6, "t", "Everyone"), (13.0, "s", "in the loop")]),
    (1, 1.5, 2.6, [(1.5, "logo", "")]),
    (1, 2.6, 7.6, [(2.6, "t", "Every morning"), (4.9, "s", "everything merged the day before"), (6.9, "s", "→ one video")]),
    (1, 8.5, 12.61, [(8.5, "t", "Posted in Slack"), (11.8, "s", "Share it on X")]),
    (2, 2.9, 6.38, [(2.9, "s", "Point your agent at"), (3.6, "m", "github.com/JonathanBezdek/shipmas"), (5.0, "m", "/shipmas-setup"), (6.0, "s", "✓ that's it")]),
    (3, 2.9, 3.95, [(2.9, "t", "Make it yours")]),
    (3, 6.1, 7.64, [(6.1, "t", "Vercel design system")]),
    (3, 8.4, 11.28, [(8.4, "p", "Geist Pixel")]),
    (3, 12.6, 15.8, [(12.6, "t", "shipmas.dev"), (14.0, "s", "Outship everyone")]),
]
END_CARD, END_SECONDS = "10-end-card", 3.2

PAD, MIN_GAP = 0.08, 0.22  # silence kept around speech; pauses longer than MIN_GAP are cut


def speech_gaps(path):
    """Pauses of 0.22 s or more, from the loudness of the take (20 ms frames, relative threshold)."""
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", "16000", "-af", "highpass=f=90",
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16).astype(float)
    hop = 160
    n = len(x) // hop
    db = 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)
    th = max(np.percentile(db, 10) + 8, np.percentile(db, 95) - 22)
    sp = db > th
    gaps, k = [], 0
    while k < n:
        if not sp[k]:
            j = k
            while j < n and not sp[j]:
                j += 1
            if (j - k) * 0.01 >= MIN_GAP:
                gaps.append((k * 0.01, j * 0.01))
            k = j
        else:
            k += 1
    return gaps


# Segments: the kept ranges with their long pauses taken out.
segs = []  # (take, start, end)
for t, ranges in enumerate(KEEP):
    gaps = speech_gaps(files[t])
    for a, b in ranges:
        cur = a
        for g0, g1 in gaps:
            if g1 <= a or g0 >= b:
                continue
            if g0 - cur > 0.05:
                segs.append((t, cur, min(b, g0 + PAD)))
            cur = max(cur, g1 - PAD)
        if b - cur > 0.05:
            segs.append((t, cur, b))

# Source time -> output time.
starts, acc = [], 0.0
for t, a, b in segs:
    starts.append(acc)
    acc += b - a
talk = acc
total = talk + END_SECONDS


def to_out(t, s):
    best = None
    for (tt, a, b), o in zip(segs, starts):
        if tt != t:
            continue
        if a <= s <= b:
            return o + s - a
        if s < a and best is None:
            best = o  # inside a cut pause: the next kept moment
    return best if best is not None else max(o + b - a for (tt, a, b), o in zip(segs, starts) if tt == t)


# Subtitles as ASS, chunks of up to 6 words spread over the line's time by length.
def ts(x):
    return f"{int(x // 3600)}:{int(x % 3600 // 60):02d}:{x % 60:05.2f}"


events = []
for t, a, b, text in SUBS:
    oa, ob = to_out(t, a), to_out(t, b)
    words = text.split()
    n = max(1, round(len(words) / 6 + 0.49))
    size = -(-len(words) // n)
    chunks = [words[i : i + size] for i in range(0, len(words), size)]
    weights = [sum(len(w) + 1 for w in c) for c in chunks]
    pos = oa
    for c, w in zip(chunks, weights):
        d = (ob - oa) * w / sum(weights)
        events.append((pos, pos + d, " ".join(c)))
        pos += d
ass = os.path.join(HERE, "subtitles.ass")
with open(ass, "w") as f:
    f.write("""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Geist,64,&H00EDEDED,&H00EDEDED,&H00000000,&H99000000,0,0,0,0,100,100,-1,0,1,3,1,2,120,120,64,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""")
    for s, e, text in events:
        f.write(f"Dialogue: 0,{ts(s)},{ts(e)},Sub,,0,0,0,,{text}\n")


# The overlay boxes, drawn by libass in the same subtitle file.
from fontTools.ttLib import TTFont


def measurer(path):
    f = TTFont(path)
    cmap, hmtx, upm = f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm
    return lambda text, size: sum(hmtx[cmap.get(ord(c), cmap[32])][0] for c in text) * size / upm


G = measurer(os.path.join(FONT_DIR, "Geist-SemiBold.ttf"))
M = measurer(os.path.join(FONT_DIR, "GeistMono-Medium.ttf"))
P = measurer(os.path.join(FONT_DIR, "GeistPixel-Square.ttf"))
# style: (font, em size in px, colour, measure, line height, libass size factor: (winAscent + winDescent) / em)
FONTS = {"t": ("Geist", 64, "&H00EDEDED&", G, 90, 1.35),
         "count": ("Geist", 88, "&H00EDEDED&", G, 104, 1.35),
         "eve": ("Geist", 64, "&H00EDEDED&", G, 80, 1.35),
         "s": ("Geist", 40, "&H00A1A1A1&", G, 60, 1.35),
         "m": ("Geist Mono", 32, "&H00EDEDED&", M, 52, 1.482),
         "p": ("Geist Pixel Square", 80, "&H00EDEDED&", P, 96, 1.482),
         "logo": (None, 0, "", None, 100, 1)}
BX, BY, PADX, PADY = 72, 72, 44, 36
LOGO_W, LOGO_H = 496, 96
# The eve wordmark (agent/sandbox/workspace/renderer/brand/eve.svg, 169 x 53) as libass drawing commands.
EVE = [[(169, 8.47), (117.61, 8.47), (81.73, 53), (70.36, 53), (113, 0), (169, 0)],
       [(169, 44.51), (169, 52.98), (123.13, 52.98), (123.13, 44.5)],
       [(45.87, 52.98), (0, 52.98), (0, 44.5), (45.87, 44.5)],
       [(38.66, 30.55), (0, 30.55), (0, 22.08), (38.66, 22.08)],
       [(169, 30.55), (130.34, 30.55), (130.34, 22.08), (169, 22.08)],
       [(75.52, 8.47), (0, 8.47), (0, 0), (75.52, 0)]]


def drawing(polys, k, dx=0, dy=0):
    return " ".join("m " + " l ".join(f"{x * k + dx:.1f} {y * k + dy:.1f}" for x, y in p) for p in polys)


def rounded(w, h, r=22):
    return (f"m {r} 0 l {w - r} 0 b {w} 0 {w} 0 {w} {r} l {w} {h - r} b {w} {h} {w} {h} {w - r} {h} "
            f"l {r} {h} b 0 {h} 0 {h} 0 {h - r} l 0 {r} b 0 0 0 0 {r} 0")


logo_shows = []  # (out start, out end, x, y) for the SHIPMAS lockup PNG
FADE = r"{\fad(140,160)}"
with open(ass, "a") as f:
    for t, a, b, lines in PANELS:
        oa, ob = to_out(t, a), to_out(t, b)
        width, height, laid = 0, 0, []
        for at, st, text in lines:
            font, size, col, measure, lh, kf = FONTS[st]
            w = LOGO_W if st == "logo" else measure(text, size) + (169 * 0.62 * size / 64 + 26 if st == "eve" else 0)
            laid.append((at, st, text, height, w))
            width, height = max(width, w), height + lh
        bw, bh = int(width + 2 * PADX), int(height + 2 * PADY - 14)
        f.write(f"Dialogue: 1,{ts(oa)},{ts(ob)},Sub,,0,0,0,,{{\\an7\\pos({BX},{BY})\\bord0\\shad0\\1c&H000000&\\1a&H30&\\p1}}"
                f"{FADE}{rounded(bw, bh)}\n")
        for at, st, text, y0, w in laid:
            s0 = to_out(t, at)
            font, size, col, measure, lh, kf = FONTS[st]
            x, y = BX + PADX, BY + PADY + y0
            if st == "logo":
                logo_shows.append((s0, ob, x, y + 6))
                continue
            style = f"\\an7\\pos({x},{y})\\fn{font}\\fs{round(size * kf)}\\1c{col}\\bord0\\shad0\\fsp{-1 if st in 'tseveount' else 0}"
            if st == "count":
                n = int("".join(c for c in text if c.isdigit()))
                steps = 12
                for k in range(steps):
                    v = round(n * (k + 1) / steps)
                    e = s0 + 0.07 * (k + 1) if k < steps - 1 else ob
                    shown = text.replace(str(n), str(v)) if k == steps - 1 else text.replace(str(n), str(v)).replace("+", "")
                    f.write(f"Dialogue: 2,{ts(s0 + 0.07 * k)},{ts(e)},Sub,,0,0,0,,{{{style}}}{shown}\n")
                continue
            f.write(f"Dialogue: 2,{ts(s0)},{ts(ob)},Sub,,0,0,0,,{{{style}\\fad(140,160)}}{text}\n")
            if st == "eve":
                k = 0.62 * size / 64
                ex, ey = x + measure(text, size) + 26, y + size * 0.42
                f.write(f"Dialogue: 2,{ts(to_out(t, 1.3))},{ts(ob)},Sub,,0,0,0,,{{\\an7\\pos(0,0)\\bord0\\shad0\\1c&H00EDEDED&\\fad(100,160)\\p1}}"
                        f"{drawing(EVE, k, ex, ey)}\n")

# One ffmpeg graph: the takes, then the end card; graphics overlaid as cutaways; subtitles on top.
args = ["ffmpeg", "-loglevel", "error", "-y"]
for p in files:
    args += ["-i", p]
inputs = len(files)
fc, labels = [], []
for i, (t, a, b) in enumerate(segs):
    fc.append(f"[{t}:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS,transpose=2,scale=1920:1080,fps=30,"
              f"eq=gamma=1.12:saturation=1.05,format=yuv420p[v{i}]")
    fd = min(0.02, (b - a) / 4)
    fc.append(f"[{t}:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,"
              f"afade=t=in:d={fd:.3f},afade=t=out:st={b - a - fd:.3f}:d={fd:.3f}[a{i}]")
    labels.append(f"[v{i}][a{i}]")
# The end card after the last word, with silence.
args += ["-i", os.path.join(GFX, f"{END_CARD}.mp4")]
end_in = inputs
inputs += 1
fc.append(f"[{end_in}:v]trim=0:{END_SECONDS},setpts=PTS-STARTPTS,fps=30,format=yuv420p[vend]")
fc.append(f"anullsrc=r=48000:cl=stereo,atrim=0:{END_SECONDS}[aend]")
labels.append("[vend][aend]")
fc.append(f"{''.join(labels)}concat=n={len(labels)}:v=1:a=1[vcat][acat]")
fc.append(f"[vcat]ass={ass}:fontsdir={FONT_DIR}[vsub]")
last = "vsub"
args += ["-loop", "1", "-i", os.path.join(HERE, "shipmas-lockup.png")]
li = inputs
inputs += 1
for k, (s0, s1, x, y) in enumerate(logo_shows):
    fc.append(f"[{li}:v]trim=0:{s1 - s0 + 0.2:.2f},setpts=PTS-STARTPTS+{s0:.3f}/TB,format=rgba,"
              f"fade=t=in:st={s0:.3f}:d=0.14:alpha=1,fade=t=out:st={s1 - 0.16:.3f}:d=0.16:alpha=1[l{k}]")
    fc.append(f"[{last}][l{k}]overlay={x}:{y}:enable='between(t,{s0:.3f},{s1:.3f})':eof_action=pass[lo{k}]")
    last = f"lo{k}"
fc.append(f"[{last}]null[vout]")
fc.append("[acat]highpass=f=80,afftdn=nf=-30,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000[aout]")
args += ["-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
         "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", out]
print(f"{len(segs)} segments, {talk:.1f} s of talk + {END_SECONDS} s end card = {total:.1f} s")
subprocess.run(args, check=True)
print("wrote", out)
