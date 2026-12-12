"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { logoutAction } from "@/app/actions/profile";

type Role = "CUSTOMER" | "SELLER" | "ADMIN";
type SessionResponse = { user?: { id?: string; role?: Role } } | null;

export function NavAccount() {
  const [role, setRole] = useState<Role | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json() as Promise<SessionResponse>)
      .then((session) => {
        if (!active) return;
        const userRole = session?.user?.role;
        setRole(userRole === "CUSTOMER" || userRole === "SELLER" || userRole === "ADMIN" ? userRole : null);
      })
      .catch(() => { if (active) setRole(null); })
      .finally(() => { if (active) setChecked(true); });
    return () => { active = false; };
  }, []);

  if (!checked) return <span aria-hidden="true" className="nav-account-placeholder" />;
  if (!role) return <><Link href="/login">Sign in</Link><Link className="store-join" href="/register">Join free</Link></>;

  const href = role === "SELLER" ? "/seller" : role === "ADMIN" ? "/admin" : "/account";
  return <><Link href={href} className="nav-account-link">Account</Link><form action={logoutAction}><button className="nav-signout">Log out</button></form></>;
}
