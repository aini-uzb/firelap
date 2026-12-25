#!/bin/bash
# Blender без окна и с низким приоритетом: run.sh скрипт.py аргументы...
B=/d/GameTools/blender/blender-5.3.1-windows-x64/blender.exe
s=$(cygpath -m "$1"); shift
nice -n 10 "$B" -b --factory-startup --python-exit-code 3 -P "$s" -- "$@" 2>&1 | grep -vE 'DeprecationWarning|use_nodes = True|^(Fra:|Saved|Time|$|[0-9:.]+ +(render|cycles))|Blender quit|^Blender 5'
exit ${PIPESTATUS[0]}
