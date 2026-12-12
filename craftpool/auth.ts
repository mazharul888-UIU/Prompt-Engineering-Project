import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import authConfig from "./auth.config";
import { prisma } from "@/lib/prisma";
import { clientAddress, consumeRateLimit } from "@/lib/rate-limit";

const credentialsSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8).max(128),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: { type: "password" } },
      async authorize(input, request) {
        const ip = clientAddress(request.headers);
        if (!(await consumeRateLimit("auth-login-ip", ip)).success) return null;
        const parsed = credentialsSchema.safeParse(input);
        if (!parsed.success) return null;
        if (!(await consumeRateLimit("auth-login-email", parsed.data.email)).success) return null;

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, name: true, email: true, passwordHash: true, avatarUrl: true, role: true } });
        if (!user || !(await compare(parsed.data.password, user.passwordHash))) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.avatarUrl,
          role: user.role,
        };
      },
    }),
  ],
});
