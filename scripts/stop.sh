#!/usr/bin/env bash
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PIDS_FILE="$ROOT/.pids"

echo "⏹  Parando procesos..."
if [[ -f "$PIDS_FILE" ]]; then
  while IFS= read -r pid; do
    kill "$pid" 2>/dev/null && echo "   killed PID $pid" || true
  done < "$PIDS_FILE"
  rm -f "$PIDS_FILE"
else
  echo "   (.pids no encontrado; matando por puerto)"
fi

# Por si quedaron huérfanos
lsof -ti:3000 | xargs kill -9 2>/dev/null || true
lsof -ti:4200 | xargs kill -9 2>/dev/null || true
pkill -f "tsx watch.*main.ts" 2>/dev/null || true
pkill -f "@angular/build\|esbuild.*angular" 2>/dev/null || true

echo "⏹  Parando MySQL..."
cd "$ROOT" && npm run db:down --silent

echo ""
echo "✅  Corner parado"
