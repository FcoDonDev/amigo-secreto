import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Asignacion } from "@/lib/sorteo";

// El mailer se simula: la prueba de la ruta no debe depender de SMTP real.
const mocks = vi.hoisted(() => ({
  enviarAsignaciones: vi.fn<
    (asignaciones: Asignacion[], opciones: unknown) => Promise<number>
  >(),
  verificarRecaptcha: vi.fn<
    (token: unknown, opciones: unknown) => Promise<unknown>
  >(),
}));

vi.mock("@/lib/mailer", () => ({
  enviarAsignaciones: mocks.enviarAsignaciones,
}));

// reCAPTCHA se simula: sus reglas se prueban en recaptcha.test.ts.
vi.mock("@/lib/recaptcha", () => ({
  verificarRecaptcha: mocks.verificarRecaptcha,
}));

import { POST } from "@/app/api/sorteo/route";
import { reiniciarLimitadorSorteos } from "@/lib/limite";

const DOS = [
  { nombre: "Ana", correo: "ana@ejemplo.com" },
  { nombre: "Berto", correo: "berto@ejemplo.com" },
];

function solicitud(cuerpo: unknown): Request {
  return new Request("http://localhost:3000/api/sorteo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  reiniciarLimitadorSorteos();
  mocks.enviarAsignaciones.mockResolvedValue(2);
  mocks.verificarRecaptcha.mockResolvedValue({ ok: true });
});

