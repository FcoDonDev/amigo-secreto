import AvisoLegal from "@/components/AvisoLegal";
import { POLITICA_PRIVACIDAD_URL } from "@/lib/configuracion";

interface Props {
  /** URL del código fuente; sin ella no se muestra el enlace. */
  repoUrl?: string;
  /** Versión de la app (de package.json). */
  version: string;
}

const CLASES_ENLACE =
  "font-medium text-primario underline underline-offset-2 hover:text-primario-hover rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-foco";

/**
 * Pie de página: nota de privacidad, términos de uso, política de privacidad
 * (en el blog), código fuente y versión.
 */
export default function PiePagina({ repoUrl, version }: Props) {
  return (
    <footer className="border-t border-borde px-4 py-6 text-center text-sm text-texto-suave">
      <p>
        No guardamos los nombres ni los correos de los participantes: se usan
        solo para enviar las asignaciones.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <AvisoLegal />
        <span aria-hidden="true">·</span>
        <a
          href={POLITICA_PRIVACIDAD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={CLASES_ENLACE}
        >
          Privacidad
        </a>
        {repoUrl && (
          <>
            <span aria-hidden="true">·</span>
            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={CLASES_ENLACE}
            >
              Código fuente
            </a>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span>v{version}</span>
      </div>
    </footer>
  );
}
