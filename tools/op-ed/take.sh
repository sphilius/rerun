#!/bin/bash
# take.sh op|ed <out dir> [shot ...]: films every shot of the list against the built game on $BASE (default :4190),
# three at a time, in the look $LOOK (default celpaint), $W x $H (default 1280x720). op: STEP=32, ed: STEP=16.
set -u
KIND=$1; OUT=$2; shift 2
cd "$(dirname "$0")/../.."
LIST=tools/op-ed/$KIND.txt
STEP=$([ "$KIND" = op ] && echo 32 || echo 16)
mkdir -p "$OUT"
if [ $# -gt 0 ]; then grep -E "^($(echo "$@" | tr ' ' '|')) " $LIST; else cat $LIST; fi |
  xargs -P ${JOBS:-3} -L 1 bash -c 'rm -rf "'"$OUT"'/$0"; STEP='"$STEP"' timeout 1800 node scripts/film-capture.mjs '"${BASE:-http://localhost:4190/}"' "$0&look='"${LOOK:-celpaint}"'" "$1" "'"$OUT"'/$0" '"${W:-1280} ${H:-720}"' > "'"$OUT"'/$0.log" 2>&1; echo "done $0 $(ls "'"$OUT"'/$0" | wc -l)"'
echo ALL-DONE
