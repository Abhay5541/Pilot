import { NextResponse } from "next/server";
import {
  getCookieNameForRole,
  ROLE_COOKIE_NAMES,
  SESSION_COOKIE_NAME,
  type AuthRole,
} from "@/lib/auth";

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const roleParam = searchParams.get("role");
  const validRole: AuthRole | null =
    roleParam === "staff" || roleParam === "admin" || roleParam === "owner"
      ? roleParam
      : null;

  const cookieNames = validRole
    ? [getCookieNameForRole(validRole), SESSION_COOKIE_NAME]
    : [...Object.values(ROLE_COOKIE_NAMES), SESSION_COOKIE_NAME];

  const res = NextResponse.json({ ok: true });
  for (const name of cookieNames) {
    res.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }
  return res;
}
