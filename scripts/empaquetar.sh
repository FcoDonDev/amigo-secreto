#!/usr/bin/env bash
# Empaqueta la app para cPanel → "Setup Node.js App" (Passenger + CloudLinux).
#
# Resultado: dist/amigo-secreto-<versión>.tar.gz con esta estructura, que se
# descomprime en la raíz de la aplicación en cPanel:
#
#   server.js   ← archivo de inicio de Passenger (carga ./app/server.js)
#   app/        ← contenido de .next/standalone + estáticos
#
# La app va en app/ porque el Node Selector reemplaza node_modules de la raíz
# por un symlink a su entorno virtual, y el standalone trae su propio
# node_modules.
#
# Las variables NEXT_PUBLIC_* se incrustan al compilar: defínelas en
# .env.production.local (no se versiona) o en el entorno antes de ejecutar.
#
# Opciones (variables de entorno):
#   SALTAR_VERIFICACIONES=1   omite npm ci, lint, tsc y pruebas
#   PERMITIR_SIN_RECAPTCHA=1  permite compilar sin NEXT_PUBLIC_RECAPTCHA_SITE_KEY
set -euo pipefail

cd "$(dirname "$0")/.."

info() { printf '\n\033[1;34m▶ %s\033[0m\n' "$*"; }
falla() { printf '\n\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

VERSION="$(node -p "require('./package.json').version")"
NOMBRE="amigo-secreto-${VERSION}"
DESTINO="dist/${NOMBRE}"

MAYOR_NODE="$(node -p 'process.versions.node.split(".")[0]')"
if [ "${MAYOR_NODE}" != "20" ]; then
  printf '\033[1;33m! Compilando con Node %s; el hosting usa Node 20. Recomendado: nvm use 20\033[0m\n' "$(node -v)"
fi

info "Variables de compilación"
# Lee las variables como lo hará `next build` (entorno + archivos .env*).
node -e '
  const { loadEnvConfig } = require("@next/env");
  loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
  const v = (k) => (process.env[k] || "").trim();
  const filas = [
    ["NEXT_PUBLIC_RECAPTCHA_SITE_KEY", v("NEXT_PUBLIC_RECAPTCHA_SITE_KEY") ? "(definida)" : "(VACÍA)"],
    ["NEXT_PUBLIC_MAX_PARTICIPANTES", v("NEXT_PUBLIC_MAX_PARTICIPANTES") || "20 (por defecto)"],
    ["NEXT_PUBLIC_REPO_URL", v("NEXT_PUBLIC_REPO_URL") || "(vacía: sin enlace)"],
    ["NEXT_PUBLIC_RESPONSABLE", v("NEXT_PUBLIC_RESPONSABLE") || "Francisco Donoso (por defecto)"],
    ["NEXT_PUBLIC_CONTACTO_CORREO", v("NEXT_PUBLIC_CONTACTO_CORREO") || "contacto@thetastydev.com (por defecto)"],
  ];
  for (const [k, val] of filas) console.log(`  ${k.padEnd(32)} ${val}`);
  if (!v("NEXT_PUBLIC_RECAPTCHA_SITE_KEY") && process.env.PERMITIR_SIN_RECAPTCHA !== "1") {
    console.error("\nFalta NEXT_PUBLIC_RECAPTCHA_SITE_KEY: en producción la API rechazaría todos los sorteos.");
    console.error("Defínela en .env.production.local o usa PERMITIR_SIN_RECAPTCHA=1 para un paquete de prueba.");
    process.exit(1);
  }
' || falla "Configuración de compilación incompleta."

if [ "${SALTAR_VERIFICACIONES:-}" != "1" ]; then
  info "Instalando dependencias exactas (npm ci)"
  npm ci
  info "Lint"
  npm run lint
  info "Pruebas"
  npm run test
fi

info "Compilando (next build)"
rm -rf .next
npm run build

if [ "${SALTAR_VERIFICACIONES:-}" != "1" ]; then
  info "Tipos (tsc, tras generar .next/types)"
  npx tsc --noEmit
fi

info "Armando ${DESTINO}"
rm -rf "${DESTINO}" "dist/${NOMBRE}.tar.gz"
mkdir -p "${DESTINO}"
cp -a .next/standalone "${DESTINO}/app"
mkdir -p "${DESTINO}/app/.next"
cp -a .next/static "${DESTINO}/app/.next/static"
if [ -d public ]; then cp -a public "${DESTINO}/app/public"; fi

# Nunca empaquetar secretos: next build copia los .env al standalone.
find "${DESTINO}/app" -maxdepth 1 -name '.env*' -exec rm -f {} +

cat > "${DESTINO}/server.js" <<'JS'
// Archivo de inicio para Passenger (cPanel → Setup Node.js App).
// La app compilada vive en ./app para no chocar con el symlink node_modules
// que crea el Node Selector de CloudLinux en la raíz de la aplicación.
require("./app/server.js");
JS

tar -czf "dist/${NOMBRE}.tar.gz" -C "${DESTINO}" .

if tar -tzf "dist/${NOMBRE}.tar.gz" | grep -E '(^|/)\.env' >/dev/null; then
  falla "El paquete contiene archivos .env. Revisa el script."
fi

info "Listo: dist/${NOMBRE}.tar.gz ($(du -h "dist/${NOMBRE}.tar.gz" | cut -f1))"
cat <<TXT

Siguientes pasos en cPanel (ver REQUISITOS-DESPLIEGUE.md, secciones 8 y 9):
  1. Detener la aplicación.
  2. Subir el .tar.gz a la raíz de la aplicación (fuera de public_html),
     borrar la carpeta app/ anterior y extraer el archivo.
  3. Reiniciar la aplicación y ejecutar la prueba de humo.

Prueba local del paquete:
  cd ${DESTINO} && NODE_ENV=production PORT=3100 node server.js
TXT
