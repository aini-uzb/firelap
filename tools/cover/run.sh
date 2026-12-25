#!/bin/bash
# run.sh кадрировка ширина высота пробы : все части обложки по очереди, видеокарту не трогает
cd /d/GameTools/cover; R="${GAME:-/d/Games/firelap}/tools/blender/run.sh"; f=$1; w=$2; h=$3; n=$4
for p in ${5:-full matte ring comet}; do
 case $p in full) bash "$R" cover.py full $w $h $n $f;; matte) bash "$R" cover.py matte $w $h 8 $f;; ring) EM=${EMR:-9} bash "$R" fr.py ring ${RF:-34} $f $((w/2)) $((h/2)) $((n/2+8)) 0.05 7.6 3.45 1.262;; comet) EM=${EMC:-14} bash "$R" fr.py comet ${CF:-24} $f $((w/2)) $((h/2)) $((n/2+8)) ${CP:-0.16 -1.75 1.02} ${CS:-.62};; street|nofx) bash "$R" cover.py $p $w $h $n $f;; esac 2>&1 | grep -E "готов|огонь|rror" 
done
