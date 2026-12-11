import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

// next/script se reemplaza por un <script> simple para inspeccionar sus props.
vi.mock("next/script", () => ({
  default: (props: Record<string, unknown>) => (
    <script data-prueba="script" {...props} />
  ),
}));

const ID_UMAMI = "3699f40e-2284-4d47-8e43-ea39dd0edce5";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** Importa el componente con el entorno de compilación simulado. */
async function cargar(entorno: Record<string, string> = {}) {
  for (const [clave, valor] of Object.entries(entorno)) {
    vi.stubEnv(clave, valor);
  }
  vi.resetModules();
  return (await import("@/components/Analitica")).default;
}

describe("Analitica", () => {
  it("sin ID de sitio no renderiza nada", async () => {
    const Analitica = await cargar();
    const { container } = render(<Analitica />);
    expect(container).toBeEmptyDOMElement();
  });

  it("con un ID inválido tampoco carga el script", async () => {
    const Analitica = await cargar({ NEXT_PUBLIC_UMAMI_WEBSITE_ID: "x" });
    const { container } = render(<Analitica />);
    expect(container).toBeEmptyDOMElement();
  });

  it("con ID carga Umami con sus atributos de privacidad", async () => {
    const Analitica = await cargar({ NEXT_PUBLIC_UMAMI_WEBSITE_ID: ID_UMAMI });
    const { container } = render(<Analitica />);
    const script = container.querySelector('script[data-prueba="script"]');

    expect(script).not.toBeNull();
    expect(script).toHaveAttribute("src", "https://cloud.umami.is/script.js");
    expect(script).toHaveAttribute("strategy", "afterInteractive");
    expect(script).toHaveAttribute("data-website-id", ID_UMAMI);
    expect(script).toHaveAttribute(
      "data-domains",
      "amigo-secreto.thetastydev.com",
    );
    expect(script).toHaveAttribute("data-exclude-search", "true");
    expect(script).toHaveAttribute("data-do-not-track", "true");
  });

  it("une varios dominios con comas", async () => {
    const Analitica = await cargar({
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: ID_UMAMI,
      NEXT_PUBLIC_UMAMI_DOMINIOS: "a.ejemplo.cl , b.ejemplo.cl",
    });
    const { container } = render(<Analitica />);
    expect(container.querySelector("script")).toHaveAttribute(
      "data-domains",
      "a.ejemplo.cl,b.ejemplo.cl",
    );
  });
});
