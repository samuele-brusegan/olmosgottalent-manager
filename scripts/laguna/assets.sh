set -e
for i in "ALBA:01:Il primo riflesso" "MAREA:02:Acqua in movimento" "TRAMONTO:03:Grazie per essere qui"; do
 IFS=: read -r name n line <<< "$i"
 convert -size 1280x720 gradient:'#07192f-#106b80' -fill '#ffbb72' -draw "circle 960,310 960,$((230-10#$n*25))" -fill '#0c3851' -draw 'path "M0,420 Q370,355 690,420 T1280,405 V720 H0 Z"' -fill '#082238' -draw 'path "M0,480 Q320,575 710,485 T1280,490 V720 H0 Z"' -fill '#85e9e3' -font DejaVu-Sans -pointsize 26 -annotate +85+105 "L A G U N A     /     $n" -fill white -font DejaVu-Sans-Bold -pointsize 86 -annotate +80+310 "$name" -font DejaVu-Sans -pointsize 32 -annotate +85+620 "$line" "$name.jpg"
done
ffmpeg -loglevel error -y -i MAREA.jpg -vf "zoompan=z='1+0.00055*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=288:s=1280x720:fps=24,fade=in:d=0.6,fade=out:st=11:d=1" -threads 3 -c:v libx264 -pix_fmt yuv420p -movflags +faststart Marea.mp4
ffmpeg -loglevel error -y -f lavfi -i "aevalsrc=0.12*sin(2*PI*146.832*t)+0.08*sin(2*PI*220*t)+0.06*sin(2*PI*293.665*t)+0.045*sin(2*PI*(370+0.3*sin(2*t))*t):s=44100:d=12" -af "tremolo=f=0.5:d=0.7,afade=in:d=1,afade=out:st=9:d=3" -b:a 160k Laguna.mp3
ls -lh
