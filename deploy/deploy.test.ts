import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/**
 * Pruebas de deploy/deploy.sh (el script que el cron del hosting ejecuta cada
 * minuto). Se ejecuta el script real con bash sobre una raíz temporal
 * (DEPLOY_RAIZ); requiere `zip`, `unzip` y `flock`, presentes en el agente de
 * Azure DevOps (ubuntu-latest) y en el hosting.
 */
const SCRIPT = path.join(import.meta.dirname, "deploy.sh");

let raiz: string;
let trabajo: string;

beforeEach(() => {
  trabajo = mkdtempSync(path.join(tmpdir(), "deploy-sh-"));
  raiz = path.join(trabajo, "raiz");
  mkdirSync(raiz);
});

afterEach(() => {
  rmSync(trabajo, { recursive: true, force: true });
});

function ejecutar() {
  return spawnSync("bash", [SCRIPT], {
    env: { ...process.env, DEPLOY_RAIZ: raiz, DEPLOY_CONSERVAR: "3" },
    encoding: "utf8",
  });
}

/** Arma un release.zip con la forma del standalone y lo deja en inbox/. */
function dejarPaquete(
  id: string,
  opciones: { sin?: string; conEnv?: boolean } = {},
) {
  const fuente = path.join(trabajo, `paquete-${id}`);
  const archivos: Record<string, string> = {
    "inicio.js": `// inicio ${id}`,
    ".next/BUILD_ID": `build-${id}`,
    ".next/static/chunks/a.js": "a",
    "node_modules/next/package.json": "{}",
    DEPLOY_ID: id,
  };
  if (opciones.conEnv) archivos[".env"] = "SMTP_PASS=secreto";
  if (opciones.sin) delete archivos[opciones.sin];
  for (const [relativo, contenido] of Object.entries(archivos)) {
    const destino = path.join(fuente, relativo);
    mkdirSync(path.dirname(destino), { recursive: true });
    writeFileSync(destino, contenido);
  }
  mkdirSync(path.join(raiz, "inbox"), { recursive: true });
  execFileSync("zip", ["-qr", path.join(raiz, "inbox", "release.zip"), "."], {
    cwd: fuente,
  });
}

const leer = (relativo: string) =>
  readFileSync(path.join(raiz, relativo), "utf8");
const releases = () => readdirSync(path.join(raiz, "releases")).sort();
const esperar = (ms: number) =>
  new Promise((resolver) => setTimeout(resolver, ms));

