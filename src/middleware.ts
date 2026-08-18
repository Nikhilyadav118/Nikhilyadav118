import { NextRequest, NextResponse } from "next/server";

const PUBLIC = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/api/health",
  "/api/auth",
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))
  ) {
    return NextResponse.next();
  }
  const cookie = req.cookies.get(process.env.SESSION_COOKIE_NAME || "rentify_session");
  if (!cookie && (pathname.startsWith("/app") || pathname.startsWith("/resident") || pathname.startsWith("/security") || pathname.startsWith("/kitchen") || pathname.startsWith("/maintenance"))) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.png$).*)"],
};
