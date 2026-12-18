#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${PYTHON:-python3.14}"
venv="$(mktemp -d)"
"$PYTHON" -m venv "$venv"
py="$venv/bin/python"
"$py" -m pip install -q pandas pyyaml jinja2 markdown beautifulsoup4
node hosted/build.mjs
"$py" scripts/refresh.py
"$py" build.py
test -s dist/index.html && test -s dist/lt/index.html && test -s dist/cc/zh/memo.html
