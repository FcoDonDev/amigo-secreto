# Requisitos para el despliegue — Amigo Secreto

Lista de verificación para publicar la app en un hosting con **cPanel →
"Setup Node.js App"** (CloudLinux Node Selector sobre **LiteSpeed**, que
emula mod_passenger).
Cada requisito tiene un identificador para referenciarlo en commits y PRs.

Estado: `[ ]` pendiente · `[x]` hecho · `[~]` en curso o por validar.

> Este archivo puede terminar en un repositorio público: **no anotes aquí
> usuarios del hosting, dominios reales, contraseñas ni claves**. Usa los
> marcadores `<usuario>`, `<dominio>` y `<subdominio>`.

---

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Responsable del servicio | Francisco Donoso, persona natural, Chile (vía `NEXT_PUBLIC_RESPONSABLE`) |
| Contacto | `contacto@thetastydev.com` (vía `NEXT_PUBLIC_CONTACTO_CORREO`); sitio: https://thetastydev.com/ |
| Consentimiento | **Sin casilla**: aviso informativo junto al botón "Sortear" (ver AVI-2) |
| Anti-bots | Google reCAPTCHA **v3** (invisible, por puntaje) |
| Máximo de participantes | **20** por defecto, parametrizable |
| Repositorio | **Público**. La URL es parametrizable: puede ser un repo dedicado o una subcarpeta del repo de experimentos (`aprendiendo-vibe-coding-amigo-secreto`) |
| SMTP | El servidor de correo del **mismo hosting** cPanel |
| Términos de uso | **Botón en el footer** ("Términos de uso") que abre un **modal** con un resumen de privacidad (antes "Aviso de uso y privacidad") |
| Política de privacidad | Vive **solo en el blog**: https://thetastydev.com/es/privacy/ (común a todos los proyectos); aquí solo se enlaza |
| Analítica | **Umami Cloud**, sin cookies y sin banner, con el mismo website ID del blog (Umami separa por hostname). Eventos sin datos personales |
| Node.js | **22.x**: 22.23.4 en el hosting y `22.x` en el pipeline (Next 16.4 exige ≥ 20.9) |
| Servidor web | **LiteSpeed** emulando mod_passenger (no hay Passenger real; sin log de Passenger) |
| Despliegue | **Pipeline de Azure DevOps** (`azure-pipelines.yml`) con flujo **zip + cron**: el pipeline deja `inbox/release.zip` por FTPS y un cron del hosting (`deploy/deploy.sh`) lo instala |
| Ambientes | **Solo producción** (sin DEV) |
| `.htaccess` | **No se sube**: se conserva el que genera cPanel. Sin modo mantenimiento en el pipeline |
| Tono del aviso | El recomendado (versión 2), con fecha de última actualización |
| Versión de Next | **16.4.6** (la 16.4.3 tenía avisos de seguridad; `npm audit` queda en 0) |

---

## Variables de entorno

Hay dos tipos y **la diferencia importa**:

- **De compilación (`NEXT_PUBLIC_*`)**: Next las incrusta en el bundle al
  ejecutar `next build`. Se definen en el grupo de variables
  **`build-amigo-secreto`** de Azure DevOps (etapa Build). Definirlas en cPanel
  no tiene efecto.
- **De ejecución**: se leen en el servidor en cada petición. Se definen en
  cPanel → *Environment variables*.

