import { afterEach, describe, expect, it, vi } from "vitest";
import {
  leerEnteroPositivo,
  leerFraccion,
  leerTexto,
  leerLista,
  leerUrl,
  leerUrlHttps,
  leerUuid,
  MAX_PARTICIPANTES,
  ORIGEN_ANALITICA,
  POLITICA_PRIVACIDAD_URL,
  UMAMI_DOMINIOS,
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
} from "@/lib/configuracion";

const ID_UMAMI = "3699f40e-2284-4d47-8e43-ea39dd0edce5";

describe("leerEnteroPositivo", () => {
  it("devuelve el entero cuando es válido", () => {
    expect(leerEnteroPositivo("30", 20)).toBe(30);
    expect(leerEnteroPositivo(" 7 ", 20)).toBe(7);
  });

  it.each([undefined, "", "  ", "0", "-3", "2.5", "abc"])(
    "usa el valor por defecto con %j",
    (crudo) => {
      expect(leerEnteroPositivo(crudo, 20)).toBe(20);
    },
  );
});

describe("leerFraccion", () => {
  it("acepta valores entre 0 y 1", () => {
    expect(leerFraccion("0", 0.5)).toBe(0);
    expect(leerFraccion("0.7", 0.5)).toBe(0.7);
    expect(leerFraccion("1", 0.5)).toBe(1);
  });

  it.each([undefined, "", "1.5", "-0.1", "x"])(
    "usa el valor por defecto con %j",
    (crudo) => {
      expect(leerFraccion(crudo, 0.5)).toBe(0.5);
    },
  );
});

describe("leerTexto", () => {
  it("recorta el valor o usa el defecto si está vacío", () => {
    expect(leerTexto("  Ana ", "x")).toBe("Ana");
    expect(leerTexto("   ", "x")).toBe("x");
    expect(leerTexto(undefined, undefined)).toBeUndefined();
  });
});

describe("leerUrl", () => {
  it("acepta URLs http(s), incluidas subcarpetas de un monorepo", () => {
    expect(leerUrl("https://github.com/cuenta/repo")).toBe(
      "https://github.com/cuenta/repo",
    );
    expect(
      leerUrl("https://github.com/cuenta/monorepo/tree/main/parte-4"),
    ).toBe("https://github.com/cuenta/monorepo/tree/main/parte-4");
  });

  it.each([undefined, "", "no es url", "javascript:alert(1)", "ftp://x.cl"])(
    "descarta valores inválidos o inseguros (%j)",
    (crudo) => {
      expect(leerUrl(crudo)).toBeUndefined();
    },
  );
});

describe("valores por defecto", () => {
  it("el máximo de participantes es 20 sin variable de entorno", () => {
    expect(MAX_PARTICIPANTES).toBe(20);
  });
});

describe("leerUrlHttps", () => {
  it("acepta solo https", () => {
    expect(leerUrlHttps("https://cloud.umami.is/script.js")).toBe(
      "https://cloud.umami.is/script.js",
    );
    expect(leerUrlHttps("http://cloud.umami.is/script.js")).toBeUndefined();
    expect(leerUrlHttps("javascript:alert(1)")).toBeUndefined();
    expect(leerUrlHttps(undefined)).toBeUndefined();
  });
});

describe("leerUuid", () => {
  it("acepta UUID (recortado y en minúsculas)", () => {
    expect(leerUuid(ID_UMAMI)).toBe(ID_UMAMI);
    expect(leerUuid(` ${ID_UMAMI.toUpperCase()} `)).toBe(ID_UMAMI);
  });

  it.each([undefined, "", "  ", "abc", `${ID_UMAMI}x`, "3699f40e228442d478e43ea39dd0edce5"])(
    "descarta %j",
    (crudo) => {
      expect(leerUuid(crudo)).toBeUndefined();
    },
  );
});

describe("leerLista", () => {
  it("separa por comas, recorta y omite vacíos", () => {
    expect(leerLista(" a.cl , b.cl,, ", ["x"])).toEqual(["a.cl", "b.cl"]);
  });

  it.each([undefined, "", " , "])("usa el defecto con %j", (crudo) => {
    expect(leerLista(crudo, ["x.cl"])).toEqual(["x.cl"]);
  });
});

describe("valores por defecto de analítica y privacidad", () => {
  it("sin variables la analítica está apagada y se usan los defectos", () => {
    expect(UMAMI_WEBSITE_ID).toBeUndefined();
    expect(ORIGEN_ANALITICA).toBeUndefined();
    expect(UMAMI_SCRIPT_URL).toBe("https://cloud.umami.is/script.js");
    expect(UMAMI_DOMINIOS).toEqual(["amigo-secreto.thetastydev.com"]);
    expect(POLITICA_PRIVACIDAD_URL).toBe("https://thetastydev.com/es/privacy/");
  });
});

describe("variables de analítica y privacidad definidas", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /** Reimporta el módulo para que lea el entorno simulado. */
  async function cargar(entorno: Record<string, string>) {
    for (const [clave, valor] of Object.entries(entorno)) {
      vi.stubEnv(clave, valor);
    }
    vi.resetModules();
    return import("@/lib/configuracion");
  }

  it("con un UUID válido activa la analítica con el origen del script", async () => {
    const c = await cargar({ NEXT_PUBLIC_UMAMI_WEBSITE_ID: ID_UMAMI });
    expect(c.UMAMI_WEBSITE_ID).toBe(ID_UMAMI);
    expect(c.ORIGEN_ANALITICA).toBe("https://cloud.umami.is");
  });

  it("con un ID inválido la analítica sigue apagada", async () => {
    const c = await cargar({ NEXT_PUBLIC_UMAMI_WEBSITE_ID: "no-es-uuid" });
    expect(c.UMAMI_WEBSITE_ID).toBeUndefined();
    expect(c.ORIGEN_ANALITICA).toBeUndefined();
  });

  it("acepta script, dominios y política propios", async () => {
    const c = await cargar({
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: ID_UMAMI,
      NEXT_PUBLIC_UMAMI_SCRIPT_URL: "https://analitica.ejemplo.cl/u.js",
      NEXT_PUBLIC_UMAMI_DOMINIOS: "a.ejemplo.cl, b.ejemplo.cl",
      NEXT_PUBLIC_POLITICA_PRIVACIDAD_URL: "https://ejemplo.cl/privacidad",
    });
    expect(c.UMAMI_SCRIPT_URL).toBe("https://analitica.ejemplo.cl/u.js");
    expect(c.ORIGEN_ANALITICA).toBe("https://analitica.ejemplo.cl");
    expect(c.UMAMI_DOMINIOS).toEqual(["a.ejemplo.cl", "b.ejemplo.cl"]);
    expect(c.POLITICA_PRIVACIDAD_URL).toBe("https://ejemplo.cl/privacidad");
  });

  it("ignora URLs sin https y usa los defectos", async () => {
    const c = await cargar({
      NEXT_PUBLIC_UMAMI_SCRIPT_URL: "http://inseguro.cl/u.js",
      NEXT_PUBLIC_POLITICA_PRIVACIDAD_URL: "javascript:alert(1)",
    });
    expect(c.UMAMI_SCRIPT_URL).toBe("https://cloud.umami.is/script.js");
    expect(c.POLITICA_PRIVACIDAD_URL).toBe("https://thetastydev.com/es/privacy/");
  });
});
