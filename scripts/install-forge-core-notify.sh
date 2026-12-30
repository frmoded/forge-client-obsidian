#!/usr/bin/env bash
# 2026-12-30-1330-1 - run the report watcher (scripts/forge-core-notify.mjs) once a minute in the driver's session: it says when reports are waiting for forge-core.
#   bash scripts/install-forge-core-notify.sh [--demo | --uninstall | --print]        as scripts/install-mem-notify.sh, for com.forge.forge-core-notify
FORGE_AGENT=forge-core-notify exec bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/install-mem-notify.sh" "$@"
