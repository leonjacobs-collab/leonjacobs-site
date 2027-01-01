#!/bin/bash
# Launch the CMS (server + client) and the site it previews
# Usage: ./editor.sh
# Stop:  Ctrl+C (stops all three)

# In a function so bash has read it all before the pull can replace this file
main() {
DIR="$(cd "$(dirname "$0")" && pwd)"

trap 'kill 0' EXIT

# A CMS left running in the background keeps serving old code, so stop it first
for PORT in 4445 4444; do
  OLD="$(lsof -ti "tcp:$PORT" -sTCP:LISTEN 2>/dev/null)"
  if [ -n "$OLD" ]; then
    echo "Stopping an older CMS on port $PORT..."
    kill $OLD 2>/dev/null
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      lsof -ti "tcp:$PORT" -sTCP:LISTEN >/dev/null 2>&1 || break
      sleep 0.3
    done
  fi
done

# Bring in posts made from the phone. Never blocks: offline or with clashing
# local changes, the CMS simply starts with what's here.
echo "Checking for new posts..."
GIT_TERMINAL_PROMPT=0 git -C "$DIR" pull --ff-only --quiet 2>/dev/null || echo "  Couldn't update from GitHub; carrying on with what's on this Mac."

"$DIR/scripts/install-missing.sh" editor editor/client

echo "Starting editor server (port 4445)..."
# --watch restarts the server when its code changes, e.g. after a git pull
# --use-system-ca trusts the Mac's own certificates, which office networks rely on
CA_FLAG=""
node --use-system-ca -e "" 2>/dev/null && CA_FLAG="--use-system-ca"
# No --watch: publishing can pull in new CMS code, and a restart halfway would stop it from sending
(cd "$DIR/editor/server" && node $CA_FLAG index.js) &

echo "Starting editor client (port 4444)..."
(cd "$DIR/editor/client" && npx vite) &

# Preview needs the site. Leave it alone if it's already running, or if leon-up is starting it
STARTED_WITH_SITE=""
P=$PPID
while [ -n "$P" ] && [ "$P" -gt 1 ]; do
  case "$(ps -o command= -p "$P" 2>/dev/null)" in *concurrently*|*/.bin/conc\ *) STARTED_WITH_SITE=1; break ;; esac
  P="$(ps -o ppid= -p "$P" 2>/dev/null | tr -d ' ')"
done
if [ -z "$STARTED_WITH_SITE" ] && ! (exec 3<>/dev/tcp/127.0.0.1/3000) 2>/dev/null; then
  echo "Starting the site (port 3000)..."
  (cd "$DIR" && npm run dev) &
fi

echo ""
echo "  Editor: http://localhost:4444"
echo "  Site:   http://localhost:3000"
echo ""

wait
}

main; exit
