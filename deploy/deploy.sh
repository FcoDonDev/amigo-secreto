#!/bin/bash
# deploy.sh — instala en el hosting la versión que el pipeline deja en inbox/.
#
# Se ejecuta con un trabajo de cron cada minuto (cPanel no ofrece SSH):
#   /bin/bash <RAIZ>/deploy.sh >> <RAIZ>/deploy.log 2>&1
#
# Estructura (RAIZ = raíz de la aplicación en cPanel, fuera de public_html):
#   app/                      versión activa (archivo de inicio: app/inicio.js)
#   inbox/release.zip         lo sube el pipeline (.part + renombrado atómico)
#   inbox/last-deploy.txt     resultado del último intento (lo lee el pipeline)
#   releases/prev-<ts>/       versiones anteriores (se conservan CONSERVAR)
#   releases/failed-<ts>.zip  paquetes rechazados (se conservan CONSERVAR)
#   tmp/restart.txt           al cambiar su fecha, el selector reinicia la app
#
# Si algo falla, la versión activa no se toca. RAIZ se deduce de la ubicación
# del script (no se versionan rutas del hosting); DEPLOY_RAIZ la sobrescribe
# en las pruebas (deploy/deploy.test.ts).
set -uo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin
umask 022

RAIZ="${DEPLOY_RAIZ:-$(cd "$(dirname "$0")" && pwd)}"
CONSERVAR="${DEPLOY_CONSERVAR:-3}"
INBOX="$RAIZ/inbox"
RELEASES="$RAIZ/releases"
ZIP="$INBOX/release.zip"
ESTADO="$INBOX/last-deploy.txt"

mkdir -p "$INBOX" "$RELEASES" "$RAIZ/tmp"

# Un solo deploy a la vez; si el anterior sigue corriendo, se sale sin hacer nada.
exec 9>"$RAIZ/tmp/deploy.lock"
flock -n 9 || exit 0

# Sin paquete nuevo no hay nada que hacer (caso normal: cada minuto).
[ -f "$ZIP" ] || exit 0

TS="$(date +%Y%m%d-%H%M%S)"
NUEVA="$RELEASES/$TS"
PAQUETE="$RELEASES/procesando-$TS.zip"

log() { echo "[$(date '+%F %T')] $*"; }

fallar() {
  log "ERROR: $1"
  [ -f "$PAQUETE" ] && mv -f "$PAQUETE" "$RELEASES/failed-$TS.zip"
  rm -rf "$NUEVA"
  printf 'ERROR %s %s\n' "$TS" "$1" > "$ESTADO"
  podar 'failed-*.zip'
  exit 1
}

# Borra lo más antiguo de un patrón dentro de releases/, dejando CONSERVAR.
podar() {
  local viejos
  viejos="$(cd "$RELEASES" && ls -1d $1 2>/dev/null | sort -r | tail -n +$((CONSERVAR + 1)))" || true
  [ -n "$viejos" ] || return 0
  while IFS= read -r v; do
    rm -rf "${RELEASES:?}/$v"
    log "Eliminada versión antigua: $v"
  done <<< "$viejos"
}

log "Paquete nuevo detectado: $TS"
# Se aparta el zip antes de procesarlo: una subida nueva no lo pisa a medias.
mv -f "$ZIP" "$PAQUETE" || fallar "no se pudo mover release.zip"

unzip -tq "$PAQUETE" > /dev/null 2>&1 || fallar "el zip está dañado o incompleto"
mkdir -p "$NUEVA" && unzip -q "$PAQUETE" -d "$NUEVA" || fallar "no se pudo descomprimir"

for requerido in inicio.js .next/BUILD_ID .next/static node_modules/next/package.json; do
  [ -e "$NUEVA/$requerido" ] || fallar "falta $requerido en el paquete"
done
# Resguardo: nunca dejar archivos .env en el servidor (las variables van en cPanel).
find "$NUEVA" -maxdepth 1 -name '.env*' -exec rm -rf {} +

ID="$(cat "$NUEVA/DEPLOY_ID" 2>/dev/null || echo desconocido)"

# Cambio de versión: app/ → releases/prev-<ts>, nueva → app/.
if [ -d "$RAIZ/app" ]; then
  mv "$RAIZ/app" "$RELEASES/prev-$TS" || fallar "no se pudo apartar app/"
fi
if ! mv "$NUEVA" "$RAIZ/app"; then
  [ -d "$RELEASES/prev-$TS" ] && mv "$RELEASES/prev-$TS" "$RAIZ/app"
  fallar "no se pudo activar la versión nueva (se restauró la anterior)"
fi

touch "$RAIZ/tmp/restart.txt"
rm -f "$PAQUETE"
podar 'prev-*'
printf 'OK %s deployId=%s\n' "$TS" "$ID" > "$ESTADO"
log "OK: deployId=$ID activo; reinicio solicitado (tmp/restart.txt)"
