import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import authConfig from "./auth.config";

const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const { pathname, search } = request.nextUrl;
  const user = request.auth?.user;
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const requiredRole = pathname.startsWith("/admin")
    ? "ADMIN"
    : pathname.startsWith("/seller")
      ? "SELLER"
      : null;

  if (isAuthPage && user) {
    const portal = user.role === "ADMIN" ? "/admin" : user.role === "SELLER" ? "/seller" : "/account";
    return NextResponse.redirect(new URL(portal, request.url));
  }
  if ((pathname.startsWith("/account") || requiredRole) && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }
  if (requiredRole && user?.role !== requiredRole && user?.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/account", request.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/login", "/register", "/account/:path*", "/checkout/:path*", "/inbox/:path*", "/seller/:path*", "/admin/:path*"],
};
