import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname.startsWith("/login") || pathname.startsWith("/api/auth") || pathname === "/" || pathname.startsWith("/api/health") || pathname.startsWith("/api/register")) {
        return true;
      }
      if (pathname.startsWith("/_next") || pathname.includes(".")) return true;
      return Boolean(auth?.user);
    },
  },
} satisfies NextAuthConfig;
