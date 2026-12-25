#!/bin/bash
# Полная сборка настоящих машин: all_real.sh ["A W"]  -> кузова, обвес, начинка, проверка посадки, cars.json и bay.json
cd "$(dirname "$0")"; export PYTHONIOENCODING=utf8; I="${1:-A G C W X L}"
bash breal.sh "$I"
n=0; for i in $I; do ./run.sh kit_real.py $i rout 2>&1 | grep -v INFO & n=$((n+1)); [ $((n%3)) = 0 ] && wait; done; wait
for i in $I; do python fit_check.py $i & done; wait
bash bay.sh "$I"
python pack_real.py
