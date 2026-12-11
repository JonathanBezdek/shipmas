---
description: Write the clip script for one merged pull request (8 to 15 s, 1920 x 1080) or the daily recap of several (up to 30 s), check its stills against the frame checklist, and fix it. Load it before every render_clip call.
---

# Clip style

A clip tells people what one pull request changed in 8 to 15 seconds of silent, 16:9 motion. It uses the
language of the launch films in `references/design-system.md`: a black (or white) canvas, Geist and Geist
Mono, the real thing large on screen, one idea per scene, words that build, numbers that count, the repo
at the end. A clip is a script, and the script is data: the engine draws every frame from it, so a still
and the video always agree.

Read `references/design-system.md` the first time you load this skill in a session.

## Workflow

1. **Read the PR** with `read_pull_request`. Find three things in what it returns:
   - the one sentence the change earns (from the title and description, in plain words),
   - the mechanism: the files, the command, the config line or the API that shows how it works,
   - the proof, if the PR has one: a number in the description, the checks that passed, the merge.
     No proof in the PR means no proof scene, never an invented one.
     Then write down, before any scene, the **one sentence a teammate needs**: what shipped, for whom, and
     where it shows up ("The daily recap posts one clip of yesterday's merges to #launches each morning").
     The clip exists to land that sentence. Weigh the diff: the part with the most changed lines or the
     most user-visible effect is the story; an optional flag, a test run or a refactor detail is not.
2. **Choose the scenes.** The arc is hook, mechanism, proof, mark. Pick four or five scenes:

   | Beat      | Length   | Kinds                                                                 |
   | --------- | -------- | --------------------------------------------------------------------- |
   | Hook      | 2 to 3 s | `headline` (words that build), or `split` with a picture on the right |
   | Mechanism | 3 to 5 s | `diff`, `files`, `flow`, `terminal`, `command`, `pipeline`, `split`   |
   | Proof     | 2 to 4 s | `pr` (the card going from open to merged)                             |
   | Mark      | 2 to 3 s | `end` (the repo name, `owner/repo#number`)                            |

   **Show, don't just say.** A clip is a picture with a few words, not words on black. At most one scene
   of a launch clip is a plain `headline` (usually the hook); every other scene has something on screen
   that moves and comes from the PR: the lines that changed (`diff`), the files and their +/− (`files`),
   how the pieces connect (`flow`), the command (`terminal`, `command`) or the PR card (`pr`). Put the
   words in the `caption`. Every scene already drifts in slowly (`push`); leave it on.

   A PR without a command to show skips the terminal; a config change can be a `diff` with the lines that
   changed. Use `split` (title left, at most five words; a smaller `pr`, `flow`, `terminal`, `command` or
   `pipeline` right) when a title and a picture belong together. A `diff` or `files` goes full screen.

3. **Write the script** (the `render_clip` input). Times are seconds from the start of the clip for each
   scene's `at`; times inside a scene (title entries, terminal lines, `mergeAt`, `typeAt`) count from the
   scene's start. Scenes follow each other without gaps or overlap. The skin is `reference` (black) unless
   the person asked for `light`.
4. **Look before rendering.** Call `render_clip` with `preview: true`. It returns one still per scene, half
   a second before its cut. Check every still against the frame checklist below. Fix the script and preview
   again until every still passes; at most three previews.
5. **Render** with the same `clipId` and without `preview`. Then `publish_clip`, give the person the URL,
   and ask for approval with `post_clip`.

## Daily recap

The morning recap shows several pull requests in one clip, with `format: "recap"` in the script: up to
30 s and 12 scenes.

- **Open** (2 to 3 s): a `headline` with the count, e.g. "Shipped yesterday" with the sub-line
  `"{0>4} pull requests merged"`. One repo, or several: say which only if it fits in six words.
- **One beat per pull request** (2 to 4 s each, at most five): a picture of that PR with the change in
  plain words as the caption: a full-screen `diff`, `files`, `flow` or `pr` card. A `split` (the change as
  the title, at most five words, with a `flow` or `pr` on the right) works too; a `diff` or `files` is too
  small to read in a split. Never a run of plain headlines: the open is the only plain `headline` in a
  recap. Order the beats by what matters most to people, not by merge time.
