#!/bin/bash
# The whole benchmark, one container at a time. Usage: benchmark.sh OUT.jsonl [smoke]
set -eu
cd "$(dirname "$0")/.."; O=$1 V="viewer-before viewer-after" M="moodle-before moodle-after"
b() { scripts/bench.sh "$O" "$@"; }
if [ "${2:-}" = smoke ]; then
  b 2g 2 1 "$V" "minimal course57 video10"; b 2g 2 1 "$M" video10
  for x in firefox webkit; do b 2g 2 1 viewer-after video10 $x; done; exit
fi
b 2g 2 10 "$V" "video200 course57 video50 minimal"
b 512m 2 5 "$V" "video200 video50 course57"
b 1g 2 5 "$V" "video200"
b 2g 2 5 "$M" "video200 video50 course57"
b 2g 2 5 "$V" "video10 video100 four50 unused200 video200-deflate audio100 pdf50 images1000 images4000 gallery1000 scorm"
b 2g 2 5 "$V" "video200+url video50+tabs video50+detached video50+replace"
for x in firefox webkit; do b 2g 2 5 "$V" "video50 course57 audio100 images1000" $x; done