| Variable | Tipo | Obligatoria | Descripción |
|---|---|---|---|
| `SMTP_HOST` | ejecución | sí | `mail.<dominio>` (el certificado TLS tiene que coincidir con ese nombre) |
| `SMTP_PORT` | ejecución | no | `465` (TLS implícito, recomendado) o `587` |
| `SMTP_USER` | ejecución | sí | Buzón creado en cPanel, p. ej. `no-responder@<dominio>` |
| `SMTP_PASS` | ejecución | sí | Contraseña de ese buzón |
| `SMTP_FROM` | ejecución | sí | `Amigo Secreto <no-responder@<dominio>>` |
| `RECAPTCHA_SECRET_KEY` | ejecución | sí | Clave secreta de reCAPTCHA v3 |
| `RECAPTCHA_PUNTAJE_MINIMO` | ejecución | no | Umbral de puntaje, `0.5` por defecto |
| `RECAPTCHA_DESACTIVADO` | ejecución | no | `true` **solo en desarrollo y pruebas**. En producción no se define |
| `LIMITE_SORTEOS_POR_IP` | ejecución | no | Sorteos permitidos por IP en la ventana, `5` por defecto |
| `VENTANA_LIMITE_MINUTOS` | ejecución | no | Largo de la ventana, `15` por defecto |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | compilación | sí | Clave pública de reCAPTCHA v3 |
| `NEXT_PUBLIC_MAX_PARTICIPANTES` | compilación | no | `20` por defecto. La usan la UI y la API (la API vuelve a validarla) |
| `NEXT_PUBLIC_REPO_URL` | compilación | no | URL del código fuente. Si no se define, el enlace no se muestra |
| `NEXT_PUBLIC_CONTACTO_CORREO` | compilación | sí | Correo de contacto y de abuso que aparece en el aviso |
| `NEXT_PUBLIC_RESPONSABLE` | compilación | sí | Nombre del responsable que aparece en el aviso (persona natural) |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | compilación | no | ID (UUID) del sitio en Umami. Sin un UUID válido la analítica queda apagada (sin script ni orígenes de Umami en la CSP) |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | compilación | no | Script de Umami (solo https), `https://cloud.umami.is/script.js` por defecto |
| `NEXT_PUBLIC_UMAMI_DOMINIOS` | compilación | no | Dominios donde se registran visitas, separados por comas; `<subdominio>` de producción por defecto |
| `NEXT_PUBLIC_POLITICA_PRIVACIDAD_URL` | compilación | no | Política de privacidad (solo https), `https://thetastydev.com/es/privacy/` por defecto (con barra final: sin ella el blog responde un 301) |

- [x] **ENV-1** Crear `.env.example` con todas las variables (hoy no existe;
  su contenido quedó en `.env`). `.gitignore` ya excluye `.env*` y deja pasar
  `.env.example`.
- [x] **ENV-2** Documentar en el README cuáles variables son de compilación y
  cuáles de ejecución.
- [ ] **ENV-3** En cPanel, **eliminar la variable `PORT`**. Passenger maneja el
  puerto, y un `PORT=80` solo confunde.

---

## 1. Higiene del proyecto

- [x] **HIG-1** Renombrar el paquete en `package.json`: `glm_pago` → `amigo-secreto`.
- [x] **HIG-2** Quedarse con un solo lockfile (`package-lock.json`, porque
  cPanel usa npm) y eliminar `pnpm-lock.yaml`.
- [x] **HIG-3** Agregar `"engines": { "node": ">=20.9" }` en `package.json`.
- [x] **HIG-4** Eliminar los SVG de ejemplo de `public/` que no se usan
  (`file`, `globe`, `next`, `vercel`, `window`).
- [x] **HIG-5** `npm audit` sin vulnerabilidades altas o críticas en
  dependencias de producción.
- [x] **HIG-6** Licencia **MIT** (archivo `LICENSE`; en un monorepo, también en
  la subcarpeta).
- [x] **HIG-7** Confirmar que no se versiona ningún secreto (`.env`, claves,
  credenciales SMTP).

## 2. Protección contra abuso (bloqueante)

`POST /api/sorteo` envía correos con contenido que controla el usuario (el
campo `nombre`) a direcciones arbitrarias. Sin estas medidas funciona como un
relay de spam y phishing, y pone en riesgo el dominio y la cuenta del hosting.

