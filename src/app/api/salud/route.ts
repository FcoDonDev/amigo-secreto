import { connection } from "next/server";

/**
 * GET /api/salud: comprobación de disponibilidad para el monitoreo y el
 * pipeline. No revela configuración ni datos personales: solo confirma que el
 * proceso responde y qué build está corriendo (`deployId` = Build.BuildId de
 * Azure DevOps, incrustado al compilar; "local" fuera del pipeline).
 *
 * `connection()` obliga a responder en cada petición: con `cacheComponents`
 * la ruta se prerenderizaría en el build y no reflejaría la versión que
 * realmente está corriendo tras un despliegue.
 */
export async function GET() {
  await connection();
  return Response.json(
    { ok: true, status: "ok", deployId: process.env.DEPLOY_ID ?? "local" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
