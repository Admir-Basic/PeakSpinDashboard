import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Admin je interni alat: sve stranice su dinamične (podaci sa game servera), statička ljuska nema smisla.
  // Bez Cache Components nema zahtjeva za <Suspense> oko useParams/usePathname.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
