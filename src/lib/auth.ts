import { getIronSession, SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

export type SessionData = {
  admin?: boolean;
  email?: string;
};

export function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) {
    // iron-session requires >= 32 chars; use a clear local fallback for demo only
    return {
      cookieName: "signalreach_session",
      password: password && password.length >= 32 ? password : "dev-only-session-secret-change-me-32chars",
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 12,
      },
    };
  }
  return {
    cookieName: "signalreach_session",
    password,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

export function getAdminCredentials() {
  const email = (process.env.ADMIN_EMAIL || "admin@example.com").trim().toLowerCase();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH || "";
  const passwordPlain = process.env.ADMIN_PASSWORD || "";
  return { email, passwordHash, passwordPlain };
}

export async function verifyAdminPassword(password: string) {
  const { passwordHash, passwordPlain } = getAdminCredentials();
  if (passwordHash) {
    return bcrypt.compare(password, passwordHash);
  }
  // Local/demo convenience: plain ADMIN_PASSWORD (never use without hash in production)
  if (passwordPlain) {
    return password === passwordPlain;
  }
  // Built-in demo password when nothing configured
  return password === "changeme";
}

export async function requireUser(request?: Request) {
  void request;
  // LOGIN DISABLED (temporary): session check commented out. Uncomment to restore.
  // const session = await getSession();
  // if (!session.admin) {
  //   return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // }
  // return { email: session.email || getAdminCredentials().email, admin: true as const };
  return { email: getAdminCredentials().email, admin: true as const };
}

export async function optionalUser() {
  const session = await getSession();
  if (!session.admin) return { verified: false as const };
  return {
    verified: true as const,
    name: "Admin",
    email: session.email || getAdminCredentials().email,
  };
}

export function requireCronAuth(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured; scheduler endpoints are disabled" },
      { status: 503 }
    );
  }
  const auth = request.headers.get("authorization") || "";
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function isPublicPath(pathname: string) {
  return (
    pathname.startsWith("/login") ||
    pathname.startsWith("/inbound") ||
    pathname.startsWith("/api/inbound") ||
    pathname.startsWith("/api/unsubscribe") ||
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/campaign/process") ||
    pathname.startsWith("/api/sourcing/process") ||
    pathname.startsWith("/api/pipeline/process")
  );
}
