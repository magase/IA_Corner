#!/usr/bin/env bash
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PIDS_FILE="$ROOT/.pids"

# Limpiar PIDs de una ejecución anterior si ya no corren
if [[ -f "$PIDS_FILE" ]]; then
  while IFS= read -r pid; do
    kill "$pid" 2>/dev/null || true
  done < "$PIDS_FILE"
  rm -f "$PIDS_FILE"
fi

echo "▶  Arrancando MySQL..."
cd "$ROOT" && npm run db:up --silent

echo "⏳  Esperando a que MySQL esté listo..."
for i in $(seq 1 30); do
  docker exec corner-mysql mysqladmin ping -uroot -proot_dev --silent 2>/dev/null && break
  sleep 2
done
echo "✔  MySQL listo"

echo "▶  Arrancando API (puerto 3000)..."
npm run dev -w @corner/api &
echo $! >> "$PIDS_FILE"

echo "▶  Arrancando app (puerto 4200)..."
npm start -w @corner/app &
echo $! >> "$PIDS_FILE"

echo ""
echo "✅  Corner arrancado"
echo "    API  → http://localhost:3000"
echo "    App  → http://localhost:4200"
echo ""
echo "    Para parar: npm run stop"

wait
