import { describe, expect, it } from "vitest";
import { cabecerasSeguridad, politicaContenido } from "@/lib/cabeceras";

function valor(cabeceras: { key: string; value: string }[], clave: string) {
  return cabeceras.find((c) => c.key === clave)?.value;
}

describe("politicaContenido", () => {
  it("permite reCAPTCHA y bloquea el embebido y los plugins", () => {
    const csp = politicaContenido(false);
    expect(csp).toContain(
      "script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com",
    );
    expect(csp).toContain(
      "frame-src https://www.google.com https://recaptcha.google.com",
    );
    expect(csp).toContain("connect-src 'self' https://www.google.com");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("solo en desarrollo permite eval y no fuerza HTTPS", () => {
    expect(politicaContenido(false)).not.toContain("'unsafe-eval'");
    expect(politicaContenido(true)).toContain("'unsafe-eval'");
    expect(politicaContenido(true)).not.toContain("upgrade-insecure-requests");
  });
});

describe("cabecerasSeguridad", () => {
  it("incluye las cabeceras básicas en producción, con HSTS", () => {
    const cabeceras = cabecerasSeguridad(false);
    expect(valor(cabeceras, "X-Content-Type-Options")).toBe("nosniff");
    expect(valor(cabeceras, "X-Frame-Options")).toBe("DENY");
    expect(valor(cabeceras, "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(valor(cabeceras, "Permissions-Policy")).toContain("camera=()");
    expect(valor(cabeceras, "Strict-Transport-Security")).toBe(
      "max-age=31536000",
    );
    expect(valor(cabeceras, "Content-Security-Policy")).toBe(
      politicaContenido(false),
    );
  });

  it("en desarrollo omite HSTS (localhost sin HTTPS)", () => {
    expect(
      valor(cabecerasSeguridad(true), "Strict-Transport-Security"),
    ).toBeUndefined();
  });
});
