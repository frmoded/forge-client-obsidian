#!/usr/bin/env bash
# 2026-12-30-1329-1 - run the queue watcher (scripts/cc-queue-notify.mjs) once a minute in the driver's session: it says when CC has a queue and is not working.
#   bash scripts/install-cc-queue-notify.sh [--demo | --uninstall | --print]        as scripts/install-mem-notify.sh, for com.forge.cc-queue-notify
FORGE_AGENT=cc-queue-notify exec bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/install-mem-notify.sh" "$@"
