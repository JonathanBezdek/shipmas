"""Cuts the talking-head takes into the Shipmas challenge video.

    python3 video/edit/edit.py <dir with the four .mov takes> [--out video/edit/shipmas-final.mp4]

What it does: turns the phone takes upright into 1920 x 1080, keeps only the spoken parts listed in KEEP
(pauses shortened, flubbed takes dropped), levels the sound, cuts to the graphics in video/graphics/ where
CUTS says, burns in subtitles in Geist, and ends on the end card. Times are seconds in each source take,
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

# Cutaways to a graphic: (take, source time it starts at, graphic, offset into the graphic, seconds).
CUTS = [
    (0, 0.7, "08b-shipmas-eve-terminal", 2.9, 3.0),
    (0, 4.6, "11-we-ship-a-lot", 0.3, 2.3),
    (0, 8.4, "12-who-knows-what-shipped", 0.5, 2.8),
    (1, 1.45, "10-end-card", 0.3, 1.3),
    (1, 2.75, "13-every-morning-one-clip", 0.3, 3.1),
    (1, 7.85, "14-recap-to-slack", 0.2, 3.5),
    (2, 2.5, "07-setup-skill", 0.3, 4.0),
    (3, 6.1, "16-geist-pixel", 0.0, 3.4),
    (3, 12.3, "06-shipmas-dev", 0.6, 2.2),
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
Style: Sub,Geist,60,&H00EDEDED,&H00EDEDED,&H00000000,&H99000000,0,0,0,0,100,100,-1,0,1,3,1,2,120,120,64,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""")
    for s, e, text in events:
        f.write(f"Dialogue: 0,{ts(s)},{ts(e)},Sub,,0,0,0,,{text}\n")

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
last = "vcat"
for k, (t, s, name, off, dur) in enumerate(CUTS):
    at = to_out(t, s)
    args += ["-i", os.path.join(GFX, f"{name}.mp4")]
    gi = inputs
    inputs += 1
    # Scaled to 90 % and raised, so the subtitles never sit on a graphic's own caption.
    fc.append(f"[{gi}:v]trim={off}:{off + dur},setpts=PTS-STARTPTS+{at:.3f}/TB,fps=30,scale=1728:972,"
              f"pad=1920:1080:96:22:black,format=yuv420p[g{k}]")
    fc.append(f"[{last}][g{k}]overlay=enable='between(t,{at:.3f},{at + dur:.3f})':eof_action=pass[o{k}]")
    last = f"o{k}"
fc.append(f"[{last}]ass={ass}:fontsdir={FONT_DIR}[vout]")
fc.append("[acat]highpass=f=80,afftdn=nf=-30,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000[aout]")
args += ["-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
         "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", out]
print(f"{len(segs)} segments, {talk:.1f} s of talk + {END_SECONDS} s end card = {total:.1f} s")
subprocess.run(args, check=True)
print("wrote", out)
