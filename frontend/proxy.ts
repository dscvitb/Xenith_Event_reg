/**
 * Route guard (Next.js 16 renamed middleware.ts to proxy.ts; same idea).
 *
 * Redirects logged-out visitors to /login?next=... before protected pages
 * render, and sends signed-in users away from /login. It reads the cookies
 * that lib/api.ts mirrors from the session. These cookies are for routing
 * only: real access control happens in the Go API, and per-role checks in
 * components/ProtectedRoute.tsx.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "xenith_session";
const ROLE_COOKIE = "xenith_role";

const PROTECTED = ["/dashboard", "/register", "/scan", "/admin"];

const ROLE_HOME: Record<string, string> = {
  student: "/dashboard",
  volunteer: "/scan",
  admin: "/admin",
};

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isProtected && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (pathname === "/login" && hasSession) {
    const role = request.cookies.get(ROLE_COOKIE)?.value ?? "";
    const next = request.nextUrl.searchParams.get("next");
    const url = request.nextUrl;
    const safeNext = next && /^\/(?![/\\])/.test(next) ? next : null;
    return NextResponse.redirect(new URL(safeNext ?? ROLE_HOME[role] ?? "/", url.origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/dashboard/:path*", "/register/:path*", "/scan/:path*", "/admin/:path*"],
};
