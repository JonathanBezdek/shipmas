# Shipmas: the challenge video and the submission

`video/shipmas.mp4`: 49 s, 1920 × 1080, 30 fps, silent. Rendered by shipmas's own film engine from
`video/script.json` (`node video/render.mjs`), so every frame is drawn the same way the clips are.

## What it says, scene by scene

| Time    | On screen                                                                                          |
| ------- | -------------------------------------------------------------------------------------------------- |
| 0–3.5   | **This is Shipmas.** My project for the eve Builder Challenge                                      |
| 3.5–7.5 | **Every merge deserves a launch.** Nobody has time to make the video                               |
| 7.5–11  | `@shipmas clip owner/repo#123`: Ask in Slack                                                       |
| 11–15   | Read → Script → Render → Check → Clip: On merge, a clip in Slack                                   |
| 15–18   | **You approve, it posts.** Plus a recap clip every morning                                         |
| 18–22   | **Go to shipmas.dev.** Give your agent the setup prompt                                            |
| 22–26.5 | `claude "set up shipmas"` → skill shipmas-setup → Vercel, GitHub, Slack ✓                          |
| 26.5–42 | The joke: `13 days until Christmas Eve` → Ctrl+W → `Shipmas` + eve logo → advent calendar, door 11 |
| 42–46   | **Ship like never before, until Christmas** + the eve logo                                         |
| 46–49.4 | The SHIPMAS logo, shipmas.dev                                                                      |

## YouTube

**Title:** Shipmas: a launch clip for every merged PR (eve Builder Challenge)

**Description:**

> It's not Christmas, it's Shipmas. Merge a pull request, get a launch clip in Slack.
>
> Tell @shipmas in Slack which PR to watch. When it merges, an eve agent reads the PR, writes a clip
> script from its title, description and diff, renders it to MP4 in a Vercel Sandbox, checks stills of
> its own render, and posts the clip in your thread. You approve, it goes to your launch channel. Every
> morning it also posts one recap clip of everything merged.
>
> No video model: every frame is drawn by a small film engine in headless Chromium, so a clip only shows
> what's in the PR. This video was rendered by the same engine.
>
> Set it up: go to https://shipmas.dev, give your agent the setup prompt. The repo comes with a setup
> skill that deploys it to Vercel and connects GitHub and Slack.
>
> Website: https://shipmas.dev
> Code: https://github.com/JonathanBezdek/shipmas
> Built with eve: https://eve.dev

## Post on X (tag @eve, mention the Builder Challenge)

> It's not Christmas. It's Shipmas.
>
> Merge a PR, get a launch clip in Slack, rendered by an @eve agent in a sandbox. No video model.
>
> Point your agent at shipmas.dev, it sets itself up. Then ship like never before, until Christmas Eve.
>
> My entry for the eve Builder Challenge 🎄 <YouTube link>

## Before you submit

- [ ] **Make the repo public.** The challenge requires it, and the video tells people to point their
      agent at it. It's private now (the renderer comes from `secani`, see MANUAL-STEPS.md).
- [ ] **Put the setup prompt on shipmas.dev.** The video says it's there; `src/app/page.tsx` has none
      yet. Suggested text: "Set up shipmas from https://github.com/JonathanBezdek/shipmas: clone it and
      follow its `shipmas-setup` skill."
- [ ] Upload `video/shipmas.mp4` to YouTube with the title and description above.
- [ ] Post on X, tagging @eve and mentioning the Builder Challenge, with the YouTube link.
- [ ] Submit at https://eve.dev/challenge by December 11: repo URL, YouTube URL, X post URL, shipmas.dev.

The video shows door 11 and "13 days until Christmas Eve" (submission day). Change `"day"` in
`video/script.json` and run `node video/render.mjs` to render it for another day (about 70 s).
