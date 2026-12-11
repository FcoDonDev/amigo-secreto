import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AvisoLegal, { formatearFecha } from "@/components/AvisoLegal";

/**
 * jsdom no implementa `showModal`/`close` de <dialog>: se simulan alternando
 * el atributo `open`, como hace el navegador.
 */
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
});

afterEach(() => {
  // @ts-expect-error se eliminan los dobles para volver al estado de jsdom.
  delete HTMLDialogElement.prototype.showModal;
  // @ts-expect-error ídem.
  delete HTMLDialogElement.prototype.close;
});

function dialogo() {
  return screen.getByRole("dialog", { hidden: true });
}

describe("AvisoLegal", () => {
  it("empieza cerrado y se abre con el botón", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);

    expect(dialogo()).not.toHaveAttribute("open");
    await usuario.click(
      screen.getByRole("button", { name: "Términos de uso" }),
    );

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(dialogo()).toHaveAttribute("open");
    expect(dialogo()).toHaveAccessibleName("Términos de uso");
  });

  it("resume la privacidad y enlaza la política del blog", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);
    await usuario.click(screen.getByRole("button", { name: "Términos de uso" }));

    const panel = within(dialogo());
    expect(panel.getByRole("heading", { name: "Privacidad" })).toBeInTheDocument();
    expect(
      panel.getByText(/No guardamos los nombres ni los correos/),
    ).toBeInTheDocument();
    expect(panel.getByText(/anónimas y sin cookies \(Umami\)/)).toBeInTheDocument();
    const enlace = panel.getByRole("link", { name: "política de privacidad" });
    expect(enlace).toHaveAttribute("href", "https://thetastydev.com/es/privacy/");
    expect(enlace).toHaveAttribute("target", "_blank");
    expect(enlace).toHaveAttribute("rel", "noopener noreferrer");
    // Ya no se afirma que no haya analítica.
    expect(panel.queryByText(/analítica o publicidad/)).not.toBeInTheDocument();
  });

  it("incluye uso aceptable y responsabilidad de quien organiza", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);
    await usuario.click(screen.getByRole("button", { name: "Términos de uso" }));

    const panel = within(dialogo());
    expect(panel.getByRole("heading", { name: "Uso aceptable" })).toBeInTheDocument();
    expect(
      panel.getByRole("heading", { name: "Responsabilidad de quien organiza" }),
    ).toBeInTheDocument();
    expect(panel.getByText(/declaras tener el consentimiento/)).toBeInTheDocument();
  });

  it("muestra responsable, contacto, terceros, garantías y fecha", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);
    await usuario.click(screen.getByRole("button", { name: "Términos de uso" }));

    const panel = within(dialogo());
    expect(panel.getByText(/Francisco Donoso \(persona natural, Chile\)/)).toBeInTheDocument();
    expect(
      panel.getByRole("link", { name: "contacto@thetastydev.com" }),
    ).toHaveAttribute("href", "mailto:contacto@thetastydev.com");
    expect(panel.getByText(/Google reCAPTCHA/)).toBeInTheDocument();
    expect(panel.getByRole("link", { name: "Política de Privacidad" })).toHaveAttribute(
      "href",
      "https://policies.google.com/privacy",
    );
    expect(panel.getByText(/"tal cual"/)).toBeInTheDocument();
    expect(panel.getByText(/sin\s+soporte/)).toBeInTheDocument();
    expect(
      panel.getByText("Última actualización: 11 de diciembre de 2026."),
    ).toBeInTheDocument();
    // Sin NEXT_PUBLIC_REPO_URL no se inventa un enlace al repositorio.
    expect(panel.getByText("El código fuente es abierto, bajo licencia MIT.")).toBeInTheDocument();
  });

  it("se cierra con el botón Entendido y con la X", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);
    const abrir = screen.getByRole("button", { name: "Términos de uso" });

    await usuario.click(abrir);
    await usuario.click(within(dialogo()).getByRole("button", { name: "Entendido" }));
    expect(dialogo()).not.toHaveAttribute("open");

    await usuario.click(abrir);
    await usuario.click(within(dialogo()).getByRole("button", { name: "Cerrar términos" }));
    expect(dialogo()).not.toHaveAttribute("open");
  });

  it("se cierra con Escape y con un clic en el fondo", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);
    const abrir = screen.getByRole("button", { name: "Términos de uso" });

    await usuario.click(abrir);
    fireEvent.keyDown(dialogo(), { key: "Escape" });
    expect(dialogo()).not.toHaveAttribute("open");

    await usuario.click(abrir);
    fireEvent.click(dialogo());
    expect(dialogo()).not.toHaveAttribute("open");
  });

  it("un clic dentro del panel no lo cierra", async () => {
    const usuario = userEvent.setup();
    render(<AvisoLegal />);
    await usuario.click(screen.getByRole("button", { name: "Términos de uso" }));

    await usuario.click(within(dialogo()).getByText("Uso aceptable"));
    expect(dialogo()).toHaveAttribute("open");
  });

  it("acepta una etiqueta propia para el botón", () => {
    render(<AvisoLegal etiqueta="Ver términos de uso" />);
    expect(
      screen.getByRole("button", { name: "Ver términos de uso" }),
    ).toBeInTheDocument();
  });

  it("funciona sin soporte nativo de <dialog> (atributo open)", async () => {
    // @ts-expect-error simula un navegador sin showModal.
    delete HTMLDialogElement.prototype.showModal;
    // @ts-expect-error ídem.
    delete HTMLDialogElement.prototype.close;
    const usuario = userEvent.setup();
    render(<AvisoLegal />);

    await usuario.click(screen.getByRole("button", { name: "Términos de uso" }));
    expect(dialogo()).toHaveAttribute("open");
    await usuario.click(within(dialogo()).getByRole("button", { name: "Entendido" }));
    expect(dialogo()).not.toHaveAttribute("open");
  });
});

describe("formatearFecha", () => {
  it("formatea fechas ISO en español", () => {
    expect(formatearFecha("2026-12-04")).toBe("4 de diciembre de 2026");
    expect(formatearFecha("2027-01-15")).toBe("15 de enero de 2027");
  });

  it("devuelve el texto original si no es una fecha válida", () => {
    expect(formatearFecha("mañana")).toBe("mañana");
    expect(formatearFecha("2026-13-01")).toBe("2026-13-01");
  });
});