describe("deploy/deploy.sh", () => {
  it("sin paquete en inbox/ no hace nada y termina con 0", () => {
    const r = ejecutar();
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(existsSync(path.join(raiz, "app"))).toBe(false);
    expect(existsSync(path.join(raiz, "inbox", "last-deploy.txt"))).toBe(false);
  });

  it("instala un paquete válido en app/, pide el reinicio y registra OK", () => {
    dejarPaquete("101");
    const r = ejecutar();
    expect(r.status).toBe(0);
    expect(leer("app/inicio.js")).toBe("// inicio 101");
    expect(existsSync(path.join(raiz, "tmp", "restart.txt"))).toBe(true);
    expect(existsSync(path.join(raiz, "inbox", "release.zip"))).toBe(false);
    expect(leer("inbox/last-deploy.txt")).toMatch(/^OK \S+ deployId=101\n$/);
    // Sin restos de procesamiento.
    expect(releases().filter((n) => n.startsWith("procesando"))).toEqual([]);
  });

  it("aparta la versión activa en releases/prev-<ts> al instalar otra", async () => {
    dejarPaquete("101");
    ejecutar();
    await esperar(1100); // el sello de tiempo tiene resolución de segundos
    dejarPaquete("102");
    ejecutar();
    expect(leer("app/inicio.js")).toBe("// inicio 102");
    const previas = releases().filter((n) => n.startsWith("prev-"));
    expect(previas).toHaveLength(1);
    expect(leer(`releases/${previas[0]}/inicio.js`)).toBe("// inicio 101");
  });

  it("actualiza la fecha de tmp/restart.txt en cada despliegue", () => {
    mkdirSync(path.join(raiz, "tmp"));
    const restart = path.join(raiz, "tmp", "restart.txt");
    writeFileSync(restart, "");
    utimesSync(restart, new Date(2000, 0, 1), new Date(2000, 0, 1));
    dejarPaquete("101");
    ejecutar();
    expect(Math.abs(Date.now() - statSync(restart).mtimeMs)).toBeLessThan(60_000);
  });

  it("rechaza un zip dañado sin tocar app/ y lo guarda como failed-<ts>.zip", async () => {
    dejarPaquete("101");
    ejecutar();
    await esperar(1100);
    mkdirSync(path.join(raiz, "inbox"), { recursive: true });
    writeFileSync(path.join(raiz, "inbox", "release.zip"), "no es un zip");
    const r = ejecutar();
    expect(r.status).toBe(1);
    expect(leer("app/inicio.js")).toBe("// inicio 101");
    expect(releases().some((n) => /^failed-.+\.zip$/.test(n))).toBe(true);
    expect(leer("inbox/last-deploy.txt")).toMatch(/^ERROR \S+ .*dañado/);
  });

  it("rechaza un paquete sin inicio.js y conserva la versión anterior", async () => {
    dejarPaquete("101");
    ejecutar();
    await esperar(1100);
    dejarPaquete("102", { sin: "inicio.js" });
    const r = ejecutar();
    expect(r.status).toBe(1);
    expect(leer("app/inicio.js")).toBe("// inicio 101");
    expect(leer("inbox/last-deploy.txt")).toMatch(/falta inicio\.js/);
    // La carpeta descomprimida a medias se elimina.
    expect(releases().filter((n) => /^\d{8}-\d{6}$/.test(n))).toEqual([]);
  });

  it("rechaza un paquete sin .next/static", () => {
    dejarPaquete("101", { sin: ".next/static/chunks/a.js" });
    const r = ejecutar();
    expect(r.status).toBe(1);
    expect(existsSync(path.join(raiz, "app"))).toBe(false);
    expect(leer("inbox/last-deploy.txt")).toMatch(/falta \.next\/static/);
  });

  it("nunca deja archivos .env en la versión instalada", () => {
    dejarPaquete("101", { conEnv: true });
    expect(ejecutar().status).toBe(0);
    expect(existsSync(path.join(raiz, "app", ".env"))).toBe(false);
  });

  it("conserva solo las 3 versiones anteriores más recientes", async () => {
    for (const id of ["1", "2", "3", "4", "5"]) {
      dejarPaquete(id);
      ejecutar();
      await esperar(1100);
    }
    const previas = releases().filter((n) => n.startsWith("prev-"));
    expect(previas).toHaveLength(3);
    expect(previas.map((p) => leer(`releases/${p}/inicio.js`))).toEqual([
      "// inicio 2",
      "// inicio 3",
      "// inicio 4",
    ]);
    expect(leer("app/inicio.js")).toBe("// inicio 5");
  }, 20_000);

  it("si otro deploy tiene el candado, sale sin procesar el paquete", () => {
    mkdirSync(path.join(raiz, "tmp"));
    dejarPaquete("101");
    // Mantiene el candado con un flock externo mientras corre el script.
    const r = spawnSync(
      "flock",
      [path.join(raiz, "tmp", "deploy.lock"), "bash", SCRIPT],
      { env: { ...process.env, DEPLOY_RAIZ: raiz }, encoding: "utf8" },
    );
    expect(r.status).toBe(0);
    expect(existsSync(path.join(raiz, "inbox", "release.zip"))).toBe(true);
    expect(existsSync(path.join(raiz, "app"))).toBe(false);
  });
});

