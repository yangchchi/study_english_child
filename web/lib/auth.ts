import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { prisma } from "./prisma";
import { assertAuthSecretForRuntime } from "./auth-secret";
import { normalizeUsername } from "./credentials";
import { clientIpFromHeaders, rateLimit } from "./rate-limit";

assertAuthSecretForRuntime();

const useSecureCookies = process.env.NEXTAUTH_URL?.startsWith("https://") ?? false;

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "用户名", type: "text" },
        password: { label: "密码", type: "password" },
      },
      async authorize(credentials) {
        const username = normalizeUsername(credentials?.username ?? "");
        const password = credentials?.password ?? "";
        // Existing accounts may still use 4–7 character passwords from the old policy.
        if (username.length < 2 || username.length > 32) return null;
        if (password.length < 4 || password.length > 64) return null;

        const hdrs = await headers();
        const ip = clientIpFromHeaders(hdrs);
        const ipLimit = rateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
        const userLimit = rateLimit(`login:user:${username.toLowerCase()}`, 8, 15 * 60 * 1000);
        if (!ipLimit.ok || !userLimit.ok) return null;

        const user = await prisma.user.findUnique({
          where: { username },
          include: { profiles: { orderBy: { createdAt: "asc" }, take: 1 } },
        });
        if (!user) return null;
        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return null;
        return {
          id: user.id,
          name: user.username,
          activeProfileId: user.profiles[0]?.id ?? null,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.uid = user.id;
        token.activeProfileId = user.activeProfileId ?? null;
      }
      if (trigger === "update" && typeof session?.activeProfileId === "string") {
        const uid = token.uid as string | undefined;
        if (uid) {
          const owned = await prisma.childProfile.findFirst({
            where: { id: session.activeProfileId, userId: uid },
            select: { id: true },
          });
          if (owned) token.activeProfileId = owned.id;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid as string;
        session.user.activeProfileId = token.activeProfileId as string | null;
      }
      return session;
    },
  },
};
