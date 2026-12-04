import { sortearAmigoSecreto } from "@/lib/sorteo";
import { enviarAsignaciones } from "@/lib/mailer";
import { validarSolicitud } from "@/lib/validacion";
import { verificarRecaptcha } from "@/lib/recaptcha";
import { limitadorSorteos, obtenerIp } from "@/lib/limite";

/** Tamaño máximo del cuerpo: 20 participantes caben de sobra en 32 KB. */
const TAMANO_MAXIMO_CUERPO = 32 * 1024;

function error(mensaje: string, status: number, cabeceras?: HeadersInit) {
  return Response.json({ error: mensaje }, { status, headers: cabeceras });
}

/** Host (con puerto) al que se dirigió la solicitud, según el proxy. */
function hostSolicitud(request: Request): string {
  const cabecera =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  return cabecera || new URL(request.url).host;
}

/**
 * Defensa básica contra CSRF: si el navegador envía `Origin`, debe coincidir
 * con el host de la solicitud. Sin `Origin` (clientes no navegadores) se
 * permite; el reCAPTCHA y el límite por IP cubren ese caso.
 */
function origenPermitido(request: Request): boolean {
  const origen = request.headers.get("origin");
  if (!origen) return true;
  try {
    return new URL(origen).host.toLowerCase() === hostSolicitud(request).toLowerCase();
  } catch {
    return false;
  }
}

/** Código del error SMTP sin datos personales (nunca el objeto completo). */
function codigoError(causa: unknown): string {
  if (causa && typeof causa === "object" && "code" in causa) {
    return String((causa as { code: unknown }).code);
  }
  return causa instanceof Error ? causa.name : "desconocido";
}

/**
 * POST /api/sorteo: controles de abuso → validación → sorteo → límite por
 * IP → envío de correos. No persiste nada ni registra datos personales.
 */
export async function POST(request: Request) {
  const tipoContenido = request.headers.get("content-type") ?? "";
  if (!tipoContenido.toLowerCase().startsWith("application/json")) {
    return error("La solicitud debe enviarse como JSON.", 415);
  }

  if (!origenPermitido(request)) {
    return error("Origen de la solicitud no permitido.", 403);
  }

  const largoDeclarado = Number(request.headers.get("content-length") ?? "0");
  if (largoDeclarado > TAMANO_MAXIMO_CUERPO) {
    return error("La solicitud es demasiado grande.", 413);
  }
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > TAMANO_MAXIMO_CUERPO) {
    return error("La solicitud es demasiado grande.", 413);
  }

  let cuerpo: unknown;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    return error("El cuerpo no es JSON válido.", 400);
  }

  const ip = obtenerIp(request.headers);
  const token =
    cuerpo && typeof cuerpo === "object"
      ? (cuerpo as { recaptchaToken?: unknown }).recaptchaToken
      : undefined;
  const verificacion = await verificarRecaptcha(token, {
    ip,
    hostnameEsperado: new URL(`http://${hostSolicitud(request)}`).hostname,
  });
  if (!verificacion.ok) {
    return error(verificacion.motivo, verificacion.estado);
  }

  const resultado = validarSolicitud(cuerpo);
  if ("error" in resultado) {
    return error(resultado.error, 400);
  }

  const resultadoSorteo = sortearAmigoSecreto(
    resultado.participantes,
    resultado.opciones,
  );
  if (!resultadoSorteo.ok) {
    // Imposible o config inválida: nada se envió, el organizador corregirá.
    return error(resultadoSorteo.motivo, 400);
  }

  // Solo cuentan los sorteos que llegan a enviar correos: corregir errores de
  // configuración no gasta cupo.
  const limite = limitadorSorteos().consumir(ip ?? "sin-ip");
  if (!limite.permitido) {
    const minutos = Math.ceil(limite.reintentarEnSegundos / 60);
    return error(
      `Se alcanzó el límite de sorteos desde tu conexión. Vuelve a intentarlo en ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`,
      429,
      { "Retry-After": String(limite.reintentarEnSegundos) },
    );
  }

  try {
    const enviados = await enviarAsignaciones(resultadoSorteo.asignaciones, {
      montoSugerido: resultado.opciones.montoSugerido,
      nombreEvento: resultado.opciones.nombreEvento,
    });
    return Response.json({ ok: true, enviados });
  } catch (causa) {
    // Solo el código: los errores de nodemailer incluyen direcciones de correo
    // y el log de Passenger sí se conserva.
    console.error(`Fallo al enviar correos del sorteo (código: ${codigoError(causa)}).`);
    return error(
      "El sorteo se realizó pero falló el envío de correos. Algunas personas " +
        "pueden haber recibido su asignación: vuelve a realizar el sorteo y " +
        "avisa que vale el correo más reciente.",
      502,
    );
  }
}
