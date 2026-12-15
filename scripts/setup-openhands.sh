#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON_BIN="${1:-python3.12}"
if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  echo "Could not find $PYTHON_BIN. Install Python 3.12+ and rerun."; exit 1
fi
"$PYTHON_BIN" -m venv .venv-openhands
source .venv-openhands/bin/activate
python -m pip install --upgrade pip
pip install -r requirements-openhands.txt
echo
echo "OpenHands dependencies installed in .venv-openhands."
echo "Set OPENHANDS_PYTHON=.venv-openhands/bin/python in .env"
echo "Start the agent server with: npm run openhands:server"
