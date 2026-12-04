/**
 * Cliente de reCAPTCHA v3: carga el script de Google una sola vez y obtiene
 * tokens para una acción. Sin clave pública (desarrollo) no hace nada.
 */

interface Grecaptcha {
  ready(callback: () => void): void;
  execute(siteKey: string, opciones: { action: string }): Promise<string>;
}

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

/** Identificador del `<script>` para no inyectarlo dos veces. */
export const ID_SCRIPT = "recaptcha-v3";

let carga: Promise<Grecaptcha> | undefined;

/** Carga (una vez) el script de reCAPTCHA v3 para la clave indicada. */
export function cargarRecaptcha(siteKey: string): Promise<Grecaptcha> {
  if (window.grecaptcha?.execute) return Promise.resolve(window.grecaptcha);
  if (carga) return carga;

  carga = new Promise<Grecaptcha>((resolver, rechazar) => {
    const script = document.createElement("script");
    script.id = ID_SCRIPT;
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.addEventListener("load", () => {
      if (window.grecaptcha) resolver(window.grecaptcha);
      else rechazar(new Error("reCAPTCHA no quedó disponible."));
    });
    script.addEventListener("error", () => {
      rechazar(new Error("No se pudo cargar reCAPTCHA."));
    });
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    // Permite reintentar en el próximo sorteo (p. ej. tras un corte de red).
    carga = undefined;
    document.getElementById(ID_SCRIPT)?.remove();
    throw error;
  });
  return carga;
}

/**
 * Token de reCAPTCHA para la acción indicada, o `undefined` si no hay clave
 * pública configurada. Lanza un error si el script no carga.
 */
export async function obtenerTokenRecaptcha(
  siteKey: string | undefined,
  accion: string,
): Promise<string | undefined> {
  if (!siteKey) return undefined;
  const grecaptcha = await cargarRecaptcha(siteKey);
  await new Promise<void>((resolver) => grecaptcha.ready(resolver));
  return grecaptcha.execute(siteKey, { action: accion });
}

/** Solo para pruebas: olvida la carga en curso. */
export function reiniciarCargaRecaptcha(): void {
  carga = undefined;
}
