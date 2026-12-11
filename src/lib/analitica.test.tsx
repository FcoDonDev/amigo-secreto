import { afterEach, describe, expect, it, vi } from "vitest";
import { registrarEvento } from "@/lib/analitica";

afterEach(() => {
  delete window.umami;
});

describe("registrarEvento", () => {
  it("sin Umami cargado no hace nada ni lanza", () => {
    expect(() =>
      registrarEvento("amigo-secreto:sorteo_fallido", { estado: 0 }),
    ).not.toThrow();
  });

  it("con Umami llama a track con el nombre y los datos", () => {
    const track = vi.fn();
    window.umami = { track };
    const datos = {
      participantes: 3,
      tipo: "multiple" as const,
      cantidadAmigos: 2,
      exclusiones: true,
    };

    registrarEvento("amigo-secreto:sorteo_enviado", datos);

    expect(track).toHaveBeenCalledWith("amigo-secreto:sorteo_enviado", datos);
  });

  it("si track lanza, el error no se propaga", () => {
    window.umami = {
      track: vi.fn(() => {
        throw new Error("fallo de Umami");
      }),
    };
    expect(() =>
      registrarEvento("amigo-secreto:sorteo_fallido", { estado: 502 }),
    ).not.toThrow();
  });

  it("el tipado rechaza eventos y propiedades no permitidos", () => {
    const track = vi.fn();
    window.umami = { track };
    // @ts-expect-error nombre de evento no permitido.
    registrarEvento("otro", { estado: 1 });
    // @ts-expect-error texto libre (podría ser un dato personal).
    registrarEvento("amigo-secreto:sorteo_fallido", { estado: "ana@x.cl" });
    registrarEvento("amigo-secreto:sorteo_fallido", {
      estado: 400,
      // @ts-expect-error propiedad no declarada.
      correo: "ana@x.cl",
    });
    expect(track).toHaveBeenCalledTimes(3);
  });
});
