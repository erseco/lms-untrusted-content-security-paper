#!/bin/bash
# The simulated network benchmark, one browser at a time. Usage: network.sh OUT.jsonl [smoke]
set -eu
cd "$(dirname "$0")/.."; O=$1
n() { docker run --rm --init --label elpx-reader-bench --shm-size=2g --cpus 2 --memory 3g --memory-swap 3g --network none -v elpx-reader-fixtures:/fixtures:ro \
  -v "$PWD/work/apps:/apps:ro" -v "$PWD/remote:/remote:ro" elpx-reader-bench node /remote/net.mjs "$@" >> "$O"; }
ALL=full,naive,range,server
if [ "${2:-}" = smoke ]; then n minimal,video10 fast "$ALL" 1; exit; fi
SMALL=minimal,course57,images1000 LARGE=video50,video200,four50,later200,video200-deflate
n $SMALL local,fast,normal,previous,constrained,latency "$ALL" 5
n $LARGE local,fast,normal,previous full,range,server 5
# One of these downloads takes minutes and the simulated link is constant: fewer courses and pairs.
n video50,video200,later200 constrained,latency full,range,server 2
n course57 previous "$ALL" 5 traverse
# The rule: parts only from 20 MiB (THRESHOLD in net.mjs).
n minimal,course57,video10,video50,four50,later200 normal full,adaptive 5
