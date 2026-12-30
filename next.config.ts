import type { NextConfig } from "next";

const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  // Next.js requires 'unsafe-inline' for its runtime scripts; 'unsafe-eval'
  // is used by MapLibre GL's shader compilation.
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // Carto streets basemap + tiles; ESRI satellite tiles; NASA GIBS true-color
  // imagery; EUMETSAT WMS fire overlays.
  "connect-src 'self' https://basemaps.cartocdn.com https://*.cartocdn.com https://server.arcgisonline.com https://gibs.earthdata.nasa.gov https://view.eumetsat.int",
  // MapLibre GL creates web workers from blob: URLs.
  "worker-src blob:",
];

const ContentSecurityPolicy = [...BASE_CSP_DIRECTIVES, "frame-ancestors 'none'"].join("; ");

// /embed is meant to be dropped into a news site's <iframe>, the opposite of
// the rest of the app which refuses to be framed at all — so it gets its own,
// deliberately permissive frame-ancestors instead of inheriting the site-wide
// deny-all.
const EmbedContentSecurityPolicy = [...BASE_CSP_DIRECTIVES, "frame-ancestors *"].join("; ");

// /agentes: el visitante elige su proveedor de modelos (BYOK), así que
// connect-src admite https:; los scripts solo pueden ser propios.
const AgentsContentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self' https:",
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const AgentsPageContentSecurityPolicy = AgentsContentSecurityPolicy.replace(
  "script-src 'self'",
  // 'unsafe-eval' solo en desarrollo, para la recarga en caliente.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
);

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/agentes/index.html", destination: "/agentes", permanent: false }];
  },
  async headers() {
    return [
      {
        // API pública de solo lectura: otros orígenes (agentes en el
        // navegador) pueden leerla, incluidos sus errores 400/429.
        source: "/api/fires/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Expose-Headers", value: "Retry-After" },
        ],
      },
      {
        // Everything except /embed — a plain regex negative lookahead so
        // X-Frame-Options: DENY never reaches the one route meant to be framed.
        source: "/:path((?!embed).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: ContentSecurityPolicy },
        ],
      },
      {
        source: "/",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: ContentSecurityPolicy },
        ],
      },
      {
        // Va después de la regla general: la última CSP gana.
        source: "/agentes/:path*",
        headers: [{ key: "Content-Security-Policy", value: AgentsContentSecurityPolicy }],
      },
      {
        // La página es de Next, que necesita scripts en línea para hidratarse.
        source: "/agentes",
        headers: [{ key: "Content-Security-Policy", value: AgentsPageContentSecurityPolicy }],
      },
      {
        // Artefactos públicos de la red: otras webs los descargan desde el navegador.
        source: "/agentes/:file(agent-manifest.json|focos.network.json|links.json|agent-mcp.json)",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        source: "/agentes/.well-known/:file*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        // Aislamiento que pide la guía del runtime para su worker.
        source: "/agentes/runtime/sandbox-worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
          },
        ],
      },
      {
        source: "/embed/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: EmbedContentSecurityPolicy },
        ],
      },
    ];
  },
};

export default nextConfig;
