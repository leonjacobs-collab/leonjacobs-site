#!/bin/bash
# Install packages a git pull asked for but this computer doesn't have yet.
# Usage: scripts/install-missing.sh [folder ...]   (default: the site itself)
# Never stops the caller: without a connection, whatever is installed still runs.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -eq 0 ] && set -- .

for FOLDER in "$@"; do
  cd "$ROOT/$FOLDER" || continue
  npm ls --depth=0 >/dev/null 2>&1 && continue
  echo "Installing missing packages ($FOLDER). This can take a minute..."
  # The system's own certificates, which office networks rely on
  node --use-system-ca -e "" 2>/dev/null && export NODE_OPTIONS="--use-system-ca"
  # --no-save keeps package-lock.json as it is, so Publish has nothing extra to send
  npm install --no-save --no-fund --no-audit --loglevel=error ||
    echo "Couldn't install the packages for $FOLDER. Check your connection and start again."
done
exit 0
