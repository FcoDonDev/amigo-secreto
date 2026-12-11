# 🎅 Amigo Secreto

Aplicación web para organizar un sorteo de amigo secreto.

El organizador registra los participantes (nombre + correo), ejecuta el sorteo
y cada persona recibe **por correo**, y de forma privada, el nombre de su
asignado.

## Reglas implementadas

- Mínimo de 2 participantes.
- Nadie queda asignado a sí mismo (el sorteo genera un *derangement*).
- Todos regalan exactamente una vez y todos reciben exactamente una vez.
- Cada correo contiene exclusivamente la asignación de su destinatario.
- Correos duplicados no son admitidos.
- Máximo de 20 participantes por sorteo (configurable con
  `NEXT_PUBLIC_MAX_PARTICIPANTES`).
- Nombres de hasta 60 caracteres, sin enlaces ni saltos de línea; correos de
  hasta 254 caracteres.

### Exclusiones entre participantes

- El organizador puede definir pares de participantes que no pueden tocarse
  (parejas, familiares directos…). La exclusión vale en **ambas
  direcciones**: si A–B quedan excluidos, ni A regala a B ni B a A.
- El sorteo respeta las exclusiones y sigue garantizando el *derangement*.
- Si con las exclusiones no existe un reparto posible, la API responde 400 y
  el organizador debe revisar los pares o agregar más participantes (no se
  envió ningún correo).

### Monto sugerido

- El organizador puede definir un monto sugerido por regalo: un solo valor
  (mínimo) o un rango (mínimo y máximo). Es opcional.
- Si está definido, cada correo anuncia "Monto sugerido del regalo: 10" o
  "Monto sugerido del regalo: entre 10 y 20".

### Cantidad de amigos secretos

- El sorteo puede ser **individual** (clásico) o **multiple**.
- En el modo múltiple el organizador define la cantidad K de amigos secretos
  (mínimo 2, máximo n−1): cada participante regala y recibe exactamente K
  regalos, a personas distintas y sin repetir parejas.
- Las exclusiones y las reglas de no autoasignación se respetan igual en
  ambos modos. Con 2+ regalos cada correo lista los K asignados de su
  destinatario.

### Nombre del evento

- Opcional (hasta 80 caracteres, sin enlaces). Aparece en el asunto y en el
  cuerpo del correo para que cada participante reconozca el sorteo.

### Protección contra abuso y privacidad

- **reCAPTCHA v3** invisible antes de cada sorteo; la API verifica el token
  (acción `sorteo`, hostname y puntaje).
- **Límite por IP**: 5 sorteos enviados cada 15 minutos por defecto.
- La API rechaza cuerpos de más de 32 KB, contenido que no sea JSON y
  solicitudes de otro origen.
