#!/bin/bash
# Эмблемы способностей: снять в Blender и положить в игру. Из корня проекта:
#   bash tools/emblems/run.sh            все 16 (24 кадра и крупный), потом ленты
#   bash tools/emblems/run.sh 4 12       только названные, остальные берутся из прошлых съёмок
#   bash tools/emblems/run.sh quick 4    четыре пробных кадра и лист, игру не трогает
# Папка съёмок: EMB=... (по умолчанию во временной). CPU=1 считать процессором
cd "$(dirname "$0")/../.."; O=$(cygpath -m "${EMB:-$TEMP/pk_emblems}"); mkdir -p "$O"
if [ "$1" = quick ]; then shift; for k in "$@"; do bash tools/blender/run.sh tools/emblems/render.py $k quick "$O" || exit 1; done; python tools/emblems/post.py sheet "$O" quick "$O/sheet.jpg" "$@"; echo "$O/sheet.jpg"; exit; fi
for k in ${@:-0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15}; do for m in full big; do bash tools/blender/run.sh tools/emblems/render.py $k $m "$O" || exit 1; done; done
python tools/emblems/post.py pack "$O"
