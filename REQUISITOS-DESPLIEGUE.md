# Requisitos para el despliegue — Amigo Secreto

Lista de verificación para publicar la app en un hosting con **cPanel →
"Setup Node.js App"** (CloudLinux Node Selector + Phusion Passenger).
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
| Aviso de uso y privacidad | **Botón en el footer** que abre un **modal** |
| Node.js en el hosting | **20.20.2** (cumple el mínimo de Next 16.4, que es ≥ 20.9) |
| Tono del aviso | El recomendado (versión 2), con fecha de última actualización |
| Versión de Next | **16.4.6** (la 16.4.3 tenía avisos de seguridad; `npm audit` queda en 0) |

---

## Variables de entorno

Hay dos tipos y **la diferencia importa**:

- **De compilación (`NEXT_PUBLIC_*`)**: Next las incrusta en el bundle al
  ejecutar `next build`. Tienen que existir **en la máquina donde se compila**
  (WSL o CI). Definirlas en cPanel no tiene efecto.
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

## 3. Aviso de uso y privacidad (modal en el footer)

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

### Texto del aviso (versión 2, implementada)

> **Aviso de uso y privacidad**
>
> **Quién ofrece este servicio.** Amigo Secreto es un proyecto personal sin
> fines de lucro de Francisco Donoso (persona natural, Chile).
> Contacto: contacto@thetastydev.com.
>
> **Qué datos se usan y para qué.** Solo los nombres y correos que ingresa la
> persona organizadora, con un único fin: hacer el sorteo y enviar a cada
> participante su asignación.
>
> **No guardamos tus datos.** La información se procesa en memoria durante el
> sorteo y se descarta al terminar. No hay base de datos, no se guardan copias
> de los correos enviados ni se usan cookies propias, analítica o publicidad.
>
> **Terceros que intervienen.**
> - El servidor de correo del proveedor de hosting, que transporta los
>   mensajes.
> - Google reCAPTCHA, que protege el sitio contra bots y procesa datos técnicos
>   del dispositivo y del navegador según la
>   [Política de Privacidad](https://policies.google.com/privacy) y los
>   [Términos del Servicio](https://policies.google.com/terms) de Google.
>
> **Responsabilidad de quien organiza.** Al usar el servicio declaras tener el
> consentimiento de los participantes para usar sus nombres y correos en este
> sorteo.
>
> **Uso aceptable.** Está prohibido usar el servicio para enviar spam,
> publicidad, contenido ofensivo o engañoso, o escribir a personas que no
> participan en el sorteo. Hay límites de uso automáticos.
>
> **Sin garantías ni soporte.** El servicio se ofrece gratis y "tal cual", sin
> garantía de disponibilidad, de entrega de correos ni de resultados, y sin
> soporte. Si un envío falla, repite el sorteo: es posible que algunas personas
> reciban más de un correo y vale el más reciente.
>
> **Tus derechos.** Como no se conservan datos, no hay información que
> consultar, corregir o eliminar después del sorteo. Ante cualquier consulta,
> escribe al correo de contacto.
>
> **Código abierto.** El código fuente está disponible en `<NEXT_PUBLIC_REPO_URL>`
> bajo licencia MIT.

El nombre y el correo vienen de `NEXT_PUBLIC_RESPONSABLE` y
`NEXT_PUBLIC_CONTACTO_CORREO`; los valores de arriba son los de producción.

Decisiones cerradas: dominio `thetastydev.com`, tono recomendado y fecha de
"Última actualización" al pie del aviso (constante `FECHA_AVISO` en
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

## 7. Compilación y empaquetado

- [x] **BLD-1** `output: "standalone"` en `next.config.ts`.
- [~] **BLD-2** Compilar **fuera del hosting** (WSL o GitHub Actions). El plan
  compartido limita la RAM (LVE) y `next build` con Turbopack puede quedarse
  sin memoria. Conviene compilar con **Node 20** (`nvm use 20`) para igualar el
  entorno de ejecución.
  *Estado:* el script avisa si no se compila con Node 20. El paquete de prueba
  se compiló con Node 24 en WSL; falta repetirlo con Node 20.
- [x] **BLD-3** Script `scripts/empaquetar.sh`:
  1. `npm ci`
  2. `npm run lint`, `npx tsc --noEmit`, `npm run test`
  3. `npm run build` (con las variables `NEXT_PUBLIC_*` definidas)
  4. Copiar `public/` → `.next/standalone/public/` y `.next/static/` →
     `.next/standalone/.next/static/`
  5. Armar `dist/amigo-secreto-<versión>.tar.gz` (sin `.env`) con esta estructura:

     ```
     server.js          ← archivo de inicio para Passenger (1 línea)
     app/               ← contenido de .next/standalone
       server.js
       node_modules/
       .next/
       public/
     ```

     y el `server.js` de la raíz: `require("./app/server.js");`
- [x] **BLD-4** Verificar el paquete en local:
  `NODE_ENV=production node server.js` y una prueba de la página y de la API.

> **Por qué la subcarpeta `app/`:** el Node Selector de CloudLinux (el entorno
> virtual `nodevenv` que muestra cPanel) **reemplaza `node_modules` de la raíz
> de la aplicación por un symlink** a su entorno virtual. El `node_modules` real
> del standalone chocaría con eso. Dentro de `app/` no hay conflicto, y el
> `server.js` de Next hace `chdir` a su propia carpeta.
>
> **Plan B** (si lo anterior falla): subir `package.json` + `.next/` +
> `public/`, ejecutar **"Ejecutar NPM Install"** desde cPanel (solo instala las
> dependencias de producción en el entorno virtual) y usar un archivo de inicio
> que arranque `next start` de forma programática.

## 8. Configuración en cPanel → Setup Node.js App

- [ ] **CP-1** Versión de Node.js: **20.20.2**.
- [ ] **CP-2** Modo de aplicación: **Production** (`NODE_ENV=production`).
- [ ] **CP-3** Raíz de la aplicación: **fuera de `public_html`**, p. ej.
  `apps/amigo-secreto`. Si queda dentro de `public_html`, Apache podría servir
  directamente archivos como `.env`, el código o `node_modules` a través del
  dominio principal.
- [ ] **CP-4** URL de la aplicación: `<subdominio>.<dominio>`.
- [ ] **CP-5** Archivo de inicio: `server.js` (el de la raíz, ver BLD-3).
- [ ] **CP-6** Archivo de log de Passenger: fuera de `public_html`, p. ej.
  `logs/amigo-secreto-passenger.log`. Ver AVI-4 sobre no registrar datos
  personales.
- [ ] **CP-7** Variables de entorno de ejecución (sección *Environment
  variables*). Sin `PORT` (ENV-3).
- [ ] **CP-8** No hace falta "Ejecutar NPM Install" con el standalone (solo
  en el plan B).
- [ ] **CP-9** Subir y descomprimir el `.tar.gz` con el Administrador de archivos (o
  SSH/SFTP) y luego **Reiniciar**.
- [ ] **CP-10** SSL: AutoSSL activo para `<subdominio>.<dominio>` y redirección
  a HTTPS (*Dominios → Force HTTPS Redirect*, o `.htaccess`).

## 9. Prueba de humo en producción

- [ ] **SMK-1** La página carga por HTTPS sin errores en la consola y aparece
  el badge de reCAPTCHA (o el texto legal si se oculta).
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
- [ ] **OPS-2** Rotación o revisión periódica del log de Passenger.
- [ ] **OPS-3** Procedimiento de actualización: empaquetar, subir, reemplazar
  `app/` y reiniciar. Volver atrás = conservar el `.tar.gz` anterior.
- [ ] **OPS-4** Revisar las dependencias (`npm audit`, parches de Next) antes de
  cada temporada (noviembre).

---

## Notas de implementación (rama `feat/productivizacion`)

- **reCAPTCHA fuera de producción:** sin `RECAPTCHA_SECRET_KEY` o con
  `RECAPTCHA_DESACTIVADO=true` la verificación se omite. En producción
  (`NODE_ENV=production`, que `server.js` fuerza) falla cerrado: sin secreto
  responde 503 y sin token válido 403.
- **Límite por IP:** solo cuentan los sorteos que llegan a enviar correos;
  los errores de validación no gastan cupo. Si el proxy no envía
  `X-Forwarded-For`/`X-Real-IP`, todas las solicitudes comparten la clave
  `sin-ip` (ver SMK-8).
- **Orden de controles en `POST /api/sorteo`:** 415 → 403 (Origin) → 413 →
  400 (JSON) → reCAPTCHA (403/503) → validación (400) → sorteo (400) →
  límite (429) → envío (200/502).
- **El build copia `.env` al standalone:** `scripts/empaquetar.sh` lo elimina
  y falla si algún `.env` queda dentro del paquete.
- **Paquete:** `npm run empaquetar` genera `dist/amigo-secreto-<versión>.tar.gz`
  (≈ 12 MB). Se probó localmente: `/` 200, `/api/salud` 200, 404, cabeceras de
  seguridad, 415/403/503 en la API sin secreto y 403 con secreto sin token.
  El envío real por SMTP queda para la prueba de humo (SMK-2).

---

## Orden sugerido

1. Higiene y `.env.example` (HIG, ENV-1)
2. Protección contra abuso con pruebas (ABU)
3. Aviso legal y enlace al repo (AVI, REP)
4. Seguridad HTTP y calidad (SEG)
5. Correo (MAIL), en paralelo desde ya porque los DNS tardan en propagarse
6. Empaquetado y despliegue (BLD, CP)
7. Prueba de humo (SMK) y operación (OPS)
