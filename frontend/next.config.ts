import type { NextConfig } from "next";

/** Where the FastAPI backend runs. The browser always talks to `/api/*` on this site. */
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  // the map is on when the server has a MapTiler key (the key itself stays on the server:
  // the browser gets the map through /maptiler/…, see app/maptiler/[...path]/route.ts)
  env: { NEXT_PUBLIC_MAPS: process.env.MAPTILER_KEY ? "on" : "" },
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    // Same-site proxy: the session cookie stays first-party and there is no CORS to configure.
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
