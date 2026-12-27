"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, UserRound } from "lucide-react";
import { logoutAction } from "@/app/actions/profile";

type Role = "CUSTOMER" | "SELLER" | "ADMIN";
type SessionResponse = { user?: { id?: string; role?: Role } } | null;

export function NavAccount() {
  const pathname = usePathname();
  const protectedRole: Role | null = pathname.startsWith("/seller") ? "SELLER" : pathname.startsWith("/admin") ? "ADMIN" : null;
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

  if (!checked && !protectedRole) return <span aria-hidden="true" className="craft-nav-account-placeholder" />;

  const currentRole = protectedRole ?? role;
  const dashboardHref = currentRole === "SELLER" ? "/seller" : currentRole === "ADMIN" ? "/admin" : "/account";
  const links = currentRole ? <>
    <Link href={dashboardHref} aria-current={pathname === dashboardHref ? "page" : undefined}>Dashboard</Link>
    <Link href="/account/profile" aria-current={pathname === "/account/profile" ? "page" : undefined}>Profile</Link>
    <form action={logoutAction}><button type="submit" className="nav-signout">Log out</button></form>
  </> : <><Link href="/login">Sign in</Link><Link href="/register" className="craft-nav-join">Join free</Link></>;

  return <div className="craft-nav-account">
    <div className="craft-nav-account-desktop">{links}</div>
    <details className="craft-nav-account-mobile" key={pathname} onKeyDown={(event) => { if (event.key === "Escape") event.currentTarget.open = false; }}>
      <summary aria-label="Account menu"><UserRound size={18} aria-hidden="true" /><span className="craft-nav-account-label">Account</span><ChevronDown size={14} aria-hidden="true" /></summary>
      <div className="craft-nav-account-menu">{currentRole ? <>
        <Link href={dashboardHref}>Dashboard</Link><Link href="/account/profile">Profile</Link>
        <form action={logoutAction}><button type="submit" className="nav-signout">Log out</button></form>
      </> : <><Link href="/login">Sign in</Link><Link href="/register">Join free</Link></>}</div>
    </details>
  </div>;
}
