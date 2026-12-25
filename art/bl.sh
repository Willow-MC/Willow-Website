#!/bin/bash
# usage: bl.sh <jobname> <script> [args...]  -- runs Blender via its Store alias; stops as soon as it finishes OR dies
J=$1; S=$2; shift 2
ROOT="$(cygpath -w "$(cd "$(dirname "$0")" && pwd)")"
rm -f "draft/$J.log" "draft/$J.done" "draft/$J.pid"
"$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe" -b --factory-startup -P "$ROOT\\src\\run.py" -- "$J" "$ROOT" "$S" "$@"
for i in $(seq 1 ${LIMIT:-110}); do
  [ -f "draft/$J.done" ] && break
  if [ -f "draft/$J.pid" ] && ! tasklist //FI "PID eq $(cat draft/$J.pid)" //NH 2>/dev/null | grep -qi blender; then [ -f "draft/$J.done" ] || echo "[$J] BLENDER DIED"; break; fi
  sleep 1; done
[ -f "draft/$J.done" ] || echo "[$J] not finished"
cat "draft/$J.log"