- **More** (optional, 2 s): if more than five merged, a `headline` such as "And 3 more fixes".
- **End card**: the repo name when every PR is in one repo, otherwise the owner (for example
  `jonathanbezdek`); `url` is left out or names the window ("Dec 9 to Dec 10").

From December 1 to 24 every clip's video, a single PR's and the recap's, opens with the Shipmas advent intro
(about 15 s: the terminal, the calendar, today's door and gift). `render_clip` adds it to the final video by
itself; don't script it, and don't count it in the 15 or 30 s. The preview stills don't show it.

Keep it moving: one idea per beat, the same rules for copy and for the frame checklist as a single clip.

## Every word comes from the PR

- Every word, name and number on screen comes from the PR's title, description, diff, checks or merge
  data. Nothing is invented: no reviewer who didn't approve, no metric that isn't in the PR, no customer.
- In a `pr` scene use the real title, number, author, head and base branch. Add `reviewer` only from
  `approvedBy`, `checks` only from `passingChecks`, `commit` only from `mergeCommit`, `commits` from
  `commits`, `mergedBy` from `mergedBy`.
- Terminal lines and commands are ones the PR adds or documents (README, package.json scripts, CLI
  flags in the diff). Output lines are the ones the PR shows; leave output out rather than guess it.
- Shorten, never embellish: "Add retries to the upload client" can become "Uploads retry now".

## Say what shipped

These are the ways a clip most often fails a viewer. Check the script against them before the preview.

- **The hook names the change and its effect**, not just a schedule or a slogan: "One clip of yesterday's
  merges" beats "One clip each morning". A viewer who sees only the first scene knows what shipped.
- **Lead with the main change.** A minor or optional part (an env var "for when…", a helper, a test)
  never gets the only mechanism scene. If the PR is mostly docs or a guide, the clip says what the guide
  now lets people do.
- **Keep the qualifier.** Shortening must not make a conditional claim absolute: an optional setting stays
  optional, "only new adoptions" stays "new", "on days with merges" isn't "every day".
- **Words and picture agree.** A caption never contradicts its visual (no "No merges, no post" over a
  merged PR card). Numbers keep their unit and what they count ("399 templates, 399 tests", not "399
  templates and tests").
- **No test results as the proof** ("verified locally", "16 PRs in 48 h") unless the number is what the
  feature delivers. A `pr` card going to merged is proof enough.
- **Leave room.** A pipeline or feed keeps clear of the caption: at most four rows when there's a caption.
  The pipeline is the kind that most often breaks: keep its step names and item labels to 10 characters
  or fewer (no paths like `slack/shipmas`), at most four steps, and no zoom. When the mechanism is a
  sequence of steps or services, a `flow` reads better (labels of up to 14 characters).
- **Real pictures.** A `diff` copies lines from the patch `read_pull_request` returned (at most 60
  characters, a few lines that show the change, not imports). A `files` scene uses the files, additions
  and deletions it returned; set `total`, `additions` and `deletions` from the PR when it shows fewer rows.
  A `flow` names only parts the PR names.
- **Recap:** every PR scene says what changed for people, not the PR's title verbatim. Show every PR you
  picked, including ones about shipmas itself.

## Copy rules

- A title or caption has at most six words, sentence case, no full stop.
- Say what happens, in plain words. No hype words (seamless, powerful, effortless, supercharge, unleash,
  blazing, next-generation, world-class), no exclamation marks, no questions, no emoji.
- One idea per scene. Cut copy before you add a scene.
- Numbers that the PR states can count up in a headline sub-line: `"{0>40} % smaller bundle"` counts to 40.

## Frame checklist

Check each still. A still that fails one line gets fixed before the video render.

- One idea on screen; the title or caption is at most six words.
- There is a picture, not only words: at most one plain `headline` scene in the clip.
- Nothing is cut off at an edge, overlaps, or wraps onto a second line by accident.
- Every typed line is finished and every number has landed (the still is taken just before the cut).
- Text is readable at phone size: nothing tiny, nothing crowded into a corner.
- Colour appears only as a state (open, merged, passing); the one thing to look at is the brightest.
- The last scene is the end card: the repo name and `owner/repo#number`, alone. `logo: "shipmas"` replaces the word only in clips about shipmas itself; never put the shipmas logo on another repo's clip.

## Fixing a clip

When the person denies the post or asks for a change, ask what to change if they didn't say, edit the
script, preview again, render with the same `clipId`, publish, and ask for approval again.
