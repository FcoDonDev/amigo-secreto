import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Herramientas locales del agente (no versionadas).
    ".opencode/**",
    // Lanzador de despliegue: CommonJS a propósito (solo se ejecuta en el
    // hosting) y se mantiene idéntico al desplegado; su calidad la cubre
    // deploy/inicio.test.ts con `node --check` y aserciones de contenido.
    "deploy/inicio.js",
  ]),
]);

export default eslintConfig;
