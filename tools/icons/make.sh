#!/bin/bash
# Все значки одной командой: bash make.sh [ключи] ; без ключей все. Петли: LIVE=1 bash make.sh "way car"
# Снимки остаются в $OUT, атласы собираются из всего, что там есть
cd "$(dirname "$0")"; OUT="${OUT:-$(cygpath -m "${TEMP:-/tmp}")/pk_icons}"; mkdir -p "$OUT/live"; K="${1:-all}"
if [ -n "$LIVE" ]; then
  [ "$K" = all ] && K="way mode net car shop task rf gls hd col xm tun rim low neo sl up sp ar liv plt ex cal df smk sk race elim smash stunt gates duel hunt free"
  bash ../blender/run.sh ../icons/render.py "$OUT/live" "$K" 336 ${SPP:-40} 12
else bash ../blender/run.sh ../icons/render.py "$OUT" "$K" 512 ${SPP:-64}; fi
python atlas.py "$OUT"
