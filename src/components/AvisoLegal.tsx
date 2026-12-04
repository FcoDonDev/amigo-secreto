"use client";

import { useId, useRef } from "react";
import {
  CONTACTO_CORREO,
  FECHA_AVISO,
  REPO_URL,
  RESPONSABLE,
} from "@/lib/configuracion";

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "2026-12-04" → "4 de diciembre de 2026" (sin depender de la zona horaria). */
export function formatearFecha(iso: string): string {
  const [anio, mes, dia] = iso.split("-").map(Number);
  if (!anio || !mes || !dia || mes < 1 || mes > 12) return iso;
  return `${dia} de ${MESES[mes - 1]} de ${anio}`;
}

const CLASES_ENLACE =
  "font-medium text-primario underline underline-offset-2 hover:text-primario-hover";

/** Texto del aviso de uso y privacidad (Chile, persona natural). */
export function ContenidoAviso() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-texto-suave">
      <section>
        <h3 className="font-semibold text-texto">Quién ofrece este servicio</h3>
        <p>
          Amigo Secreto es un proyecto personal sin fines de lucro de{" "}
          {RESPONSABLE} (persona natural, Chile). Contacto:{" "}
          <a href={`mailto:${CONTACTO_CORREO}`} className={CLASES_ENLACE}>
            {CONTACTO_CORREO}
          </a>
          .
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">Qué datos se usan y para qué</h3>
        <p>
          Solo los nombres y correos que ingresa la persona organizadora, con
          un único fin: hacer el sorteo y enviar a cada participante su
          asignación.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">No guardamos tus datos</h3>
        <p>
          La información se procesa en memoria durante el sorteo y se descarta
          al terminar. No hay base de datos, no se guardan copias de los
          correos enviados ni se usan cookies propias, analítica o publicidad.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">Terceros que intervienen</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            El servidor de correo del proveedor de hosting, que transporta los
            mensajes.
          </li>
          <li>
            Google reCAPTCHA, que protege el sitio contra bots y procesa datos
            técnicos del dispositivo y del navegador según la{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className={CLASES_ENLACE}
            >
              Política de Privacidad
            </a>{" "}
            y los{" "}
            <a
              href="https://policies.google.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              className={CLASES_ENLACE}
            >
              Términos del Servicio
            </a>{" "}
            de Google.
          </li>
        </ul>
      </section>

      <section>
        <h3 className="font-semibold text-texto">
          Responsabilidad de quien organiza
        </h3>
        <p>
          Al usar el servicio declaras tener el consentimiento de los
          participantes para usar sus nombres y correos en este sorteo.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">Uso aceptable</h3>
        <p>
          Está prohibido usar el servicio para enviar spam, publicidad,
          contenido ofensivo o engañoso, o escribir a personas que no
          participan en el sorteo. Hay límites de uso automáticos.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">Sin garantías ni soporte</h3>
        <p>
          El servicio se ofrece gratis y &quot;tal cual&quot;, sin garantía de
          disponibilidad, de entrega de correos ni de resultados, y sin
          soporte. Si un envío falla, repite el sorteo: es posible que algunas
          personas reciban más de un correo y vale el más reciente.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">Tus derechos</h3>
        <p>
          Como no se conservan datos, no hay información que consultar,
          corregir o eliminar después del sorteo. Ante cualquier consulta,
          escribe al correo de contacto.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-texto">Código abierto</h3>
        <p>
          {REPO_URL ? (
            <>
              El código fuente está disponible en{" "}
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${CLASES_ENLACE} break-all`}
              >
                {REPO_URL}
              </a>{" "}
              bajo licencia MIT.
            </>
          ) : (
            "El código fuente es abierto, bajo licencia MIT."
          )}
        </p>
      </section>

      <p className="border-t border-borde pt-3 text-xs">
        Última actualización: {formatearFecha(FECHA_AVISO)}.
      </p>
    </div>
  );
}

interface Props {
  /** Texto del botón que abre el aviso. */
  etiqueta?: string;
  /** Clases del botón (por defecto, estilo de enlace). */
  className?: string;
}

/**
 * Botón que abre el aviso de uso y privacidad en un `<dialog>` modal nativo:
 * el navegador atrapa el foco y lo devuelve al botón al cerrar. Se cierra con
 * `Esc`, con los botones o haciendo clic fuera del panel.
 */
export default function AvisoLegal({
  etiqueta = "Aviso de uso y privacidad",
  className = `cursor-pointer ${CLASES_ENLACE} rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-foco`,
}: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  function abrir() {
    const elemento = dialogo.current;
    if (!elemento || elemento.open) return;
    if (typeof elemento.showModal === "function") elemento.showModal();
    else elemento.setAttribute("open", "");
  }

  function cerrar() {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (typeof elemento.close === "function") elemento.close();
    else elemento.removeAttribute("open");
  }

  return (
    <>
      <button type="button" onClick={abrir} className={className}>
        {etiqueta}
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            cerrar();
          }
        }}
        onClick={(e) => {
          // Clic en el fondo (fuera del panel interior).
          if (e.target === e.currentTarget) cerrar();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-tarjeta border border-borde bg-superficie p-0 text-left text-texto shadow-tarjeta backdrop:bg-black/50"
      >
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-borde px-6 py-4">
            <h2 id={idTitulo} className="font-display text-xl font-semibold">
              Aviso de uso y privacidad
            </h2>
            <button
              type="button"
              onClick={cerrar}
              aria-label="Cerrar aviso"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-texto-suave transition-colors hover:bg-superficie-suave hover:text-texto outline-none focus-visible:ring-2 focus-visible:ring-foco"
            >
              <span aria-hidden="true" className="text-2xl leading-none">
                ×
              </span>
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">
            <ContenidoAviso />
          </div>
          <div className="flex justify-end border-t border-borde px-6 py-4">
            <button
              type="button"
              onClick={cerrar}
              className="cursor-pointer rounded-control bg-primario px-4 py-2 text-sm font-semibold text-sobre-primario transition-colors hover:bg-primario-hover outline-none focus-visible:ring-2 focus-visible:ring-foco focus-visible:ring-offset-2 focus-visible:ring-offset-superficie"
            >
              Entendido
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
