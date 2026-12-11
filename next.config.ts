import type { NextConfig } from "next";
import { cabecerasSeguridad } from "./src/lib/cabeceras";
import { ORIGEN_ANALITICA } from "./src/lib/configuracion";

const esDesarrollo = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  // Genera .next/standalone con solo las dependencias necesarias, para
  // desplegar en cPanel (LiteSpeed, arranque con deploy/inicio.js) sin
  // `npm install` en el servidor.
  output: "standalone",
  // Identificador de la build (Build.BuildId de Azure DevOps): /api/salud lo
  // devuelve para que el pipeline sepa cuándo la nueva versión está activa.
  env: { DEPLOY_ID: process.env.BUILD_BUILDID ?? "local" },
  // La app no usa next/image. Sin optimizador de imágenes, sharp/libvips no
  // se carga nunca y el pipeline lo quita del paquete (~20 MB y cientos de
  // archivos menos que subir por FTP).
  images: { unoptimized: true },
  // No anunciar la tecnología del servidor.
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // La CSP incluye los orígenes de Umami solo si la analítica está activa
  // (NEXT_PUBLIC_UMAMI_WEBSITE_ID definida al compilar).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: cabecerasSeguridad(esDesarrollo, ORIGEN_ANALITICA),
      },
    ];
  },
};

export default nextConfig;
