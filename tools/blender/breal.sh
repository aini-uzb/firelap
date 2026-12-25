#!/bin/bash
# breal.sh "A W" папка_снимков виды: собрать настоящие машины, по три одновременно
cd "$(dirname "$0")"; n=0; for i in $1; do ./run.sh real.py build $i rout ${2:+"$2"} $3 > rout/$i.log 2>&1 & n=$((n+1)); [ $((n%3)) = 0 ] && wait; done; wait; for i in $1; do grep "треугольников\|предельный\|cfg\|Error\|error" rout/$i.log | cut -c1-230; done
