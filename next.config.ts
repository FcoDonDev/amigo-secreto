import type { NextConfig } from "next";
import { cabecerasSeguridad } from "./src/lib/cabeceras";

const esDesarrollo = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  // Genera .next/standalone con server.js y solo las dependencias necesarias,
  // para desplegar en cPanel (Passenger) sin `npm install` en el servidor.
  output: "standalone",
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
  async headers() {
    return [{ source: "/:path*", headers: cabecerasSeguridad(esDesarrollo) }];
  },
};

export default nextConfig;
