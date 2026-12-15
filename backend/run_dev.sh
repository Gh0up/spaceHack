#!/usr/bin/env bash
# Локальный стенд для проверки с телефона: API слушает всю локальную сеть.
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-8000}"

echo "API:      http://0.0.0.0:${PORT}"
IPS=""
if hostname -I >/dev/null 2>&1; then
  IPS="$(hostname -I 2>/dev/null)"
else
  IPS="$(ip -4 addr show scope global 2>/dev/null | awk '/inet /{print $2}' | cut -d/ -f1)"
fi
for ip in $IPS; do
  case "$ip" in
    127.*|::1) ;;
    *) echo "Телефон:  http://${ip}:${PORT}/health" ;;
  esac
done
echo "Не забудьте поднять Postgres: docker compose up -d db"
echo

PYTHON="python"
if [ -x .venv/bin/python ]; then PYTHON=".venv/bin/python"; fi
exec "$PYTHON" -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --reload
