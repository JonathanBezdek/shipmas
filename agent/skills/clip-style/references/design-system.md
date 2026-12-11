# The clip design system

Adapted from the feature-film skill's teardown of three launch films (a flow loop, a board launch and an
agent framework launch). Everything below is what they share. shipmas keeps all of it; a skin only swaps
colours.

## What every frame has in common

1. **One plain canvas, no decoration.** Solid black (`reference`) or white (`light`) edge to edge. No
   gradient, glow, texture or photograph.
2. **Geist for words, Geist Mono for identifiers.** Captions in the `reference` look are set in Geist Mono,
   as in the originals; commands, branch names, PR numbers and commit hashes are always mono.
3. **The brightest thing is the thing to look at.** Text is the ink colour and a grey; the one white or
   filled element is what the scene is about: the "Merged" chip, the typed command, the counted number.
4. **Colour means state, nothing else.** Open and merged, passing checks. Each hue keeps its meaning for the
   whole clip.
5. **The real thing is the picture.** The PR card, the terminal, the command: large enough to read, with
   real content written in full.
6. **One idea per scene, 2 to 5 seconds.** Captions and titles are at most six words.
7. **Text builds, it never flies.** Headlines grow word by word ("Uploads" → "Uploads retry now"); a new
   word fades in from a 10 px blur in 0.45 s. Numbers count up. Commands are typed with a block cursor.
8. **Something always moves, and motion explains.** Things appear (fade, ease-out), the PR goes from open
   to merged, a pipeline fills, diff lines come in, bars grow, a dot runs along a flow. Every scene drifts
   in slowly (a 4 % push-in over the scene). No bounce, parallax or spinning. Scene changes are cuts or
   0.12 s fades.
9. **Scale, then mechanism, then proof.** Open on what changed, show how, end on the merge and the repo.
10. **End on the mark.** The last 2 to 3 s are the repo name alone, with `owner/repo#number` under it in
    spaced mono.

## Layouts (1920 x 1080)

| Layout                     | Kind       | Geometry                                                                   |
| -------------------------- | ---------- | -------------------------------------------------------------------------- |
| Centred headline           | `headline` | title 80 px (120 px with `size: "big"`), optional counting sub-line 66 px  |
| Left title, right vignette | `split`    | title 92 px at x 154; the child kind scaled 0.5 into a box from x 900      |
| Full card with a caption   | `pr`       | card 1810 x 900 at (55, 30); caption mono 60 px centred at y 960           |
| Terminal                   | `terminal` | mono 44 px, 70 px lines at x 184, up to 7 lines of 60 characters           |
| Install line               | `command`  | mono 88 px at x 250, up to 40 characters                                   |
| Pipeline                   | `pipeline` | step labels mono, rows 104 px apart, a chip lands at the end of each row   |
| Feed                       | `feed`     | rows push in from the top, newest highlighted                              |
| Changed files              | `files`    | up to 6 rows, mono 46 px, +/− count up, bars grow; centred at y 480        |
| Diff                       | `diff`     | up to 10 patch lines, mono 42 px, added lines tinted, in a 1600 px frame   |
| Flow                       | `flow`     | 2 to 5 boxes in a row, wires draw in, a dot runs along and lights each box |
| End card                   | `end`      | the word 120 px, centred; the mono line 24 px with 0.3 em tracking         |

## Field reference

- `headline`: `title` (string, or `[{at, text}]` where each entry adds words), optional `subs`
  (`[{at, text, count}]`, `{a>b}` counts), optional `size: "big"`.
- `pr`: `title`, `number`, `author`, `head`, optional `base`, `checks`, `reviewer`, `commit`, `commits`,
  `mergedBy`, `mergeAt` (scene-local second when it flips to merged; default 1).
- `terminal`: `lines` of `{at, cmd}` (typed after `$`) or `{at, out}` (printed), optional `cps` (22).
- `command`: `text`, optional `typeAt`, `cps` (14), `size`.
- `pipeline`: `steps` (2 to 6 labels), `items` of `{label, chip, at, dur}`.
- `files`: `files` of `{file, additions, deletions}` (1 to 6), optional `total`, `additions`, `deletions`
  (the PR's totals), `focus` (row index to lift).
- `diff`: `file`, `lines` (2 to 10, each starting with `+`, `-` or a space, at most 60 characters),
  optional `label` (e.g. `"+42 −3"`).
- `flow`: `nodes` of `{label, sub}` (2 to 5; label up to 14 characters, sub up to 18, mono).
- `split`: `title`, `child` (a `pr`, `terminal`, `command`, `pipeline`, `files`, `diff` or `flow` without
  `at`/`dur`).
- `end`: `word` (the repo), `url` (`owner/repo#number`), optional `logo` (`shipmas`, only for clips about shipmas itself; the lockup is 120 px tall and picks its dark or light version from the skin).
- Every scene: `at`, `dur`, optional `caption` (string or `[{at, text}]`), optional `push` (default 1.04,
  1 holds still) and `pushAt` (`[x, y]`, default `[960, 470]`).

## Timing that reads

- Typing at the default speeds: a 30-character command takes 1.4 s in a terminal and 2.1 s as a `command`.
  The schema rejects a scene whose typing ends less than 0.4 s before its cut.
- A headline entry needs about 0.8 s on screen before the next one; the last one at least 1.2 s.
- `mergeAt` around 1.0 to 1.4 s lets the open card register before it flips.
