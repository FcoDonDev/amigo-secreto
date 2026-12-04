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

/** Responsable del servicio que figura en el aviso de uso y privacidad. */
export const RESPONSABLE = leerTexto(
  process.env.NEXT_PUBLIC_RESPONSABLE,
  "Francisco Donoso",
);

/** Correo de contacto y de abuso que figura en el aviso. */
export const CONTACTO_CORREO = leerTexto(
  process.env.NEXT_PUBLIC_CONTACTO_CORREO,
  "contacto@thetastydev.com",
);

/** Fecha de la última actualización del aviso (ISO, se muestra en español). */
export const FECHA_AVISO = "2026-12-04";

/** Nombre de la acción de reCAPTCHA que el cliente y el servidor comparten. */
export const ACCION_RECAPTCHA = "sorteo";

/** Largo máximo del nombre de un participante. */
export const LARGO_MAXIMO_NOMBRE = 60;

/** Largo máximo de un correo (RFC 5321). */
export const LARGO_MAXIMO_CORREO = 254;

/** Largo máximo del nombre del evento u organizador. */
export const LARGO_MAXIMO_EVENTO = 80;
