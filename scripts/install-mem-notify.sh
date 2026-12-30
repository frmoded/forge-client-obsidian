#!/usr/bin/env bash
# 2026-12-29-1322-1 - run the memory watcher (scripts/mem-notify.mjs) once a minute in the driver's session, so its notifications show.
#   bash scripts/install-mem-notify.sh               write ~/Library/LaunchAgents/com.forge.mem-notify.plist and load it (again: replaces it)
#   bash scripts/install-mem-notify.sh --demo        send ONE demo notification, install nothing
#   bash scripts/install-mem-notify.sh --uninstall   unload it and remove the file
#   bash scripts/install-mem-notify.sh --print       show the file it would write, change nothing
# FORGE_AGENT=<name> does the same for scripts/<name>.mjs (install-cc-queue-notify.sh).
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; AGENT="${FORGE_AGENT:-mem-notify}"; LABEL="com.forge.$AGENT"; PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"; CTL="${FORGE_LAUNCHCTL:-launchctl}"; DOMAIN="gui/$(id -u)"
NODE="$(command -v node || true)"; [ -n "$NODE" ] || { echo "install-$AGENT: node was not found" >&2; exit 1; }
esc() { printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }
plist() {
  cat <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$(esc "$NODE")</string><string>$(esc "$HERE/$AGENT.mjs")</string></array>
  <key>StartInterval</key><integer>60</integer>
  <key>RunAtLoad</key><true/>
  <key>LimitLoadToSessionType</key><string>Aqua</string>
  <key>EnvironmentVariables</key><dict><key>TMPDIR</key><string>$(esc "$(getconf DARWIN_USER_TEMP_DIR)")</string></dict>
  <key>StandardOutPath</key><string>/dev/null</string>
  <key>StandardErrorPath</key><string>$(esc "$HOME")/Library/Logs/forge-$AGENT.log</string>
</dict>
</plist>
XML
}
case "${1:-}" in
  '') mkdir -p "$(dirname "$PLIST")"; "$CTL" bootout "$DOMAIN/$LABEL" 2>/dev/null || true; plist > "$PLIST"; "$CTL" bootstrap "$DOMAIN" "$PLIST"; echo "installed: $PLIST (looks once a minute)";;
  --demo) exec "$NODE" "$HERE/$AGENT.mjs" --demo;;
  --uninstall) "$CTL" bootout "$DOMAIN/$LABEL" 2>/dev/null || true; rm -f "$PLIST"; echo "removed: $PLIST";;
  --print) plist;;
  *) echo "usage: install-$AGENT.sh [--demo | --uninstall | --print]" >&2; exit 2;;
esac
