#!/usr/bin/env bash
# Runs one CI step and, if it fails, repeats the end of its output as a GitHub
# annotation, so the reason shows on the PR's checks without opening the log.
set -o pipefail
title="$1"; shift
out="$(mktemp)"
"$@" 2>&1 | tee "$out"
code=${PIPESTATUS[0]}
if [ "$code" -ne 0 ]; then
  msg="$( (grep -A2 -E '^\s*FAIL' "$out" | head -c 1200; echo '...'; tail -c 600 "$out") | sed 's/%/%25/g' | sed ':a;N;$!ba;s/\n/%0A/g')"
  echo "::error title=${title} failed::${msg}"
fi
exit "$code"
