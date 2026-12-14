import { NextResponse, type NextRequest } from "next/server";
import {
  getCookieNameForRole,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type AuthRole,
} from "./lib/auth";

async function getRoleSession(
  request: NextRequest,
  roles: readonly AuthRole[]
) {
  const names = [...roles.map(getCookieNameForRole), SESSION_COOKIE_NAME];
  for (const name of names) {
    const token = request.cookies.get(name)?.value;
    if (!token) continue;
    const session = await verifySessionToken(token);
    if (session && roles.includes(session.role)) {
      return session;
    }
  }
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") {
      return NextResponse.next();
    }
    const session = await getRoleSession(request, ["admin"]);
    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/staff")) {
    if (pathname === "/staff/login") {
      return NextResponse.next();
    }
    const session = await getRoleSession(request, ["staff", "admin"]);
    if (!session) {
      const loginUrl = new URL("/staff/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/owner")) {
    if (pathname === "/owner/login") {
      return NextResponse.next();
    }
    const session = await getRoleSession(request, ["owner"]);
    if (!session) {
      const loginUrl = new URL("/owner/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*", "/owner/:path*"],
};
