#!/bin/sh
# Subtitle Translator: run ./start.sh (or sh start.sh) to start. It asks whether to open the browser page or stay in the terminal.
# Anything the tool takes can be passed on, e.g.  ./start.sh ui   or   ./start.sh movie.srt --to he
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install version 20.3 or newer from https://nodejs.org and run ./start.sh again."
  exit 1
fi

exec node "$(dirname "$0")/bin/srt-translate.js" "$@"
