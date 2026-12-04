/**
 * GET /api/salud: comprobación de disponibilidad para el monitoreo.
 * No revela configuración ni datos; solo confirma que el proceso responde.
 */
export function GET() {
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
