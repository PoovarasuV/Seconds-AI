#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f .env ]]; then echo "Missing .env. Copy .env.example to .env first."; exit 1; fi
set -a; source .env; set +a
if [[ -z "${OPENHANDS_API_KEY:-}" || "${OPENHANDS_API_KEY}" == "replace-with-a-long-random-secret" ]]; then
  echo "Set OPENHANDS_API_KEY in .env."; exit 1
fi
if [[ -z "${OPENHANDS_SECRET_KEY:-}" || "${OPENHANDS_SECRET_KEY}" == "replace-with-a-different-long-random-secret" ]]; then
  echo "Set OPENHANDS_SECRET_KEY in .env."; exit 1
fi
export OH_SESSION_API_KEYS_0="$OPENHANDS_API_KEY"
export OH_SECRET_KEY="$OPENHANDS_SECRET_KEY"
export DO_NOT_TRACK=1
PYTHON_BIN="${OPENHANDS_PYTHON:-.venv-openhands/bin/python}"
echo "Starting OpenHands Agent Server on 127.0.0.1:8000"
exec "$PYTHON_BIN" -m openhands.agent_server --host 127.0.0.1 --port 8000
