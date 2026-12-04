import { describe, expect, it } from "vitest";
import {
  leerEnteroPositivo,
  leerFraccion,
  leerTexto,
  leerUrl,
  MAX_PARTICIPANTES,
} from "@/lib/configuracion";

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
