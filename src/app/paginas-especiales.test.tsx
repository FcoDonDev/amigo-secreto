import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ErrorPagina from "@/app/error";
import NoEncontrada from "@/app/not-found";
import robots from "@/app/robots";

describe("páginas especiales", () => {
  it("la página de error permite reintentar", async () => {
    const retry = vi.fn();
    render(<ErrorPagina error={new Error("x")} retry={retry} />);

    expect(screen.getByRole("heading", { name: "Algo salió mal" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("la página 404 enlaza al sorteo", () => {
    render(<NoEncontrada />);
    expect(
      screen.getByRole("heading", { name: "Página no encontrada" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir al sorteo" })).toHaveAttribute("href", "/");
  });

  it("robots permite la página y excluye la API", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    });
  });
});
