#!/bin/sh
# Subtitle Translator for macOS: double-click in Finder to start in a Terminal window.
# It asks whether to open the browser page or stay in the terminal.
cd "$(dirname "$0")" || exit 1

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install version 20.3 or newer from https://nodejs.org and double-click start.command again."
  read -r _
  exit 1
fi

node bin/srt-translate.js "$@"
echo
echo "Press Enter to close this window."
read -r _
