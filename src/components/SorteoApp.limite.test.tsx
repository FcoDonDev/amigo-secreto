import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Máximo reducido a 3 para probar el tope sin cargar 20 participantes.
vi.mock("@/lib/configuracion", async (original) => ({
  ...(await original<typeof import("@/lib/configuracion")>()),
  MAX_PARTICIPANTES: 3,
}));

import SorteoApp from "@/components/SorteoApp";

async function agregar(
  usuario: ReturnType<typeof userEvent.setup>,
  nombre: string,
  correo: string,
) {
  await usuario.type(screen.getByLabelText("Nombre del participante"), nombre);
  await usuario.type(screen.getByLabelText("Correo del participante"), correo);
  await usuario.click(screen.getByRole("button", { name: "Agregar" }));
}

describe("SorteoApp (máximo de participantes)", () => {
  it("no permite agregar más allá del máximo configurado", async () => {
    const usuario = userEvent.setup();
    render(<SorteoApp />);

    expect(screen.getByText("Hasta 3 participantes por sorteo.")).toBeInTheDocument();
    await agregar(usuario, "Ana", "ana@ejemplo.com");
    await agregar(usuario, "Berto", "berto@ejemplo.com");
    await agregar(usuario, "Carla", "carla@ejemplo.com");

    expect(screen.getByText("3 participantes")).toBeInTheDocument();
    expect(
      screen.getByText("Llegaste al máximo de 3 participantes."),
    ).toBeInTheDocument();

    await agregar(usuario, "Dani", "dani@ejemplo.com");
    expect(
      screen.getByText("El sorteo admite como máximo 3 participantes."),
    ).toBeInTheDocument();
    expect(screen.getByText("3 participantes")).toBeInTheDocument();
  });
});
