import type { NextConfig } from "next";

/** Where the FastAPI backend runs. The browser always talks to `/api/*` on this site. */
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  // a self-contained server for the Docker image (see Dockerfile)
  output: "standalone",
  // the map is on when the server has a MapTiler key (the key itself stays on the server:
  // the browser gets the map through /maptiler/…, see app/maptiler/[...path]/route.ts).
  // Image builds have no key yet (it's given at run time), so they say MAPS=on instead.
  env: { NEXT_PUBLIC_MAPS: process.env.MAPTILER_KEY || process.env.MAPS === "on" ? "on" : "" },
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    // Same-site proxy: the session cookie stays first-party and there is no CORS to configure.
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
