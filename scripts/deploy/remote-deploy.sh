#!/usr/bin/env bash
# Runs ON THE VPS, called by .github/workflows/deploy.yml.
# Builds one release folder, then swaps the live app to it.
#
# Layout on the VPS:
#   /srv/amous/shared/.env        production secrets (created by hand, never in git)
#   /srv/amous/releases/<sha>/    one folder per deployed commit
#   /srv/amous/current            symlink to the live release
#
# The site keeps serving the previous release during install, migration and build.
# The only downtime is the few seconds pm2 takes to restart.
set -euo pipefail

RELEASE_DIR="${1:?usage: remote-deploy.sh <release-dir>}"
APP_DIR=/srv/amous
APP_NAME=amous
PORT=3000
KEEP_RELEASES=3

log() { printf '\n==> %s\n' "$*"; }

if [ ! -f "$APP_DIR/shared/.env" ]; then
  echo "Missing $APP_DIR/shared/.env. Create it before deploying." >&2
  exit 1
fi

PREVIOUS_RELEASE="$(readlink -f "$APP_DIR/current" 2>/dev/null || true)"

cd "$RELEASE_DIR"
ln -sfn "$APP_DIR/shared/.env" .env

log "Installing dependencies"
npm ci --no-audit --no-fund

# Gives the build room on a 4 GB VPS (swap covers the rest).
export NODE_OPTIONS=--max-old-space-size=3072

log "Running database migrations"
# No stdin and a time limit: if Payload ever asks an interactive question
# (e.g. it finds a "dev" push marker in payload_migrations), fail clearly
# instead of hanging until the workflow times out.
if ! timeout 300 npm run migrate </dev/null; then
  echo "Migrations failed or timed out (5 min). Check payload_migrations for a 'dev' row." >&2
  exit 1
fi

log "Building"
npm run build

start_release() {
  pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
  # Must be "localhost", not "127.0.0.1": Next normalizes 127.0.0.1 to
  # localhost inside src/proxy.ts, so with -H 127.0.0.1 the "/" -> "/fr"
  # rewrite looks like a different origin and Next proxies it to itself
  # (500 behind Caddy, or a 308 loop). Port 3000 stays closed by ufw.
  pm2 start npm --name "$APP_NAME" --cwd "$1" -- run start -- -H localhost -p "$PORT"
}

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null "http://127.0.0.1:$PORT/"; then return 0; fi
    sleep 2
  done
  return 1
}

log "Switching to $RELEASE_DIR"
ln -sfn "$RELEASE_DIR" "$APP_DIR/current"
start_release "$RELEASE_DIR"

if ! healthy; then
  echo "New release did not answer on port $PORT. Last logs:" >&2
  pm2 logs "$APP_NAME" --lines 80 --nostream >&2 || true
  if [ -n "$PREVIOUS_RELEASE" ] && [ -d "$PREVIOUS_RELEASE" ] && [ "$PREVIOUS_RELEASE" != "$RELEASE_DIR" ]; then
    log "Rolling back to $PREVIOUS_RELEASE"
    ln -sfn "$PREVIOUS_RELEASE" "$APP_DIR/current"
    start_release "$PREVIOUS_RELEASE"
    pm2 save
  fi
  exit 1
fi

pm2 save

log "Removing old releases (keeping $KEEP_RELEASES)"
ls -1dt "$APP_DIR"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) | xargs -r rm -rf

log "Deployed $(basename "$RELEASE_DIR")"
