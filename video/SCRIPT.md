# Shipmas: script for the 30 s challenge video

About 30 s: 4 s to camera, 18 s demo (screen recording with voice-over), 8 s to camera. About 80 words
spoken, a relaxed pace. The graphics are in `video/graphics/` (rendered with `video/graphics.sh`).

| Time    | Picture                                                    | Spoken                                                                                                               | Graphic                                                                        |
| ------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 0–4 s   | You, to camera                                             | "This is **Shipmas**, my eve project. Every merge deserves a launch video, so an agent makes it."                    | `01-this-is-shipmas` then `02-every-merge`                                     |
| 4–8 s   | Demo: Slack                                                | "Tell it in Slack which pull request to watch."                                                                      | `03-ask-in-slack` (small, at the bottom)                                       |
| 8–15 s  | Demo: merge on GitHub, then the clip appears in the thread | "When it merges, the eve agent reads the PR, writes a script, renders the clip in a sandbox, and posts it in Slack." | `04-pipeline`                                                                  |
| 15–22 s | Demo: Approve, clip in #launches                           | "You approve, it goes to your launch channel. And every morning you get a recap."                                    | `05-approve-recap`                                                             |
| 22–26 s | You, to camera                                             | "Want it? Go to **shipmas.dev** and give your agent the setup prompt. The repo brings its own setup skill."          | `06-shipmas-dev`, then `07-setup-skill`                                        |
| 26–30 s | You, to camera, then the end card                          | "It's not Christmas. It's Shipmas. Ship like never before, until Christmas Eve."                                     | `08b-shipmas-eve-terminal` (the joke), `09-until-christmas-eve`, `10-end-card` |

## The demo (18 s), shot list

Record the screen in real time, then speed up the waits (render about 25 s, cut it down to 2).

1. **Slack** (4 s): type `@shipmas clip <owner>/<repo>#N when it merges`, shipmas answers that it's watching.
2. **GitHub** (2 s): click "Merge pull request".
3. **Slack thread** (5 s): the clip arrives and plays, with Approve / Deny under it. Let 2 to 3 s of the clip play.
4. **Approve** (3 s): click Approve.
5. **#launches** (4 s): the clip in the launch channel. Bonus: the morning recap with the advent intro.

## The graphics

Every graphic comes twice in `video/graphics/`:

- `NN-name.mp4`: the animation, 1920 × 1080 on black. Put it over the video with blend mode **Screen**
  (Premiere, DaVinci, Final Cut, CapCut: "Screen" / "Lighten") and the black disappears.
- `NN-name.png`: the finished last frame on a **transparent** background, for a simple cut-in (`08b` on black).

| File                       | Content                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| `01-this-is-shipmas`       | "This is Shipmas", My project for the eve Builder Challenge                                      |
| `02-every-merge`           | "Every merge deserves a launch"                                                                  |
| `03-ask-in-slack`          | `@shipmas clip owner/repo#123`, Ask in Slack                                                     |
| `04-pipeline`              | Read → Script → Render → Check → Clip                                                            |
| `05-approve-recap`         | "You approve, it posts", Plus a recap clip every morning                                         |
| `06-shipmas-dev`           | "Go to shipmas.dev", Give your agent the setup prompt                                            |
| `07-setup-skill`           | Terminal: the setup skill connects Vercel, GitHub, Slack                                         |
| `08b-shipmas-eve-terminal` | The joke, short (6 s; the PNG is on black): "13 days until Christmas Eve" → "Shipmas" + eve logo |
| `08-shipmas-eve-joke`      | The joke, long (16 s) with the advent calendar, if there's room                                  |
| `09-until-christmas-eve`   | "Ship like never before, until Christmas" + the eve logo                                         |
| `10-end-card`              | The SHIPMAS logo, shipmas.dev                                                                    |

Texts live in `video/script.json`; after a change, run `video/graphics.sh` (about 3 minutes).

## 15-second version (for X / Shorts)

"This is Shipmas: merge a pull request, an eve agent makes the launch clip, right in Slack. Go to
shipmas.dev and give your agent the setup prompt. It's not Christmas. It's Shipmas. Ship until Christmas Eve."
