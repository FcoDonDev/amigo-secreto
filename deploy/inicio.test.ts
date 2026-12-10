import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Pruebas del lanzador para el selector de Node.js de cPanel (LiteSpeed).
 *
 * El archivo es CommonJS y solo se ejecuta en el hosting (nunca en el build
 * ni en el navegador), por eso se valida con `node --check` y con aserciones
 * sobre su contenido: un error aquí atrapa typos o regresiones antes de que
 * el pipeline lo suba.
 */
const codigo = readFileSync(new URL("./inicio.js", import.meta.url), "utf8");

describe("deploy/inicio.js (lanzador de cPanel/LiteSpeed)", () => {
  it("es JavaScript sintácticamente válido (node --check)", () => {
    expect(() =>
      execFileSync(process.execPath, [
        "--check",
        new URL("./inicio.js", import.meta.url).pathname,
      ]),
    ).not.toThrow();
  });

  it("lee la configuración de .next/required-server-files.json, no de las fuentes", () => {
    expect(codigo).toContain("required-server-files.json");
    expect(codigo).toContain("__NEXT_PRIVATE_STANDALONE_CONFIG");
    // El standalone no trae src/, así que cargar next.config.compiled rompería.
    // (El comentario del archivo sí lo menciona; lo que no debe existir es un
    // require hacia él.)
    expect(codigo).not.toMatch(/require\([^)]*next\.config/);
  });

  it("crea el servidor http y escucha por PORT sin usar startServer de Next", () => {
    expect(codigo).toContain("http.createServer");
    expect(codigo).toContain("process.env.PORT");
    expect(codigo).toContain("listen(");
    // startServer es exactamente lo que el integrador de LiteSpeed no tolera.
    expect(codigo).not.toMatch(/start-server/);
  });

  it("cubre socket unix (cadena en PORT) y puerto TCP (número o vacío)", () => {
    expect(codigo).toMatch(/puerto && !\/\^\\d\+\$\/\.test/);
    expect(codigo).toContain("parseInt(puerto, 10) || 3000");
  });
});
