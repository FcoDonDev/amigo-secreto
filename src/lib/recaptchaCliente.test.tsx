import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ID_SCRIPT,
  cargarRecaptcha,
  obtenerTokenRecaptcha,
  reiniciarCargaRecaptcha,
} from "@/lib/recaptchaCliente";

/** grecaptcha falso que resuelve `ready` al instante. */
function grecaptchaFalso(token = "token-prueba") {
  return {
    ready: vi.fn((callback: () => void) => callback()),
    execute: vi.fn(async () => token),
  };
}

afterEach(() => {
  delete window.grecaptcha;
  document.getElementById(ID_SCRIPT)?.remove();
  reiniciarCargaRecaptcha();
});

describe("obtenerTokenRecaptcha", () => {
  it("sin clave pública no carga nada y devuelve undefined", async () => {
    expect(await obtenerTokenRecaptcha(undefined, "sorteo")).toBeUndefined();
    expect(document.getElementById(ID_SCRIPT)).toBeNull();
  });

  it("usa grecaptcha si ya está cargado y pide la acción indicada", async () => {
    const falso = grecaptchaFalso("abc");
    window.grecaptcha = falso;

    expect(await obtenerTokenRecaptcha("clave", "sorteo")).toBe("abc");
    expect(falso.execute).toHaveBeenCalledWith("clave", { action: "sorteo" });
    expect(document.getElementById(ID_SCRIPT)).toBeNull();
  });

  it("inyecta el script una sola vez y espera su carga", async () => {
    const primera = obtenerTokenRecaptcha("clave pública", "sorteo");
    const segunda = cargarRecaptcha("clave pública");

    const scripts = document.querySelectorAll(`#${ID_SCRIPT}`);
    expect(scripts).toHaveLength(1);
    expect((scripts[0] as HTMLScriptElement).src).toBe(
      "https://www.google.com/recaptcha/api.js?render=clave%20p%C3%BAblica",
    );

    window.grecaptcha = grecaptchaFalso("xyz");
    scripts[0]!.dispatchEvent(new Event("load"));

    expect(await primera).toBe("xyz");
    expect(await segunda).toBe(window.grecaptcha);
  });

  it("rechaza si el script falla y permite reintentar", async () => {
    const intento = obtenerTokenRecaptcha("clave", "sorteo");
    document.getElementById(ID_SCRIPT)!.dispatchEvent(new Event("error"));

    await expect(intento).rejects.toThrow("No se pudo cargar reCAPTCHA.");
    expect(document.getElementById(ID_SCRIPT)).toBeNull();

    const reintento = obtenerTokenRecaptcha("clave", "sorteo");
    expect(document.getElementById(ID_SCRIPT)).not.toBeNull();
    window.grecaptcha = grecaptchaFalso("de-nuevo");
    document.getElementById(ID_SCRIPT)!.dispatchEvent(new Event("load"));
    expect(await reintento).toBe("de-nuevo");
  });
});
