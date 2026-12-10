# Shipmas: script for the challenge video

About 45 s, about 120 words spoken at a relaxed pace. You to camera, with a short demo in the middle.
The graphics are in `video/graphics/` (`NN-name.mp4` on black for blend mode Screen, `NN-name.png`
transparent). Cut to the 30 s version at the bottom if it runs long.

| Time    | Picture                                     | Spoken                                                                                                                                                                     | Graphic                                          |
| ------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 0–6 s   | You                                         | "These days we ship a lot. Sometimes a hundred pull requests a day, or more."                                                                                              | `11-we-ship-a-lot`                               |
| 6–12 s  | You                                         | "And it's hard to keep your teammates, or even your customers and users, in the loop on what you shipped."                                                                 | `12-who-knows-what-shipped`                      |
| 12–15 s | You                                         | "So I built a little project for that. It's called **Shipmas**, at **shipmas.dev**."                                                                                       | `01-this-is-shipmas` or `10-end-card`            |
| 15–27 s | **Demo**: the recap clip in Slack, playing  | "Every morning it goes through the pull requests you merged the day before and turns them into one short video. It posts it in Slack, and if you want, you share it on X." | `13-every-morning-one-clip`, `14-recap-to-slack` |
| 27–32 s | You                                         | "Setup is easy: point your agent at the repo. It comes with a setup skill, and that's it."                                                                                 | `06-shipmas-dev`, `07-setup-skill`               |
| 32–37 s | You                                         | "Next, I'd add sound with ElevenLabs, and post straight to the X API."                                                                                                     | `15-next-sound-and-x`                            |
| 37–42 s | Demo: a frame of the clip, the SHIPMAS logo | "The look follows the Vercel style I really like: Geist, and the Geist Pixel font."                                                                                        | `16-geist-pixel`                                 |
| 42–46 s | You, then the end card                      | "It's not Christmas. It's Shipmas. Check out the repo and try it yourself."                                                                                                | `08b-shipmas-eve-terminal`, `17-end-card-repo`   |

## The demo, shot list

1. **The recap in #launches** (8 s): the morning message with the clip. Let it play: in December it
   opens with the advent intro (terminal → eve → calendar), which explains the name on its own.
2. **The list of PRs** under the clip (2 s), scrolled once.
3. Optional, **a single PR clip** (`@shipmas clip owner/repo#N`, Approve) if there's room.

## 30 s version

"These days we ship a lot, sometimes a hundred PRs a day, and it's hard to keep people in the loop.
So I built **Shipmas**. Every morning it turns yesterday's merged PRs into one short video in Slack,
ready to share on X. Point your agent at the repo, it comes with a setup skill. It's not Christmas.
It's Shipmas. Try it at **shipmas.dev**."

## All graphics

| File                        | Content                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------- |
| `01-this-is-shipmas`        | "This is Shipmas", My project for the eve Builder Challenge                        |
| `02-every-merge`            | "Every merge deserves a launch"                                                    |
| `03-ask-in-slack`           | `@shipmas clip owner/repo#123`, Ask in Slack                                       |
| `04-pipeline`               | Read → Script → Render → Check → Clip                                              |
| `05-approve-recap`          | "You approve, it posts", Plus a recap clip every morning                           |
| `06-shipmas-dev`            | "Go to shipmas.dev", Give your agent the setup prompt                              |
| `07-setup-skill`            | Terminal: the setup skill connects Vercel, GitHub, Slack                           |
| `08b-shipmas-eve-terminal`  | The joke, 6 s: "13 days until Christmas Eve" → "Shipmas" + eve logo (PNG on black) |
| `08-shipmas-eve-joke`       | The joke, 16 s, with the advent calendar                                           |
| `09-until-christmas-eve`    | "Ship like never before, until Christmas" + eve logo                               |
| `10-end-card`               | The SHIPMAS logo, shipmas.dev                                                      |
| `11-we-ship-a-lot`          | "We ship a lot", 100 PRs a day (counts up)                                         |
| `12-who-knows-what-shipped` | "Who knows what shipped", Teammates, customers, users                              |
| `13-every-morning-one-clip` | "Every morning, one clip", Of everything merged yesterday                          |
| `14-recap-to-slack`         | Yesterday → Merged → Script → Render → Slack, Then share it on X                   |
| `15-next-sound-and-x`       | "Next: sound and X", ElevenLabs voice-over, the X API                              |
| `16-geist-pixel`            | "Geist, Geist Mono, Geist Pixel", Every frame drawn in Chromium                    |
| `17-end-card-repo`          | The SHIPMAS logo, github.com/JonathanBezdek/shipmas                                |

01–10 come from `video/script.json` (`video/graphics.sh`), 11–17 from `video/extra.json`:
`node video/render.mjs video/extra.json --scene N --out video/graphics/<name>.mp4`.
