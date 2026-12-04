/**
 * Cabeceras de seguridad HTTP de la app (se aplican en `next.config.ts`).
 *
 * La CSP va sin nonces: con nonces todas las páginas pasan a renderizarse en
 * cada solicitud y se pierde el prerenderizado. Se acepta `'unsafe-inline'`
 * en scripts (Next inyecta scripts inline y está el script del tema) y se
 * limitan los orígenes a los de reCAPTCHA.
 * Ver node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md
 */

export interface Cabecera {
  key: string;
  value: string;
}

/** Orígenes que necesita reCAPTCHA v3 (script, iframe y llamadas). */
const GOOGLE = "https://www.google.com";
const GSTATIC = "https://www.gstatic.com";
const RECAPTCHA = "https://recaptcha.google.com";

/** Política de seguridad de contenido; en desarrollo permite `eval` (React). */
export function politicaContenido(esDesarrollo: boolean): string {
  const directivas = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${esDesarrollo ? " 'unsafe-eval'" : ""} ${GOOGLE} ${GSTATIC}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${GSTATIC}`,
    "font-src 'self'",
    `connect-src 'self' ${GOOGLE}`,
    `frame-src ${GOOGLE} ${RECAPTCHA}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!esDesarrollo) directivas.push("upgrade-insecure-requests");
  return directivas.join("; ");
}

/** Cabeceras para todas las rutas. HSTS solo fuera de desarrollo. */
export function cabecerasSeguridad(esDesarrollo: boolean): Cabecera[] {
  const cabeceras: Cabecera[] = [
    { key: "Content-Security-Policy", value: politicaContenido(esDesarrollo) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (!esDesarrollo) {
    cabeceras.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000",
    });
  }
  return cabeceras;
}
