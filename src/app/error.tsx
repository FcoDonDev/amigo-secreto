"use client";

import Boton from "@/components/Boton";

/**
 * Error inesperado al renderizar la página. No se registra el detalle en la
 * consola del navegador para no exponer información interna.
 */
export default function ErrorPagina({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="font-display text-3xl font-semibold text-texto">
        Algo salió mal
      </h1>
      <p className="mt-3 text-texto-suave">
        Ocurrió un error inesperado. Vuelve a intentarlo; si persiste, recarga
        la página.
      </p>
      <Boton className="mt-6" onClick={() => retry()}>
        Reintentar
      </Boton>
    </main>
  );
}
