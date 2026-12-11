/**
 * Eventos de analítica (Umami, sin cookies).
 *
 * Privacidad: los eventos nunca llevan datos personales. El tipado lo impide
 * por construcción: los nombres son una unión cerrada y las propiedades solo
 * admiten números, booleanos o valores enumerados (nada de texto libre como
 * nombres, correos o el nombre del evento). Todos usan el prefijo
 * `amigo-secreto:` porque el sitio de Umami se comparte con el blog.
 */

import type { TipoSorteo } from "@/components/ConfiguracionSorteo";

/** Propiedades permitidas por cada evento. */
export interface EventosAnalitica {
  "amigo-secreto:sorteo_enviado": {
    participantes: number;
    tipo: TipoSorteo;
    cantidadAmigos: number;
    exclusiones: boolean;
  };
  /** `estado`: código HTTP de la respuesta, o 0 si falló la red. */
  "amigo-secreto:sorteo_fallido": { estado: number };
}

/** Nombres de evento permitidos. */
export type NombreEvento = keyof EventosAnalitica;

/** API mínima del script de Umami que se usa. */
interface Umami {
  track(nombre: string, datos?: Record<string, number | boolean | string>): unknown;
}

declare global {
  interface Window {
    /** Lo define el script de Umami; no existe si no cargó (bloqueadores). */
    umami?: Umami;
  }
}

/**
 * Registra un evento en Umami. Nunca lanza: si el script no cargó o falla,
 * el evento simplemente se pierde.
 */
export function registrarEvento<N extends NombreEvento>(
  nombre: N,
  datos?: EventosAnalitica[N],
): void {
  try {
    if (typeof window === "undefined") return;
    window.umami?.track(nombre, datos);
  } catch {
    // La analítica nunca debe afectar el funcionamiento de la app.
  }
}
