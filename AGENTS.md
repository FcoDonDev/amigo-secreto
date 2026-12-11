<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Reglas del proyecto

**Idioma obligatorio:** toda la documentación (README, comentarios, `AGENTS.md`) y las interacciones con el usuario (respuestas, mensajes, preguntas) se escriben **en español**. Los identificadores y los mensajes visibles del código también van en español (ver Convenciones).

Aplicación "Amigo Secreto": app de página única con Next.js 16 App Router e interfaz en español. Sin base de datos ni persistencia: un sorteo valida los participantes, calcula las asignaciones y las envía por correo con nodemailer/SMTP. Paquete único, sin workspaces. Repositorio git local (rama principal `main`; el trabajo de productivización está en `feat/productivizacion`). `.opencode/` contiene herramientas locales y no se versiona.

## Puesta en marcha
- Instalar paquetes ejecutando `npm install`.
- Copiar `.env.example` a `.env.local` y completar el SMTP.
- Ejecutar `npm run dev`.

## Pruebas y validaciones.
- **Suite de pruebas:** existe una suite de Vitest. Ejecutar `npm run test` (una pasada) o `npm run test:watch` (observación). El README documenta su uso.
- **Directriz de regresiones:** todo desarrollo nuevo o cambio de lógica (librerías, API, componentes) debe ir acompañado de **pruebas unitarias** que cubran los casos felices, los bordes y los errores, con el propósito de evitar regresiones. Actualizar las pruebas existentes cuando cambie un comportamiento.
- Convención: archivos de pruebas junto al módulo (`*.test.ts` para código de servidor, `*.test.tsx` para componentes React con @testing-library/jsdom).
- No hay script de `typecheck`; ejecutar `npx tsc --noEmit` explícitamente para verificar tipos. (Nota: `LayoutProps` en `layout.tsx` se genera en `.next/types/` con la primera `next build`/`next dev`; si `tsc` falla por ese símbolo, correr `npx next typegen` —lo hace el pipeline— o `npm run build` primero.)
- Comprobaciones: `npm run lint` (eslint, flat config), `npx tsc --noEmit`, `npm run test` y `npm run build` para una verificación completa. `next dev`/`next build` usan Turbopack.
- Despliegue: pipeline de Azure DevOps en `azure-pipelines.yml` (Node 22, `npm ci` → lint → tsc → test → build → `release.zip` → FTPS a `inbox/` → el cron del hosting ejecuta `deploy/deploy.sh`, que lo instala en `app/` → el pipeline espera el `deployId` en `/api/salud`). `deploy.sh` está cubierto por `deploy/deploy.test.ts` y debe mantenerse con finales LF; la raíz de la app va fuera de `public_html` (LiteSpeed sirve como estático todo lo que esté bajo la raíz de documentos). En cPanel el archivo de inicio es **`app/inicio.js`**: el hosting corre LiteSpeed (emula mod_passenger) y su integrador no arranca el `server.js` del standalone; el lanzador (`deploy/inicio.js`, cubierto por `deploy/inicio.test.ts`) lee la configuración de `.next/required-server-files.json` — no "simplificarlo" ni volver a `server.js`. Usar solo npm: un `node_modules` de pnpm trae symlinks que el FTP no sube. La lista de requisitos y su estado vive en `REQUISITOS-DESPLIEGUE.md`: marcar ahí lo que se complete.

## Entorno y comportamientos a tener en cuenta

