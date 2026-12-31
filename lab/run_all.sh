#!/bin/sh
# Every engine on both views, one after another.  sh lab/run_all.sh <saved plan.json>
cd "$(dirname "$0")/.."
B=lab/blender/blender-4.5.18-windows-x64/blender.exe
for v in kitchen outside; do $B -b --factory-startup -P tools/cycles_render.py -- $v --samples 1024 --seconds 600 2>&1 | grep RESULT | sed 's/^RESULT //' | tee lab/out/$v-cycles.json; done
GPU=nvidia node lab/export.js "$1" 120
node lab/bench.js --gpu nvidia --seconds 120
GPU=intel node lab/export.js "$1" 120
node lab/bench.js --gpu intel --seconds 120
echo ALL DONE
