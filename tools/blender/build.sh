#!/bin/bash
# build.sh "M D RO" папка-снимков виды : каждая группа машин в своём Blender, одновременно не больше трёх
cd "$(dirname "$0")"; mkdir -p out; n=0
for g in $1; do ./run.sh cars.py "$g" out ${2:+"$(cygpath -m "$2")"} $3 & n=$((n+1)); [ $((n%3)) = 0 ] && wait; done; wait
