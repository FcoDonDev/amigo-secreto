/**
 * Configuración pública de la app (variables `NEXT_PUBLIC_*`).
 *
 * Importante: Next incrusta estas variables en el bundle al ejecutar
 * `next build`, tanto en el cliente como en el servidor. Deben existir en la
 * máquina que compila; definirlas solo en cPanel no tiene efecto.
 * Cada `process.env.NEXT_PUBLIC_*` se escribe literal para que Next pueda
 * reemplazarlo.
 */

/** Valor por defecto del máximo de participantes por sorteo. */
export const MAX_PARTICIPANTES_POR_DEFECTO = 20;

/** Entero positivo desde un texto de entorno, o el valor por defecto. */
export function leerEnteroPositivo(
  crudo: string | undefined,
  porDefecto: number,
): number {
  if (crudo === undefined || crudo.trim() === "") return porDefecto;
  const valor = Number(crudo);
  return Number.isInteger(valor) && valor > 0 ? valor : porDefecto;
}

/** Número decimal en [0, 1] desde un texto de entorno, o el valor por defecto. */
export function leerFraccion(
  crudo: string | undefined,
  porDefecto: number,
): number {
  if (crudo === undefined || crudo.trim() === "") return porDefecto;
  const valor = Number(crudo);
  return Number.isFinite(valor) && valor >= 0 && valor <= 1 ? valor : porDefecto;
}

/** Texto no vacío desde el entorno (recortado), o el valor por defecto. */
export function leerTexto<T extends string | undefined>(
  crudo: string | undefined,
  porDefecto: T,
): string | T {
  const valor = crudo?.trim();
  return valor ? valor : porDefecto;
}

/** URL http(s) válida desde el entorno, o `undefined` si falta o es inválida. */
export function leerUrl(crudo: string | undefined): string | undefined {
  const valor = crudo?.trim();
  if (!valor) return undefined;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

/** URL https válida desde el entorno, o `undefined` (no acepta http). */
export function leerUrlHttps(crudo: string | undefined): string | undefined {
  const url = leerUrl(crudo);
  return url?.startsWith("https://") ? url : undefined;
}

/** UUID (formato 8-4-4-4-12 hexadecimal) desde el entorno, o `undefined`. */
export function leerUuid(crudo: string | undefined): string | undefined {
  const valor = crudo?.trim().toLowerCase();
  return valor &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(valor)
    ? valor
    : undefined;
}

/** Lista separada por comas (elementos recortados y no vacíos), o el defecto. */
export function leerLista(
  crudo: string | undefined,
  porDefecto: readonly string[],
): string[] {
  const valores = (crudo ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");
  return valores.length > 0 ? valores : [...porDefecto];
}

/** Máximo de participantes por sorteo (UI y API). */
export const MAX_PARTICIPANTES = leerEnteroPositivo(
  process.env.NEXT_PUBLIC_MAX_PARTICIPANTES,
  MAX_PARTICIPANTES_POR_DEFECTO,
);

/** Clave pública de reCAPTCHA v3; sin ella el cliente no solicita token. */
export const RECAPTCHA_SITE_KEY = leerTexto(
  process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
  undefined,
);

/** URL del código fuente; sin ella no se muestra el enlace. */
export const REPO_URL = leerUrl(process.env.NEXT_PUBLIC_REPO_URL);

/** Responsable del servicio que figura en los términos de uso. */
export const RESPONSABLE = leerTexto(
  process.env.NEXT_PUBLIC_RESPONSABLE,
  "Francisco Donoso",
);

/** Correo de contacto y de abuso que figura en los términos de uso. */
export const CONTACTO_CORREO = leerTexto(
  process.env.NEXT_PUBLIC_CONTACTO_CORREO,
  "contacto@thetastydev.com",
);

/** Fecha de la última actualización de los términos (ISO, se muestra en español). */
export const FECHA_AVISO = "2026-12-11";

/** Script de Umami Cloud por defecto. */
export const UMAMI_SCRIPT_URL_POR_DEFECTO = "https://cloud.umami.is/script.js";

/** Dominio de producción por defecto donde se registra la analítica. */
export const UMAMI_DOMINIOS_POR_DEFECTO = ["amigo-secreto.thetastydev.com"];

/** Política de privacidad común de los proyectos (vive en el blog). */
export const POLITICA_PRIVACIDAD_URL_POR_DEFECTO =
  "https://thetastydev.com/es/privacy/";

/**
 * ID del sitio en Umami (UUID). Sin un UUID válido la analítica queda
 * apagada: no se carga el script ni se amplía la CSP.
 */
export const UMAMI_WEBSITE_ID = leerUuid(
  process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
);

/** URL del script de Umami (solo https). */
export const UMAMI_SCRIPT_URL =
  leerUrlHttps(process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL) ??
  UMAMI_SCRIPT_URL_POR_DEFECTO;

/** Dominios en los que Umami registra visitas (`data-domains`). */
export const UMAMI_DOMINIOS = leerLista(
  process.env.NEXT_PUBLIC_UMAMI_DOMINIOS,
  UMAMI_DOMINIOS_POR_DEFECTO,
);

/**
 * Origen del script de analítica para la CSP, o `undefined` si la analítica
 * está apagada.
 */
export const ORIGEN_ANALITICA = UMAMI_WEBSITE_ID
  ? new URL(UMAMI_SCRIPT_URL).origin
  : undefined;

/** Política de privacidad detallada (en el blog thetastydev.com). */
export const POLITICA_PRIVACIDAD_URL =
  leerUrlHttps(process.env.NEXT_PUBLIC_POLITICA_PRIVACIDAD_URL) ??
  POLITICA_PRIVACIDAD_URL_POR_DEFECTO;

/** Nombre de la acción de reCAPTCHA que el cliente y el servidor comparten. */
export const ACCION_RECAPTCHA = "sorteo";

/** Largo máximo del nombre de un participante. */
export const LARGO_MAXIMO_NOMBRE = 60;

/** Largo máximo de un correo (RFC 5321). */
export const LARGO_MAXIMO_CORREO = 254;

/** Largo máximo del nombre del evento u organizador. */
export const LARGO_MAXIMO_EVENTO = 80;
