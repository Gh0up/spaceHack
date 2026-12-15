#!/usr/bin/env bash
# Локальный стенд для проверки с телефона: API слушает всю локальную сеть.
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-8000}"

echo "API:      http://0.0.0.0:${PORT}"
for ip in $(hostname -I 2>/dev/null); do
  case "$ip" in
    127.*|::1) ;;
    *) echo "Телефон:  http://${ip}:${PORT}/health" ;;
  esac
done
echo "Не забудьте поднять Postgres: docker compose up -d db"
echo

exec python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --reload
