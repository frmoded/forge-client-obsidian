#!/usr/bin/env bash
# 2026-12-30-1330-1 - run the report watcher (scripts/forge-core-notify.mjs) once a minute in the driver's session: it says when reports are waiting for forge-core, and (1331-1) shows the status line every 20 minutes.
#   bash scripts/install-forge-core-notify.sh [--demo | --uninstall | --print]        as scripts/install-mem-notify.sh, for com.forge.forge-core-notify
#   bash scripts/install-forge-core-notify.sh --demo-status                           send ONE demo of the status line, install nothing
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; OFF="~/projects/forge-moda-bootstrap/loop/status-line.off"
if [ "${1:-}" = --demo-status ]; then exec node "$HERE/forge-core-notify.mjs" --demo-status; fi
FORGE_AGENT=forge-core-notify bash "$HERE/install-mem-notify.sh" "$@"
if [ $# = 0 ]; then
  echo "status line: every 20 minutes, 07:00 to 23:00. Another interval: STATUS_EVERY in $HERE/forge-core-notify.mjs (no new install)"
  echo "only the status line off: touch $OFF"
  echo "on again: rm $OFF"
fi
