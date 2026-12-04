import { describe, expect, it, vi } from "vitest";
import { URL_VERIFICACION, verificarRecaptcha } from "@/lib/recaptcha";

const PRODUCCION = {
  NODE_ENV: "production",
  RECAPTCHA_SECRET_KEY: "secreto",
} as unknown as NodeJS.ProcessEnv;

/** `fetch` falso que responde a siteverify con el cuerpo indicado. */
function googleResponde(cuerpo: unknown, estado = 200) {
  return vi.fn<typeof fetch>(async () =>
    new Response(JSON.stringify(cuerpo), { status: estado }),
  );
}

const VALIDA = {
  success: true,
  score: 0.9,
  action: "sorteo",
  hostname: "amigo.ejemplo.cl",
};

describe("verificarRecaptcha", () => {
  it("acepta un token válido y envía secreto, token e IP a Google", async () => {
    const fetchFalso = googleResponde(VALIDA);

    const resultado = await verificarRecaptcha("token-ok", {
      entorno: PRODUCCION,
      fetch: fetchFalso,
      ip: "203.0.113.7",
      hostnameEsperado: "amigo.ejemplo.cl",
    });

    expect(resultado).toEqual({ ok: true });
    const [url, init] = fetchFalso.mock.calls[0]!;
    expect(url).toBe(URL_VERIFICACION);
    const parametros = new URLSearchParams(String(init!.body));
    expect(parametros.get("secret")).toBe("secreto");
    expect(parametros.get("response")).toBe("token-ok");
    expect(parametros.get("remoteip")).toBe("203.0.113.7");
  });

  it.each([
    ["success falso", { ...VALIDA, success: false }],
    ["acción distinta", { ...VALIDA, action: "login" }],
    ["hostname distinto", { ...VALIDA, hostname: "otro.cl" }],
    ["puntaje bajo", { ...VALIDA, score: 0.3 }],
    ["sin puntaje", { ...VALIDA, score: undefined }],
  ])("rechaza con 403: %s", async (_caso, cuerpo) => {
    const resultado = await verificarRecaptcha("token", {
      entorno: PRODUCCION,
      fetch: googleResponde(cuerpo),
      hostnameEsperado: "amigo.ejemplo.cl",
    });
    expect(resultado).toMatchObject({ ok: false, estado: 403 });
  });

  it("respeta RECAPTCHA_PUNTAJE_MINIMO", async () => {
    const entorno = {
      ...PRODUCCION,
      RECAPTCHA_PUNTAJE_MINIMO: "0.2",
    } as NodeJS.ProcessEnv;
    const resultado = await verificarRecaptcha("token", {
      entorno,
      fetch: googleResponde({ ...VALIDA, score: 0.3 }),
    });
    expect(resultado).toEqual({ ok: true });
  });

  it.each([undefined, "", "   ", 42, "x".repeat(4001)])(
    "rechaza tokens ausentes o inválidos sin llamar a Google (%j)",
    async (token) => {
      const fetchFalso = googleResponde(VALIDA);
      const resultado = await verificarRecaptcha(token, {
        entorno: PRODUCCION,
        fetch: fetchFalso,
      });
      expect(resultado).toMatchObject({ ok: false, estado: 403 });
      expect(fetchFalso).not.toHaveBeenCalled();
    },
  );

  it("responde 503 si Google falla o no responde", async () => {
    const silencio = vi.spyOn(console, "error").mockImplementation(() => {});

    const caido = await verificarRecaptcha("token", {
      entorno: PRODUCCION,
      fetch: googleResponde({}, 500),
    });
    const sinRed = await verificarRecaptcha("token", {
      entorno: PRODUCCION,
      fetch: vi.fn<typeof fetch>(async () => {
        throw new TypeError("fetch failed");
      }),
    });

    expect(caido).toMatchObject({ ok: false, estado: 503 });
    expect(sinRed).toMatchObject({ ok: false, estado: 503 });
    silencio.mockRestore();
  });

  it("falla cerrado en producción sin clave secreta", async () => {
    const silencio = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFalso = googleResponde(VALIDA);

    const resultado = await verificarRecaptcha("token", {
      entorno: { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv,
      fetch: fetchFalso,
    });

    expect(resultado).toMatchObject({ ok: false, estado: 503 });
    expect(fetchFalso).not.toHaveBeenCalled();
    silencio.mockRestore();
  });

  it("en producción ignora RECAPTCHA_DESACTIVADO", async () => {
    const resultado = await verificarRecaptcha(undefined, {
      entorno: { ...PRODUCCION, RECAPTCHA_DESACTIVADO: "true" },
      fetch: googleResponde(VALIDA),
    });
    expect(resultado).toMatchObject({ ok: false, estado: 403 });
  });

  it("fuera de producción se omite sin secreto o con RECAPTCHA_DESACTIVADO", async () => {
    const fetchFalso = googleResponde(VALIDA);

    expect(
      await verificarRecaptcha(undefined, {
        entorno: { NODE_ENV: "development" } as unknown as NodeJS.ProcessEnv,
        fetch: fetchFalso,
      }),
    ).toEqual({ ok: true });
    expect(
      await verificarRecaptcha(undefined, {
        entorno: {
          NODE_ENV: "development",
          RECAPTCHA_SECRET_KEY: "secreto",
          RECAPTCHA_DESACTIVADO: "true",
        } as unknown as NodeJS.ProcessEnv,
        fetch: fetchFalso,
      }),
    ).toEqual({ ok: true });
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("fuera de producción con secreto y sin bypass sí verifica", async () => {
    const resultado = await verificarRecaptcha(undefined, {
      entorno: {
        NODE_ENV: "development",
        RECAPTCHA_SECRET_KEY: "secreto",
      } as unknown as NodeJS.ProcessEnv,
      fetch: googleResponde(VALIDA),
    });
    expect(resultado).toMatchObject({ ok: false, estado: 403 });
  });
});
