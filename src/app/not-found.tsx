import Link from "next/link";

/** Página 404 en español. */
export default function NoEncontrada() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="font-display text-5xl font-semibold text-primario">404</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-texto">
        Página no encontrada
      </h1>
      <p className="mt-3 text-texto-suave">
        La dirección que buscas no existe. El sorteo está en la página
        principal.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center rounded-control bg-primario px-4 py-2 text-sm font-semibold text-sobre-primario transition-colors hover:bg-primario-hover outline-none focus-visible:ring-2 focus-visible:ring-foco focus-visible:ring-offset-2 focus-visible:ring-offset-fondo"
      >
        Ir al sorteo
      </Link>
    </main>
  );
}
