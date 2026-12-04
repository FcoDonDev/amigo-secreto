import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PiePagina from "@/components/PiePagina";

describe("PiePagina", () => {
  it("muestra la nota de privacidad, el botón del aviso y la versión", () => {
    render(<PiePagina version="1.2.3" />);

    expect(
      screen.getByText(/No guardamos los datos de los participantes/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Aviso de uso y privacidad" }),
    ).toBeInTheDocument();
    expect(screen.getByText("v1.2.3")).toBeInTheDocument();
  });

  it("sin URL del repositorio no muestra el enlace", () => {
    render(<PiePagina version="1.0.0" />);
    expect(
      screen.queryByRole("link", { name: "Código fuente" }),
    ).not.toBeInTheDocument();
  });

  it("con URL del repositorio enlaza en una pestaña nueva y segura", () => {
    const url = "https://github.com/cuenta/monorepo/tree/main/amigo-secreto";
    render(<PiePagina version="1.0.0" repoUrl={url} />);

    const enlace = screen.getByRole("link", { name: "Código fuente" });
    expect(enlace).toHaveAttribute("href", url);
    expect(enlace).toHaveAttribute("target", "_blank");
    expect(enlace).toHaveAttribute("rel", "noopener noreferrer");
  });
});
