import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/salud/route";

describe("GET /api/salud", () => {
  it("responde 200 con { ok: true } y sin caché", async () => {
    const respuesta = GET();
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
    expect(await respuesta.json()).toEqual({ ok: true });
  });
});
