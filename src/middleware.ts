import { NextRequest, NextResponse } from "next/server";
import { getIronSession } from "iron-session";
import type { SessionData } from "@/lib/auth";

const PUBLIC_PREFIXES = [
  "/login",
  "/inbound",
  "/api/inbound",
  "/api/unsubscribe",
  "/api/health",
  "/api/auth",
  "/api/campaign/process",
  "/api/sourcing/process",
  "/api/pipeline/process",
  "/_next",
  "/favicon.ico",
];

function sessionPassword() {
  const password = process.env.SESSION_SECRET;
  if (password && password.length >= 32) return password;
  return "dev-only-session-secret-change-me-32chars";
}

export async function middleware(request: NextRequest) {
  // LOGIN DISABLED (temporary): login check commented out. Uncomment to restore.
  return NextResponse.next();

  /* const { pathname } = request.nextUrl;
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  const session = await getIronSession<SessionData>(request, response, {
    cookieName: "signalreach_session",
    password: sessionPassword(),
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  });

  if (!session.admin) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  return response; */
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
