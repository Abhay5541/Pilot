import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "cuepop_session";
export type AuthRole = "staff" | "admin" | "owner";

export interface SessionPayload {
  role: AuthRole;
  sub: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET environment variable must be set in production.");
    }
    return new TextEncoder().encode("dev-insecure-fallback-change-in-env");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  role: AuthRole,
  sub: string
): Promise<string> {
  const expSeconds = role === "admin" || role === "owner" ? 60 * 60 * 24 : 60 * 60 * 12;
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(`${expSeconds}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string | undefined
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      (payload.role === "staff" ||
        payload.role === "admin" ||
        payload.role === "owner") &&
      typeof payload.sub === "string"
    ) {
      return { role: payload.role, sub: payload.sub };
    }
    return null;
  } catch {
    return null;
  }
}

export function getCookieOptions(role: AuthRole) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: role === "admin" || role === "owner" ? 60 * 60 * 24 : 60 * 60 * 12,
  };
}

export function extractCookieFromHeader(
  cookieHeader: string | null,
  name: string
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

export async function getSessionFromRequest(
  request: Request
): Promise<SessionPayload | null> {
  const token = extractCookieFromHeader(
    request.headers.get("cookie"),
    SESSION_COOKIE_NAME
  );
  return verifySessionToken(token);
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE_NAME)?.value);
}

export async function requireRole(
  request: Request,
  allowedRoles: readonly AuthRole[]
): Promise<{ session: SessionPayload } | { error: NextResponse }> {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(session.role)) {
    return {
      error: NextResponse.json(
        { error: "You do not have permission for this action." },
        { status: 403 }
      ),
    };
  }
  return { session };
}
