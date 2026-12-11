"""Cuts the talking-head takes into the Shipmas challenge video.

    python3 video/edit/edit.py <dir with the four .mov takes> [--out video/edit/shipmas-final.mp4]

What it does: turns the phone takes upright into 1920 x 1080, keeps only the spoken parts listed in KEEP
(pauses shortened, flubbed takes dropped), levels the sound, cuts to the graphics in video/graphics/ where
PANELS says (word-timed icons over the picture), burns in subtitles in Geist, and ends on the end card. Times are seconds in each source take,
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
    [(2.04, 11.28), (11.86, 16.05)],  # drops the first "So you can easily customize"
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
    (3, 13.6, 16.05, "and outship everyone during the holidays."),
]

# Icons over the picture: a translucent box at the top left, each icon appearing on the word it stands
# for (the subtitles already carry the words). (take, from, to, [(source time, icon)]); icons are
# video/edit/icons/<name>.png, 96 px high.
PANELS = [
    (0, 0.7, 2.6, [(0.7, "tree"), (1.3, "eve")]),  # "Christmas Eve"
    (0, 3.45, 4.45, [(3.5, "rocket")]),  # "ship a lot"
    (0, 5.3, 6.62, [(5.3, "pr"), (5.6, "pr"), (5.9, "pr")]),  # "hundreds of PRs"
    (0, 8.4, 11.28, [(8.4, "users"), (9.1, "smartphone"), (10.1, "store")]),  # teammates, users, customers
    (0, 12.9, 14.39, [(13.0, "loop")]),  # "in the loop"
    (1, 1.5, 2.5, [(1.5, "gift")]),  # "Shipmas"
    (1, 2.6, 7.6, [(2.6, "sunrise"), (4.9, "merge"), (7.0, "clapper")]),  # morning, merged, video
    (1, 8.5, 12.61, [(8.6, "slack"), (11.9, "x")]),  # Slack, X
    (2, 3.1, 6.38, [(3.2, "bot"), (3.7, "github"), (5.2, "wrench"), (5.8, "check")]),  # agent, repo, skill, that's it
    (3, 2.9, 3.95, [(3.0, "palette")]),  # customize
    (3, 6.1, 7.64, [(6.2, "pen")]),  # design system
    (3, 8.4, 11.28, [(8.5, "aa")]),  # Geist Pixel font
    (3, 12.6, 16.05, [(12.7, "globe"), (14.0, "rocket")]),  # shipmas.dev, outship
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


# The boxes, drawn by libass in the same subtitle file; the icons go on top as PNG overlays.
from PIL import Image

BX, BY, PAD, GAP, ICON_H = 120, 270, 40, 36, 160  # left, above the middle
icon_shows = []  # (icon, out start, out end, x, y)


def rounded(w, h, r=36):
    return (f"m {r} 0 l {w - r} 0 b {w} 0 {w} 0 {w} {r} l {w} {h - r} b {w} {h} {w} {h} {w - r} {h} "
            f"l {r} {h} b 0 {h} 0 {h} 0 {h - r} l 0 {r} b 0 0 0 0 {r} 0")


with open(ass, "a") as f:
    for t, a, b, icons in PANELS:
        oa, ob = to_out(t, a), to_out(t, b)
        widths = [Image.open(os.path.join(HERE, "icons", f"{n}.png")).size[0] for _, n in icons]
        bh = ICON_H + 2 * PAD
        # The card grows by one slot as each icon arrives; it fades in with the first and out with the last.
        starts_at = [max(oa, to_out(t, at)) for at, _ in icons]
        starts_at[0] = oa
        for i in range(len(icons)):
            s0, s1 = starts_at[i], starts_at[i + 1] if i + 1 < len(icons) else ob
            if s1 <= s0:
                continue
            bw = sum(widths[: i + 1]) + GAP * i + 2 * PAD
            fade = f"\\fad({140 if i == 0 else 0},{160 if i == len(icons) - 1 else 0})"
            f.write(f"Dialogue: 1,{ts(s0)},{ts(s1)},Sub,,0,0,0,,{{\\an7\\pos({BX},{BY})\\bord2\\shad0\\1c&H101010&"
                    f"\\1a&H70&\\3c&HFFFFFF&\\3a&HC8&{fade}\\p1}}{rounded(bw, bh)}\n")  # translucent, faint edge
        x = BX + PAD
        for (at, n), w in zip(icons, widths):
            icon_shows.append((n, to_out(t, at), ob, x, BY + PAD))
            x += w + GAP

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
    fo = 0.2 if i == len(segs) - 1 else fd  # the last word fades out instead of stopping hard
    fc.append(f"[{t}:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,"
              f"afade=t=in:d={fd:.3f},afade=t=out:st={b - a - fo:.3f}:d={fo:.3f}[a{i}]")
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
icon_in = {}
for n in sorted({n for n, *_ in icon_shows}):
    args += ["-loop", "1", "-i", os.path.join(HERE, "icons", f"{n}.png")]
    icon_in[n] = inputs
    inputs += 1
uses = {n: [k for k, s in enumerate(icon_shows) if s[0] == n] for n in icon_in}
for n, ks in uses.items():
    fc.append(f"[{icon_in[n]}:v]format=rgba,split={len(ks)}" + "".join(f"[ic{k}]" for k in ks))
for k, (n, s0, s1, x, y) in enumerate(icon_shows):
    # The icon fades in on its word and out with the box.
    fc.append(f"[ic{k}]trim=0:{s1 - s0 + 0.3:.2f},setpts=PTS-STARTPTS+{s0:.3f}/TB,"
              f"fade=t=in:st={s0:.3f}:d=0.12:alpha=1,fade=t=out:st={s1 - 0.16:.3f}:d=0.16:alpha=1[ip{k}]")
    fc.append(f"[{last}][ip{k}]overlay={x}:{y}:enable='between(t,{s0:.3f},{s1:.3f})':eof_action=pass[io{k}]")
    last = f"io{k}"
fc.append(f"[{last}]null[vout]")
fc.append("[acat]highpass=f=80,afftdn=nf=-30,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000[aout]")
args += ["-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
         "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", out]
print(f"{len(segs)} segments, {talk:.1f} s of talk + {END_SECONDS} s end card = {total:.1f} s")
subprocess.run(args, check=True)
print("wrote", out)