describe("POST /api/sorteo", () => {
  it("rechaza un cuerpo que no es JSON válido", async () => {
    const respuesta = await POST(
      new Request("http://localhost:3000/api/sorteo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{no es json",
      }),
    );

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual({
      error: "El cuerpo no es JSON válido.",
    });
  });

  it("propaga los errores de validación con estado 400", async () => {
    const casos = [
      // Correo duplicado (aunque cambie la capitalización).
      {
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Ana 2", correo: "ANA@ejemplo.com" },
        ],
      },
      // Solo un participante.
      { participantes: [{ nombre: "Ana", correo: "ana@ejemplo.com" }] },
      // Sin lista de participantes.
      { algo: true },
      // Configuración de sorteo inválida.
      {
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Berto", correo: "berto@ejemplo.com" },
        ],
        opciones: { tipo: "multiple", cantidadAmigos: 9 },
      },
    ];

    for (const cuerpo of casos) {
      const respuesta = await POST(solicitud(cuerpo));
      expect(respuesta.status).toBe(400);
      const cuerpoActual = (await respuesta.json()) as { error: string };
      expect(typeof cuerpoActual.error).toBe("string");
      expect(cuerpoActual.error.length).toBeGreaterThan(0);
      expect(mocks.enviarAsignaciones).not.toHaveBeenCalled();
    }
  });

  it("exige al menos 2 participantes para sortear", async () => {
    const respuesta = await POST(
      // Un único participante pasa la validación, pero el sorteo no puede
      // generarse y la ruta responde con el mensaje del mínimo.
      solicitud({ participantes: [{ nombre: "Ana", correo: "ana@ejemplo.com" }] }),
    );

    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual({
      error: "Se requieren al menos 2 participantes para el sorteo.",
    });
    expect(mocks.enviarAsignaciones).not.toHaveBeenCalled();
  });

  it("informa al organizador cuando las exclusiones hacen imposible el reparto", async () => {
    // Solo hay dos personas y no pueden tocarse: no existe solución.
    const respuesta = await POST(
      solicitud({
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Berto", correo: "berto@ejemplo.com" },
        ],
        opciones: {
          exclusiones: [
            { correo1: "ana@ejemplo.com", correo2: "berto@ejemplo.com" },
          ],
        },
      }),
    );

    expect(respuesta.status).toBe(400);
    const cuerpo = (await respuesta.json()) as { error: string };
    expect(cuerpo.error).toContain("No existe un reparto posible");
    expect(cuerpo.error).toContain("exclusiones");
    // Sin solución, ningún correo se envió.
    expect(mocks.enviarAsignaciones).not.toHaveBeenCalled();
  });

  it("sortea y devuelve el número de correos enviados (modo individual por omisión)", async () => {
    const respuesta = await POST(
      solicitud({
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Berto", correo: "berto@ejemplo.com" },
        ],
      }),
    );

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true, enviados: 2 });
    expect(mocks.enviarAsignaciones).toHaveBeenCalledTimes(1);

    // Las asignaciones recibidas son coherentes: 2 personas, 2 correos.
    const asignaciones = mocks.enviarAsignaciones.mock.calls[0]![0];
    expect(asignaciones).toHaveLength(2);
    expect(asignaciones[0].de.correo).toBe("ana@ejemplo.com");
    expect(asignaciones[0].de).not.toBe(asignaciones[0].para);
    expect(asignaciones[1].de).not.toBe(asignaciones[1].para);
  });

  it("normaliza los nombres y correos antes de sortear", async () => {
    await POST(
      solicitud({
        participantes: [
          { nombre: "  Ana  ", correo: " ana@ejemplo.com " },
          { nombre: "Berto ", correo: " Berto@ejemplo.com" },
        ],
      }),
    );

    // La validación recorta los campos; el sorteo trabaja con datos limpios.
    const asignaciones = mocks.enviarAsignaciones.mock.calls[0]![0];
    for (const { de } of asignaciones) {
      expect(de.nombre).not.toMatch(/^\s|\s$/);
      expect(de.correo).not.toMatch(/^\s|\s$/);
    }
  });

  it("sortea en modo múltiple con el monto sugerido llega al mailer", async () => {
    mocks.enviarAsignaciones.mockResolvedValue(3);

    const respuesta = await POST(
      solicitud({
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Berto", correo: "berto@ejemplo.com" },
          { nombre: "Carla", correo: "carla@ejemplo.com" },
        ],
        opciones: {
          tipo: "multiple",
          cantidadAmigos: 2,
          montoSugerido: { minimo: 10, maximo: 20 },
        },
      }),
    );

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ok: true, enviados: 3 });

    // El mailer recibe K*n = 6 asignaciones y el monto sugerido.
    const [asignaciones, opcionesRecibidas] = mocks.enviarAsignaciones.mock.calls[0]!;
    expect(asignaciones).toHaveLength(6);
    expect(opcionesRecibidas).toEqual({
      montoSugerido: { minimo: 10, maximo: 20 },
      nombreEvento: undefined,
    });
  });

  it("respeta exclusiones válidas y genera un sorteo posible", async () => {
    mocks.enviarAsignaciones.mockResolvedValue(4);

    const respuesta = await POST(
      solicitud({
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Berto", correo: "berto@ejemplo.com" },
          { nombre: "Carla", correo: "carla@ejemplo.com" },
          { nombre: "Dani", correo: "dani@ejemplo.com" },
        ],
        opciones: {
          exclusiones: [
            { correo1: "ana@ejemplo.com", correo2: "berto@ejemplo.com" },
          ],
        },
      }),
    );

    expect(respuesta.status).toBe(200);
    const [asignaciones] = mocks.enviarAsignaciones.mock.calls[0]!;
    for (const { de, para } of asignaciones) {
      const cruza =
        (de.correo === "ana@ejemplo.com" && para.correo === "berto@ejemplo.com") ||
        (de.correo === "berto@ejemplo.com" && para.correo === "ana@ejemplo.com");
      expect(cruza).toBe(false);
    }
  });

  it("devuelve 502 cuando el envío de correos falla", async () => {
    const silencio = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.enviarAsignaciones.mockRejectedValue(new Error("SMTP caído"));

    const respuesta = await POST(
      solicitud({
        participantes: [
          { nombre: "Ana", correo: "ana@ejemplo.com" },
          { nombre: "Berto", correo: "berto@ejemplo.com" },
        ],
      }),
    );

    expect(respuesta.status).toBe(502);
    const cuerpo = (await respuesta.json()) as { error: string };
    // El mensaje orienta al organizador a repetir el sorteo.
    expect(cuerpo.error).toContain("falló el envío");
    expect(cuerpo.error).toContain("vuelve a realizar el sorteo");
    silencio.mockRestore();
  });

  it("no registra direcciones de correo cuando falla el SMTP", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const fallo = Object.assign(
      new Error("Can't send mail - all recipients were rejected: ana@ejemplo.com"),
      { code: "EENVELOPE", rejected: ["ana@ejemplo.com"] },
    );
    mocks.enviarAsignaciones.mockRejectedValue(fallo);

    const respuesta = await POST(solicitud({ participantes: DOS }));

    expect(respuesta.status).toBe(502);
    const registrado = JSON.stringify(registro.mock.calls);
    expect(registrado).toContain("EENVELOPE");
    expect(registrado).not.toContain("@");
    registro.mockRestore();
  });
});

