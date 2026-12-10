#!/usr/bin/env bash
# Renders each scene of script.json as its own graphic for editing over a talking-head video:
#   graphics/NN-name.mp4  the animation on black (blend mode "Screen" or "Lighten" drops the black)
#   graphics/NN-name.png  its last frame with a transparent background (not for the advent scene)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p graphics
names=(01-this-is-shipmas 02-every-merge 03-ask-in-slack 04-pipeline 05-approve-recap 06-shipmas-dev 07-setup-skill 08-shipmas-eve-joke 09-until-christmas-eve 10-end-card)
# Seconds before each scene's end for the PNG, when everything has landed.
for i in "${!names[@]}"; do
  n=${names[$i]}
  node render.mjs --scene "$i" --out "graphics/$n.mp4" | tail -1
done
# The PNG times are in the full timeline (see SCRIPT.md); the advent scene has no PNG.
pngs=(3.2 7.2 10.7 14.7 17.7 21.7 26.2 - 45.9 49.2)
for i in "${!names[@]}"; do
  t=${pngs[$i]}; n=${names[$i]}
  [ "$t" = - ] && continue
  node render.mjs --alpha --stills "$t" --out "graphics/$n.mp4" >/dev/null
  mv "graphics/$n-$(printf %.2f "$t").png" "graphics/$n.png"
done
ls -la graphics
# The joke, short: the terminal part of the advent scene only, up to "Shipmas <eve>" (on black).
ffmpeg -loglevel error -y -i graphics/08-shipmas-eve-joke.mp4 -t 5.9 -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart graphics/08b-shipmas-eve-terminal.mp4
ffmpeg -loglevel error -y -ss 5.6 -i graphics/08-shipmas-eve-joke.mp4 -frames:v 1 -update 1 graphics/08b-shipmas-eve-terminal.png
