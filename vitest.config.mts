import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/**
 * Configuración de pruebas unitarias (Vitest).
 *
 * - Proyectos "nodo": librerías, la ruta API y el lanzador de despliegue
 *   (entorno Node).
 * - Proyecto "ui": componentes React (entorno jsdom + @testing-library).
 * - vitest.entorno.ts quita las NEXT_PUBLIC_* del entorno (en CI vienen
 *   definidas) para que las pruebas no dependan de dónde se ejecutan.
 * - El alias `@/` replica el `paths` de tsconfig.json.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    globals: true,
    projects: [
      {
        test: {
          name: "nodo",
          environment: "node",
          include: ["src/**/*.test.ts", "deploy/**/*.test.ts"],
          setupFiles: ["./vitest.entorno.ts"],
        },
      },
      {
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./vitest.entorno.ts", "./vitest.setup.ts"],
        },
      },
    ],
  },
});
