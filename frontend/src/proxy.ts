import { NextResponse, type NextRequest } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8000";
const SESSION_COOKIE = "wayfar_session";

const STEP_PATH = {
  verify_email: "/verify-email",
  travel_profile: "/register/travel-profile",
} as const;

/**
 * Guards the logged-in app. Runs only on the paths in `config.matcher`.
 * - no session cookie → /login?next=…
 * - expired session → /session-expired?next=…
 * - sign-up not finished → the step they are on
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const next = encodeURIComponent(pathname + search);
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return NextResponse.redirect(new URL(`/login?next=${next}`, request.url));
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/me`, {
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
      cache: "no-store",
    });
  } catch {
    // Backend unreachable: let the page load; its own requests will show the error state.
    return NextResponse.next();
  }

  if (res.status === 401) {
    const body = (await res.json().catch(() => ({}))) as { type?: string };
    const target = body.type === "session_expired" ? "/session-expired" : "/login";
    const redirect = NextResponse.redirect(new URL(`${target}?next=${next}`, request.url));
    redirect.cookies.delete(SESSION_COOKIE);
    return redirect;
  }
  if (!res.ok) return NextResponse.next();

  const user = (await res.json()) as { onboarding: keyof typeof STEP_PATH | "done" };
  if (user.onboarding !== "done") {
    return NextResponse.redirect(new URL(STEP_PATH[user.onboarding], request.url));
  }
  return NextResponse.next();
}

export const config = {
  // The logged-in app. Public pages (landing, help, legal), sign-in screens and /preview stay open.
  matcher: [
    "/trips/:path*",
    "/visa-check/:path*",
    "/settings/:path*",
    "/places/:path*",
    "/explore/:path*",
    "/feed/:path*",
    "/saved/:path*",
    "/search/:path*",
    "/notifications/:path*",
    "/u/:path*",
    "/invite/:path*",
  ],
};
