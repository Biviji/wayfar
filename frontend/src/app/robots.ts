import type { MetadataRoute } from "next";

/**
 * Search engines: the public pages only. Pages behind a login answer with the login page,
 * invite links are personal, and the rest is plumbing. (Robots.txt is a request, not a lock:
 * private pages are protected by the login itself.)
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/monitoring",
        "/maptiler/",
        "/dev/",
        "/preview",
        "/invite/",
        "/settings",
        "/trips",
        "/feed",
        "/saved",
        "/search",
        "/notifications",
        "/reset-password",
        "/verify-email",
        "/check-email",
        "/session-expired",
      ],
    },
  };
}
