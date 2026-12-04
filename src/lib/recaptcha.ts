import { ACCION_RECAPTCHA, leerFraccion } from "@/lib/configuracion";

/** Endpoint oficial de verificación de reCAPTCHA. */
export const URL_VERIFICACION =
  "https://www.google.com/recaptcha/api/siteverify";

/** Tiempo máximo de espera de la verificación con Google. */
const TIEMPO_ESPERA_MS = 5000;

/** Largo máximo razonable de un token (evita reenviar cuerpos enormes). */
const LARGO_MAXIMO_TOKEN = 4000;

export type ResultadoRecaptcha =
  | { ok: true }
  | { ok: false; estado: 403 | 503; motivo: string };

/** Respuesta de `siteverify` (solo los campos que se usan). */
interface RespuestaSiteverify {
  success?: boolean;
  score?: number;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export interface OpcionesVerificacion {
  /** IP del cliente; Google la usa como señal adicional (opcional). */
  ip?: string;
  /** Host desde el que se resolvió el token; si se indica, debe coincidir. */
  hostnameEsperado?: string;
  /** Variables de entorno (inyectables en pruebas). */
  entorno?: NodeJS.ProcessEnv;
  /** Implementación de `fetch` (inyectable en pruebas). */
  fetch?: typeof fetch;
}

const RECHAZO: ResultadoRecaptcha = {
  ok: false,
  estado: 403,
  motivo:
    "No pudimos verificar que la solicitud viene de una persona. Recarga la página y vuelve a intentarlo.",
};

const NO_DISPONIBLE: ResultadoRecaptcha = {
  ok: false,
  estado: 503,
  motivo:
    "La verificación anti-bots no está disponible en este momento. Vuelve a intentarlo en unos minutos.",
};

/**
 * Verifica un token de reCAPTCHA v3 contra Google.
 *
 * Exige `success`, la acción `sorteo`, el hostname esperado (si se indica) y
 * un puntaje mayor o igual que `RECAPTCHA_PUNTAJE_MINIMO` (0.5 por defecto).
 *
 * Falla cerrado en producción: sin `RECAPTCHA_SECRET_KEY` responde 503.
 * Fuera de producción, sin secreto o con `RECAPTCHA_DESACTIVADO=true`, la
 * verificación se omite para facilitar el desarrollo y las pruebas.
 */
export async function verificarRecaptcha(
  token: unknown,
  opciones: OpcionesVerificacion = {},
): Promise<ResultadoRecaptcha> {
  const entorno = opciones.entorno ?? process.env;
  const enProduccion = entorno.NODE_ENV === "production";
  const secreto = entorno.RECAPTCHA_SECRET_KEY?.trim();

  if (!enProduccion && (entorno.RECAPTCHA_DESACTIVADO === "true" || !secreto)) {
    return { ok: true };
  }
  if (!secreto) {
    console.error("reCAPTCHA: falta RECAPTCHA_SECRET_KEY en producción.");
    return NO_DISPONIBLE;
  }

  if (
    typeof token !== "string" ||
    token.trim() === "" ||
    token.length > LARGO_MAXIMO_TOKEN
  ) {
    return RECHAZO;
  }

  const parametros = new URLSearchParams({ secret: secreto, response: token });
  if (opciones.ip) parametros.set("remoteip", opciones.ip);

  let datos: RespuestaSiteverify;
  try {
    const respuesta = await (opciones.fetch ?? fetch)(URL_VERIFICACION, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: parametros.toString(),
      signal: AbortSignal.timeout(TIEMPO_ESPERA_MS),
    });
    if (!respuesta.ok) {
      console.error(`reCAPTCHA: siteverify respondió ${respuesta.status}.`);
      return NO_DISPONIBLE;
    }
    datos = (await respuesta.json()) as RespuestaSiteverify;
  } catch (error) {
    console.error(
      "reCAPTCHA: no se pudo contactar a siteverify:",
      error instanceof Error ? error.name : "error desconocido",
    );
    return NO_DISPONIBLE;
  }

  const puntajeMinimo = leerFraccion(entorno.RECAPTCHA_PUNTAJE_MINIMO, 0.5);

  if (datos.success !== true) return RECHAZO;
  if (datos.action !== ACCION_RECAPTCHA) return RECHAZO;
  if (
    opciones.hostnameEsperado &&
    datos.hostname?.toLowerCase() !== opciones.hostnameEsperado.toLowerCase()
  ) {
    return RECHAZO;
  }
  if (typeof datos.score !== "number" || datos.score < puntajeMinimo) {
    return RECHAZO;
  }
  return { ok: true };
}
