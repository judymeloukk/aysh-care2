// Page guard (runs before protected pages render). It only checks that a session cookie exists and sends guests to
// the log-in page with a return address. Roles are enforced by the API on every request (FR-010, NFR-012), and
// each protected page also checks the role it receives from /auth/session.
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has("ac_at") || request.cookies.has("ac_rt");
  if (hasSession) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/account/:path*", "/orders/:path*", "/checkout/:path*", "/staff/:path*", "/admin/:path*"],
};
