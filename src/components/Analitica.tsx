import Script from "next/script";
import {
  UMAMI_DOMINIOS,
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
} from "@/lib/configuracion";

/**
 * Carga el script de Umami (analítica sin cookies) si hay un ID de sitio.
 * Solo registra visitas en los dominios de producción, sin la query string, y
 * respeta "Do Not Track". Sin `NEXT_PUBLIC_UMAMI_WEBSITE_ID` no renderiza nada.
 */
export default function Analitica() {
  if (!UMAMI_WEBSITE_ID) return null;
  return (
    <Script
      id="analitica-umami"
      src={UMAMI_SCRIPT_URL}
      strategy="afterInteractive"
      data-website-id={UMAMI_WEBSITE_ID}
      data-domains={UMAMI_DOMINIOS.join(",")}
      data-exclude-search="true"
      data-do-not-track="true"
    />
  );
}
