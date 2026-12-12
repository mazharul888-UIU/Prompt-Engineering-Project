"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logoutAction } from "@/app/actions/profile";

type Role = "CUSTOMER" | "SELLER" | "ADMIN";
type SessionResponse = { user?: { id?: string; role?: Role } } | null;

export function NavAccount() {
  const pathname = usePathname();
  const protectedRole: Role | null = pathname.startsWith("/seller") ? "SELLER" : pathname.startsWith("/admin") ? "ADMIN" : ["/account", "/checkout", "/inbox"].some((path) => pathname === path || pathname.startsWith(`${path}/`)) ? "CUSTOMER" : null;
  const [role, setRole] = useState<Role | null>(protectedRole);
  const [checked, setChecked] = useState(protectedRole !== null);

  useEffect(() => {
    let active = true;
    if (protectedRole) {
      setRole(protectedRole);
      setChecked(true);
      return () => { active = false; };
    }
    setRole(null);
    setChecked(false);
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionResponse>)
      .then((session) => {
        if (!active) return;
        const userRole = session?.user?.role;
        setRole(userRole === "CUSTOMER" || userRole === "SELLER" || userRole === "ADMIN" ? userRole : session?.user ? "CUSTOMER" : null);
      })
      .catch(() => { if (active) setRole(null); })
      .finally(() => { if (active) setChecked(true); });
    return () => { active = false; };
  }, [pathname, protectedRole]);

  if (!checked) return <span aria-hidden="true" className="nav-account-placeholder" />;
  if (!role) return <><Link href="/login">Sign in</Link><Link className="store-join" href="/register">Join free</Link></>;

  const href = role === "SELLER" ? "/seller" : role === "ADMIN" ? "/admin" : "/account";
  return <><Link href={href} className="nav-account-link">Account</Link><form action={logoutAction}><button className="nav-signout">Log out</button></form></>;
}
