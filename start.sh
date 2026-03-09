#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Source .env if present
if [[ -f "$SCRIPT_DIR/.env" ]]; then
  set -a
  source "$SCRIPT_DIR/.env"
  set +a
elif [[ -f "$HOME/.config/greatlakesjobs/.env" ]]; then
  set -a
  source "$HOME/.config/greatlakesjobs/.env"
  set +a
fi

if command -v bun >/dev/null 2>&1 && [[ -d "$SCRIPT_DIR/node_modules" ]]; then
  exec bun run "$SCRIPT_DIR/src/index.ts" --stdio
elif command -v bun >/dev/null 2>&1; then
  exec bun run "$SCRIPT_DIR/build/server.js" --stdio
else
  exec node "$SCRIPT_DIR/build/server.js" --stdio
fi
