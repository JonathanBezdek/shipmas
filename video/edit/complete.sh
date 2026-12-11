#!/usr/bin/env bash
# Builds shipmas-complete.mp4 from shipmas-final.mp4 (edit.py): the talk, a fade to the title card
# "This is a little demo" (demo-card.mp4, from video/demo-card.json), the demo: the real daily recap of
# December 10 (../demo/recap-dec-10.mp4, advent intro + PRs #1 to #7, without its own end card), a fade to
# the end card (straight from ../graphics/10-end-card.mp4). Run after edit.py.
set -euo pipefail
cd "$(dirname "$0")"
# Background music: quiet under the talk, louder from the demo card on, fading out at the end.
# Pass the music file as the first argument (it is not in the repo).
MUSIC=${1:?usage: complete.sh <music file>}
BED=0.04 LOUD=0.62 RISE=0.8 FADE=2.5
END=3.2 CARD=2.4 F=0.4 X=0.3
DEMO_FILE=../demo/recap-dec-10.mp4
DEMO=$(python3 -c "print(round($(ffprobe -v error -show_entries format=duration -of csv=p=0 $DEMO_FILE) - 2.8, 3))")  # minus its end card
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 shipmas-final.mp4)
T=$(python3 -c "print(round($D - $END, 3))")                    # where the talk ends
O2=$(python3 -c "print($T + $CARD - $X)")                         # card -> demo
O3=$(python3 -c "print($T + $CARD - $X + $DEMO - $X)")            # demo -> end card
TOT=$(python3 -c "print($O3 + $END)")
ffmpeg -loglevel error -y -i shipmas-final.mp4 -i demo-card.mp4 -i "$DEMO_FILE" -i ../graphics/10-end-card.mp4 -ss 0.57 -i "$MUSIC" -filter_complex "\
[0:v]trim=0:$T,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=$F,fps=30,settb=1/30[v0];\
[1:v]setpts=PTS-STARTPTS,fps=30,format=yuv420p,settb=1/30[v1];\
[2:v]trim=0:$DEMO,setpts=PTS-STARTPTS,fps=30,format=yuv420p,settb=1/30[v2];\
[3:v]trim=0:$END,setpts=PTS-STARTPTS,fps=30,format=yuv420p,settb=1/30[v3];\
[v0][v1]xfade=transition=fade:duration=$F:offset=$T[x1];\
[x1][v2]xfade=transition=fade:duration=$X:offset=$O2[x2];\
[x2][v3]xfade=transition=fade:duration=$X:offset=$O3[v];\
[0:a]atrim=0:$T,asetpts=PTS-STARTPTS,apad,atrim=0:$TOT[voice];\
[4:a]atrim=0:$TOT,asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,\
volume='if(lt(t,$T),$BED,if(lt(t,$T+$RISE),$BED+($LOUD-$BED)*(t-$T)/$RISE,$LOUD))':eval=frame,\
afade=t=out:st=$(python3 -c "print($TOT - $FADE)"):d=$FADE[music];\
[voice][music]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89[a]" -map "[v]" -map "[a]" \
  -c:v libx264 -crf 19 -preset medium -c:a aac -b:a 192k -movflags +faststart shipmas-complete.mp4
echo "wrote shipmas-complete.mp4 ($TOT s)"
