#!/bin/bash
# Только начинка (мотор, багажник, днище) по готовым кузовам: bay.sh ["A W"] -> game/assets/bay.json. Пишет, что с чем пересеклось. FAST=1 без затенения
cd "$(dirname "$0")"; export PYTHONIOENCODING=utf8; I="${1:-A G C W X L}"; n=0
for i in $I; do ./run.sh bay.py $i rout rout 2>&1 | grep -v INFO & n=$((n+1)); [ $((n%3)) = 0 ] && wait; done; wait
python pack_bay.py
