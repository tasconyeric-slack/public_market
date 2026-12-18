#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${PYTHON:-python3.14}"
if ! command -v "$PYTHON" >/dev/null; then
  PYTHON=python3
fi
venv="$(mktemp -d)"
"$PYTHON" -m venv "$venv"
py="$venv/bin/python"
"$py" -m pip install -q pandas pyyaml jinja2 markdown beautifulsoup4
node hosted/build.mjs
"$py" scripts/refresh.py || echo "Using checked-in macro inputs and headline fallback"
PYTHONPATH="$PWD/macro/src" "$py" macro/site/build.py
"$py" build.py
"$py" scripts/today.py
test -s dist/index.html && test -s dist/lt/index.html && test -s dist/cc/zh/memo.html