- Todas las variables están documentadas en `.env.example`. En desarrollo van en `.env.local`/`.env`; en producción, las de ejecución se definen en cPanel y las `NEXT_PUBLIC_*` en el grupo de variables `build-amigo-secreto` de Azure DevOps.
- Variables `NEXT_PUBLIC_*` (`RECAPTCHA_SITE_KEY`, `MAX_PARTICIPANTES`, `REPO_URL`, `RESPONSABLE`, `CONTACTO_CORREO`, `UMAMI_WEBSITE_ID`, `UMAMI_SCRIPT_URL`, `UMAMI_DOMINIOS`, `POLITICA_PRIVACIDAD_URL`) se **incrustan al compilar** y se leen solo en `src/lib/configuracion.ts`, siempre como `process.env.NEXT_PUBLIC_X` literal.
- SMTP: `SMTP_HOST` (+ opcionales `SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`SMTP_FROM`). Si falta `SMTP_HOST`, el fallo es diferido: solo aparece cuando la API intenta enviar por primera vez.
- reCAPTCHA (`src/lib/recaptcha.ts`): falla cerrado en producción (sin `RECAPTCHA_SECRET_KEY` → 503, token inválido → 403). Fuera de producción se omite sin secreto o con `RECAPTCHA_DESACTIVADO=true`. No debilitar esta regla.
- Cuerpo de `POST /api/sorteo`: `{ participantes: [{ nombre, correo }], opciones?: { tipo, cantidadAmigos, montoSugerido, nombreEvento, exclusiones }, recaptchaToken? }`. Orden de controles: 415 → 403 (Origin) → 413 → 400 (JSON) → reCAPTCHA 403/503 → validación 400 → sorteo 400 → límite por IP 429 → envío 200/502. En caso de fallo el usuario simplemente repite el sorteo; por diseño no se persiste nada ni se reintentan envíos.
- Privacidad: nunca registrar en logs nombres, correos ni el objeto de error de nodemailer (incluye direcciones); solo códigos de error. La política de privacidad completa vive **solo en el blog** (https://thetastydev.com/es/privacy/, con barra final; `POLITICA_PRIVACIDAD_URL`): aquí hay únicamente "Términos de uso" con un resumen de privacidad y el enlace (modal en `src/components/AvisoLegal.tsx`, enlace "Privacidad" en el pie). Al cambiar el texto, actualizar `FECHA_AVISO` en `configuracion.ts`.
- Analítica: Umami Cloud sin cookies (`src/components/Analitica.tsx`), activa solo con un UUID válido en `NEXT_PUBLIC_UMAMI_WEBSITE_ID`. Los eventos se registran con `registrarEvento` de `src/lib/analitica.ts`, llevan el prefijo `amigo-secreto:` y **nunca datos personales** (nombres, correos, nombre del evento, montos): solo números, booleanos o valores enumerados; mantener ese tipado restrictivo al agregar eventos. `registrarEvento` nunca lanza (bloqueadores).
- CSP y Umami: con analítica, `script-src` suma el origen del script (`https://cloud.umami.is`) y `connect-src` suma `https://*.umami.is https://*.umami.dev`, porque Umami envía los datos a un host que cambia sin aviso (hoy `gateway.umami.is`). Sin analítica la CSP no menciona Umami. `next.config.ts` pasa `ORIGEN_ANALITICA` a `cabecerasSeguridad`.

## Convenciones

- Cadenas visibles, mensajes de error e identificadores en español (`sortearAmigoSecreto`, `Participante`, `Asignacion`, `de`/`para`, `enviarAsignaciones`). Mantener en español todo lo nuevo.
- Reglas de negocio respetarlas al tocar `src/lib/sorteo.ts`: el resultado debe ser un *derangement* K-regular (nadie se asigna a sí mismo, todos regalan y reciben exactamente K veces sin repetir pareja, con K=1 en el modo individual) y respeta las exclusiones mutuas entre pares; con ≤ 1 participante o reparto imposible devuelve `{ ok: false, motivo }`; los correos duplicados se rechazan en `validacion.ts`.
- `src/lib/sorteo.ts` es una función pura que garantiza la existencia del reparto con un flujo máximo sobre la red bipartita emisor → receptor (capacidad K por nodo, 1 por arista) antes de asignar, y luego aleatoriza con intercambios válidos entre emisores — no "simplificarlo" con re-mezcla al azar ni eliminar la comprobación de factibilidad.
- La validación del cuerpo de `POST /api/sorteo` vive en `src/lib/validacion.ts` (extraída para poder probarla aislada del App Router; `route.ts` solo orquesta). Incluye los límites anti-abuso (máximo de participantes, largo y ausencia de enlaces en nombres y evento) y también la usa el cliente.
- Los `route.ts` solo pueden exportar los handlers HTTP: constantes o utilidades compartidas van en `src/lib/` (por ejemplo, el limitador en `limite.ts`, que expone `reiniciarLimitadorSorteos()` para las pruebas).
- Las cabeceras de seguridad (CSP sin nonces, HSTS, etc.) se definen en `src/lib/cabeceras.ts`; si se agrega un tercero (script, iframe, fetch), actualizar la CSP y su prueba.
- Tailwind CSS v4 se integra vía `turbopack.rules` en `next.config.ts`, no por la configuración de PostCSS. `cacheComponents: true` y `partialPrefetching: true` están activados.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
