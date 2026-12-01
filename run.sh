#!/bin/sh
# Start the Jyotish Study app on http://127.0.0.1:5057 (local only). "./run.sh set-password" sets or changes the login password.
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then
  uv venv --python 3.11 .venv && uv pip install --python .venv/bin/python -r requirements.txt
fi
exec .venv/bin/python -m app.server "$@"
