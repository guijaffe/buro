set -e
mkdir -p /tmp/buro-frames
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 8 --python-exit-code 1 -P scene.py --python-expr 'import bpy;s=bpy.context.scene;s.render.resolution_percentage=75;s.cycles.samples=3' -o /tmp/buro-frames/f -j 2 -a >/tmp/buro-animation.log 2>&1
for i in 0 1; do
ffmpeg -v error -y -framerate 12 -pattern_type glob -i '/tmp/buro-frames/f*.png' -vf "trim=start_frame=$((60*i)):end_frame=$((60*i+60)),setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=0.25,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,scale=1280:720:flags=lanczos,format=yuv420p" -t 5 -c:v libx264 -crf 16 -movflags +faststart shot-$((i+1)).mp4
done
printf 'file shot-1.mp4\nfile shot-2.mp4\n' >/tmp/buro-list.txt
printf "file '$PWD/shot-1.mp4'\nfile '$PWD/shot-2.mp4'\n" >/tmp/buro-list.txt
ffmpeg -v error -y -f concat -safe 0 -i /tmp/buro-list.txt -c copy -movflags +faststart buro.mp4
