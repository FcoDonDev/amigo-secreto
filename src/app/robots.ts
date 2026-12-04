import type { MetadataRoute } from "next";

/** Se permite indexar la página; la API queda fuera. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
  };
}