- **Términos de uso** en un modal (pie de página y junto al botón de
  sortear), con un resumen de privacidad. La política de privacidad completa
  es común a todos los proyectos y vive en el blog
  ([thetastydev.com/es/privacy/](https://thetastydev.com/es/privacy/)); el pie
  la enlaza como "Privacidad". No se guardan datos y los logs no registran
  correos.
- **Analítica sin cookies** con [Umami Cloud](https://umami.is) (sin banner),
  solo si se define `NEXT_PUBLIC_UMAMI_WEBSITE_ID`. Registra visitas en el
  dominio de producción y dos eventos anónimos: `amigo-secreto:sorteo_enviado`
  (número de participantes, tipo, cantidad de amigos y si hubo exclusiones) y
  `amigo-secreto:sorteo_fallido` (código HTTP o `0` sin red). Nunca envía
  nombres, correos, nombre del evento ni montos; el tipado de
  `src/lib/analitica.ts` lo impide.

## Tecnología

- Next.js (App Router) + TypeScript
- React + Tailwind CSS
- Sin base de datos
- Envío de correos con nodemailer vía SMTP
- Google reCAPTCHA v3
- Umami Cloud (analítica sin cookies, opcional)

## Pruebas unitarias

La suite usa **Vitest**, con pruebas junto a cada módulo:

```bash
npm run test          # una pasada
npm run test:watch    # modo observación
```

- `*.test.ts` (librerías y API) corren en entorno Node; `*.test.tsx`
  (componentes) en jsdom con @testing-library.
- Cubren las reglas de negocio del sorteo (derangement, K-regularidad en el
  modo múltiple, exclusiones respetadas, casos imposibles, mínimo de 2), la
  validación de participantes y opciones, el envío de correos con el mock de
  nodemailer y toda la interfaz (agregar, eliminar, exclusiones,
  configuración, sortear, errores).
- Como opción, cobertura con `npx vitest run --coverage`.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # completa los valores SMTP
npm run dev                  # http://localhost:3000
```

En desarrollo no hace falta reCAPTCHA: sin `RECAPTCHA_SECRET_KEY` (o con
`RECAPTCHA_DESACTIVADO=true`) la verificación se omite, y sin
`NEXT_PUBLIC_RECAPTCHA_SITE_KEY` el cliente no carga el script.

### Variables de entorno

La plantilla completa está en [`.env.example`](.env.example). Hay dos tipos:

- **De ejecución:** el servidor las lee en cada solicitud. En producción se
  definen en cPanel → Setup Node.js App → *Environment variables*.
- **De compilación (`NEXT_PUBLIC_*`):** Next las incrusta en el bundle al
  ejecutar `next build`, así que deben existir **en la máquina que compila**
  (en el pipeline, el grupo de variables `build-amigo-secreto`). Definirlas en cPanel no tiene
  efecto.

| Variable | Tipo | Descripción |
| --- | --- | --- |
| `SMTP_HOST` | ejecución | Servidor SMTP (obligatorio) |
| `SMTP_PORT` | ejecución | Puerto (587 STARTTLS por defecto; 465 implica TLS directo) |
| `SMTP_USER` / `SMTP_PASS` | ejecución | Credenciales SMTP |
| `SMTP_FROM` | ejecución | Remitente visible, p. ej. `Amigo Secreto <sorteo@ejemplo.com>` |
| `RECAPTCHA_SECRET_KEY` | ejecución | Clave secreta de reCAPTCHA v3 (obligatoria en producción) |
| `RECAPTCHA_PUNTAJE_MINIMO` | ejecución | Puntaje mínimo aceptado, `0.5` por defecto |
| `RECAPTCHA_DESACTIVADO` | ejecución | `true` omite la verificación **solo fuera de producción** |
| `LIMITE_SORTEOS_POR_IP` | ejecución | Sorteos enviados por IP en la ventana, `5` por defecto |
| `VENTANA_LIMITE_MINUTOS` | ejecución | Largo de la ventana, `15` por defecto |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | compilación | Clave pública de reCAPTCHA v3 |
| `NEXT_PUBLIC_MAX_PARTICIPANTES` | compilación | Máximo de participantes, `20` por defecto |
| `NEXT_PUBLIC_REPO_URL` | compilación | URL del código fuente (repo propio o subcarpeta de un monorepo); vacía = sin enlace |
| `NEXT_PUBLIC_RESPONSABLE` | compilación | Responsable que figura en los términos de uso |
| `NEXT_PUBLIC_CONTACTO_CORREO` | compilación | Correo de contacto de los términos de uso |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | compilación | ID (UUID) del sitio en Umami; sin él no hay analítica |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | compilación | Script de Umami (https), `https://cloud.umami.is/script.js` por defecto |
| `NEXT_PUBLIC_UMAMI_DOMINIOS` | compilación | Dominios con analítica (separados por comas), `amigo-secreto.thetastydev.com` por defecto |
| `NEXT_PUBLIC_POLITICA_PRIVACIDAD_URL` | compilación | Política de privacidad, `https://thetastydev.com/es/privacy/` por defecto |

## API

### `POST /api/sorteo`

Cuerpo:

```json
{
  "participantes": [{ "nombre": "Ana", "correo": "ana@ejemplo.com" }],
  "opciones": {
    "tipo": "individual",
    "cantidadAmigos": 3,
    "montoSugerido": { "minimo": 10, "maximo": 20 },
    "nombreEvento": "Navidad familia Pérez",
    "exclusiones": [
      { "correo1": "ana@ejemplo.com", "correo2": "berto@ejemplo.com" }
    ]
  },
  "recaptchaToken": "<token de reCAPTCHA v3>"
}
```

- `opciones` es opcional: si se omite, se sortea individual sin exclusiones.
- `montoSugerido` admite solo `minimo`, o `minimo` y `maximo` (números
  positivos, máximo ≥ mínimo).
- `recaptchaToken` es obligatorio en producción.

| Estado | Motivo |
| --- | --- |
| 200 | `{ ok: true, enviados }` |
| 400 | JSON inválido, error de validación, configuración inválida o reparto imposible |
| 403 | reCAPTCHA rechazado u origen no permitido |
| 413 | Cuerpo de más de 32 KB |
| 415 | El cuerpo no es `application/json` |
| 429 | Límite de sorteos por IP alcanzado (incluye `Retry-After`) |
| 502 | Falló el SMTP después del sorteo |
| 503 | reCAPTCHA no disponible o sin configurar en producción |

### `GET /api/salud`

Responde `{ ok: true }` para el monitoreo de disponibilidad.

## Estructura

```
src/
├── app/
│   ├── page.tsx               # Página única del organizador
│   ├── error.tsx, not-found.tsx, robots.ts
│   └── api/
│       ├── sorteo/route.ts    # POST: controles, valida, sortea y envía correos
│       └── salud/route.ts     # GET: monitoreo
├── components/                # Formulario, tabla, exclusiones, configuración,
│                              # orquestador, términos de uso (modal), pie
│                              # y script de analítica (Umami)
└── lib/
    ├── sorteo.ts              # Algoritmo de sorteo (flujo máximo, función pura)
    ├── validacion.ts          # Validación del cuerpo de la API y límites
    ├── mailer.ts              # Cliente nodemailer + plantilla del correo
    ├── configuracion.ts       # Variables NEXT_PUBLIC_* y constantes compartidas
    ├── recaptcha.ts           # Verificación de reCAPTCHA (servidor)
    ├── recaptchaCliente.ts    # Carga del script y token (navegador)
    ├── limite.ts              # Límite de sorteos por IP (en memoria)
    ├── analitica.ts           # Eventos de Umami (tipado sin datos personales)
    └── cabeceras.ts           # Cabeceras de seguridad HTTP (CSP, HSTS…)
```

Cada módulo tiene sus pruebas a su lado (`*.test.ts` / `*.test.tsx`).

## Despliegue (cPanel + Azure DevOps)

El despliegue lo hace el pipeline [`azure-pipelines.yml`](azure-pipelines.yml)
en cada push a `main`:

1. **Build** (Node 22): `npm ci`, lint, pruebas, `next build` (salida
   `standalone`) y `tsc`. Las variables `NEXT_PUBLIC_*` vienen del grupo de
   variables `build-amigo-secreto`.
2. **Deploy** (único ambiente): sube `inbox/release.zip` por FTPS; un cron del
   hosting ([`deploy/deploy.sh`](deploy/deploy.sh)) lo valida, lo instala en
   `app/` conservando las versiones anteriores y reinicia la app. El pipeline
   espera hasta que `GET /api/salud` devuelva el `deployId` de la build.

En cPanel → Setup Node.js App la app usa Node 22, archivo de inicio
**`app/inicio.js`** y las variables de ejecución (SMTP, reCAPTCHA). El
lanzador vive en [`deploy/inicio.js`](deploy/inicio.js): el hosting corre
LiteSpeed (emula mod_passenger) y su integrador de Node no arranca el
`server.js` del standalone, pero sí el patrón de la app demo
(`http.createServer` + `listen`). El `.htaccess` que genera cPanel no se
modifica. La lista completa está en
[`REQUISITOS-DESPLIEGUE.md`](REQUISITOS-DESPLIEGUE.md).

## Notas

- Si algún correo falla, la respuesta HTTP indica el error y el organizador
  puede repetir el sorteo completo (no se persiste nada, no hay reintentos).
- Para probar sin un SMTP real, se puede usar cualquier servidor de prueba
  (Mailtrap, Ethereal) configurando las variables de entorno.

## Licencia

[MIT](LICENSE) © 2026 Francisco Donoso.
