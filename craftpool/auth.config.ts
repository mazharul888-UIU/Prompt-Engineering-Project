import type { NextAuthConfig } from "next-auth";
import type { Role } from "@prisma/client";

export default {
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.picture = user.image;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.image = token.picture as string | null;
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
