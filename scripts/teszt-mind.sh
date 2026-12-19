#!/usr/bin/env bash
# Helyi teszt-indító (terv 9., rend 12.): build, vite preview saját porton, e2e.
# Kimenet: $QRF_BIZONYITEK/futasok/<időpont>.log; a preview-t a saját PID-je szerint állítja le.
set -euo pipefail
cd "$(dirname "$0")/.."

: "${QRF_BIZONYITEK:=${TMPDIR:-/tmp}/qrf-bizonyitek-$$}"
mkdir -p "$QRF_BIZONYITEK/futasok"
naplo="$QRF_BIZONYITEK/futasok/$(date '+%Y%m%d-%H%M%S').log"
port=4318

preview_pid=""
leallit() {
  if [ -n "$preview_pid" ] && kill -0 "$preview_pid" 2>/dev/null; then
    kill "$preview_pid" 2>/dev/null || true
    wait "$preview_pid" 2>/dev/null || true
  fi
}
trap leallit EXIT

if [ "$(git config --get core.hooksPath || true)" != "scripts/hooks" ]; then
  echo "A core.hooksPath nem scripts/hooks – futtasd: npm install (prepare), vagy git config core.hooksPath scripts/hooks" >&2
  exit 1
fi

{
  echo "# teszt-mind $(date '+%Y-%m-%d %H:%M:%S'), commit: $(git rev-parse --short HEAD 2>/dev/null || echo 'nincs')"
  echo "## typecheck";        npm run -s typecheck
  echo "## tartalom-őr";      npm run -s lint:tartalom
  echo "## egységtesztek";    npm run -s test
  echo "## lassú tesztek";    npm run -s test:lassu
  echo "## build";            npm run -s build
  echo "## build (próba)";    npm run -s build:proba
} 2>&1 | tee "$naplo"

if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "A $port-es port foglalt; nem indítok mellé új preview-t." | tee -a "$naplo"
  exit 1
fi
node node_modules/vite/bin/vite.js preview --config vite.proba.config.ts --port "$port" --strictPort >>"$naplo" 2>&1 &
preview_pid=$!
for _ in $(seq 1 50); do
  curl -sf "http://localhost:$port/qr-feladvanyok/" >/dev/null && break
  sleep 0.2
done

echo "## e2e" | tee -a "$naplo"
npx playwright test --reporter=line 2>&1 | tee -a "$naplo"
echo "Napló: $naplo"