- [x] **ABU-1 reCAPTCHA v3**
  - Cliente: cargar `https://www.google.com/recaptcha/api.js?render=<site_key>`
    y pedir `grecaptcha.execute(siteKey, { action: "sorteo" })` justo antes
    del `fetch` en `SorteoApp.tsx`. El cuerpo agrega `recaptchaToken`.
  - Servidor: `src/lib/recaptcha.ts` → `verificarRecaptcha(token, ip)` llama a
    `https://www.google.com/recaptcha/api/siteverify` y exige `success`,
    `action === "sorteo"`, `hostname` esperado y `score ≥ RECAPTCHA_PUNTAJE_MINIMO`.
  - Falla cerrado: si falta el secreto o la verificación falla, responde
    **403** antes de sortear. Si Google no responde, **503**.
  - Alta de las claves: Google Cloud / consola de reCAPTCHA, registrando el
    dominio `<subdominio>.<dominio>` y `localhost` para desarrollo.
  - Si se oculta el badge, el aviso tiene que incluir el texto que exige Google
    ("Este sitio está protegido por reCAPTCHA y se aplican la Política de
    Privacidad y los Términos del Servicio de Google").
- [x] **ABU-2 Límites en `validacion.ts`**
  - Participantes ≤ `NEXT_PUBLIC_MAX_PARTICIPANTES` (20).
  - `nombre` de 1 a 60 caracteres, sin URL (`http`, `www.`, `://`), sin saltos
    de línea ni caracteres de control.
  - `correo` ≤ 254 caracteres.
  - Exclusiones ≤ n·(n−1)/2.
  - La UI aplica los mismos límites: deshabilita "agregar" al llegar al máximo
    y usa `maxLength` en los campos.
- [x] **ABU-3 Límite de peticiones por IP** en memoria (por defecto 5 sorteos
  cada 15 minutos) usando `x-forwarded-for`; responde **429**. Es aproximado
  porque Passenger puede levantar varios procesos, pero alcanza como freno.
- [x] **ABU-4 Tamaño y tipo de la petición**: rechazar cuerpos > 32 KB
  (**413**) y `Content-Type` distinto de `application/json` (**415**).
- [x] **ABU-5 Origen**: rechazar peticiones cuyo `Origin` no coincida con el
  host (**403**), como defensa básica contra CSRF.
- [x] **ABU-6 Contexto en el correo** (recomendado): campo opcional "nombre
  del evento u organizador" y la línea "Si no reconoces este sorteo, ignora
  este correo".

## 3. Términos de uso y privacidad (modal en el footer)

Marco legal (Chile, verificado el 04-12-2026):

- **Hoy rige la Ley 19.628** (protección de la vida privada).
- La **Ley 21.719** iba a entrar en vigencia el 01-12-2026, pero la
  **Ley 21.855** (publicada en el Diario Oficial el 23-11-2026) la **postergó
  al 15-10-2027**.
- El aviso se redacta ya alineado con los principios de la 21.719
  (finalidad, minimización, información al titular y contacto del responsable),
  para no reescribirlo en 2027.
- Fuentes: [Ley 21.719 en BCN](https://www.bcn.cl/leychile/Navegar?idNorma=1209272)
  · [Ley 21.855 en BCN](https://www.bcn.cl/leychile/navegar?idNorma=1230520).
- [ ] **AVI-0** Revisar el aviso antes del 15-10-2027.

- [x] **AVI-1** Componente `AvisoLegal.tsx`: botón "Aviso de uso y privacidad"
  en el footer que abre un `<dialog>` nativo (foco atrapado, cierre con `Esc`,
  `aria-labelledby`, respeta el tema claro/oscuro).
- [x] **AVI-2** **Sin casilla obligatoria** (decisión para el MVP). Debajo del
  botón "Sortear" va una línea breve y visible: *"Al sortear, declaras contar
  con el consentimiento de los participantes para usar sus correos. [Ver aviso
  de uso y privacidad]"*. El enlace abre el mismo modal. Mostrar el aviso en el
  momento de la acción tiene más peso que dejarlo solo en el footer, y no
  agrega fricción. Si el servicio crece o empieza a recibir reclamos, se vuelve
  a evaluar la casilla.
- [x] **AVI-3** Corregir el texto del footer y del pie del correo, que hoy dice
  "no se guarda ninguna información". Debe aclarar que existe un tratamiento
  transitorio y que intervienen terceros (Google reCAPTCHA y el SMTP).
- [x] **AVI-4** Limpiar el `console.error` de `route.ts`: los errores de
  nodemailer suelen traer direcciones de correo y **los logs de Passenger sí
  se guardan**. Registrar solo un código o tipo de error.
- [x] **AVI-5** El modal pasa a ser **"Términos de uso"** (botón del footer y
  "Ver términos de uso" junto al botón de sortear) con una sección breve
  **Privacidad** y el enlace a la política completa del blog
  (`NEXT_PUBLIC_POLITICA_PRIVACIDAD_URL`). El footer suma el enlace
  "Privacidad". `FECHA_AVISO` = 2026-12-11.
- [x] **AVI-6** Analítica sin cookies con **Umami Cloud**
  (`src/components/Analitica.tsx`, `src/lib/analitica.ts`): se activa con
  `NEXT_PUBLIC_UMAMI_WEBSITE_ID` en el grupo `build-amigo-secreto`; solo
  registra los dominios de producción, sin query string y respetando
  "Do Not Track". Eventos `amigo-secreto:sorteo_enviado` (participantes, tipo,
  cantidadAmigos, exclusiones) y `amigo-secreto:sorteo_fallido` (código HTTP,
  0 si falla la red), nunca con datos personales. CSP ampliada solo con
  analítica: `script-src` + `https://cloud.umami.is` y `connect-src` +
  `https://*.umami.is https://*.umami.dev`.
- [ ] **AVI-7** Tras desplegar con `NEXT_PUBLIC_UMAMI_WEBSITE_ID`, comprobar
  en el panel de Umami que llegan visitas y eventos del `<subdominio>` y que
  la consola del navegador no muestra bloqueos de la CSP.

### Texto de los términos (versión 3, implementada)

La política de privacidad detallada ya no vive en este repositorio: es común a
todos los proyectos y está en el blog (https://thetastydev.com/es/privacy/).
El modal queda así:

> **Términos de uso**
>
> **Quién ofrece este servicio.** Amigo Secreto es un proyecto personal sin
> fines de lucro de Francisco Donoso (persona natural, Chile).
> Contacto: contacto@thetastydev.com.
>
> **Uso aceptable.** Está prohibido usar el servicio para enviar spam,
> publicidad, contenido ofensivo o engañoso, o escribir a personas que no
> participan en el sorteo. Hay límites de uso automáticos.
>
> **Responsabilidad de quien organiza.** Al usar el servicio declaras tener el
> consentimiento de los participantes para usar sus nombres y correos en este
> sorteo.
>
> **Sin garantías ni soporte.** El servicio se ofrece gratis y "tal cual", sin
> garantía de disponibilidad, de entrega de correos ni de resultados, y sin
> soporte. Si un envío falla, repite el sorteo: es posible que algunas personas
> reciban más de un correo y vale el más reciente.
>
> **Código abierto.** El código fuente está disponible en `<NEXT_PUBLIC_REPO_URL>`
> bajo licencia MIT.
>
> **Privacidad.**
> - No guardamos los nombres ni los correos: se usan solo para hacer el sorteo
>   y enviar las asignaciones, y se descartan al terminar.
> - Usamos estadísticas de uso anónimas y sin cookies (Umami), que no incluyen
>   nombres ni correos.
> - Usamos Google reCAPTCHA para proteger el sitio contra bots; se aplican la
>   [Política de Privacidad](https://policies.google.com/privacy) y los
>   [Términos del Servicio](https://policies.google.com/terms) de Google.
>
> Los detalles están en nuestra
> [política de privacidad](https://thetastydev.com/es/privacy/).

El nombre y el correo vienen de `NEXT_PUBLIC_RESPONSABLE` y
`NEXT_PUBLIC_CONTACTO_CORREO`; los valores de arriba son los de producción.

Decisiones cerradas: dominio `thetastydev.com`, tono recomendado y fecha de
"Última actualización" al pie de los términos (constante `FECHA_AVISO` en
`src/lib/configuracion.ts`: actualizarla cada vez que cambie el texto).
El texto vive en `src/components/AvisoLegal.tsx`.

> Ojo: el README del repo de experimentos enlaza el blog como
> `thetasydev.com` (sin la segunda "t"); conviene corregirlo allá.

## 4. Enlace al repositorio

- [x] **REP-1** El enlace "Código fuente" en el footer usa
  `NEXT_PUBLIC_REPO_URL`. Si la variable no está, no se muestra.
- [x] **REP-2** Cualquiera de las dos opciones funciona sin tocar código:
  - Repo dedicado: `https://github.com/<cuenta>/amigo-secreto`
  - Subcarpeta del repo de experimentos:
    `https://github.com/<cuenta>/aprendiendo-vibe-coding-amigo-secreto/tree/main/<carpeta>`
    En este caso la app vive en una subcarpeta, así que el `README` y el
    `LICENSE` van también en esa carpeta. Además hay que revisar que el
    `.gitignore` de la raíz no deje fuera `.env.example` y que el CI (si lo
    hay) use `working-directory`.
- [x] **REP-3** Mostrar la versión de la app (de `package.json`) junto al enlace.

## 5. Seguridad HTTP y calidad

- [x] **SEG-1** Cabeceras en `next.config.ts` → `headers()`:
  - `Content-Security-Policy` que permita `https://www.google.com` y
    `https://www.gstatic.com` (script y frame de reCAPTCHA) y el script inline
    del tema (por hash o nonce).
  - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
    `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`
    y `Permissions-Policy`.
- [x] **SEG-2** Páginas `not-found.tsx` y `error.tsx` en español.
- [x] **SEG-3** Metadatos: Open Graph, `robots.ts`, ícono y `metadataBase`.
- [x] **SEG-4** Timeouts del transporte SMTP (`connectionTimeout`,
  `socketTimeout`) para que la petición no quede colgada.
- [x] **SEG-5** Mensaje claro cuando el envío queda a medias (ver "Sin
  garantías" en el aviso).
- [~] **SEG-6** Revisión de accesibilidad con Lighthouse y axe: el modal y la
  casilla tienen que poder usarse con teclado.
- [x] **SEG-7** Endpoint `/api/salud` (200, sin datos) para monitorear con
  UptimeRobot o similar. Sin analítica.

**Pruebas (obligatorias según `AGENTS.md`):** `recaptcha.test.ts` con `fetch`
simulado (éxito, puntaje bajo, acción u hostname incorrectos, error de red,
secreto ausente, bypass en desarrollo); casos nuevos en `validacion.test.ts`
(límites y URL en nombres); `route.test.ts` (403, 413, 415, 429, 503); un
módulo `limite.test.ts`; `AvisoLegal.test.tsx` (abre, cierra, `Esc`); y
`SorteoApp.test.tsx` (línea de consentimiento con enlace al modal, máximo de
participantes, token enviado).

## 6. Correo (SMTP del hosting)

- [ ] **MAIL-1** Crear el buzón `no-responder@<dominio>` en cPanel → Cuentas de
  correo.
- [ ] **MAIL-2** cPanel → *Email Deliverability*: dejar **SPF** y **DKIM** en
  estado válido.
- [ ] **MAIL-3** Agregar un registro **DMARC** (TXT `_dmarc.<dominio>`),
  partiendo con `v=DMARC1; p=none; rua=mailto:<contacto>` y endureciéndolo
  después.
- [ ] **MAIL-4** Consultar el **límite de envíos por hora** del plan (suele
  estar entre 100 y 500). Con 20 participantes por sorteo, ajustar
  `LIMITE_SORTEOS_POR_IP` para no agotarlo.
- [ ] **MAIL-5** Usar `SMTP_HOST=mail.<dominio>` y no `localhost`, para que el
  certificado TLS sea válido.
- [ ] **MAIL-6** Probar la entrega a Gmail, Outlook y Hotmail: que llegue a la
  bandeja de entrada y que el puntaje en mail-tester.com sea ≥ 9/10.

## 7. Pipeline de Azure DevOps (`azure-pipelines.yml`)

- [x] **BLD-1** `output: "standalone"` en `next.config.ts` (y
  `images.unoptimized`, que permite quitar `sharp` del paquete).
- [x] **BLD-2** Compilar **fuera del hosting**, en el agente de Azure DevOps con
  Node `22.x`. El plan compartido limita la RAM (LVE) y `next build` podría
  quedarse sin memoria en el servidor.
- [x] **BLD-3** Etapa **Build** (`set -euo pipefail`): `npm ci`, lint, `tsc`,
  pruebas y `next build`; copia `.next/static` (y `public/` si existe) y
  `deploy/inicio.js` al standalone, escribe `DEPLOY_ID`, quita `sharp`/`@img`
  y cualquier `.env*`, falla si hay symlinks y publica `release.zip` en el
  artifact `release`. Falla si falta `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`.
- [x] **BLD-4** Etapa **Deploy** (único ambiente, `lockBehavior: sequential`):
  `curl` por FTPS con TLS verificado sube `inbox/release.zip.part` y lo
  renombra a `release.zip` (RNFR/RNTO). El cron ejecuta `deploy.sh` (ver
  BLD-8) y el pipeline consulta `https://$SITE_URL/api/salud` hasta 7 minutos
  hasta que `deployId == Build.BuildId`; si no llega, muestra
  `inbox/last-deploy.txt` y falla. Secuencia FTP probada en local; falta la
  primera ejecución real.
- [ ] **BLD-5** Crear en Azure DevOps los grupos de variables:
  - `build-amigo-secreto`: `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` y opcionales `NEXT_PUBLIC_MAX_PARTICIPANTES`, `NEXT_PUBLIC_REPO_URL`,
    `NEXT_PUBLIC_RESPONSABLE`, `NEXT_PUBLIC_CONTACTO_CORREO`.
  - `amigo_secreto_ftp-hosting-prd` (cuenta FTP dedicada, con raíz en la
    carpeta de la app): `FTP_HOST` (hostname **sin esquema** cuyo certificado
    sea válido: el del servidor del proveedor, `*.<proveedor>`; con
    `ftp.<dominio>` la verificación TLS falla), `FTP_USER`, `FTP_PASSWORD`
    (secreto).
  - `amigo-secreto-prd`: `FTP_APP_PATH` = raíz de la app **vista desde la
    cuenta FTP** (ver BLD-7) y `SITE_URL` (obligatoria, sin `https://`).
- [ ] **BLD-6** Crear el environment `production` y agregarle el check
  **Exclusive lock** (*Pipelines → Environments → production → ⋮ → Approvals
  and checks → +*). Junto con `lockBehavior: sequential` evita dos despliegues
  a la vez. Aprobación manual opcional.
- [ ] **BLD-7** Cuenta FTP: Pure-FTPd **encierra cada cuenta en su
  directorio** ("/" en el FTP es ese directorio), así que **no acepta rutas
  absolutas** del servidor (`/home/<usuario>/...`). Recomendado: crear una
  cuenta FTP dedicada con directorio `apps/<subdominio>.<dominio>` y usar
  `FTP_APP_PATH=/`. Alternativa: la cuenta principal de cPanel (raíz = home)
  con `FTP_APP_PATH=/apps/<subdominio>.<dominio>`, que expone todo el home.
- [ ] **BLD-8** Hosting: subir `deploy/deploy.sh` (finales LF, lo asegura
  `.gitattributes`) a la raíz de la app y crear el cron cada minuto:
  `/bin/bash <raíz>/deploy.sh >> <raíz>/deploy.log 2>&1`. El script deduce
  la raíz de su propia ubicación; está cubierto por `deploy/deploy.test.ts`.

> **Por qué la subcarpeta `app/`:** el Node Selector de CloudLinux (el entorno
> virtual `nodevenv` que muestra cPanel) **reemplaza `node_modules` de la raíz
> de la aplicación por un symlink** a su entorno virtual. El `node_modules` real
> del standalone chocaría con eso. Dentro de `app/` no hay conflicto, y el
> archivo de inicio hace `chdir` a su propia carpeta.
>
> **Zip + cron:** la versión activa solo se reemplaza cuando la nueva está
> completa y validada (`inicio.js`, `.next/BUILD_ID`, `.next/static`,
> `node_modules/next`); el corte se limita al instante del renombrado y al
> reinicio. Se conservan 3 versiones anteriores (`releases/prev-*`).
>
> **Rollback manual** (Administrador de archivos): renombrar `app/` →
> `app-mala/` y `releases/prev-<ts>/` → `app/`, y volver a guardar
> `tmp/restart.txt` para que cambie su fecha. Luego revertir el commit en
> `main` para que el próximo pipeline no reinstale la versión mala.

## 8. Configuración en cPanel → Setup Node.js App

- [x] **CP-1** Versión de Node.js: **22.23.4**.
- [x] **CP-2** Modo de aplicación: **Production** (`NODE_ENV=production`).
- [x] **CP-3** Raíz de la aplicación: **`apps/<subdominio>.<dominio>`, fuera
  de `public_html`**. Dentro de `public_html` LiteSpeed servía como estáticos
  todos los archivos existentes (`/app/inicio.js`,
  `/app/.next/required-server-files.json`, `node_modules`...); tras moverla
  responden 404 (verificado el 10-12-2026). Con zip + cron también quedarían
  públicos `inbox/release.zip`, `releases/` y `deploy.log`.
- [x] **CP-4** URL de la aplicación: `<subdominio>.<dominio>`.
- [x] **CP-5** Archivo de inicio: **`app/inicio.js`** (ruta relativa a la raíz
  de la aplicación). El `server.js` del standalone (startServer de Next) **no
  arranca** con el integrador de LiteSpeed de este hosting: muere con
  "Web application could not be started". `deploy/inicio.js` usa el patrón de
  la app demo del selector (`http.createServer` + `listen`) y funciona;
  verificado en producción el 10-12-2026. **No volver a `app/server.js`.**
- [~] **CP-6** Log de la app: **no disponible en este hosting**. LiteSpeed
  ignora `PassengerAppLogFile` (el archivo nunca se crea) y el log de errores
  de Apache de la cuenta (cPanel → Errores) está vacío. Para diagnosticar
  usar la app demo o trabajos de cron (ver sección 11). Ver AVI-4 sobre no
  registrar datos personales.
- [~] **CP-7** Variables de entorno de ejecución (sección *Environment
  variables*). Sin `PORT` (ENV-3). Definidas: `SMTP_*`, `RECAPTCHA_SECRET_KEY`,
  `LIMITE_SORTEOS_POR_IP`, `RECAPTCHA_PUNTAJE_MINIMO`,
  `VENTANA_LIMITE_MINUTOS`. **Pendiente:** `SMTP_FROM` quedó como
  `"Amigo Secreto"` sin dirección; corregir a
  `Amigo Secreto <remitente@<dominio>>` antes de la prueba de humo (si no,
  el envío falla).
- [x] **CP-8** No ejecutar "Ejecutar NPM Install": el standalone trae sus
  dependencias en `app/node_modules`.
- [x] **CP-9** Crear la app en cPanel **antes** del primer pipeline (raíz,
  archivo de inicio y variables). El pipeline solo sube archivos y reinicia.
- [~] **CP-10** SSL: AutoSSL activo (HTTPS y HSTS verificados el 10-12-2026);
  falta confirmar la redirección desde HTTP en *Dominios → Forzar
  redireccionamiento HTTPS* (no se edita el `.htaccess` que genera cPanel).
- [ ] **CP-11** Mantenimiento (manual, si alguna vez hace falta): *Detener
  aplicación* en cPanel.

## 9. Prueba de humo en producción

- [~] **SMK-1** Página por HTTPS y badge de reCAPTCHA verificados el
  10-12-2026; falta revisar errores en la consola del navegador.
- [ ] **SMK-2** Un sorteo con 3 correos propios llega a la bandeja de entrada
  (no a spam) con el formato correcto.
- [ ] **SMK-3** `curl -X POST https://<subdominio>.<dominio>/api/sorteo`
  sin token responde **403**, y al repetirlo rápido aparece el **429**.
- [ ] **SMK-4** Un sorteo con 21 participantes es rechazado (400).
- [ ] **SMK-5** securityheaders.com con nota ≥ A.
- [ ] **SMK-6** El log de Passenger no contiene correos ni nombres después de
  forzar un error SMTP (por ejemplo, con una contraseña incorrecta).
- [ ] **SMK-8** Confirmar que Passenger entrega `X-Forwarded-For` (o
  `X-Real-IP`): dos sorteos desde redes distintas no deben compartir cupo.
  Si no llega, ajustar `obtenerIp` en `src/lib/limite.ts`.
- [ ] **SMK-7** El modal del aviso abre y cierra con el teclado, y el enlace al
  repositorio funciona.

## 10. Operación

- [ ] **OPS-1** Monitoreo de disponibilidad sobre `/api/salud`.
- [~] **OPS-2** Sin log de Passenger en este hosting (ver CP-6): no hay nada
  que rotar ni revisar.
- [ ] **OPS-3** Actualizar = merge a `main` (el pipeline compila, sube y
  reinicia). Volver atrás = re-ejecutar el pipeline de una build anterior.
- [ ] **OPS-4** Revisar las dependencias (`npm audit`, parches de Next) antes de
  cada temporada (noviembre).

## 11. Hallazgos del hosting (validación del 10-12-2026)

Despliegue manual desde local (zip extraído con el Administrador de
archivos). Lo aprendido del hosting:

- **El servidor web es LiteSpeed**, que **emula mod_passenger** (hasta la
  página de error "powered by Phusion Passenger"). No hay Passenger
  instalado: verificado desde un cron con `find /opt/alt /usr/local`.
- `PassengerAppLogFile` **no crea archivo** (LiteSpeed no la soporta) y el
  *Modo de aplicación* del selector solo cambia `NODE_ENV`: pasar a
  development no muestra los errores en pantalla.
- **El integrador de Node de LiteSpeed no arranca el `server.js` del
  standalone** (startServer de Next): la app muere con
  "Web application could not be started". El patrón de la app demo
  (`http.createServer` + `listen`) sí funciona: de ahí nace
  `deploy/inicio.js` (probado en local con puerto TCP y socket unix antes
  de subirlo). Sin `startServer` de por medio, la configuración se lee de
  `.next/required-server-files.json` (el standalone no trae las fuentes).
- **Raíz de documentos = estáticos:** todo archivo que exista bajo la raíz
  de documentos se sirve tal cual, aunque la ruta pertenezca a la app Node;
  por eso la raíz de la app va fuera de `public_html` (CP-3).
- **FTPS:** Pure-FTPd con `AUTH TLS`; el certificado es `*.<proveedor>`, así
  que `FTP_HOST` debe ser el hostname del servidor (BLD-5). Cada cuenta FTP
  queda encerrada en su directorio (BLD-7).
- **Sin SSH ni Terminal** en el plan: los *Trabajos de cron* ejecutan
  `jailshell` y sirven como consola de diagnóstico (arrancar la app a mano,
  `find`, `ps`). Crear, ejecutar y borrar.
- El log de errores de Apache de la cuenta (cPanel → Errores) está vacío.
- El `node` del nodevenv es un *wrapper* que inyecta las variables del
  selector (`set_env_vars.py`) antes de ejecutar el Node real.
- La cuenta trae un cron propio de soporte (escribe `cron_test.txt`): no
  tocarlo.

---

## Notas de implementación (rama `feat/productivizacion`)

- **reCAPTCHA fuera de producción:** sin `RECAPTCHA_SECRET_KEY` o con
  `RECAPTCHA_DESACTIVADO=true` la verificación se omite. En producción
  (`NODE_ENV=production`, que `inicio.js` fuerza) falla cerrado: sin secreto
  responde 503 y sin token válido 403.
- **Límite por IP:** solo cuentan los sorteos que llegan a enviar correos;
  los errores de validación no gastan cupo. Si el proxy no envía
  `X-Forwarded-For`/`X-Real-IP`, todas las solicitudes comparten la clave
  `sin-ip` (ver SMK-8).
- **Orden de controles en `POST /api/sorteo`:** 415 → 403 (Origin) → 413 →
  400 (JSON) → reCAPTCHA (403/503) → validación (400) → sorteo (400) →
  límite (429) → envío (200/502).
- **El build copia los `.env*` al standalone:** el pipeline los borra antes de
  comprimir (en el agente no hay `.env`, pero se mantiene como resguardo).
- **Paquete:** se probó localmente: `/` 200, `/api/salud` 200, 404, cabeceras
  de seguridad, 415/403/503 en la API sin secreto y 403 con secreto sin token.
  En producción (10-12-2026): `/`, `/api/salud`, 404, CSS y cabeceras en
  verde, arrancando con `inicio.js`. El envío real por SMTP queda para la
  prueba de humo (SMK-2).
- **Solo npm:** `node_modules` instalado con pnpm usa symlinks (`.pnpm`) que
  el FTP no puede subir. El pipeline usa `npm ci` sobre `package-lock.json`.

---

## Orden sugerido

1. Higiene y `.env.example` (HIG, ENV-1)
2. Protección contra abuso con pruebas (ABU)
3. Aviso legal y enlace al repo (AVI, REP)
4. Seguridad HTTP y calidad (SEG)
5. Correo (MAIL), en paralelo desde ya porque los DNS tardan en propagarse
6. Pipeline y despliegue (BLD, CP)
7. Prueba de humo (SMK) y operación (OPS)