describe("POST /api/sorteo (controles de abuso)", () => {
  it("rechaza con 415 lo que no es JSON", async () => {
    const respuesta = await POST(
      new Request("http://localhost:3000/api/sorteo", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ participantes: DOS }),
      }),
    );
    expect(respuesta.status).toBe(415);
    expect(mocks.enviarAsignaciones).not.toHaveBeenCalled();
  });

  it("rechaza con 403 un Origin distinto del host", async () => {
    const respuesta = await POST(
      new Request("http://localhost:3000/api/sorteo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://sitio-malicioso.example",
        },
        body: JSON.stringify({ participantes: DOS }),
      }),
    );
    expect(respuesta.status).toBe(403);
    expect(mocks.enviarAsignaciones).not.toHaveBeenCalled();
  });

  it("acepta un Origin igual al host (también tras el proxy)", async () => {
    const directo = await POST(
      new Request("http://localhost:3000/api/sorteo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ participantes: DOS }),
      }),
    );
    const trasProxy = await POST(
      new Request("http://127.0.0.1:3000/api/sorteo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://amigo.ejemplo.cl",
          "X-Forwarded-Host": "amigo.ejemplo.cl",
        },
        body: JSON.stringify({ participantes: DOS }),
      }),
    );
    expect(directo.status).toBe(200);
    expect(trasProxy.status).toBe(200);
  });

  it("rechaza con 413 los cuerpos de más de 32 KB", async () => {
    const respuesta = await POST(
      solicitud({ participantes: DOS, relleno: "x".repeat(33 * 1024) }),
    );
    expect(respuesta.status).toBe(413);
    expect(mocks.verificarRecaptcha).not.toHaveBeenCalled();
  });

  it("verifica el token de reCAPTCHA con la IP y el hostname de la solicitud", async () => {
    await POST(
      new Request("http://127.0.0.1:3000/api/sorteo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "203.0.113.7, 10.0.0.1",
          "X-Forwarded-Host": "amigo.ejemplo.cl",
        },
        body: JSON.stringify({ participantes: DOS, recaptchaToken: "tok" }),
      }),
    );
    expect(mocks.verificarRecaptcha).toHaveBeenCalledWith("tok", {
      ip: "203.0.113.7",
      hostnameEsperado: "amigo.ejemplo.cl",
    });
  });

  it.each([
    [403, "No pudimos verificar que la solicitud viene de una persona."],
    [503, "La verificación anti-bots no está disponible."],
  ])("propaga el rechazo de reCAPTCHA (%i) sin sortear", async (estado, motivo) => {
    mocks.verificarRecaptcha.mockResolvedValue({ ok: false, estado, motivo });

    const respuesta = await POST(solicitud({ participantes: DOS }));

    expect(respuesta.status).toBe(estado);
    expect(await respuesta.json()).toEqual({ error: motivo });
    expect(mocks.enviarAsignaciones).not.toHaveBeenCalled();
  });

  it("limita los sorteos enviados por IP con 429 y Retry-After", async () => {
    const desde = (ip: string) =>
      new Request("http://localhost:3000/api/sorteo", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
        body: JSON.stringify({ participantes: DOS }),
      });

    for (let i = 0; i < 5; i++) {
      expect((await POST(desde("198.51.100.1"))).status).toBe(200);
    }
    const bloqueada = await POST(desde("198.51.100.1"));
    expect(bloqueada.status).toBe(429);
    expect(Number(bloqueada.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(((await bloqueada.json()) as { error: string }).error).toContain(
      "límite de sorteos",
    );
    expect(mocks.enviarAsignaciones).toHaveBeenCalledTimes(5);

    // Otra IP no se ve afectada.
    expect((await POST(desde("198.51.100.2"))).status).toBe(200);
  });

  it("los errores de validación no consumen cupo del límite", async () => {
    const invalida = () =>
      solicitud({ participantes: [{ nombre: "Ana", correo: "no-es-correo" }] });
    for (let i = 0; i < 8; i++) {
      expect((await POST(invalida())).status).toBe(400);
    }
    expect((await POST(solicitud({ participantes: DOS }))).status).toBe(200);
  });

  it("pasa el nombre del evento al mailer", async () => {
    await POST(
      solicitud({
        participantes: DOS,
        opciones: { nombreEvento: "Oficina 2026" },
      }),
    );
    expect(mocks.enviarAsignaciones.mock.calls[0]![1]).toEqual({
      montoSugerido: undefined,
      nombreEvento: "Oficina 2026",
    });
  });
});
