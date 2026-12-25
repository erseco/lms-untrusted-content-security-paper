#!/bin/bash
# bench.sh OUT.jsonl MEMORY CPUS PAIRS "variants" "course[+scenario] ..." [browser]
# One container at a time. The order of the variants alternates in each round. Failed runs are kept.
set -eu
OUT=$1 MEM=$2 CPUS=$3 PAIRS=$4 VARS=($5) COURSES=$6 BR=${7:-chromium}
D=$(cd "$(dirname "$0")/.." && pwd)
for c in $COURSES; do
  f=${c%%+*}; s=basic; [ "$c" = "$f" ] || s=${c#*+}
  for i in $(seq 1 "$PAIRS"); do
    ORDER=("${VARS[@]}"); [ $((i % 2)) = 1 ] || { ORDER=(); for ((k=${#VARS[@]}-1;k>=0;k--)); do ORDER+=("${VARS[k]}"); done; }
    for v in "${ORDER[@]}"; do
      R=$(docker run --rm --init --label elpx-reader-bench --shm-size=2g --cpus "$CPUS" --memory "$MEM" --memory-swap "$MEM" --network none \
        -v "${VOLUME:-elpx-reader-fixtures}:/fixtures:ro" -v "$D/work/apps:/apps:ro" -v "$D/scripts:/bench:ro" \
        elpx-reader-bench node /bench/run.mjs "/apps/$v" "/fixtures/$f.elpx" "$BR" "$s" 2>/dev/null | tail -1) || true
      [ -n "$R" ] || R="{\"app\":\"$v\",\"fixture\":\"$f\",\"browser\":\"$BR\",\"scenario\":\"$s\",\"ok\":false,\"error\":\"container killed\"}"
      echo "{\"mem\":\"$MEM\",\"cpus\":$CPUS,\"round\":$i,\"at\":\"$(date -u +%FT%TZ)\",${R#\{}" >> "$OUT"
    done
  done
done
