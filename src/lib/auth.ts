import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "cuepop_session";
export type AuthRole = "staff" | "admin" | "owner";

export const ROLE_COOKIE_NAMES: Record<AuthRole, string> = {
  staff: "cuepop_staff_session",
  admin: "cuepop_admin_session",
  owner: "cuepop_owner_session",
};

export function getCookieNameForRole(role: AuthRole): string {
  return ROLE_COOKIE_NAMES[role];
}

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
  request: Request,
  preferredRoles?: readonly AuthRole[]
): Promise<SessionPayload | null> {
  const cookieHeader = request.headers.get("cookie");
  const candidateNames = preferredRoles
    ? [...preferredRoles.map(getCookieNameForRole), SESSION_COOKIE_NAME]
    : [
        ROLE_COOKIE_NAMES.admin,
        ROLE_COOKIE_NAMES.owner,
        ROLE_COOKIE_NAMES.staff,
        SESSION_COOKIE_NAME,
      ];

  for (const cookieName of candidateNames) {
    const token = extractCookieFromHeader(cookieHeader, cookieName);
    if (!token) continue;
    const session = await verifySessionToken(token);
    if (!session) continue;
    if (!preferredRoles || preferredRoles.includes(session.role)) {
      return session;
    }
  }
  return null;
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const store = await cookies();
  for (const cookieName of [
    ROLE_COOKIE_NAMES.admin,
    ROLE_COOKIE_NAMES.owner,
    ROLE_COOKIE_NAMES.staff,
    SESSION_COOKIE_NAME,
  ]) {
    const session = await verifySessionToken(store.get(cookieName)?.value);
    if (session) return session;
  }
  return null;
}

export async function requireRole(
  request: Request,
  allowedRoles: readonly AuthRole[]
): Promise<{ session: SessionPayload } | { error: NextResponse }> {
  const session = await getSessionFromRequest(request, allowedRoles);
  if (!session) {
    const anySession = await getSessionFromRequest(request);
    if (anySession && !allowedRoles.includes(anySession.role)) {
      return {
        error: NextResponse.json(
          { error: "You do not have permission for this action." },
          { status: 403 }
        ),
      };
    }
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { session };
}
