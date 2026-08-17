import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      credits: number;
      role: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    credits?: number;
    role?: string;
  }
}
