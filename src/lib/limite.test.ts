import { afterEach, describe, expect, it } from "vitest";
import {
  crearLimitador,
  limitadorSorteos,
  obtenerIp,
  opcionesDesdeEntorno,
  reiniciarLimitadorSorteos,
} from "@/lib/limite";

describe("crearLimitador", () => {
  function reloj(inicio = 0) {
    let actual = inicio;
    return {
      ahora: () => actual,
      avanzar: (ms: number) => {
        actual += ms;
      },
    };
  }

  it("permite hasta el máximo dentro de la ventana y luego bloquea", () => {
    const { ahora } = reloj();
    const limitador = crearLimitador({ maximo: 2, ventanaMs: 60_000, ahora });

    expect(limitador.consumir("ip")).toEqual({ permitido: true, restantes: 1 });
    expect(limitador.consumir("ip")).toEqual({ permitido: true, restantes: 0 });
    expect(limitador.consumir("ip")).toEqual({
      permitido: false,
      reintentarEnSegundos: 60,
    });
  });

  it("lleva cuentas separadas por clave", () => {
    const limitador = crearLimitador({ maximo: 1, ventanaMs: 1000 });

    expect(limitador.consumir("a").permitido).toBe(true);
    expect(limitador.consumir("b").permitido).toBe(true);
    expect(limitador.consumir("a").permitido).toBe(false);
  });

  it("libera cupos cuando los consumos salen de la ventana", () => {
    const { ahora, avanzar } = reloj();
    const limitador = crearLimitador({ maximo: 1, ventanaMs: 10_000, ahora });

    limitador.consumir("ip");
    avanzar(4_000);
    const bloqueo = limitador.consumir("ip");
    expect(bloqueo).toEqual({ permitido: false, reintentarEnSegundos: 6 });

    avanzar(6_000);
    expect(limitador.consumir("ip").permitido).toBe(true);
  });

  it("purga las claves vencidas para no crecer sin límite", () => {
    const { ahora, avanzar } = reloj();
    const limitador = crearLimitador({
      maximo: 1,
      ventanaMs: 1000,
      ahora,
      clavesAntesDePurgar: 3,
    });

    limitador.consumir("a");
    limitador.consumir("b");
    limitador.consumir("c");
    expect(limitador.tamano()).toBe(3);

    avanzar(2000);
    limitador.consumir("d");
    expect(limitador.tamano()).toBe(1);
  });
});

describe("obtenerIp", () => {
  it("toma la primera IP de x-forwarded-for", () => {
    const cabeceras = new Headers({
      "x-forwarded-for": " 203.0.113.7 , 10.0.0.1",
      "x-real-ip": "10.0.0.2",
    });
    expect(obtenerIp(cabeceras)).toBe("203.0.113.7");
  });

  it("usa x-real-ip si no hay x-forwarded-for", () => {
    expect(obtenerIp(new Headers({ "x-real-ip": "198.51.100.4" }))).toBe(
      "198.51.100.4",
    );
  });

  it("devuelve undefined sin cabeceras de proxy", () => {
    expect(obtenerIp(new Headers())).toBeUndefined();
  });
});

describe("configuración desde el entorno", () => {
  afterEach(() => {
    reiniciarLimitadorSorteos();
  });

  it("usa 5 sorteos cada 15 minutos por defecto", () => {
    expect(opcionesDesdeEntorno({} as NodeJS.ProcessEnv)).toEqual({
      maximo: 5,
      ventanaMs: 15 * 60_000,
    });
  });

  it("lee LIMITE_SORTEOS_POR_IP y VENTANA_LIMITE_MINUTOS", () => {
    expect(
      opcionesDesdeEntorno({
        LIMITE_SORTEOS_POR_IP: "3",
        VENTANA_LIMITE_MINUTOS: "60",
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual({ maximo: 3, ventanaMs: 3_600_000 });
  });

  it("comparte una instancia hasta que se reinicia", () => {
    const primero = limitadorSorteos();
    expect(limitadorSorteos()).toBe(primero);
    reiniciarLimitadorSorteos();
    expect(limitadorSorteos()).not.toBe(primero);
  });
});
