import { connection } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/salud/route";

// connection() solo funciona dentro de una petición real de Next; aquí se
// simula y se comprueba que la ruta lo invoque (si no, se prerenderizaría).
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));

describe("GET /api/salud", () => {
  it("se declara dinámica con connection() para no prerenderizarse", async () => {
    vi.mocked(connection).mockClear();
    await GET();
    expect(connection).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("responde 200, sin caché y con deployId 'local' fuera del pipeline", async () => {
    vi.stubEnv("DEPLOY_ID", undefined);
    const respuesta = await GET();
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
    expect(await respuesta.json()).toEqual({
      ok: true,
      status: "ok",
      deployId: "local",
    });
  });

  it("informa el deployId de la build (Build.BuildId)", async () => {
    vi.stubEnv("DEPLOY_ID", "4321");
    const cuerpo = await (await GET()).json();
    expect(cuerpo.deployId).toBe("4321");
    expect(cuerpo.ok).toBe(true);
  });

  it("no expone otras variables de entorno", async () => {
    vi.stubEnv("SMTP_PASS", "secreto");
    const cuerpo = await (await GET()).json();
    expect(Object.keys(cuerpo).sort()).toEqual(["deployId", "ok", "status"]);
    expect(JSON.stringify(cuerpo)).not.toContain("secreto");
  });
});
