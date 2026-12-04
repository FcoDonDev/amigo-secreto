import { leerEnteroPositivo } from "@/lib/configuracion";

/**
 * Limitador de peticiones por clave (IP) con ventana deslizante, en memoria.
 *
 * Es aproximado a propósito: Passenger puede levantar varios procesos y cada
 * uno lleva su propia cuenta, y un reinicio la borra. Alcanza como freno
 * contra el abuso sin agregar persistencia (la app no guarda nada).
 */

export interface OpcionesLimitador {
  /** Cantidad de consumos permitidos por clave dentro de la ventana. */
  maximo: number;
  /** Largo de la ventana en milisegundos. */
  ventanaMs: number;
  /** Reloj inyectable para pruebas. */
  ahora?: () => number;
  /** Cantidad de claves a partir de la cual se purgan las vencidas. */
  clavesAntesDePurgar?: number;
}

export type ResultadoLimite =
  | { permitido: true; restantes: number }
  | { permitido: false; reintentarEnSegundos: number };

export interface Limitador {
  /** Registra un consumo para la clave si quedan cupos. */
  consumir(clave: string): ResultadoLimite;
  /** Cantidad de claves con registros (para pruebas y diagnóstico). */
  tamano(): number;
}

export function crearLimitador({
  maximo,
  ventanaMs,
  ahora = Date.now,
  clavesAntesDePurgar = 1000,
}: OpcionesLimitador): Limitador {
  const registros = new Map<string, number[]>();

  function vigentes(marcas: number[], instante: number): number[] {
    return marcas.filter((marca) => instante - marca < ventanaMs);
  }

  function purgar(instante: number) {
    for (const [clave, marcas] of registros) {
      const vivas = vigentes(marcas, instante);
      if (vivas.length === 0) registros.delete(clave);
      else registros.set(clave, vivas);
    }
  }

  return {
    consumir(clave) {
      const instante = ahora();
      if (registros.size >= clavesAntesDePurgar) purgar(instante);

      const marcas = vigentes(registros.get(clave) ?? [], instante);
      if (marcas.length >= maximo) {
        registros.set(clave, marcas);
        const masAntigua = marcas[0]!;
        return {
          permitido: false,
          reintentarEnSegundos: Math.max(
            1,
            Math.ceil((masAntigua + ventanaMs - instante) / 1000),
          ),
        };
      }
      marcas.push(instante);
      registros.set(clave, marcas);
      return { permitido: true, restantes: maximo - marcas.length };
    },
    tamano() {
      return registros.size;
    },
  };
}

/**
 * IP del cliente según las cabeceras del proxy (Apache/Passenger).
 * Toma el primer valor de `x-forwarded-for`, luego `x-real-ip`.
 * Devuelve `undefined` si no hay ninguna.
 */
export function obtenerIp(cabeceras: Headers): string | undefined {
  const reenviada = cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (reenviada) return reenviada;
  const real = cabeceras.get("x-real-ip")?.trim();
  return real || undefined;
}

/** Variables de entorno que configuran el límite de sorteos por IP. */
export function opcionesDesdeEntorno(
  entorno: NodeJS.ProcessEnv = process.env,
): Pick<OpcionesLimitador, "maximo" | "ventanaMs"> {
  return {
    maximo: leerEnteroPositivo(entorno.LIMITE_SORTEOS_POR_IP, 5),
    ventanaMs: leerEnteroPositivo(entorno.VENTANA_LIMITE_MINUTOS, 15) * 60_000,
  };
}

let limitadorCompartido: Limitador | undefined;

/** Limitador de sorteos compartido por el proceso (se crea al primer uso). */
export function limitadorSorteos(): Limitador {
  limitadorCompartido ??= crearLimitador(opcionesDesdeEntorno());
  return limitadorCompartido;
}

/** Descarta el limitador compartido (pruebas o cambio de configuración). */
export function reiniciarLimitadorSorteos(): void {
  limitadorCompartido = undefined;
}
